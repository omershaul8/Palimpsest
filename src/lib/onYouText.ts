// What a spell does while it is on you, in words. Apart from onYou.ts, which rules.ts needs, because the words for bonuses are in items.ts.
import { modText } from './items';
import { listed, ownMods } from './onYou';
import type { Character, Edition } from './types';

export function effectText(c: Character, name: string, pick: string[] = [], edition: Edition = c.edition): string {
  const own = ownMods(c, name);
  if (own) return own.map(modText).join(', ');
  const e = listed(name, edition);
  return !e ? '' : typeof e.text === 'string' ? e.text : e.text(pick, edition);
}
