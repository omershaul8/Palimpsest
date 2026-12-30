import { newId } from './character';
import { abilityMod, profBonus, proficiencyBonus, totalLevel } from './rules';
import type { Attack, Character, Feature } from './types';

/**
 * Psionic Energy dice of the Soulknife (rogue) and the Psi Warrior (fighter). The subclasses come from books in the
 * Library; what a book can't say (the size of the dice, what comes back on a short rest, what each die does) is here.
 * The dice are the uses of the subclass's "Psionic Power" feature, and each subclass has its own dice.
 */
export type PsiKind = 'soulknife' | 'psi-warrior';

const same = (a: string, b: string) => a.trim().toLowerCase() === b.toLowerCase();
const kindOf = (text: string): PsiKind | null => (/\bsoul ?knife\b/i.test(text) ? 'soulknife' : /\bpsi warrior\b/i.test(text) ? 'psi-warrior' : null);

export interface PsiPool {
  id: string; // the feature that holds the dice
  kind: PsiKind;
  level: number; // level in the class
  sides: number;
  max: number;
  left: number;
}

/** Which subclass's dice this feature holds, and the class level that counts for them. */
function psiFeature(c: Character, f: Feature): { kind: PsiKind; level: number } | null {
  if (!same(f.name, 'Psionic Power')) return null;
  const mine = (k: Character['classes'][number]) => kindOf(`${k.subclass ?? ''} ${k.name}`);
  const kind = kindOf(f.source) ?? c.classes.map(mine).find(Boolean) ?? null;
  if (!kind) return null;
  const level = c.classes.find((k) => mine(k) === kind)?.level ?? totalLevel(c);
  return level >= 3 ? { kind, level } : null;
}

const sidesAt = (level: number) => (level >= 17 ? 12 : level >= 11 ? 10 : level >= 5 ? 8 : 6);

/** The edition whose rules the dice follow: a 2014 subclass keeps its own on a 2024 character. */
export const psiEdition = (c: Character): Character['edition'] => c.features.find((f) => same(f.name, 'Psionic Power'))?.edition ?? c.edition;

/** How many dice the feature holds: 2024 by class level, 2014 twice the proficiency bonus. Null for any other feature. */
export function psiDice(c: Character, f: Feature): number | null {
  const p = psiFeature(c, f);
  return p && 2 * proficiencyBonus(psiEdition(c) === '2014' ? totalLevel(c) : p.level);
}

/** The character's Psionic Energy dice, one entry per subclass that has them. */
export function psiPools(c: Character): PsiPool[] {
  return c.features.flatMap((f) => {
    const p = psiFeature(c, f);
    const max = psiDice(c, f);
    return p && max ? [{ id: f.id, ...p, sides: sidesAt(p.level), max, left: Math.max(0, max - f.usesUsed) }] : [];
  });
}

const patch = (c: Character, id: string, change: (f: Feature) => Partial<Feature>): Character => ({ ...c, features: c.features.map((f) => (f.id === id ? { ...f, ...change(f) } : f)) });

/** Spend dice (or give them back, with a minus). */
export function spendPsi(c: Character, p: PsiPool, n = 1): Character {
  return patch(c, p.id, (f) => ({ usesUsed: Math.max(0, Math.min(p.max, f.usesUsed + n)) }));
}

// ---------- what the dice are for ----------

export type PowerId = 'knack' | 'whispers' | 'homing' | 'teleport' | 'veil' | 'rend' | 'field' | 'strike' | 'movement' | 'leap' | 'mind' | 'bulwark' | 'master' | 'regain';

interface Power {
  id: PowerId;
  kind: PsiKind | 'both';
  level: number;
  name: string;
  /**
   * bonus: a die added to a failed roll, spent only when that turns it into a success. roll: spend a die and use the number.
   * uses: a power with its own use, which dice can bring back. spend: a die without a roll.
   */
  type: 'bonus' | 'roll' | 'uses' | 'spend' | 'regain';
  hint: string;
  /** Dice to use it again. */
  again?: number;
  /** The feature that counts its uses; without one on the sheet the dice's own feature remembers it. */
  feature?: string;
  /** Its use also comes back on a short rest. */
  short?: boolean;
}

