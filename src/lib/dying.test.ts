import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { countSaves, deathParts, deathRules, deathSave, hurtWhileDown, isDead, isStable, NO_SAVES } from './dying';
import { applyDamage, applyHealing } from './rules';
import { rollSituations } from './situations';
import type { Character } from './types';

const down = (over: Partial<Character> = {}): Character => ({ ...newCharacter('2024', 'Test'), hp: { max: 20, current: 0, temp: 0 }, ...over });
const saves = (successes: number, failures: number) => ({ successes, failures });

describe('counting death saves', () => {
  it('three successes make you Stable and clear both counts', () => {
    expect(countSaves(3, 2)).toEqual({ successes: 0, failures: 0, stable: true });
    expect(countSaves(2, 2)).toEqual(saves(2, 2));
    expect(countSaves(2, 4)).toEqual(saves(2, 3));
  });
  it('Stable and dead only count at 0 hit points, and older sheets with three ticks are Stable', () => {
    const c = down({ deathSaves: { ...NO_SAVES, stable: true } });
    expect(isStable(c)).toBe(true);
    expect(isStable({ ...c, hp: { ...c.hp, current: 1 } })).toBe(false);
    expect(isStable(down({ deathSaves: saves(3, 0) }))).toBe(true);
    expect(isDead(down({ deathSaves: saves(0, 3) }))).toBe(true);
  });
});

describe('rolling a death save', () => {
  const c = down();
  it('10 or more succeeds, less fails', () => {
    expect(deathSave(c, saves(1, 0), 10, 10)).toMatchObject({ saves: saves(2, 0), hp: 0, good: true });
    expect(deathSave(c, saves(1, 0), 9, 9)).toMatchObject({ saves: saves(1, 1), good: false });
    expect(deathSave(c, saves(1, 0), 9, 10).good).toBe(true);
  });
  it('a 1 is two failures, also with a bonus; a 20 wakes you with 1 hit point', () => {
    expect(deathSave(c, saves(2, 0), 1, 12).saves).toEqual(saves(2, 2));
    expect(deathSave(c, saves(2, 2), 1, 1)).toMatchObject({ saves: { failures: 3 }, good: false });
    expect(deathSave(c, saves(0, 2), 20, 20)).toMatchObject({ saves: NO_SAVES, hp: 1 });
  });
  it('the third success is Stable, the third failure is death', () => {
    expect(deathSave(c, saves(2, 2), 15, 15).saves.stable).toBe(true);
    expect(deathSave(c, saves(2, 2), 5, 5).text).toContain('you die');
  });
  it("the Champion's Defy Death: advantage, and 18 counts as a 20", () => {
    const f = { id: 'f', name: 'Survivor', source: '', description: 'Defy Death. You have Advantage on Death Saving Throws. Moreover, when you roll 18-20 on a Death Saving Throw, you gain the benefit of rolling a 20 on it.', usesMax: 0, usesUsed: 0, recharge: 'long' as const };
    const champ = down({ features: [f] });
    expect(deathRules(champ).advantage).toContain('Survivor');
    expect(deathSave(champ, NO_SAVES, 18, 18).hp).toBe(1);
    expect(deathSave(c, NO_SAVES, 18, 18).hp).toBe(0);
  });
  it('items: a worn periapt turns a low roll into a 10, bonuses to saves and to death saves count, and advantage is set', () => {
    const base = newCharacter('2024', 'x');
    const item = { ...({ id: 'i', name: 'Periapt of Wound Closure', qty: 1, weight: 0, equipped: true, attuned: true, requiresAttunement: true, notes: '' } as unknown as Character['items'][number]),
      description: 'Life Preservation. Whenever you make a Death Saving Throw, you can change a roll of 9 or lower to a 10, turning a failed save into a successful one.',
      modifiers: [{ target: 'saves', amount: 1 }, { target: 'death', amount: 2 }, { target: 'adv:death', amount: 0 }] };
    const c2 = { ...base, hp: { max: 20, current: 0, temp: 0 }, items: [item] } as Character;
    expect(deathSave(c2, NO_SAVES, 1, 4).good).toBe(true);
    expect(deathParts(c2).reduce((n, p) => n + p.value, 0)).toBe(3);
    expect(rollSituations(c2, { kind: 'save', death: true }).notes.some((n) => n.effect === 'adv')).toBe(true);
    expect(rollSituations(c2, { kind: 'save', ability: 'con' }).notes).toEqual([]);
    expect(deathSave({ ...c2, items: [{ ...item, attuned: false }] } as Character, NO_SAVES, 1, 4).good).toBe(false);
  });
});

describe('damage and healing at 0 hit points', () => {
  it('damage is a failure and ends being Stable; as much as your maximum kills', () => {
    expect(hurtWhileDown({ ...NO_SAVES, stable: true, hours: 3 }, 4, 20)).toEqual(saves(0, 1));
    expect(applyDamage(down({ deathSaves: saves(1, 1) }), 5).deathSaves).toEqual(saves(1, 2));
    expect(isDead(applyDamage(down(), 20))).toBe(true);
  });
  it('temporary hit points take it first, and dropping to 0 is no failure', () => {
    expect(applyDamage(down({ hp: { max: 20, current: 0, temp: 5 } }), 5).deathSaves).toEqual(NO_SAVES);
    expect(applyDamage(down({ hp: { max: 20, current: 6, temp: 0 } }), 8).deathSaves).toEqual(NO_SAVES);
  });
  it('waking up clears it all', () => {
    const c = applyHealing(down({ deathSaves: { ...NO_SAVES, stable: true, hours: 2 } }), 1);
    expect(c.hp.current).toBe(1);
    expect(c.deathSaves).toEqual(NO_SAVES);
  });
});
