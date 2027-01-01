// What attacks and spells cost on your turn: the action (with Extra Attack), the bonus action, or a Nick attack. Pure logic, no React.
import type { ExtraAttack } from './hands';
import { isReactionSpell } from './spells';
import type { Attack, Character, Feature, Spell } from './types';

export type AttackCost = 'action' | 'bonus' | 'nick';
export type SpellCost = 'action' | 'bonus' | 'reaction' | null;

export const newTurn = (): Character['turn'] => ({ action: false, bonus: false, reaction: false, movement: false });

const WORDS: Record<string, number> = { twice: 2, 'two times': 2, 'three times': 3, 'four times': 4 };

/** How many attacks the Attack action gives: 1, or more with Extra Attack (Thirsting Blade for a warlock). */
export function attacksPerAction(c: Character): number {
  const of = (f: Feature): number => {
    const name = f.name.toLowerCase();
    if (/\bthree extra attacks\b/.test(name)) return 4;
    if (/\btwo extra attacks\b|\bdevouring blade\b/.test(name)) return 3;
    if (/\bthirsting blade\b/.test(name)) return 2;
    if (!/^extra attack\b/.test(name)) return 1;
    // 2014 fighters: "Extra Attack (2)" is two attacks more.
    const more = name.match(/\((\d)\)/);
    return more ? 1 + Number(more[1]) : WORDS[f.description.toLowerCase().match(/\battack (twice|two times|three times|four times)\b/)?.[1] ?? 'twice'];
  };
  return Math.max(1, ...c.features.map(of));
}

/** Attacks still to make with the action: all of them, or the rest of an Attack action that has begun. */
export const attacksLeft = (c: Character): number => {
  const max = attacksPerAction(c);
  return !c.turn.action ? max : c.turn.attacks ? Math.max(0, max - c.turn.attacks) : 0;
};

const monkLevel = (c: Character): number => c.classes.find((k) => k.classId === 'monk' || k.name.toLowerCase() === 'monk')?.level ?? 0;
/** Flurry of Blows gives a monk more than one Unarmed Strike with the bonus action. */
const bonusStrikes = (c: Character, a?: Attack): number => (a && /unarmed|fist|kick/i.test(a.name) && monkLevel(c) >= 2 ? (c.edition === '2024' && monkLevel(c) >= 10 ? 3 : 2) : 1);

export const attackCost = (a: Attack): AttackCost => (a.bonusAction || /\bbonus action\b/i.test(a.name) ? 'bonus' : 'action');
export const extraCost = (x: ExtraAttack): AttackCost => (x.nick ? 'nick' : 'bonus');

/** Why this attack can't be made now, or null. */
export function attackBlocked(c: Character, cost: AttackCost, a?: Attack): string | null {
  const t = c.turn;
  if (cost === 'bonus') return !t.bonus || (t.strikes && t.strikes < bonusStrikes(c, a)) ? null : 'Your bonus action is used this turn.';
  if (cost === 'nick') return t.nick ? 'The Nick attack is used this turn.' : t.action && !t.attacks ? 'Nick needs the Attack action, and your action is used.' : null;
  if (attacksLeft(c)) return null;
  return t.attacks && attacksPerAction(c) > 1 ? `Your action’s ${attacksPerAction(c)} attacks are used.` : 'Your action is used this turn.';
}

/** The turn after making the attack. */
export function spendAttack(c: Character, cost: AttackCost, a?: Attack): Character['turn'] {
  const t = c.turn;
  if (attackBlocked(c, cost, a)) return t;
  if (cost === 'nick') return { ...t, nick: true };
  if (cost === 'bonus') return bonusStrikes(c, a) > 1 ? { ...t, bonus: true, strikes: (t.strikes ?? 0) + 1 } : { ...t, bonus: true };
  return { ...t, action: true, attacks: (t.attacks ?? 0) + 1 };
}

/** What casting costs on your turn. Rituals and castings of a minute or more take no action to keep track of. */
export function spellCost(s: Spell, metas: string[] = [], slotKey: string | null = null): SpellCost {
  if (slotKey === 'ritual') return null;
  const time = (s.castingTime ?? '').trim();
  if (isReactionSpell(s)) return 'reaction';
  if (/^(1 )?bonus action\b/i.test(time)) return 'bonus';
  if (!time || /^(1 )?action\b/i.test(time)) return metas.includes('Quickened Spell') ? 'bonus' : 'action';
  return null;
}

/** Features such as a Bladesinger's Extra Attack: a cantrip can take the place of one attack. */
const cantripForAttack = (c: Character): boolean =>
  c.features.some((f) => /cantrips?\b[^.]*\bin place of one of (?:those|the) attacks|replace one of (?:those|the) attacks with a casting of [^.]*cantrip/i.test(f.description));

export const NO_CASTING = 'You can’t cast spells while raging.';
/** Why the spell can't be cast now, or null. */
export function spellBlocked(c: Character, s: Spell, metas: string[] = [], slotKey: string | null = null): string | null {
  if (c.rage) return NO_CASTING;
  const cost = spellCost(s, metas, slotKey);
  if (cost === 'reaction') return c.turn.reaction ? 'Your reaction is used until your next turn.' : null;
  if (cost === 'bonus') return c.turn.bonus ? 'Your bonus action is used this turn.' : null;
  if (cost !== 'action') return null;
  if (s.level === 0 && cantripForAttack(c) && attacksLeft(c)) return null;
  if (c.turn.action) return 'Your action is used this turn.';
  return c.turn.surged && c.edition === '2024' ? 'The action from Action Surge can’t cast a spell.' : null;
}

/** The turn after casting. */
export function spendSpell(c: Character, s: Spell, metas: string[] = [], slotKey: string | null = null): Character['turn'] {
  const t = c.turn;
  switch (spellCost(s, metas, slotKey)) {
    case 'reaction': return { ...t, reaction: true, reacted: `spell:${s.id}` };
    case 'bonus': return { ...t, bonus: true };
    case 'action': return s.level === 0 && cantripForAttack(c) ? { ...t, action: true, attacks: (t.attacks ?? 0) + 1 } : { ...t, action: true };
    default: return t;
  }
}

/** Action Surge with a use left, once the action is gone (and only once a turn). */
export const surgeReady = (c: Character): Feature | null =>
  (c.turn.action && !c.turn.surged ? c.features.find((f) => /^action surge\b/i.test(f.name) && f.usesUsed < f.usesMax) ?? null : null);

/** Use Action Surge: another action this turn. */
export function actionSurge(c: Character): Character {
  const f = surgeReady(c);
  if (!f) return c;
  const { attacks: _made, ...turn } = c.turn;
  return { ...c, features: c.features.map((x) => (x === f ? { ...x, usesUsed: x.usesUsed + 1 } : x)), turn: { ...turn, action: false, surged: true } };
}

/** Tick or untick the action or bonus action by hand. */
export function setTurn(t: Character['turn'], key: 'action' | 'bonus', on: boolean): Character['turn'] {
  const { attacks, strikes, ...rest } = t;
  return key === 'action' ? { ...rest, ...(strikes ? { strikes } : {}), action: on } : { ...rest, ...(attacks ? { attacks } : {}), bonus: on };
}

/** One line for the Attacks section. */
export function turnLine(c: Character): string {
  const max = attacksPerAction(c);
  const left = attacksLeft(c);
  const action = !c.turn.action ? (max > 1 ? `${max} attacks ready` : 'Action ready') : left ? `${left} attack${left > 1 ? 's' : ''} left` : 'Action used';
  return `${action} · ${c.turn.bonus ? 'bonus used' : 'bonus ready'}`;
}
