import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { setFeatureLimits } from './featureUses';
import { addBlades, lacksBlades, payPsi, psiOffers, psiOutcome, psiPools, psiPowers, spendPsi, type PowerId } from './psionics';
import { longRest, longRestLines, shortRest, shortRestLines } from './rest';
import type { Character, Edition, Feature } from './types';

const feat = (name: string, source: string, over: Partial<Feature> = {}): Feature => ({ id: name, name, source, description: '', usesMax: 0, usesUsed: 0, recharge: 'long', ...over });
function hero(kind: 'Soulknife' | 'Psi Warrior', level: number, edition: Edition = '2024', features: Feature[] = []): Character {
  const c = newCharacter(edition);
  return setFeatureLimits({
    ...c, abilities: { str: 10, dex: 16, con: 10, int: 14, wis: 10, cha: 10 },
    classes: [{ ...c.classes[0], name: kind === 'Soulknife' ? 'Rogue' : 'Fighter', subclass: kind, level, hitDie: 8, hitDiceUsed: 0 }],
    // The uses here miss the step at level 9, like a book with a mistake in it.
    features: [feat('Psionic Power', kind, { uses: { max: { 3: 4, 5: 6, 13: 10, 17: 12 }, recharge: 'long' } as Feature['uses'] }), ...features],
  });
}
const pool = (c: Character) => psiPools(c)[0];
const power = (c: Character, id: PowerId) => psiPowers(c, pool(c)).find((p) => p.id === id);
const pay = (c: Character, id: PowerId) => payPsi(c, pool(c), id);
const attack = (id: string, name: string): Character['attacks'][number] => ({ id, name, ability: 'dex', proficient: true, bonus: 0, damage: '1d6', damageType: 'psychic', range: '', properties: '', mastery: '' });

