// What the free rules' feats and fighting styles do in play: bonuses to attacks and damage, choices on the roll card, and
// the epic boons. The bonuses to numbers are added in rules.ts, so every page shows the same ones. Pure logic, no React.
import { spellIs } from './spellVersion';
import { held } from './hands';
import { abilityMod, abilityScore, profBonus, signed } from './rules';
import type { DiceRoll, Rng } from './dice';
import type { RollContext, RollOption } from './situations';
import type { Ability, Attack, Character, Feature, Item } from './types';

/** "Fighting Style: Archery" and "Boon of Fate (2)" without what the sheet adds to the name. */
const bare = (name: string): string => name.replace(/^(?:additional )?fighting style:\s*/i, '').replace(/\s*\(\d+\)$/, '').trim().toLowerCase();

/** The feat or fighting style with this name, wherever it came from. */
export const featNamed = (c: Character, name: string): Feature | undefined => c.features?.find((f) => bare(f.name) === name);
/** The rules a feat goes by: its own edition's, when it is from the other one. */
const is2024 = (c: Character, name: string): boolean => (featNamed(c, name)?.edition ?? c.edition) === '2024';
/** The same, unless it already brings bonuses of its own to this number (a book's version, or one the player wrote). */
const without = (c: Character, name: string, target: string): boolean => {
  const f = featNamed(c, name);
  return !!f && !f.modifiers?.some((m) => m.target === target);
};

// ---------- fighting styles ----------

const weaponOf = (c: Character, a: Attack): Item | undefined => (a.itemId ? c.items.find((i) => i.id === a.itemId && i.weapon) : undefined);
const isUnarmed = (a: Attack): boolean => /\bunarmed\b|\bfists?\b|\bkick\b/i.test(a.name);

/** Archery: +2 to hit with ranged weapons (a thrown dagger isn't one). */
export function archery(c: Character, a: Attack): number {
  if (!without(c, 'archery', 'attack')) return 0;
  const w = weaponOf(c, a)?.weapon;
  return (w ? w.ranged : /ammunition/i.test(a.properties)) ? 2 : 0;
}

/** Dueling: +2 damage with a melee weapon in one hand and no other weapon. A shield is fine. */
export function dueling(c: Character, a: Attack, twoHands = false): number {
  const item = weaponOf(c, a);
  if (!item || twoHands || !without(c, 'dueling', 'damage') || item.weapon!.ranged || item.weapon!.properties.includes('Two-Handed')) return 0;
  const h = held(c);
  // Attacking with this one means letting go of a two-handed weapon first.
  return h.both || (h.main?.id === item.id && !h.off) ? 2 : 0;
}

const GWF = 'great weapon fighting';
/** Great Weapon Fighting counts for this attack: a melee weapon held in two hands. */
export function greatWeapon(c: Character, a: Attack | undefined, twoHands = false): boolean {
  if (!a || !featNamed(c, 'great weapon fighting')) return false;
  const w = weaponOf(c, a)?.weapon;
  if (!w) return /two-handed/i.test(a.properties) && !/ammunition/i.test(a.properties);
  return !w.ranged && (w.properties.includes('Two-Handed') || (twoHands && !!w.versatile));
}

/** 2024: a 1 or 2 on a damage die counts as 3. 2014: it is rolled again, once. `was` keeps what the die showed first. */
export function greatWeaponDice(c: Character, roll: DiceRoll, rng: Rng = Math.random): DiceRoll {
  const dice = roll.dice.map((d) => (d.value > 2 || d.sign < 0 ? d : { ...d, was: d.value, value: is2024(c, GWF) ? 3 : 1 + Math.floor(rng() * d.sides) }));
  return { ...roll, dice, total: roll.total + dice.reduce((n, d, i) => n + d.value - roll.dice[i].value, 0) };
}

/** What Great Weapon Fighting did to a roll, in words. */
export const greatWeaponLine = (c: Character, roll: DiceRoll | null): string => {
  const low = roll?.dice.filter((d) => d.was) ?? [];
  if (!low.length) return '';
  return `Great Weapon Fighting: ${low.map((d) => (is2024(c, GWF) ? `a ${d.was} counts as 3` : `a ${d.was} rolled again, now ${d.value}`)).join(', ')}.`;
};

// ---------- on the roll card ----------

type Rolled = RollContext & { who?: unknown; reaction?: boolean; damageType?: string; label?: string };

