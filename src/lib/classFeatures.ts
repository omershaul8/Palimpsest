// Class features of the free rules that change scores or rolls by themselves, as bonuses like those of items. Pure logic, no React.
import { STOPS } from './stops';
import type { Character, ItemModifier } from './types';

const stopped = (c: Character, ...more: string[]): boolean => (c.conditions ?? []).some((k) => STOPS.includes(k) || more.includes(k));
const both = (max: number, ...targets: string[]): ItemModifier[] => targets.map((a) => ({ target: `score:${a}`, amount: 4, max }));
const adv = (to: string, when?: string): ItemModifier => ({ target: `adv:${to}`, amount: 0, ...(when ? { when } : {}) });

/** By name and by what the text says: a book can have something else under the same name. Scores only on created characters; typed ones have the raise in already. */
const KNOWN: { name: string; says: RegExp; scores?: boolean; gives: (c: Character, old: boolean) => ItemModifier[] }[] = [
  { name: 'Primal Champion', says: /increase by 4/i, scores: true, gives: (_c, old) => both(old ? 24 : 25, 'str', 'con') },
  { name: 'Body and Mind', says: /increase by 4/i, scores: true, gives: () => both(25, 'dex', 'wis') },
  { name: 'Danger Sense', says: /advantage on dexterity saving throws/i, gives: (c, old) => (stopped(c, ...(old ? ['Blinded', 'Deafened'] : [])) ? [] : [adv('save:dex', old ? 'against what you can see' : undefined)]) },
  { name: 'Feral Instinct', says: /advantage on initiative/i, gives: () => [adv('initiative')] },
];

/** What these features add, once each, and not when the feature brings its own bonuses. */
export function classFeatures(c: Character): { name: string; modifiers: ItemModifier[] }[] {
  return KNOWN.flatMap((k) => {
    const f = (c.features ?? []).find((x) => x.name === k.name && k.says.test(x.description ?? ''));
    return f && !f.modifiers?.length && (!k.scores || c.locked) ? [{ name: k.name, modifiers: k.gives(c, (f.edition ?? c.edition) === '2014') }] : [];
  });
}
