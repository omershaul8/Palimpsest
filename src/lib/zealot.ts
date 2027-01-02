// The Path of the Zealot (a barbarian subclass from books): Divine Fury on a hit, Fanatical Focus on a failed save, the
// pool of healing dice and the battle cry. Rage of the Gods and Rage beyond Death are part of the rage itself (rageCore.ts,
// rage.ts). Goes by the features' names, so any book that has them works. Pure logic, no React.
import { addToLog, diceDetail, rollDice } from './dice';
import { newId } from './character';
import { level, named, rageBonus, rules } from './rageCore';
import { applyHealing, maxHp } from './rules';
import type { Character, Feature } from './types';

export const FURY_LABEL = 'Divine Fury damage';
export const FURY_TYPES = ['necrotic', 'radiant'] as const;
export type FuryType = (typeof FURY_TYPES)[number];

/** The damage type picked when the feature was gained. */
export function furyPick(c: Character): FuryType | null {
  const f = c.features.find((x) => x.name.startsWith(`${FURY_LABEL}: `));
  return FURY_TYPES.find((t) => f?.name.toLowerCase().endsWith(t)) ?? null;
}

/** Divine Fury on this roll: its dice, the type it starts with, and whether the type can still change (2024: on every hit). Null when it doesn't fit. */
export function divineFury(c: Character, x: { kind: string; attackId?: string; spell?: boolean; reaction?: boolean; who?: unknown }): { dice: string; type: FuryType; choose: boolean } | null {
  const f = named(c, 'divine fury');
  // An early version of the feature is an aura, not extra damage on a hit.
  if (!f || !c.rage || x.kind !== 'attack' || !x.attackId || x.spell || x.reaction || x.who || !/\bcreature you hit\b/i.test(f.description)) return null;
  const half = Math.floor(level(c) / 2), pick = furyPick(c);
  return { dice: `1d6${half ? `+${half}` : ''}`, type: pick ?? 'radiant', choose: !pick || rules(c, f) === '2024' };
}

/** Fanatical Focus: what the second roll of a failed save adds (2024: the Rage damage), or null. Once per rage. */
export function focusBonus(c: Character, rage: Character['rage']): number | null {
  const f = named(c, 'fanatical focus');
  return f && rage && !rage.focus ? (rules(c, f) === '2024' ? rageBonus(c) : 0) : null;
}

/** 2024 Warrior of the Gods: a pool of d12s to heal with. In 2014 it is only about being brought back to life. */
export function healPool(c: Character): { f: Feature; left: number; max: number; blocked: string | null } | null {
  const f = named(c, 'warrior of the gods');
  if (!f || rules(c, f) !== '2024' || !f.usesMax) return null;
  const left = Math.max(0, f.usesMax - f.usesUsed);
  return { f, left, max: f.usesMax, blocked: !left ? 'no dice left' : c.hp.current <= 0 ? 'not at 0 HP' : c.hp.current >= maxHp(c) ? 'you have all your hit points' : c.turn.bonus ? 'bonus action used' : null };
}

/** Roll dice of the pool as a bonus action and heal that much. */
export function healWithDice(c: Character, count: number): { sheet: Character; total: number; faces: number[] } | null {
  const p = healPool(c);
  if (!p || p.blocked || count < 1) return null;
  const n = Math.min(count, p.left), roll = rollDice(`${n}d12`);
  const healed = applyHealing(c, roll.total);
  return {
    total: roll.total, faces: roll.dice.map((d) => d.value),
    sheet: { ...healed, turn: { ...healed.turn, bonus: true }, features: healed.features.map((f) => (f.id === p.f.id ? { ...f, usesUsed: f.usesUsed + n } : f)),
      rollLog: addToLog(healed.rollLog, { id: newId(), label: 'Warrior of the Gods, healing', total: roll.total, detail: diceDetail(roll) }) },
  };
}

/** Zealous Presence: a bonus action (an action in an early version), once per long rest. `cry` is the sheet after using it. */
export function battleCry(c: Character): { used: boolean; cost: 'action' | 'bonus'; blocked: string | null; cry: Character } | null {
  const f = named(c, 'zealous presence');
  if (!f) return null;
  const cost = /\bas an action\b/i.test(f.description) ? 'action' : 'bonus';
  const used = f.usesMax > 0 && f.usesUsed >= f.usesMax;
  const blocked = used ? 'used' : c.hp.current <= 0 && !c.rage ? 'not at 0 HP' : c.turn[cost] ? (cost === 'bonus' ? 'bonus action used' : 'action used') : null;
  return { used, cost, blocked, cry: blocked ? c : { ...c, turn: { ...c.turn, [cost]: true }, features: c.features.map((x) => (x === f ? { ...x, usesUsed: x.usesUsed + 1 } : x)) } };
}