describe('psionic dice', () => {
  it('grow with the class level, in number and size', () => {
    const at = (kind: 'Soulknife' | 'Psi Warrior', e: Edition) => [3, 5, 9, 11, 13, 17].map((l) => { const p = pool(hero(kind, l, e)); return `${p.max}d${p.sides}`; });
    for (const kind of ['Soulknife', 'Psi Warrior'] as const) for (const e of ['2014', '2024'] as const) expect(at(kind, e)).toEqual(['4d6', '6d8', '8d8', '8d10', '10d10', '12d12']);
    expect(hero('Psi Warrior', 9).features[0].usesMax).toBe(8);
  });

  it('are only there for the two subclasses', () => {
    const c = hero('Soulknife', 5);
    expect(psiPools({ ...c, features: [feat('Psionic Power', 'Aberrant Mind')], classes: [{ ...c.classes[0], name: 'Sorcerer', subclass: 'Aberrant Mind' }] })).toEqual([]);
    expect(psiPools({ ...c, features: [feat('Sneak Attack', 'Rogue')] })).toEqual([]);
    expect(psiPools(hero('Soulknife', 2))).toEqual([]);
  });

  it('come back one at a short rest in 2024, all at a long rest', () => {
    const c = spendPsi(hero('Soulknife', 5), pool(hero('Soulknife', 5)), 3);
    expect(pool(c).left).toBe(3);
    expect(shortRestLines(c)).toContainEqual({ label: 'Psionic Power', detail: '3 → 4 dice' });
    expect(pool(shortRest(c)).left).toBe(4);
    expect(longRestLines(c)).toContainEqual({ label: 'Psionic Power', detail: '3 → 6 dice' });
    expect(pool(longRest(c)).left).toBe(6);
    const old = spendPsi(hero('Soulknife', 5, '2014'), pool(hero('Soulknife', 5, '2014')), 3);
    expect(pool(shortRest(old)).left).toBe(3);
  });

  it('2014 brings one back as a bonus action, once until a rest', () => {
    const fresh = hero('Psi Warrior', 5, '2014');
    expect(power(fresh, 'regain')!.blocked).toBe('no dice spent');
    const c = pay(spendPsi(fresh, pool(fresh), 3), 'regain');
    expect(pool(c).left).toBe(4);
    expect(pool(pay(c, 'regain')).left).toBe(4);
    expect(pool(pay(shortRest(c), 'regain')).left).toBe(5);
    expect(power(hero('Psi Warrior', 5), 'regain')).toBeUndefined();
  });

  it('Psychic Whispers is free once after a long rest', () => {
    let c = pay(hero('Soulknife', 3), 'whispers');
    expect(pool(c).left).toBe(4);
    c = pay(shortRest(c), 'whispers');
    expect(pool(c).left).toBe(3);
    expect(pool(pay(longRest(c), 'whispers')).left).toBe(4);
    // Even the free one needs a die to roll.
    const none = hero('Soulknife', 3);
    expect(power(spendPsi(none, pool(none), 4), 'whispers')!.blocked).toBe('no dice left');
  });

  it('dice buy another use of a spent power', () => {
    let c = hero('Soulknife', 17, '2024', [feat('Psychic Veil', 'Soulknife', { usesMax: 1 }), feat('Rend Mind', 'Soulknife', { usesMax: 1 })]);
    c = pay(pay(c, 'veil'), 'rend');
    expect([pool(c).left, power(c, 'veil')!.cost, power(c, 'rend')!.cost]).toEqual([12, 1, 3]);
    c = pay(pay(c, 'veil'), 'rend');
    expect(pool(c).left).toBe(8);
    c = spendPsi(c, pool(c), 6);
    expect([power(c, 'veil')!.blocked, power(c, 'rend')!.blocked]).toEqual([undefined, 'needs 3 dice']);
    expect(power(c, 'rend')!.hint).toContain('DC 17');
  });

  it('Telekinetic Movement is counted without a feature of its own, and comes back at a short rest', () => {
    let c = pay(hero('Psi Warrior', 3, '2014'), 'movement');
    expect([pool(c).left, power(c, 'movement')!.cost]).toEqual([4, 1]);
    expect(pool(pay(c, 'movement')).left).toBe(3);
    c = shortRest(c);
    expect(power(c, 'movement')!.cost).toBe(0);
  });

  it('Psi Warrior: strike once a turn, field at least 1, Guarded Mind clears the conditions', () => {
    let c = hero('Psi Warrior', 10);
    expect([power(c, 'strike')!.dice, power(c, 'field')!.dice]).toEqual(['1d8+2', '1d8+2']);
    c = pay(pay(c, 'strike'), 'strike');
    expect(pool(c).left).toBe(7);
    expect(psiOutcome('field', -1).total).toBe(1);
    expect(power(c, 'mind')!.blocked).toBeTruthy();
    c = pay({ ...c, conditions: ['Charmed', 'Prone', 'Frightened'] }, 'mind');
    expect([c.conditions, pool(c).left]).toEqual([['Prone'], 6]);
  });

  it('offers a die on the right rolls', () => {
    const names = (c: Character, r: Parameters<typeof psiOffers>[1]) => psiOffers(c, r).map((o) => o.power.id);
    const rogue: Character = { ...hero('Soulknife', 9), skills: { stealth: 2 }, attacks: [attack('b', 'Psychic Blade'), attack('s', 'Shortsword')] };
    expect(names(rogue, { kind: 'check', skill: 'stealth' })).toEqual(['knack']);
    expect(names(rogue, { kind: 'check', skill: 'arcana' })).toEqual([]);
    expect(names(rogue, { kind: 'check' })).toEqual(['knack']); // may be a tool
    expect(names(rogue, { kind: 'save' })).toEqual([]);
    expect(names(rogue, { kind: 'attack', attackId: 'b' })).toEqual(['homing']);
    expect(names(rogue, { kind: 'damage', attackId: 'b' })).toEqual([]);
    expect(names(rogue, { kind: 'attack', attackId: 's' })).toEqual([]);
    expect(names(rogue, { kind: 'check', who: {} })).toEqual([]);
    expect(names({ ...rogue, classes: [{ ...rogue.classes[0], level: 8 }] }, { kind: 'attack', attackId: 'b' })).toEqual([]);
    expect(names(spendPsi(rogue, pool(rogue), 8), { kind: 'check', skill: 'stealth' })).toEqual([]);
    const fighter: Character = { ...hero('Psi Warrior', 3), attacks: [attack('s', 'Shortsword')] };
    expect(names(fighter, { kind: 'attack', attackId: 's' })).toEqual(['strike']);
    expect(names(fighter, { kind: 'damage', attackId: 's' })).toEqual(['strike']);
    expect(names(fighter, { kind: 'attack', spell: true })).toEqual([]);
    expect(names(pay(fighter, 'strike'), { kind: 'attack', attackId: 's' })).toEqual([]);
  });

  it('adds the two Psychic Blades as attacks', () => {
    const c = hero('Soulknife', 3);
    expect(lacksBlades(c)).toBe(true);
    const next = addBlades(c);
    expect(next.attacks.slice(-2).map((a) => [a.damage, a.ability, a.mastery])).toEqual([['1d6', 'dex', 'Vex'], ['1d4', 'dex', 'Vex']]);
    expect(lacksBlades(next)).toBe(false);
  });
});
