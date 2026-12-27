import { baseName } from './featureUses';
import { abilityMod, profBonus } from './rules';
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

/** An effect a rogue buys with Sneak Attack dice (2024). */
export interface Strike { id: string; name: string; cost: number; text: string }

const save = (c: Character, ability: string) => `${ability} save, DC ${8 + abilityMod(c, 'dex') + profBonus(c)}`;

/** The effects of the free rules, by the feature that gives them. */
const STRIKES: Record<string, [name: string, cost: number, text: (c: Character) => string][]> = {
  'cunning strike': [
    ['Poison', 1, (c) => `The target makes a ${save(c, 'CON')}, or is Poisoned for 1 minute. It repeats the save at the end of each of its turns.${c.items.some((i) => /poisoner.s kit/i.test(i.name)) ? '' : " You need a Poisoner's Kit on you."}`],
    ['Trip', 1, (c) => `If the target is Large or smaller, it makes a ${save(c, 'DEX')}, or falls Prone.`],
    ['Withdraw', 1, () => 'Move up to half your Speed right away, without provoking Opportunity Attacks.'],
  ],
  'supreme sneak': [
    ['Stealth Attack', 1, () => "If you're hidden and Invisible from the Hide action, you stay so if you end the turn behind Three-Quarters or Total Cover."],
  ],
  'devious strikes': [
    ['Daze', 2, (c) => `The target makes a ${save(c, 'CON')}, or on its next turn it can only do one of these: move, take an action, or take a Bonus Action.`],
    ['Obscure', 3, (c) => `The target makes a ${save(c, 'DEX')}, or is Blinded until the end of its next turn.`],
    ['Knock Out', 6, (c) => `The target makes a ${save(c, 'CON')}, or is Unconscious for 1 minute or until it takes damage. It repeats the save at the end of each of its turns.`],
  ],
};

/** The Cunning Strike effects of a character. Those of a book's subclass are read from its text: "Name (Cost: 1d6). What it does." */
export function strikesOf(c: Character): Strike[] {
  const names = c.features.map((f) => baseName(f.name).toLowerCase());
  if (!names.includes('cunning strike')) return [];
  const out: Strike[] = [];
  const add = (s: Strike) => { if (!out.some((x) => x.id === s.id)) out.push(s); };
  for (const [feature, list] of Object.entries(STRIKES)) {
    if (names.includes(feature)) for (const [name, cost, text] of list) add({ id: name.toLowerCase(), name, cost, text: text(c) });
  }
  for (const f of c.features) {
    for (const m of f.description.matchAll(/([A-Z][\w'’ ]*?) \(Cost: ?(\d+)d6\)\.?[ \t]*(.*)/g)) {
      add({ id: m[1].toLowerCase(), name: m[1], cost: Number(m[2]), text: /saving throw/i.test(m[3]) ? `${m[3]} (DC ${8 + abilityMod(c, 'dex') + profBonus(c)})` : m[3] });
    }
  }
  return out;
}

/** How many effects one Sneak Attack can have. */
export const strikeMax = (c: Character): number => (c.features.some((f) => baseName(f.name).toLowerCase() === 'improved cunning strike') ? 2 : 1);

/** Tap an effect: takes it, or lets it go. When there's no room or no dice for one more, the earliest pick makes way. */
export function toggleStrike(c: Character, sneak: string, picked: Strike[], s: Strike): Strike[] {
  if (picked.some((x) => x.id === s.id)) return picked.filter((x) => x.id !== s.id);
  const next = [...picked, s];
  while (next.length > 1 && (next.length > strikeMax(c) || costOf(next) > parseInt(sneak, 10))) next.shift();
  return costOf(next) > parseInt(sneak, 10) ? picked : next;
}

const costOf = (list: Strike[]): number => list.reduce((n, s) => n + s.cost, 0);

/** The dice left after paying for the effects: "3d6" with Trip is "2d6"; "0" when all of them are given up. */
export function sneakLeft(sneak: string, picked: Strike[]): string {
  const left = parseInt(sneak, 10) - costOf(picked);
  return left > 0 ? `${left}d6` : '0';
}
