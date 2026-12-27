import { baseName } from './featureUses';
import type { Character } from './types';

/** Rogue level of a character with the Sneak Attack feature, else 0. */
function sneakLevel(c: Character): number {
  if (!c.features.some((f) => baseName(f.name).toLowerCase() === 'sneak attack')) return 0;
  return c.classes.find((k) => k.classId === 'rogue' || /\brogue\b/i.test(k.name))?.level ?? 0;
}

/** Sneak Attack's dice: 1d6, and one more at every odd rogue level. Null without the feature. */
export function sneakDice(c: Character): string | null {
  const level = sneakLevel(c);
  return level ? `${Math.ceil(level / 2)}d6` : null;
}

/** The Sneak Attack dice this roll could add: an attack with a finesse or ranged weapon. Null when it can't. */
export function sneakFor(c: Character, r: { kind: string; attackId?: string; spell?: boolean; who?: unknown }): string | null {
  if ((r.kind !== 'attack' && r.kind !== 'damage') || r.spell || r.who) return null;
  const a = c.attacks.find((x) => x.id === r.attackId);
  if (!a) return null;
  const weapon = c.items.find((i) => i.id === a.itemId)?.weapon;
  // An attack added by hand may not say what it is; then the player decides.
  const fits = weapon ? weapon.ranged || weapon.properties.includes('Finesse') : !a.properties.trim() || /finesse|ammunition/i.test(a.properties);
  return fits ? sneakDice(c) : null;
}
