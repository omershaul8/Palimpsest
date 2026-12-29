import { useCallback, useEffect, useRef, useState } from 'react';
import type { Character } from './lib/types';
import { loadCharacters, onSavedElsewhere, saveCharacters, storageAvailable, tidyCharacter } from './lib/storage';
import { whenBooksChanged } from './lib/library';
import { newDraft, type Draft, type StepId } from './lib/creation';
import { CharacterList } from './ui/CharacterList';
import { Wizard } from './ui/create/Wizard';
import { Icon } from './ui/icons';
import { Library } from './ui/library/Library';
import { Settings } from './ui/Settings';
import { mendStills, warmPortraits } from './ui/Portrait';
import { Sheet } from './ui/Sheet';
import { APP_VERSION } from './version';
import { InkFilters } from './ui/Pages';
import { Splash } from './ui/Splash';
import { Moved, onOldAddress } from './ui/Moved';
import { InstallNote } from './ui/InstallNote';
import { UpdateButton } from './ui/update';
import { WhatsNew } from './ui/WhatsNew';
import { CloudQuestions, CloudSeal } from './ui/cloud/CloudBits';
import { useCloud } from './ui/cloud/useCloud';

type Route = 'characters' | 'sheet' | 'settings' | 'create' | 'library';
const ROUTES: Route[] = ['characters', 'sheet', 'settings', 'create', 'library'];
const PREFS = 'palimpsest.prefs.v1';
const DRAFT = 'palimpsest.draft.v1';

interface SavedDraft { draft: Draft; step: StepId }
function readDraft(): SavedDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT);
    return raw ? { ...JSON.parse(raw), draft: { ...newDraft(), ...JSON.parse(raw).draft } } : null;
  } catch {
    return null;
  }
}

