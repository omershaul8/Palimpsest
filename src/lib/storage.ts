import { normalizeCharacter } from './character';
import { repairLevels } from './levelup';
import type { Character } from './types';

const KEY = 'palimpsest.characters.v1';

/** localStorage when the page may use it (it can be blocked inside previews); otherwise memory only. */
function getStore(): Storage | null {
  try {
    const s = globalThis.localStorage;
    if (!s) return null;
    s.setItem(`${KEY}.probe`, '1');
    s.removeItem(`${KEY}.probe`);
    return s;
  } catch {
    return null;
  }
}

const store = getStore();
let memory: Character[] = [];

export const storageAvailable = store !== null;

export function loadCharacters(): Character[] {
  if (!store) return memory;
  try {
    return storedCharacters().map(tidyCharacter);
  } catch {
    return [];
  }
}

/** Bring a stored sheet from any version of the app up to date. */
export const tidyCharacter = (raw: unknown): Character => repairLevels(normalizeCharacter(raw));

/** The characters exactly as they are stored. */
export function storedCharacters(): unknown[] {
  try {
    const list = JSON.parse(store?.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Another tab or the installed app saved characters: call back, so this page never saves an older list over them. */
export function onSavedElsewhere(fn: () => void): () => void {
  const on = (e: StorageEvent) => { if (e.key === KEY && e.newValue) fn(); };
  window.addEventListener('storage', on);
  return () => window.removeEventListener('storage', on);
}

/** Everything saved about characters as raw text (also the creator's draft), or null when there is nothing to read. */
export function savedText(): string | null {
  try {
    const raw = store?.getItem(KEY);
    return raw ? raw + (store?.getItem('palimpsest.draft.v1') ?? '') : null;
  } catch {
    return null;
  }
}

export function saveCharacters(list: Character[]): void {
  memory = list;
  if (!store) return;
  try {
    store.setItem(KEY, JSON.stringify(list));
  } catch {
    /* quota or blocked: keep the in-memory copy */
  }
}