/** Lines and tick boxes feats add to a roll. */
export function featSituations(c: Character, x: Rolled): { notes: { text: string; effect: 'good' }[]; options: RollOption[] } {
  const notes: { text: string; effect: 'good' }[] = [];
  const options: RollOption[] = [];
  const say = (text: string) => notes.push({ text, effect: 'good' });
  const attack = x.attackId ? c.attacks.find((a) => a.id === x.attackId) : undefined;
  if (x.kind === 'initiative' && featNamed(c, 'alert') && is2024(c, 'alert')) say('Alert: you can swap your result with a willing ally’s.');
  if (x.kind === 'attack') {
    if (featNamed(c, 'grappler')) {
      options.push({ id: 'grappler', source: 'Grappler', label: 'Advantage against a creature you grapple', effect: 'adv', on: false });
      if (is2024(c, 'grappler') && !x.reaction && (attack ? isUnarmed(attack) : /^unarmed strike/i.test(x.label ?? ''))) say('Grappler: once a turn, a hit can both damage and grapple.');
    }
    const boon = featNamed(c, 'boon of irresistible offense');
    if (boon) {
      const { score } = offense(c, boon);
      options.push({ id: 'overwhelming', source: 'Irresistible Offense', label: `+${score} damage`, damageBonus: score, nat20: true, on: true });
      if (/bludgeoning|piercing|slashing/i.test(x.damageType ?? '')) say('Irresistible Offense: this damage ignores Resistance.');
    }
  }
  return { notes, options };
}

/** The score Irresistible Offense raised. Sheets from before the app kept it: the highest score. */
function offense(c: Character, boon: Feature): { ability: Ability; score: number } {
  const all = (Object.keys(c.abilities) as Ability[]).map((ability) => ({ ability, score: abilityScore(c, ability) })).sort((a, b) => b.score - a.score);
  return all.find((x) => boon.raised?.[x.ability]) ?? all[0];
}

/** Savage Attacker: once a turn, a weapon's damage dice can be rolled twice. On someone else's turn it is a new turn. */
export function savageFor(c: Character, x: Rolled): boolean {
  if (x.who || x.spell || (x.kind !== 'attack' && x.kind !== 'damage') || !featNamed(c, 'savage attacker')) return false;
  const a = c.attacks.find((y) => y.id === x.attackId);
  return !!a && !isUnarmed(a) && (!c.turn.savage || !!x.reaction);
}

export const ELVEN = 'elven accuracy';
/**
 * Elven Accuracy: with advantage on an attack with DEX, INT, WIS or CHA, one die can be rerolled. Rerolling the lower one never
 * hurts, so that is a third d20 of which the highest counts. Spell attacks don't always say their ability, but it is never STR.
 */
export const threeDice = (c: Character, x: Rolled): boolean =>
  x.kind === 'attack' && !x.who && (x.ability ? ['dex', 'int', 'wis', 'cha'].includes(x.ability) : !!x.spell) && !!featNamed(c, ELVEN);

/** Boon of Combat Prowess: a miss can be a hit, once until the start of your next turn. */
export const canAim = (c: Character, x: Rolled): boolean => x.kind === 'attack' && !x.who && !!featNamed(c, 'boon of combat prowess') && !c.turn.aim;

// ---------- epic boons ----------

/** Boon of Fate with its use left. */
export const fateReady = (c: Character): Feature | null => { const f = featNamed(c, 'boon of fate'); return f && f.usesUsed < f.usesMax ? f : null; };
/** Spend the use, or get it back (rolling initiative gives it back too). Changes `d`. */
export function setFate(d: Character, used: boolean): void {
  const f = featNamed(d, 'boon of fate');
  if (f?.usesMax) f.usesUsed = used ? f.usesMax : 0;
}

/** Boon of Spell Recall: the d4 for a level 1 to 4 slot, or null when it doesn't apply. The slot stays when it shows the slot's level. */
export const recallDie = (c: Character, slotKey: string | null, level: number, rng: Rng = Math.random): number | null =>
  (slotKey && /^(\d|pact)$/.test(slotKey) && level >= 1 && level <= 4 && featNamed(c, 'boon of spell recall') ? 1 + Math.floor(rng() * 4) : null);
export const recallLine = (die: number, level: number): string => `Spell Recall: rolled ${die}, ${die === level ? `so the level ${level} slot isn’t spent.` : `so the level ${level} slot is spent.`}`;

export const TRUESIGHT = 'boon of truesight';

export interface Boon { id: string; name: string; hint: string; text: string; act?: 'fate' | 'vanish' | 'appear'; button?: string; blocked?: boolean }

