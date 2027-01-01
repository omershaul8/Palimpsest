// Class features of the free rules that change speed. Pure logic, no React.
import type { Character, ItemModifier } from './types';

/** Unarmored Movement by monk level (the same in both editions). */
const monkSpeed = (level: number): number => (level >= 18 ? 30 : level >= 14 ? 25 : level >= 10 ? 20 : level >= 6 ? 15 : 10);
const asFast = (way: string): ItemModifier => ({ target: `speed:${way}`, amount: 1, by: 'speed', set: true });

/** By name and by what the text says: a book can have something else under the same name. */
const KNOWN: { name: string; says: RegExp; gives: (c: Character) => ItemModifier[] }[] = [
  { name: 'Fast Movement', says: /wearing heavy armor/i, gives: () => [{ target: 'speed', amount: 10, if: 'no-heavy' }] },
  { name: 'Unarmored Movement', says: /wearing armor or wielding a shield/i, gives: (c) => [{ target: 'speed', amount: monkSpeed(c.classes.find((k) => /^monk$/i.test(k.name.trim()))?.level ?? 0), if: 'unarmored' }] },
  { name: 'Roving', says: /wearing heavy armor/i, gives: () => [{ target: 'speed', amount: 10, if: 'no-heavy' }, asFast('climb'), asFast('swim')] },
  { name: 'Second-Story Work', says: /climb speed equal to your speed/i, gives: () => [asFast('climb')] },
];

/** What these features add, as bonuses. Once each (the 2014 monk has Unarmored Movement twice), and not when the feature brings its own. */
export function speedFeatures(c: Character): { name: string; modifiers: ItemModifier[] }[] {
  return KNOWN.flatMap((k) => {
    const f = (c.features ?? []).find((x) => x.name === k.name && k.says.test(x.description));
    return f && !f.modifiers?.some((m) => m.target.startsWith('speed')) ? [{ name: k.name, modifiers: k.gives(c) }] : [];
  });
}
