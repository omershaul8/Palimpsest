import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { Book } from '../../lib/bookFile';
import { readClip, saveClip } from '../../lib/clips';
import { AuthError, Drive, DriveError } from '../../lib/cloud/drive';
import { currentToken, driveFetch, dropToken, preloadSignIn, savedUser, signIn as googleSignIn, signInBlocked, signOut as googleSignOut, type GoogleUser } from '../../lib/cloud/googleAuth';
import { deviceName, DriveSync, freshState, keyOf, type Conflict, type SyncState } from '../../lib/cloud/sync';
import { libraryBooks, saveLibrary, whenBooksRemoved } from '../../lib/library';
import { storedCharacters, tidyCharacter } from '../../lib/storage';
import type { Character } from '../../lib/types';

export type CloudState = 'off' | 'saved' | 'waiting' | 'saving' | 'offline' | 'reconnect' | 'error';

/** How often changes are sent, and how often to look for changes from other devices. */
const BEAT = 10_000;
const LOOK = 60_000;
const STATE = 'palimpsest.drive.v1';
export const thisDevice = deviceName(navigator.userAgent, navigator.maxTouchPoints > 1);

const readStates = (): Record<string, SyncState> => { try { return JSON.parse(localStorage.getItem(STATE) ?? '{}') ?? {}; } catch { return {}; } };
function saveState(account: string, s: SyncState) {
  try { localStorage.setItem(STATE, JSON.stringify({ ...readStates(), [account]: s })); } catch { /* storage may be blocked */ }
}