/** The epic boons on the sheet, for the Combat page. */
export function boonsOf(c: Character): Boon[] {
  const out: Boon[] = [];
  const row = (name: string, make: (f: Feature) => Omit<Boon, 'id' | 'name' | 'text'>) => {
    const f = featNamed(c, name);
    if (f && (f.edition ?? c.edition) === '2024') out.push({ id: f.id, name: f.name, text: f.description, ...make(f) });
  };
  row('boon of combat prowess', () => ({ hint: `turn a miss into a hit, on the roll card · ${c.turn.aim ? 'used until your next turn' : 'ready'}` }));
  row('boon of dimensional travel', () => ({ hint: 'right after your Attack or Magic action: teleport up to 30 ft' }));
  row('boon of fate', () => ({ hint: `2d4 added to or taken off a d20 roll within 60 ft · ${fateReady(c) ? '1 left' : 'back with initiative or a rest'}`, act: 'fate', button: 'Roll 2d4', blocked: !fateReady(c) }));
  row('boon of irresistible offense', (f) => { const { ability, score } = offense(c, f); return { hint: `natural 20: +${score} damage (${ability.toUpperCase()}) · your bludgeoning, piercing and slashing ignore Resistance` }; });
  row('boon of spell recall', () => ({ hint: 'casting with a level 1 to 4 slot rolls 1d4: if it shows the slot’s level, you keep the slot' }));
  row('boon of the night spirit', () => (c.conditions.includes('Invisible')
    ? { hint: 'Invisible until just after your next action, bonus action or reaction', act: 'appear', button: 'End' }
    : { hint: 'in dim light or darkness: turn Invisible as a bonus action', act: 'vanish', button: 'Vanish', blocked: c.turn.bonus }));
  row(TRUESIGHT, () => ({ hint: 'you have Truesight out to 60 ft' }));
  return out;
}

/** Use a boon's button. */
export function takeBoon(c: Character, b: Boon): Character {
  if (b.blocked || !b.act) return c;
  if (b.act === 'fate') { const n = { ...c, features: c.features.map((f) => ({ ...f })) }; setFate(n, true); return n; }
  const conditions = c.conditions.filter((x) => x !== 'Invisible');
  return b.act === 'appear' ? { ...c, conditions } : { ...c, conditions: [...conditions, 'Invisible'], turn: { ...c.turn, bonus: true } };
}

// ---------- uses the sheet keeps ----------

/**
 * Magic Initiate (2024) casts its level 1 spell once per long rest without a slot, and Boon of Fate has one use.
 * Returns the same sheet when nothing changes.
 */
export function syncFeatUses(c: Character): Character {
  let changed = false;
  const features = c.features.map((f) => {
    if ((f.edition ?? c.edition) !== '2024') return f;
    if (bare(f.name) === 'boon of fate' && !f.usesMax && !f.uses) { changed = true; return { ...f, usesMax: 1, recharge: 'short' as const }; }
    if (!/^Magic Initiate\b/.test(f.name) || f.uses) return f;
    const from = f.name === 'Magic Initiate' ? 'Magic Initiate (Wizard)' : f.name;
    const spell = c.spells.find((s) => s.source === from && s.level === 1 && s.srdId);
    if (!spell || spellIs(spell, f.spellId)) return f;
    changed = true;
    return { ...f, spellId: spell.srdId!, ...(f.usesMax ? {} : { usesMax: 1, recharge: 'long' as const }) };
  });
  return changed ? { ...c, features } : c;
}

// ---------- in words ----------

/** What a feat of the free rules does on this sheet, for the Features page. Null when the app has nothing to add to its text. */
export function featWorks(c: Character, f: Feature): string | null {
  const is2024 = (f.edition ?? c.edition) === '2024';
  if (f.added?.custom) return null;
  if (/^Magic Initiate\b/.test(f.name)) {
    const s = is2024 && f.spellId ? c.spells.find((x) => spellIs(x, f.spellId)) : undefined;
    return s ? `${s.name} has a “Free” casting on the Spells page, once per long rest.` : null;
  }
  switch (bare(f.name)) {
    case 'alert': return is2024 && (c.locked || f.added?.initiative) ? `${signed(f.added?.initiative ?? profBonus(c))} is already in your initiative.` : null;
    case 'archery': return without(c, 'archery', 'attack') ? '+2 is already in your to-hit with ranged weapons.' : null;
    case 'dueling': return without(c, 'dueling', 'damage') ? '+2 is already in your damage while you hold one melee weapon in one hand and no other weapon.' : null;
    case 'defense': return c.locked && /^fighting style:/i.test(f.name) ? '+1 is already in your AC while you wear armor.' : null;
    case 'great weapon fighting': return `Damage dice of melee weapons in two hands: a 1 or 2 ${is2024 ? 'counts as 3' : 'is rolled again'}.`;
    case 'two weapon fighting': case 'two-weapon fighting': return `Your off-hand attack keeps your ability modifier${abilityMod(c, 'str') > 0 || abilityMod(c, 'dex') > 0 ? '' : ', once it is above 0'}.`;
    case 'protection': return !is2024 ? 'Listed under Reactions on the Combat page.' : null;
    case ELVEN: return 'With advantage on an attack with DEX, INT, WIS or CHA, the roll card rolls three d20s and the highest counts.';
    case 'savage attacker': return 'Once a turn, the roll card lets you roll the weapon’s dice again.';
    case 'grappler': return 'When you attack, tick “Advantage against a creature you grapple” on the roll card.';
    default: return is2024 && /^boon of (combat prowess|dimensional travel|fate|irresistible offense|spell recall|the night spirit|truesight)$/.test(bare(f.name)) ? 'Listed under Epic boons on the Combat page.' : null;
  }
}