const POWERS: Power[] = [
  { id: 'knack', kind: 'soulknife', level: 3, name: 'Psi-Bolstered Knack', type: 'bonus', hint: 'add a die to a failed skill or tool check' },
  { id: 'whispers', kind: 'soulknife', level: 3, name: 'Psychic Whispers', type: 'roll', hint: 'lasts as many hours as you roll' },
  { id: 'homing', kind: 'soulknife', level: 9, name: 'Homing Strikes', type: 'bonus', hint: 'add a die to a missed Psychic Blade attack' },
  { id: 'teleport', kind: 'soulknife', level: 9, name: 'Psychic Teleportation', type: 'roll', hint: 'bonus action, up to 10 ft times the roll' },
  { id: 'veil', kind: 'soulknife', level: 13, name: 'Psychic Veil', type: 'uses', hint: 'action, invisible for up to 1 hour', again: 1, feature: 'Psychic Veil' },
  { id: 'rend', kind: 'soulknife', level: 17, name: 'Rend Mind', type: 'uses', hint: 'after a blade’s Sneak Attack', again: 3, feature: 'Rend Mind' },
  { id: 'field', kind: 'psi-warrior', level: 3, name: 'Protective Field', type: 'roll', hint: 'reaction, takes the roll off the damage' },
  { id: 'strike', kind: 'psi-warrior', level: 3, name: 'Psionic Strike', type: 'roll', hint: 'force damage after a weapon hit, once a turn' },
  { id: 'movement', kind: 'psi-warrior', level: 3, name: 'Telekinetic Movement', type: 'uses', hint: 'action, move an object or a willing creature', again: 1, feature: 'Telekinetic Movement', short: true },
  { id: 'leap', kind: 'psi-warrior', level: 7, name: 'Psi-Powered Leap', type: 'uses', hint: 'bonus action, fly at twice your speed this turn', again: 1, feature: 'Telekinetic Adept', short: true },
  { id: 'mind', kind: 'psi-warrior', level: 10, name: 'Guarded Mind', type: 'spend', hint: 'at the start of your turn, ends Charmed and Frightened' },
  { id: 'bulwark', kind: 'psi-warrior', level: 15, name: 'Bulwark of Force', type: 'uses', hint: 'bonus action, half cover for your group', again: 1, feature: 'Bulwark of Force' },
  { id: 'master', kind: 'psi-warrior', level: 18, name: 'Telekinetic Master', type: 'uses', hint: 'cast Telekinesis without a slot', again: 1, feature: 'Telekinetic Master' },
  { id: 'regain', kind: 'both', level: 3, name: 'Regain a die', type: 'regain', hint: 'bonus action, once until you rest' },
];

/** Forced saves: 8 + proficiency bonus + the ability (Rend Mind: Wisdom, DEX; Telekinetic Thrust: Strength, INT). */
export const psiSave = (c: Character, ability: 'dex' | 'int'): number => 8 + profBonus(c) + abilityMod(c, ability);

export interface PsiPower extends Omit<Power, 'kind' | 'level' | 'feature'> {
  /** The dice rolled, such as "1d8+3". */
  dice: string;
  /** Dice it costs now: 0 = free (its own use, or the first Psychic Whispers after a long rest). */
  cost: number;
  /** Why it can't be used now. */
  blocked?: string;
}

const useOf = (c: Character, pool: PsiPool, p: Power): { spent: boolean; id?: string } => {
  const f = p.feature ? c.features.find((x) => same(x.name, p.feature!) && x.usesMax > 0) : undefined;
  return f ? { spent: f.usesUsed >= f.usesMax, id: f.id } : { spent: !!c.features.find((x) => x.id === pool.id)?.psi?.used?.includes(p.id) };
};

/** Every use of these dice at this level, with what it costs right now. */
export function psiPowers(c: Character, pool: PsiPool): PsiPower[] {
  const memo = c.features.find((f) => f.id === pool.id)?.psi?.used ?? [];
  const int = abilityMod(c, 'int');
  return POWERS.filter((p) => (p.kind === pool.kind || p.kind === 'both') && p.level <= pool.level && (p.id !== 'regain' || psiEdition(c) === '2014')).map(({ kind: _k, level: _l, feature: _f, ...rest }) => {
    const p = POWERS.find((x) => x.id === rest.id)!;
    const flat = p.id === 'field' || p.id === 'strike' ? int : 0;
    const cost = p.type === 'regain' ? 0 : p.type === 'uses' ? (useOf(c, pool, p).spent ? p.again! : 0) : p.id === 'whispers' && !memo.includes('whispers') ? 0 : 1;
    const blocked = p.type === 'regain' ? (memo.includes('regain') ? 'used until you rest' : pool.left >= pool.max ? 'no dice spent' : undefined)
      // The die is rolled to add it, so there has to be one, even when it may not be spent.
      : Math.max(cost, p.type === 'uses' ? 0 : 1) > pool.left ? (p.again && p.again > 1 ? `needs ${p.again} dice` : 'no dice left')
      : p.id === 'strike' && c.turn.psiStrike ? 'used this turn'
      : p.id === 'mind' && !c.conditions.some((x) => x === 'Charmed' || x === 'Frightened') ? 'you are not Charmed or Frightened' : undefined;
    const hint = p.id === 'rend' ? `${p.hint}: WIS save DC ${psiSave(c, 'dex')} or Stunned` : p.id === 'whispers' && !cost ? `${p.hint}; this one is free` : p.hint;
    return { ...rest, hint, cost, dice: `1d${pool.sides}${flat ? (flat > 0 ? `+${flat}` : flat) : ''}`, ...(blocked ? { blocked } : {}) };
  });
}

