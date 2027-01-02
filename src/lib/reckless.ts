// The barbarian's Reckless Attack, and what goes with it on a hit: Brutal Critical (2014) and Brutal Strike (2024). Pure logic, no React.
import { level, named, rules, weaponOf } from './rageCore';
import { attackAbility } from './rules';
import type { RollEffects } from './dice';
import type { RollContext, RollOption } from './situations';
import type { Strike } from './sneak';
import type { Attack, Character } from './types';

const recklessFeature = (c: Character) => (level(c) ? named(c, 'reckless attack') : undefined);
export const canReckless = (c: Character): boolean => !!recklessFeature(c);

/** Does being reckless give this attack advantage? Strength attacks; in the 2014 rules only melee weapon attacks on your own turn. */
function helps(c: Character, a: Attack, reaction?: boolean): boolean {
  const f = recklessFeature(c);
  if (!f || !c.turn.reckless || attackAbility(c, a) !== 'str') return false;
  return rules(c, f) !== '2014' || (!reaction && !weaponOf(c, a)?.ranged);
}

/** One of the weapon's own dice: "2d6+4" has d6s. */
const weaponDie = (damage?: string): string | null => /\d*d(\d+)/.exec(damage ?? '')?.[1] ?? null;
/** Brutal Critical: one die from barbarian level 9, two from 13, three from 17. */
const brutalDice = (c: Character): number => (level(c) >= 17 ? 3 : level(c) >= 13 ? 2 : 1);

/** What these features do to an attack: the advantage counts by itself, and so do the extra dice of a critical hit. */
export function recklessSituations(c: Character, x: RollContext): { notes: RollEffects['notes']; options: RollOption[] } {
  const notes: RollEffects['notes'] = [], options: RollOption[] = [];
  const a = x.attackId ? c.attacks.find((y) => y.id === x.attackId) : undefined;
  if (!a || (x.kind !== 'attack' && x.kind !== 'damage')) return { notes, options };
  const weapon = weaponOf(c, a), thrown = !!weapon?.properties.includes('Thrown');
  if (x.kind === 'attack' && helps(c, a, x.reaction)) {
    notes.push({ text: 'Reckless Attack: advantage', effect: 'adv' });
    if (thrown && rules(c, recklessFeature(c)) === '2014') notes.push({ text: 'Reckless Attack: no advantage if you throw it', effect: 'info' });
  }
  const die = weapon?.ranged ? null : weaponDie(x.damage || a.damage);
  const savage = named(c, 'savage attacks');
  for (const [id, source, n] of [['brutal', 'Brutal Critical', named(c, 'brutal critical') && level(c) ? brutalDice(c) : 0], ['savage', 'Savage Attacks', savage && rules(c, savage) === '2014' ? 1 : 0]] as const) {
    // A weapon that can be thrown keeps its tick: these only count in melee.
    if (die && n) options.push({ id, source, label: `+${n}d${die}${x.kind === 'damage' ? ' on a critical hit' : ''}`, dice: `${n}d${die}`, type: source, nat20: true, on: true, ...(x.kind === 'attack' && !thrown ? { steady: true } : {}) });
  }
  return { notes, options };
}

const STRIKES: [name: string, from: number, text: string][] = [
  ['Forceful Blow', 9, 'The target is pushed 15 feet straight away from you. You can then move up to half your Speed straight toward it without provoking Opportunity Attacks.'],
  ['Hamstring Blow', 9, 'The target’s Speed is 15 feet lower until the start of your next turn.'],
  ['Staggering Blow', 13, 'The target has Disadvantage on its next saving throw, and it can’t make Opportunity Attacks until the start of your next turn.'],
  ['Sundering Blow', 13, 'The next attack roll another creature makes against the target before your next turn gets +5.'],
];

/** Brutal Strike: its dice, its effects and how many of them one hit can have. Null when this roll can't be one. */
export function brutalStrike(c: Character, x: RollContext & { who?: unknown }): { dice: string; strikes: Strike[]; max: number } | null {
  const a = x.attackId && x.kind === 'attack' && !x.who && !x.reaction ? c.attacks.find((y) => y.id === x.attackId) : undefined;
  if (!a || !named(c, 'brutal strike') || !helps(c, a)) return null;
  const l = level(c);
  return { dice: l >= 17 ? '2d10' : '1d10', max: l >= 17 ? 2 : 1, strikes: STRIKES.filter(([, from]) => l >= from).map(([name, , text]) => ({ id: name.toLowerCase(), name, cost: 0, text })) };
}

/** Tap an effect: takes it, or lets it go. The earliest pick makes way when there are too many. */
export const toggleBlow = (picked: Strike[], s: Strike, max: number): Strike[] =>
  (picked.some((x) => x.id === s.id) ? picked.filter((x) => x.id !== s.id) : [...picked, s].slice(-max));