/** Google sign-in, and keeping characters and books in the user's own Drive. `list` always holds the latest characters. */
export function useCloud(list: MutableRefObject<Character[]>, commit: (next: Character[]) => void) {
  const [user, setUser] = useState<GoogleUser | null>(savedUser);
  const [state, setState] = useState<CloudState>(() => (!savedUser() ? 'off' : currentToken() ? 'waiting' : 'reconnect'));
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [ask, setAsk] = useState<string[]>([]);
  /** Questions closed without an answer; the seal's slip opens them again. */
  const [later, setLater] = useState<string[]>([]);
  const [waiting, setWaiting] = useState(0);
  const [, redraw] = useState(0);
  const save = useRef(commit);
  save.current = commit;
  const account = user?.email ?? null;

  const sync = useMemo(() => {
    if (!account) return null;
    const putAll = (next: Character[]) => save.current(next);
    const s = new DriveSync(
      new Drive(driveFetch, currentToken),
      {
        characters: () => list.current,
        putCharacter: (c, was) => {
          const now = list.current.find((x) => x.id === c.id);
          if (now !== was) return false;
          // When it was last opened is this device's own business.
          putAll(now ? list.current.map((x) => (x === now ? { ...c, openedAt: now.openedAt } : x)) : [...list.current, c]);
          return true;
        },
        removeCharacter: (id) => putAll(list.current.filter((x) => x.id !== id)),
        books: libraryBooks,
        putBook: async (b: Book) => {
          const all = libraryBooks();
          await saveLibrary(all.some((x) => x.id === b.id) ? all.map((x) => (x.id === b.id ? b : x)) : [...all, b]);
          redraw((n) => n + 1);
        },
        removeBook: async (id) => { await saveLibrary(libraryBooks().filter((b) => b.id !== id)); redraw((n) => n + 1); },
        tidy: tidyCharacter,
        readClip,
        saveClip,
      },
      { ...freshState(), ...readStates()[account] },
      (next) => saveState(account, next),
      thisDevice,
    );
    s.opened(storedCharacters() as { id: string }[]);
    return s;
  }, [account, list]);

  // The run itself. Everything it needs to remember between beats lives here, not in React state.
  const live = useRef({ busy: false, again: false, lookedAt: 0, retryAt: 0, fails: 0, held: [] as string[] });
  useEffect(() => { Object.assign(live.current, { lookedAt: 0, retryAt: 0, fails: 0, held: [] }); setConflicts([]); setAsk([]); setLater([]); setMessage(''); }, [sync]);

  const run = useCallback(async () => {
    const l = live.current;
    if (!sync) return;
    if (l.busy) { l.again = true; return; }
    if (!currentToken()) { setWaiting(sync.waiting().length); setState('reconnect'); return; }
    l.busy = true;
    const current = () => savedUser()?.email === account;
    setState('saving');
    try {
      // One page at a time (the site and the installed app can both be open).
      const work = () => {
        const stored = readStates()[account!];
        if (stored) sync.state = { ...freshState(), ...stored };
        return sync.run();
      };
      const locks = (navigator as Partial<Navigator>).locks;
      const r = locks ? await locks.request('palimpsest-drive', work) : await work();
      if (!current()) return;
      l.held = [...r.ask, ...r.conflicts.map((c) => c.key)];
      l.lookedAt = Date.now();
      l.fails = 0;
      l.retryAt = 0;
      setConflicts(r.conflicts);
      setAsk(r.ask);
      setMessage(r.problem ?? '');
      setSavedAt(Date.now());
      const left = sync.waiting().filter((k) => !l.held.includes(k)).length;
      setWaiting(left);
      setState(r.problem ? 'error' : left ? 'waiting' : 'saved');
    } catch (e) {
      if (!current()) return;
      setWaiting(sync.waiting().length);
      if (e instanceof AuthError) { dropToken(); setState('reconnect'); return; }
      l.fails += 1;
      l.retryAt = Date.now() + Math.min(120_000, BEAT * 2 ** (l.fails - 1));
      const away = e instanceof DriveError && (e.status === 0 || e.status === 429 || e.status >= 500);
      setMessage(away ? '' : e instanceof DriveError && e.status === 403 ? 'Google Drive refused. It may be full, or the app may not be allowed to use it.' : 'Something went wrong while saving to your Drive.');
      if (!away) console.error('Drive:', e);
      setState(away ? 'offline' : 'error');
    } finally {
      l.busy = false;
      if (l.again) { l.again = false; void run(); }
    }
  }, [sync, account]);

  useEffect(() => {
    if (!sync) return;
    void run();
    const beat = () => {
      const l = live.current;
      if (l.busy || Date.now() < l.retryAt) return;
      const left = sync.waiting().filter((k) => !l.held.includes(k)).length;
      setWaiting(left);
      if (!currentToken()) { setState('reconnect'); return; }
      if (left || (document.visibilityState === 'visible' && Date.now() - l.lookedAt > LOOK)) void run();
    };
    const timer = setInterval(beat, BEAT);
    // Coming back to the app looks for news at once; leaving it sends what is left.
    const vis = () => { if (document.visibilityState === 'visible' ? Date.now() - live.current.lookedAt > BEAT : sync.waiting().length > 0) void run(); };
    const online = () => { live.current.retryAt = 0; void run(); };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('online', online);
    whenBooksRemoved((ids) => ids.forEach((id) => sync.deleted(keyOf('book', id))));
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('online', online);
      whenBooksRemoved(null);
    };
  }, [sync, run]);

  const signIn = useCallback(async () => {
    setMessage('');
    try {
      const u = await googleSignIn(account ?? undefined);
      live.current.retryAt = 0;
      if (u.email === account) void run(); else { setState('saving'); setUser(u); }
    } catch (e) { setMessage((e as Error).message); }
  }, [account, run]);

  /** Sends what is left first, when that works. Everything stays on this device. */
  const signOut = useCallback(async () => {
    if (sync && currentToken() && sync.waiting().length) await run();
    googleSignOut();
    setUser(null);
    setState('off');
    setWaiting(0);
  }, [sync, run]);

  return {
    later, setLater,
    user, state, savedAt, message, conflicts, ask, waiting,
    blocked: signInBlocked(),
    preload: preloadSignIn,
    signIn, signOut,
    saveNow: () => { live.current.retryAt = 0; void run(); },
    /** Characters and books kept on this device only. */
    onlyHere: sync ? sync.onlyHere().filter((k) => sync.state.skip.includes(k)).length : 0,
    answer: (copy: boolean) => { sync?.answer(copy); setAsk([]); live.current.held = []; void run(); },
    settle: async (c: Conflict, choice: 'here' | 'there' | 'both') => {
      setConflicts((l) => l.filter((x) => x.key !== c.key));
      await sync?.settle(c, choice);
      void run();
    },
    /** A character was deleted in the app. */
    deleted: (id: string) => {
      const key = keyOf('char', id);
      if (sync) sync.deleted(key);
      // Signed out: remember it for every account that has this character.
      for (const [email, s] of Object.entries(readStates())) if (email !== account && s.base[key]) saveState(email, { ...s, gone: [...new Set([...s.gone, key])] });
    },
  };
}
export type Cloud = ReturnType<typeof useCloud>;