const remember = (c: Character, pool: PsiPool, id: PowerId): Character => patch(c, pool.id, (f) => ({ psi: { used: [...(f.psi?.used ?? []).filter((x) => x !== id), id] } }));

/** Pay for a power and do what the app keeps track of. A bonus die is paid only once the roll succeeded. */
export function payPsi(c: Character, pool: PsiPool, id: PowerId): Character {
  const power = psiPowers(c, pool).find((p) => p.id === id);
  if (!power || power.blocked) return c;
  const def = POWERS.find((p) => p.id === id)!;
  if (id === 'regain') return remember(spendPsi(c, pool, -1), pool, id);
  const paid = power.cost ? spendPsi(c, pool, power.cost) : c;
  if (id === 'whispers') return remember(paid, pool, id);
  if (id === 'field') return { ...paid, turn: { ...paid.turn, reaction: true, reacted: `psi:${pool.id}:field` } };
  if (id === 'strike') return { ...paid, turn: { ...paid.turn, psiStrike: true } };
  if (id === 'mind') return { ...paid, conditions: paid.conditions.filter((x) => x !== 'Charmed' && x !== 'Frightened') };
  if (def.type !== 'uses' || power.cost) return paid; // the dice bought this use; its own stays spent
  const own = useOf(c, pool, def).id;
  return own ? patch(paid, own, (f) => ({ usesUsed: f.usesUsed + 1 })) : remember(paid, pool, id);
}

/** What the roll of a power comes to, in words. The Protective Field takes off at least 1. */
export function psiOutcome(id: PowerId, total: number): { total: number; text: string } {
  const n = id === 'teleport' ? total * 10 : id === 'field' ? Math.max(1, total) : id === 'strike' ? Math.max(0, total) : total;
  const text = id === 'whispers' ? `hour${n === 1 ? '' : 's'}` : id === 'teleport' ? 'ft' : id === 'field' ? 'less damage' : id === 'strike' ? 'force damage' : 'to the roll';
  return { total: n, text };
}

/** After a rest: short rests bring back what "a short or long rest" does, long rests everything. */
export function restPsi(f: Feature, long: boolean): Feature {
  if (!f.psi) return f;
  const used = long ? [] : (f.psi.used ?? []).filter((id) => id !== 'regain' && !POWERS.find((p) => p.id === id)?.short);
  const { psi: _p, ...rest } = f;
  return used.length ? { ...rest, psi: { used } } : rest;
}

// ---------- offers on the roll card ----------

export interface PsiOffer { pool: PsiPool; power: PsiPower; dice: string }

/** The powers a die can be used for on this roll, when there is a die for them. */
export function psiOffers(c: Character, r: { kind: string; skill?: string; attackId?: string; spell?: boolean; who?: unknown; reaction?: boolean }): PsiOffer[] {
  if (r.who || r.spell) return [];
  const attack = r.attackId ? c.attacks.find((a) => a.id === r.attackId) : undefined;
  const ids: PowerId[] = [];
  // A plain ability check may be one with a tool; the player knows.
  if (r.kind === 'check' && (!r.skill || (c.skills[r.skill] ?? 0) > 0)) ids.push('knack');
  if (r.kind === 'attack' && attack && isPsychicBlade(c, attack)) ids.push('homing');
  if ((r.kind === 'attack' || r.kind === 'damage') && attack && !r.reaction) ids.push('strike'); // only on your own turn
  return ids.length ? psiPools(c).flatMap((pool) => psiPowers(c, pool).filter((p) => ids.includes(p.id) && !p.blocked).map((power) => ({ pool, power, dice: power.dice }))) : [];
}

// ---------- Psychic Blades ----------

export const isPsychicBlade = (c: Character, a: Attack): boolean => /psychic blade/i.test(`${a.name} ${c.items.find((i) => i.id === a.itemId)?.name ?? ''}`);

/** A Soulknife without a Psychic Blade among the attacks. */
export const lacksBlades = (c: Character): boolean => psiPools(c).some((p) => p.kind === 'soulknife') && !c.attacks.some((a) => isPsychicBlade(c, a));

/** The two blades as attacks: the first, and the smaller one of the bonus action. */
export function addBlades(c: Character): Character {
  const blade = (name: string, damage: string): Attack => ({
    id: newId(), name, ability: abilityMod(c, 'dex') >= abilityMod(c, 'str') ? 'dex' : 'str', proficient: true, bonus: 0, damage, damageType: 'psychic',
    range: psiEdition(c) === '2024' ? '60/120 ft' : '60 ft', properties: 'Finesse, Thrown', mastery: psiEdition(c) === '2024' ? 'Vex' : '',
  });
  return { ...c, attacks: [...c.attacks, blade('Psychic Blade', '1d6'), blade('Psychic Blade (bonus action)', '1d4')] };
}