function readRoute(): Route {
  const h = location.hash.replace(/^#\/?/, '');
  return (ROUTES as string[]).includes(h) ? (h as Route) : 'characters';
}

function readPrefs(): { openId: string | null } {
  try {
    return { openId: null, ...JSON.parse(localStorage.getItem(PREFS) ?? '{}') };
  } catch {
    return { openId: null };
  }
}

export function App() {
  const [characters, setCharacters] = useState<Character[]>(loadCharacters);
  const [route, setRoute] = useState<Route>(readRoute);
  const [prefs, setPrefs] = useState(readPrefs);
  const [wizard, setWizard] = useState<SavedDraft | null>(readDraft);

  const [splashGone, setSplashGone] = useState(false);
  const [moved, setMoved] = useState(onOldAddress);
  const opened = useCallback(() => setSplashGone(true), []);

  useEffect(() => {
    try {
      if (wizard) localStorage.setItem(DRAFT, JSON.stringify(wizard)); else localStorage.removeItem(DRAFT);
    } catch { /* preview may block storage */ }
  }, [wizard]);

  useEffect(() => {
    const on = () => setRoute(readRoute());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* preview may block storage */ }
  }, [prefs]);

  const go = (r: Route) => {
    if (location.hash !== `#${r}`) location.hash = r;
    setRoute(r);
  };
  // The latest list, also for things that finish later (Google Drive, mended pictures).
  const latest = useRef(characters);
  const commit = useCallback((list: Character[]) => {
    latest.current = list;
    setCharacters(list);
    saveCharacters(list);
  }, []);
  const cloud = useCloud(latest, commit);
  useEffect(() => onSavedElsewhere(() => { latest.current = loadCharacters(); setCharacters(latest.current); }), []);

  // A book that was replaced or switched on: its feats on the characters get what the new one says.
  useEffect(() => {
    whenBooksChanged(() => {
      const next = latest.current.map((c) => { const t = tidyCharacter(c); return JSON.stringify(t) === JSON.stringify(c) ? c : t; });
      if (next.some((c, i) => c !== latest.current[i])) commit(next);
    });
    return () => whenBooksChanged(null);
  }, [commit]);

  /** Save a list made from the characters on screen, keeping what came in from Google Drive meanwhile. */
  const save = (list: Character[]) => {
    const seen = new Map(characters.map((c) => [c.id, c]));
    const now = new Map(latest.current.map((c) => [c.id, c]));
    const ids = new Set(list.map((c) => c.id));
    commit([
      ...list.flatMap((c) => (seen.get(c.id) === c ? now.get(c.id) ?? [] : c)),
      ...latest.current.filter((c) => !seen.has(c.id) && !ids.has(c.id)),
    ]);
    for (const id of seen.keys()) if (!ids.has(id)) cloud.deleted(id);
  };
  const open = (id: string) => {
    // Work on the latest list: a character just made (creator or blank sheet) is saved right before this runs.
    commit(latest.current.map((x) => (x.id === id ? { ...x, openedAt: Date.now() } : x)));
    setPrefs((p) => ({ ...p, openId: id }));
    go('sheet');
  };

  const startCreate = () => {
    if (!wizard) setWizard({ draft: newDraft(), step: 'basics' });
    go('create');
  };
  const blankSheet = (c: Character) => {
    save([...characters, c]);
    open(c.id);
  };

  const current = characters.find((c) => c.id === prefs.openId);
  const shown: Route = (route === 'sheet' && !current) || (route === 'create' && !wizard) ? 'characters' : route;
  useEffect(() => {
    if (shown !== 'characters') return;
    warmPortraits(characters);
    void mendStills(characters, (id, fix) => commit(latest.current.map((x) => (x.id === id && x.portrait ? { ...x, portrait: fix(x.portrait) } : x))));
  }, [shown, characters, commit]);

  return (
    <main className="app">
      <InkFilters />
      <Splash onGone={opened} />
      {shown !== 'sheet' && shown !== 'create' && shown !== 'library' && (
        <header className="topbar">
          {shown === 'characters' && <CloudSeal cloud={cloud} />}
          {shown === 'settings' && <button type="button" className="back" onClick={() => go('characters')}>‹ Characters</button>}
          <h1>{shown === 'settings' ? 'Settings' : 'Palimpsest'} <small>v{APP_VERSION}</small></h1>
          {shown !== 'settings' && <button type="button" className="icon-btn" onClick={() => go('settings')} aria-label="Settings"><Icon name="gear" /></button>}
        </header>
      )}
      <UpdateButton shown={shown === 'characters' || shown === 'settings'} />
      <WhatsNew shown={splashGone && !moved && (shown === 'characters' || shown === 'settings')} />
      {!storageAvailable && shown === 'characters' && (
        <p className="warn banner">This preview can’t save, so changes are lost when the page closes. To keep them, export a backup under Settings › Backup.</p>
      )}
      {shown === 'characters' && (
        <CharacterList characters={characters} onOpen={open} onSave={save} onCreate={startCreate} onBlank={blankSheet} draftName={wizard ? wizard.draft.name || 'Unnamed' : null} />
      )}
      {shown === 'characters' && <InstallNote />}
      {shown === 'create' && wizard && (
        <Wizard
          draft={wizard.draft}
          step={wizard.step}
          onChange={(draft, step) => setWizard({ draft, step })}
          onCancel={() => go('characters')}
          onDiscard={() => { setWizard(null); go('characters'); }}
          onCreate={(c) => { setWizard(null); blankSheet(c); }}
        />
      )}
      {shown === 'settings' && <Settings characters={characters} onSave={save} cloud={cloud} onLibrary={() => go('library')} />}
      {moved && splashGone && (shown === 'characters' || shown === 'settings') && <Moved cloud={cloud} characters={characters} draft={!!wizard} onClose={() => setMoved(false)} />}
      {(shown === 'characters' || shown === 'settings') && <CloudQuestions cloud={moved ? { ...cloud, ask: [] } : cloud} characters={characters} />}
      {shown === 'library' && <Library onBack={() => go('settings')} />}
      {shown === 'sheet' && current && (
        <Sheet
          key={current.id}
          c={current}
          onBack={() => go('characters')}
          onChange={(next) => commit(latest.current.map((x) => (x.id === next.id ? { ...next, updatedAt: Date.now() } : x)))}
        />
      )}
    </main>
  );
}
