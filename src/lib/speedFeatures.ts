// What changes speed besides plain bonuses: class features of the free rules, and armor that is too heavy. Pure logic, no React.
import { familyOf } from './families';
import type { Character, Item, ItemModifier } from './types';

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

const plainId = (id: string | undefined): string => (id ?? '').replace(/^20\d\d:/, '');
/** The Strength an armor asks for (0 = none). Mithral and the like from books often keep the number and only say in words that it doesn't count. */
export function strengthNeeded(item: Item): number {
  const a = item.armor;
  if (!a || a.category === 'Shield') return 0;
  if (/no strength requirement|strength requirement,[^.]*(?:doesn[’']t|does not|lacks)/i.test(item.description ?? '')) return 0;
  // Items from early versions of the app don't have the number.
  return a.strMin ?? { 'chain-mail': 13, 'splint-armor': 15, 'plate-armor': 15 }[plainId(item.baseId ?? item.srdId)] ?? 0;
}

const FREE = /speed (?:isn[’']t|is not) reduced (?:by|if)[^.]*heavy armor|strength requirement, the arcane armor lacks/i;
/** Who can wear heavy armor at full speed: 2014 dwarves, Boots of Striding and Springing, and features and items that say so. */
function wearsFreely(c: Character): boolean {
  if (c.edition === '2014' && familyOf(c.species, [{ id: 'dwarf', name: 'Dwarf' }])) return true;
  return (c.features ?? []).some((f) => FREE.test(f.description))
    || c.items.some((i) => i.equipped && (!i.requiresAttunement || i.attuned) && (plainId(i.srdId) === 'boots-of-striding-and-springing' || FREE.test(i.description ?? '')));
}

/** The worn armor whose Strength the character doesn't have: 10 feet slower, in both editions. */
export function tooHeavy(c: Character, strength: number): { name: string; needs: number } | null {
  const armor = c.items.find((i) => i.equipped && strengthNeeded(i) > strength);
  return armor && !wearsFreely(c) ? { name: armor.name, needs: strengthNeeded(armor) } : null;
}
