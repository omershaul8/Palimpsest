// What the character holds in each hand, and the extra attack a second Light weapon gives. Pure logic, no React.
import { abilityMod, attackDamage, attackToHit } from './rules';
import type { Attack, Character, Item } from './types';

const twoHanded = (i: Item): boolean => !!i.weapon?.properties.includes('Two-Handed');
const oneHanded = (i: Item): boolean => !!i.weapon && !twoHanded(i);
const isShield = (i: Item): boolean => i.armor?.category === 'Shield';
const hasFeature = (c: Character, name: RegExp): boolean => c.features.some((f) => name.test(f.name));

const DUAL_WIELDING = /(^|: )dual[- ]wielding$/i;

/** Light in the way the extra attack needs: 2014 also asks for a melee weapon. */
const light = (c: Character, i: Item): boolean => !!i.weapon?.properties.includes('Light') && (c.edition === '2024' || !i.weapon.ranged);

/**
 * Why these two weapons give an extra attack: both are Light, or the Dual Wielder feat allows it. Null when they don't.
 * Two of the same item need a stack of at least two.
 */
export function pairKind(c: Character, main: Item, off: Item): 'light' | 'feat' | null {
  if (!oneHanded(main) || !oneHanded(off) || (main.id === off.id && main.qty < 2)) return null;
  if (light(c, main) && light(c, off)) return 'light';
  const feat = c.features.find((f) => /^dual wielder\b/i.test(f.name));
  if (!feat || off.weapon!.ranged) return null;
  return ((feat.edition ?? c.edition) === '2024' ? light(c, main) : !main.weapon!.ranged) ? 'feat' : null;
}

const carried = (c: Character): Item[] => c.items.filter((i) => i.weapon && i.qty > 0 && c.attacks.some((a) => a.itemId === i.id));

/** Weapons in the bag that aren't equipped, so Combat leaves their attacks out. Attacks added by hand always show. */
export const notEquipped = (c: Character): Item[] => carried(c).filter((i) => !i.equipped);

function firstPair(c: Character, all: Item[]): [Item, Item] | null {
  // Two different weapons before a stack of the same one.
  for (const same of [false, true]) for (const a of all) for (const b of all) if ((a.id === b.id) === same && pairKind(c, a, b)) return [a, b];
  return null;
}

/** Whether the bag has two weapons that can be used together, so the hands are worth showing. */
export const canPair = (c: Character): boolean => !!firstPair(c, carried(c));

export interface Held { main: Item | null; off: Item | null; /** The off hand carries the equipped shield. */ shield: Item | null; /** The main weapon takes both hands. */ both: boolean }

/**
 * What each hand holds. Only equipped weapons can be in a hand, so the Bag's tick boxes and the hands always agree.
 * Until the player picks, the first two equipped weapons that go together; a weapon ticked in the Bag fills an empty hand.
 */
export function held(c: Character): Held {
  const all = carried(c).filter((i) => i.equipped);
  const shield = c.items.find((i) => i.equipped && isShield(i)) ?? null;
  const pair = c.hands || shield ? null : firstPair(c, all);
  let main = all.find((i) => i.id === c.hands?.main) ?? pair?.[0] ?? null;
  let off = all.find((i) => i.id === c.hands?.off) ?? pair?.[1] ?? null;
  main ??= all.find((i) => i.id !== off?.id) ?? null;
  const both = !!main && twoHanded(main);
  if (both || shield) return { main, off: null, shield: both ? null : shield, both };
  // One dagger can't be in both hands, for example after the other one was thrown away.
  if (off && off.id === main?.id && off.qty < 2) off = null;
  off ??= all.find((i) => oneHanded(i) && i.id !== main?.id) ?? null;
  return { main, off, shield: null, both };
}

/** Weapons for the main hand. */
export const mainChoices = (c: Character): Item[] => carried(c);
/** Weapons and shields for the off hand; the main weapon only when there are two of it. */
export const offChoices = (c: Character): Item[] => {
  const { main } = held(c);
  return [...carried(c).filter((i) => oneHanded(i) && (i.id !== main?.id || i.qty > 1)), ...c.items.filter(isShield)];
};

/** Weapons and shields are equipped when they are in a hand, and put away when they aren't. Other items stay as they are. */
const equip = (c: Character, ids: (string | null | undefined)[]): Item[] =>
  c.items.map((i) => { const on = i.weapon || isShield(i) ? ids.includes(i.id) : i.equipped; return on === i.equipped ? i : { ...i, equipped: on, ...(on ? { inside: undefined } : {}) }; });

