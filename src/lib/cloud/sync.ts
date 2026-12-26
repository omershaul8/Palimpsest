import type { Character } from '../types';
import type { Book } from '../bookFile';
import { clipIds, clipTime } from '../clips';
import { newId, toSaveFile } from '../character';
import { AuthError, DriveError, type Drive, type DriveFile } from './drive';

/**
 * Keeps this device and a "Palimpsest" folder in the user's own Google Drive the same. The device's copy always comes
 * first: everything is saved here at once, and `run()` later compares three things for each character and book:
 *
 *   here    a fingerprint of what this device has
 *   there   the fingerprint written on the Drive file (appProperties)
 *   base    both fingerprints as they were when the two were last the same (kept per account in localStorage)
 *
 * Changed only here → send it; changed only there → fetch it; changed in both → the user chooses (`Conflict`).
 * Nothing is ever deleted because it is merely missing: a character has to be deleted in the app, here or on another
 * device, which leaves a mark (`pdel`) on the file before it goes to the Drive trash.
 *
 * Files are found by their appProperties (`pal`, `pkind`, `pid`), so they can be renamed or moved in Drive. A character's
 * file is an ordinary backup file. Clips (animated portraits) never change, so they are only sent or fetched once.
 */

export type ItemKind = 'char' | 'book';
export interface Base { fileId: string; here: string; there: string; version: number }
export interface SyncState {
  base: Record<string, Base>;
  /** Deleted in the app, still to be deleted in Drive. */
  gone: string[];
  /** Things the user chose to keep on this device only. */
  skip: string[];
  /** The question about what was here before the first sign-in has been answered. */
  asked: boolean;
}
export const freshState = (): SyncState => ({ base: {}, gone: [], skip: [], asked: false });

/** Changed on two devices. */
export interface Conflict { key: string; here: Character | Book; there: Character | Book; device: string; file: DriveFile }

export interface Local {
  characters: () => Character[];
  /** Put in a fetched character (or book), unless what is here changed since `was` was read. Returns false then. */
  putCharacter: (c: Character, was: Character | undefined) => boolean;
  removeCharacter: (id: string) => void;
  books: () => Book[];
  putBook: (b: Book) => Promise<void>;
  removeBook: (id: string) => Promise<void>;
  /** Older sheets and files from other versions of the app are brought up to date. */
  tidy: (raw: unknown) => Character;
  readClip: (id: string) => Promise<Blob | null>;
  saveClip: (id: string, clip: Blob) => Promise<boolean>;
}

export interface RunResult { conflicts: Conflict[]; /** Not in Drive yet, waiting for the first-upload answer. */ ask: string[]; pulled: number; /** A file that couldn't be read; the rest went on. */ problem?: string }

export const keyOf = (kind: ItemKind, id: string) => `${kind}:${id}`;
const idOf = (key: string) => key.slice(key.indexOf(':') + 1);

/** The same words for the same content, whatever the order of its fields. `skip` = top-level fields that don't count. */
function stable(v: unknown, skip: readonly string[] = []): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return `[${v.map((x) => stable(x)).join()}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined && !skip.includes(k)).sort().map((k) => `${JSON.stringify(k)}:${stable(o[k])}`).join()}}`;
}
/** A 106-bit fingerprint (two rounds of cyrb53): plenty to tell versions of one character apart. */
function digest(s: string): string {
  const round = (seed: number) => {
    let a = 0xdeadbeef ^ seed;
    let b = 0x41c6ce57 ^ seed;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  };
  return `${round(1)}-${round(2)}`;
}
const prints = new WeakMap<object, string>();
/** Fingerprint of a character or book. Merely opening a character is no change. */
export function fingerprint(x: Character | Book): string {
  let p = prints.get(x);
  if (!p) prints.set(x, p = digest(stable(x, ['openedAt', 'updatedAt', 'addedAt'])));
  return p;
}

