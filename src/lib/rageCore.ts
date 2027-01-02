// What a rage does to the numbers, apart from the rest of rage.ts because rules.ts needs it. Pure logic, no React.
import { attackAbility } from './rules';
import type { Attack, Character, Feature } from './types';

export const named = (c: Character, name: string): Feature | undefined => (c.features ?? []).find((f) => f.name.replace(/ \(.*\)$/, '').toLowerCase() === name);
export const rules = (c: Character, f?: Feature) => f?.edition ?? c.edition;
export const level = (c: Character): number => c.classes.find((k) => k.classId === 'barbarian' || /^barbarian$/i.test(k.name.trim()))?.level ?? 0;

/** The Rage feature of a barbarian, if the character has it. */
export const rageFeature = (c: Character): Feature | null => (level(c) ? named(c, 'rage') ?? null : null);
export const isRaging = (c: Character): boolean => !!c.rage;
/** Extra damage: +2, +3 from barbarian level 9, +4 from 16 (the same in both editions). */
export const rageBonus = (c: Character): number => (level(c) >= 16 ? 4 : level(c) >= 9 ? 3 : 2);
export const inHeavy = (c: Character): boolean => c.items.some((i) => i.equipped && i.armor?.category === 'Heavy');
/** Under the 2014 rules you can rage in heavy armor, but it gives you nothing. */
export const rageHelps = (c: Character): boolean => isRaging(c) && !inHeavy(c);

/** Zealot, Rage beyond Death: while this rage lasts, 0 hit points neither knocks you out nor kills you. */
export const beyondDeath = (c: Partial<Pick<Character, 'rage' | 'features'>>): boolean =>
  !!c.rage && !c.rage.saving && (c.features ?? []).some((f) => /^rage beyond death$/i.test(f.name));

/** Bonuses a feature only gives while raging (from books) go on and off with the rage. */
export const switchOn = (features: Feature[], on: boolean): Feature[] =>
  features.map((f) => (/\brag(e|ing)\b/i.test(f.when ?? '') && f.modifiers?.length && !!f.on !== on ? { ...f, on } : f));

/** The rage is over. A 2014 frenzy leaves a level of exhaustion. */
export function endRage(c: Character): Character {
  if (!c.rage) return c;
  const { rage, ...rest } = c;
  return { ...rest, features: switchOn(c.features, false), exhaustion: rage.frenzy ? Math.min(6, c.exhaustion + 1) : c.exhaustion };
}

export const weaponOf = (c: Character, a: Attack) => (a.itemId ? c.items.find((i) => i.id === a.itemId)?.weapon : undefined);
/** Rage damage counts for Strength attacks: melee ones in 2014, any weapon or Unarmed Strike in 2024. */
export function rageDamage(c: Character, a: Attack): number {
  if (!rageHelps(c) || attackAbility(c, a) !== 'str') return 0;
  return c.edition === '2014' && weaponOf(c, a)?.ranged ? 0 : rageBonus(c);
}