/** Take a weapon in the main hand. The off-hand weapon changes places with it; a two-handed one needs both hands. */
export function holdMain(c: Character, id: string): Character {
  const now = held(c);
  const next = c.items.find((i) => i.id === id);
  if (!next) return c;
  const both = twoHanded(next);
  const swap = now.off?.id === id && next.qty < 2;
  const off = both ? null : swap ? now.main?.id ?? null : now.off?.id ?? null;
  return { ...c, hands: { main: id, off }, items: equip(c, [id, off, both ? null : now.shield?.id]) };
}

/** Take a weapon or shield in the off hand, or nothing. Holding something else puts the shield away. */
export function holdOff(c: Character, id: string | null): Character {
  const now = held(c);
  const next = c.items.find((i) => i.id === id);
  // A hand on a two-handed weapon has to let go of it first.
  const main = now.both && next ? carried(c).find((i) => oneHanded(i) && i.id !== id)?.id ?? null : now.main?.id ?? null;
  if (next && isShield(next)) return { ...c, hands: { main, off: null }, items: equip(c, [main, next.id]) };
  return { ...c, hands: { main, off: next?.id ?? null }, items: equip(c, [main, next?.id]) };
}

/**
 * Equip a weapon or shield from the Bag, for a character whose hands were chosen: it goes in a free hand, or changes
 * places with what is there. Null when it isn't something to hold, or the hands were never chosen.
 */
export function takeUp(ticked: Character, id: string): Character | null {
  // Look at the hands as they were before this tick.
  const c = { ...ticked, items: ticked.items.map((i) => (i.id === id ? { ...i, equipped: false } : i)) };
  const it = c.items.find((i) => i.id === id);
  if (!c.hands || !it || !canPair(c)) return null;
  if (isShield(it)) return holdOff(c, id);
  if (!carried(c).includes(it)) return null;
  const now = held(c);
  return twoHanded(it) || !now.main || now.both || now.shield ? holdMain(c, id) : holdOff(c, id);
}

export interface ExtraAttack {
  attack: Attack;
  toHit: number;
  damage: string;
  /** Part of the Attack action (Nick) instead of a bonus action. */
  nick: boolean;
  /** What makes it part of that action. */
  nickBy: string;
  /** The main weapon has Nick and this one doesn't, so changing hands would save the bonus action. */
  swap: boolean;
  /** The ability modifier: left out of the damage, or kept thanks to the fighting style. 0 when it makes no difference. */
  mod: number;
  style: boolean;
}

/** The extra attack with the off-hand weapon, or null when these hands don't give one. */
export function extraAttack(c: Character): ExtraAttack | null {
  const { main, off } = held(c);
  const kind = main && off ? pairKind(c, main, off) : null;
  const attack = kind ? c.attacks.find((a) => a.itemId === off!.id) : undefined;
  if (!attack) return null;
  // A fighting style from some books: the off-hand attack belongs to the Attack action, with its full damage.
  const dual = hasFeature(c, DUAL_WIELDING);
  const style = hasFeature(c, /two[- ]weapon fighting/i) || dual;
  const hasNick = (i: Item) => c.edition === '2024' && c.attacks.some((a) => a.itemId === i.id && a.mastery === 'Nick');
  const nick = dual || (kind === 'light' && hasNick(off!));
  return {
    attack, toHit: attackToHit(c, attack.id), damage: attackDamage(c, attack.id, { extra: !style }), nick, nickBy: dual ? 'Dual Wielding' : 'Nick',
    swap: !nick && kind === 'light' && hasNick(main!), mod: Math.max(0, abilityMod(c, attack.ability)), style,
  };
}

/** Why the two weapons in hand give no extra attack; empty when they do or when a hand is free. */
export function noExtraWhy(c: Character): string {
  const { main, off, shield } = held(c);
  if (!main && !off && !shield) return 'Choose the weapons you hold to see the extra attack.';
  if (!main || !off || pairKind(c, main, off)) return '';
  const odd = [main, off].filter((i) => !light(c, i));
  const one = odd.map((i) => i.name).join(' and ');
  return `No extra attack: ${one} ${odd.length > 1 ? 'aren’t' : 'isn’t'} ${c.edition === '2024' ? 'Light' : `${odd.length > 1 ? '' : 'a '}Light melee weapon${odd.length > 1 ? 's' : ''}`}.`;
}