const fileName = (s: string) => s.trim().replace(/[\\/:*?"<>|\s]+/g, ' ').trim() || 'Unnamed';
const missing = (e: unknown) => e instanceof DriveError && e.status === 404;
const newest = (a: DriveFile, b: DriveFile) => (b.modifiedTime ?? '').localeCompare(a.modifiedTime ?? '');
const DAY = 24 * 3600_000;

export class DriveSync {
  constructor(
    private drive: Drive,
    private local: Local,
    public state: SyncState,
    private save: (s: SyncState) => void,
    private device: string,
  ) {}

  private items(): Map<string, Character | Book> {
    return new Map<string, Character | Book>([
      ...this.local.books().map((b) => [keyOf('book', b.id), b] as const),
      ...this.local.characters().map((c) => [keyOf('char', c.id), c] as const),
    ]);
  }

  /** What is waiting to be sent (without things kept on this device only). */
  waiting(): string[] {
    const { base, gone, skip } = this.state;
    return [...gone, ...[...this.items()].filter(([k, x]) => !skip.includes(k) && base[k]?.here !== fingerprint(x)).map(([k]) => k)];
  }

  /** Characters and books that are on this device only. */
  onlyHere(): string[] {
    return [...this.items().keys()].filter((k) => !this.state.base[k]);
  }

  /** Something was deleted in the app. */
  deleted(key: string) {
    if (this.state.base[key]) this.state.gone = [...new Set([...this.state.gone, key])];
    this.state.skip = this.state.skip.filter((k) => k !== key);
    this.save(this.state);
  }

  /**
   * When the app opens it brings older sheets up to date. That is no change of the user's: if a sheet had nothing to
   * send before (`saved` = as it was stored), it has nothing to send after. Every device does the same for itself.
   */
  opened(saved: { id: string }[]) {
    for (const raw of saved) {
      const base = this.state.base[keyOf('char', raw.id)];
      const now = this.items().get(keyOf('char', raw.id));
      if (base && now && fingerprint(raw as Character) === base.here) base.here = fingerprint(now);
    }
    this.save(this.state);
  }

  /** The answer to "Copy these to your Drive?" */
  answer(copy: boolean) {
    this.state.skip = copy ? [] : [...new Set([...this.state.skip, ...this.onlyHere()])];
    this.state.asked = true;
    this.save(this.state);
  }

  private setBase(key: string, f: DriveFile, here: string) {
    this.state.base[key] = { fileId: f.id, here, there: f.appProperties?.ph ?? '', version: Number(f.version ?? 0) };
    this.state.skip = this.state.skip.filter((k) => k !== key);
    this.save(this.state);
  }
  private forget(key: string) {
    delete this.state.base[key];
    this.state.gone = this.state.gone.filter((k) => k !== key);
    this.save(this.state);
  }

  /** The file as it is now, or null when it no longer exists. */
  private async look(id: string): Promise<DriveFile | null> {
    try { return await this.drive.get(id); } catch (e) { if (missing(e)) return null; throw e; }
  }

  private async download(key: string, f: DriveFile): Promise<Character | Book> {
    const data = JSON.parse(await (await this.drive.download(f.id)).text()) as { characters?: unknown[]; books?: Book[] };
    const raw = data.characters?.[0];
    const x: Character | Book | undefined = !key.startsWith('char:') ? data.books?.[0] : raw ? this.local.tidy(raw) : undefined;
    if (!x || x.id !== idOf(key)) throw new Error(`“${f.name}” in your Drive can’t be read.`);
    return x;
  }

  /** Put a fetched copy in place. False when it was edited here meanwhile (the next run sorts that out). */
  private async take(key: string, f: DriveFile, x: Character | Book, was: Character | Book | undefined, clips = new Map<string, DriveFile>()): Promise<boolean> {
    if (key.startsWith('char:')) {
      // Its clips first, so the portrait moves from the start.
      await this.fetchClips([x as Character], clips);
      if (!this.local.putCharacter(x as Character, was as Character | undefined)) return false;
    } else await this.local.putBook(x as Book);
    this.setBase(key, f, fingerprint(x));
    return true;
  }

  private root: string | null = null;
  private async push(key: string, x: Character | Book, f: DriveFile | undefined) {
    const print = fingerprint(x);
    const isChar = key.startsWith('char:');
    const meta = {
      name: `${fileName(x.name)}.${isChar ? 'character' : 'book'}.json`,
      appProperties: { pal: '1', pkind: isChar ? 'char' : 'book', pid: idOf(key), ph: print, pdev: this.device },
    };
    const body = new Blob([isChar ? toSaveFile([x as Character]) : toSaveFile([], [x])], { type: 'application/json' });
    const done = f ? await this.drive.write(f.id, meta, body) : await this.drive.write(undefined, { ...meta, parents: [await this.folder()] }, body);
    this.setBase(key, { ...done, appProperties: meta.appProperties }, print);
    // Deleted here while it was on its way.
    if (!this.items().has(key)) this.deleted(key);
  }

  private async folder(): Promise<string> {
    return (this.root ??= (await this.drive.createFolder('Palimpsest', null, { pal: '1', pkind: 'root' })).id);
  }

  /** Compare everything once, and send and fetch what changed. */
  async run(): Promise<RunResult> {
    const files = (await this.drive.find("appProperties has { key='pal' and value='1' } and trashed=false")).sort(newest);
    this.root = files.find((f) => f.appProperties?.pkind === 'root')?.id ?? null;
    const there = new Map<string, DriveFile>();
    const doubles = new Map<string, DriveFile[]>();
    const clips = new Map<string, DriveFile>();
    for (const f of files) {
      const { pkind, pid } = f.appProperties ?? {};
      if (!pid) continue;
      if (pkind === 'clip') clips.set(pid, f);
      else if (pkind === 'char' || pkind === 'book') {
        const key = keyOf(pkind, pid);
        // Two devices can both have made the file. The newest counts.
        if (there.has(key)) doubles.set(key, [...(doubles.get(key) ?? []), f]); else there.set(key, f);
      }
    }

    const out: RunResult = { conflicts: [], ask: [], pulled: 0 };
    let clean = true;
    // Books first: characters made with them are checked against their rules.
    const keys = [...new Set([...this.items().keys(), ...there.keys(), ...Object.keys(this.state.base)])].sort((a, b) => Number(a.startsWith('char:')) - Number(b.startsWith('char:')));
    for (const key of keys) {
      const x = this.items().get(key);
      const base = this.state.base[key];
      let f = there.get(key);
      const here = x && fingerprint(x);

      // Drive's list can lag behind its files, so ask about the file itself before believing it is gone or old.
      let deletedThere = false;
      if (base && (!f || (f.id === base.fileId && Number(f.version ?? 0) < base.version))) {
        const now = await this.look(base.fileId);
        deletedThere = !!now?.trashed && now.appProperties?.pdel === '1';
        f = now && !now.trashed ? now : undefined;
      }
      const print = f?.appProperties?.ph;

      if (this.state.gone.includes(key)) {
        if (x) this.state.gone = this.state.gone.filter((k) => k !== key); // it is back here (a restored backup)
        else {
          // Changed on another device after it was deleted here: the changes win, and it comes back.
          if (f && base && print === base.there) {
            for (const old of [f, ...(doubles.get(key) ?? [])]) await this.drive.patch(old.id, { trashed: true, appProperties: { pdel: '1' } });
          }
          this.forget(key);
          if (!f || (base && print === base.there)) continue;
        }
      }

      if (!f) {
        if (!x || !here) { if (base) this.forget(key); continue; }
        if (base && deletedThere && here === base.here) {
          if (key.startsWith('char:')) this.local.removeCharacter(idOf(key)); else await this.local.removeBook(idOf(key));
          this.forget(key);
          continue;
        }
        if (!base) {
          if (this.state.skip.includes(key)) continue;
          if (!this.state.asked) { out.ask.push(key); continue; }
        }
        if (key.startsWith('char:')) await this.sendClips(x as Character, clips);
        await this.push(key, x, undefined);
        continue;
      }

      if (x && here === print) { if (!base || base.there !== print || base.here !== here) this.setBase(key, f, here!); continue; }
      const mine = !!x && here !== base?.here;
      const theirs = !base || print !== base.there;
      if (x && mine && !theirs) {
        if (key.startsWith('char:')) await this.sendClips(x as Character, clips);
        // Sending clips takes time: make sure no other device wrote this file meanwhile.
        const now = await this.look(f.id);
        if (!now || now.trashed || now.appProperties?.ph !== print) { clean = false; continue; }
        await this.push(key, x, now);
        continue;
      }
      if (x && !theirs) continue;

      let got: Character | Book;
      try { got = await this.download(key, f); } catch (e) {
        // One damaged file must not stop the others.
        if (e instanceof DriveError || e instanceof AuthError) throw e;
        out.problem = e instanceof Error && !(e instanceof SyntaxError) ? e.message : `“${f.name}” in your Drive can’t be read.`;
        clean = false;
        continue;
      }
      // A file from another version of the app can look different and still say the same.
      if (x && fingerprint(got) === here) { this.setBase(key, f, here!); continue; }
      if (x && mine) { out.conflicts.push({ key, here: x, there: got, device: f.appProperties?.pdev ?? 'Another device', file: f }); clean = false; continue; }
      if (await this.take(key, f, got, x, clips)) out.pulled += 1; else clean = false;
    }

    // Clips the characters here need, and ones nobody needs any more (only when everything else is in step).
    const wanted = await this.fetchClips(this.local.characters(), clips);
    if (clean && !out.ask.length && !this.waiting().length) {
      for (const [id, f] of clips) if (!wanted.has(id) && Date.now() - clipTime(id) > DAY && Date.now() - Date.parse(f.modifiedTime ?? '') > DAY) await this.drive.trash(f.id);
    }
    if (!this.state.asked && !out.ask.length) this.answer(true);
    return out;
  }

  /** Fetch the clips these characters use that aren't here yet. Returns every clip they use. */
  private async fetchClips(list: Character[], clips: Map<string, DriveFile>): Promise<Set<string>> {
    const wanted = new Set(list.flatMap((c) => clipIds(JSON.stringify(c.portrait ?? null))));
    for (const id of wanted) {
      const f = clips.get(id);
      if (!f || (await this.local.readClip(id))) continue;
      try { await this.local.saveClip(id, await this.drive.download(f.id)); } catch (e) { if (!missing(e)) throw e; }
    }
    return wanted;
  }

  /** A character's clips go first, so another device never gets the character without them. */
  private async sendClips(c: Character, have: Map<string, DriveFile>) {
    for (const id of clipIds(JSON.stringify(c.portrait ?? null))) {
      if (have.has(id)) continue;
      const clip = await this.local.readClip(id);
      if (!clip) continue;
      const ext = (clip.type.split('/')[1] || 'bin').replace(/\W.*/, '');
      have.set(id, await this.drive.write(undefined, { name: `${id}.${ext}`, parents: [await this.folder()], appProperties: { pal: '1', pkind: 'clip', pid: id } }, clip));
    }
  }

  /** The user chose what to do with something changed on two devices. */
  async settle(c: Conflict, choice: 'here' | 'there' | 'both') {
    const now = this.items().get(c.key);
    if (choice === 'here' || !now) {
      // As if theirs had been seen before: what is here now counts as the newer change.
      this.setBase(c.key, c.file, now ? '' : fingerprint(c.there));
      if (!now) delete this.state.base[c.key];
      this.save(this.state);
      return;
    }
    if (choice === 'both' && c.key.startsWith('char:')) {
      const copy = now as Character;
      this.local.putCharacter({ ...structuredClone(copy), id: newId(), name: `${copy.name} (${this.device.toLowerCase()})` }, undefined);
    }
    await this.take(c.key, c.file, c.there, now);
  }
}

/** What to call this device next to another one. */
export function deviceName(ua: string, touch = false): string {
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch)) return 'iPad';
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Phone' : 'Tablet';
  return 'Computer';
}
