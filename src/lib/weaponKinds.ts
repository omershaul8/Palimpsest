// Which ordinary weapon a magic weapon from a book is: a Dagger +1 is a dagger, for training and for Weapon Mastery.
import { weaponKey } from './rules';
import type { Srd, SrdWeapon } from './srd';

const PLUS = /\+\s*\d/;

/** Whether a weapon in a book is magic, going by its bonus, rarity, attunement or a "+1" in its name. */
export const isMagicWeapon = (r: { name: string; magicBonus?: number; rarity?: string; attunement?: unknown }): boolean =>
  !!r.magicBonus || (!!r.rarity && r.rarity !== 'mundane') || !!r.attunement || PLUS.test(r.name);

const words = (s: string) => weaponKey(s).split('-').filter(Boolean);
const stats = (w: SrdWeapon) => [w.category, w.ranged, w.damage, w.damageType, w.versatile, [...w.properties].sort().join(), w.mastery].join('|').toLowerCase();

/** The ordinary weapon behind a magic one: by its name ("Dagger +1", "Dagger of Venom"), else by its stats when only one weapon has them. */
export function ordinaryWeapon(magic: SrdWeapon, ordinary: SrdWeapon[]): SrdWeapon | undefined {
  const name = words(magic.name);
  const named = ordinary.filter((w) => words(w.name).every((x) => name.includes(x))).sort((a, b) => words(b.name).length - words(a.name).length);
  if (named.length) return named[0];
  const alike = ordinary.filter((w) => stats(w) === stats(magic));
  return alike.length === 1 ? alike[0] : undefined;
}

/** The kinds of weapon with a mastery property, each once. A magic weapon goes with its ordinary weapon and isn't a kind of its own. */
export function masteryKinds(srd: Srd): SrdWeapon[] {
  const seen = new Set<string>();
  return srd.weapons.filter((w) => {
    const key = weaponKey(w.name);
    if (!w.mastery || w.base || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
