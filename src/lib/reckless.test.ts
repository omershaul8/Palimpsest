import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { passTurn } from './passTurn';
import { restorePresence, startRage, watchRage } from './rage';
import { brutalStrike, canReckless, toggleBlow } from './reckless';
import { applyDamage } from './rules';
import { rollSituations } from './situations';
import { newTurn } from './turn';
import type { Attack, Character, Edition, Feature, Item } from './types';

const feat = (name: string, over: Partial<Feature> = {}): Feature => ({ id: name, name, source: 'Barbarian', description: '', usesMax: 0, usesUsed: 0, recharge: 'long', ...over }) as Feature;
const bag = (id: string, over: object = {}): Item => ({ id, name: id, qty: 1, equipped: true, weapon: { damage: '2d6', damageType: 'slashing', range: '', properties: [], ...over } }) as unknown as Item;
const attack = (id: string, ability: 'str' | 'dex', damage = '2d6'): Attack => ({ id, itemId: id, name: id, ability, proficient: true, bonus: 0, damage, damageType: 'slashing', range: '', properties: '', mastery: '' }) as Attack;
function hero(edition: Edition, level: number, ...names: string[]): Character {
  const c = newCharacter(edition);
  return {
    ...c, abilities: { ...c.abilities, str: 18 }, hp: { max: 50, current: 50, temp: 0 }, classes: [{ name: 'Barbarian', classId: 'barbarian', level, hitDie: 12, hitDiceUsed: 0 }],
    features: [feat('Rage', { usesMax: 3 }), feat('Reckless Attack'), ...names.map((n) => feat(n))],
    items: [bag('sword'), bag('bow', { ranged: true }), bag('javelin', { properties: ['Thrown'] }), bag('dagger')],
    attacks: [attack('sword', 'str'), attack('bow', 'str'), attack('javelin', 'str', '1d6'), attack('dagger', 'dex', '1d4')],
  } as Character;
}
const wild = (c: Character): Character => ({ ...c, turn: { ...c.turn, reckless: true } });
const notes = (c: Character, attackId: string, reaction?: boolean) => rollSituations(c, { kind: 'attack', attackId, reaction }).notes.map((n) => n.effect);

describe('Reckless Attack', () => {
  it('gives Strength attacks advantage until the next turn', () => {
    const c = wild(hero('2024', 5));
    expect([canReckless(c), notes(c, 'sword'), notes(c, 'sword', true), notes(c, 'bow'), notes(c, 'dagger')]).toEqual([true, ['adv'], ['adv'], ['adv'], []]);
    expect(notes(passTurn({ ...c }), 'sword')).toEqual([]);
  });
  it('is for melee attacks on your own turn in the 2014 rules', () => {
    const c = wild(hero('2014', 5));
    expect([notes(c, 'sword'), notes(c, 'sword', true), notes(c, 'bow'), notes(c, 'javelin')]).toEqual([['adv'], [], [], ['adv', 'info']]);
  });
});

describe('Brutal Critical and Brutal Strike', () => {
  it('adds weapon dice to a critical hit in melee', () => {
    const at = (l: number, id = 'sword') => rollSituations(hero('2014', l, 'Brutal Critical (1 die)'), { kind: 'attack', attackId: id }).options.map((o) => [o.dice, o.nat20, !!o.steady]);
    expect([at(9), at(13), at(17)]).toEqual([[['1d6', true, true]], [['2d6', true, true]], [['3d6', true, true]]]);
    expect([at(9, 'bow'), at(9, 'javelin')]).toEqual([[], [['1d6', true, false]]]);
    expect(rollSituations(hero('2014', 1, 'Savage Attacks'), { kind: 'attack', attackId: 'sword' }).options.map((o) => o.source)).toEqual(['Savage Attacks']);
  });
  it('offers Brutal Strike on a reckless attack, with more effects at higher levels', () => {
    const at = (l: number) => { const b = brutalStrike(wild(hero('2024', l, 'Brutal Strike')), { kind: 'attack', attackId: 'sword' }); return b && [b.dice, b.strikes.length, b.max]; };
    expect([at(9), at(13), at(17)]).toEqual([['1d10', 2, 1], ['1d10', 4, 1], ['2d10', 4, 2]]);
    const calm = hero('2024', 9, 'Brutal Strike');
    expect([brutalStrike(calm, { kind: 'attack', attackId: 'sword' }), brutalStrike(wild(calm), { kind: 'attack', attackId: 'sword', reaction: true }), brutalStrike(wild(calm), { kind: 'attack', attackId: 'dagger' })]).toEqual([null, null, null]);
    const [a, b, d] = brutalStrike(wild(hero('2024', 17, 'Brutal Strike')), { kind: 'attack', attackId: 'sword' })!.strikes;
    expect([toggleBlow([a], b, 1), toggleBlow([a, b], d, 2), toggleBlow([a], a, 1)]).toEqual([[b], [b, d], []]);
  });
});

describe('a rage running out', () => {
  const next = (c: Character) => passTurn({ ...c });
  const struck = (c: Character): Character => ({ ...c, turn: { ...newTurn(), struck: true } });
  const hurt = (c: Character) => watchRage(c, applyDamage(c, 5));
  it('asks after a turn without an attack or damage (2014)', () => {
    const c = startRage(hero('2014', 5));
    expect([next(c).rage, next(struck(c)).rage, next(hurt(c)).rage]).toEqual([{ fading: true }, {}, {}]);
    expect(next({ ...c, features: [...c.features, feat('Persistent Rage')] }).rage).toEqual({});
    expect(next(hero('2014', 5)).rage).toBeUndefined();
  });
  it('lasts to the end of the next turn, and damage doesn’t keep it (2024)', () => {
    const c = next(startRage(hero('2024', 5)));
    expect([c.rage, next(c).rage, next(hurt(c)).rage, next(struck(c)).rage]).toEqual([{}, { fading: true }, { fading: true }, {}]);
  });
  it('can be spent on Intimidating Presence (2024)', () => {
    const c = hero('2024', 14);
    const used = { ...c, features: [...c.features, feat('Intimidating Presence', { usesMax: 1, usesUsed: 1 })] };
    expect(restorePresence(used)!.features.map((f) => f.usesUsed)).toEqual([1, 0, 0]);
    expect([restorePresence(c), restorePresence({ ...used, edition: '2014' })]).toEqual([null, null]);
  });
});
