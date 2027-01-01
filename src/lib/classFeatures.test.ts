import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { mightFloor } from './rage';
import { abilityScore, maxHp } from './rules';
import { rollSituations } from './situations';
import { SRD } from './srd';
import type { Character, Edition, Feature } from './types';

/** A barbarian with the features of the free rules. */
function hero(edition: Edition, level: number): Character {
  const k = SRD[edition].classes.find((x) => x.id === 'barbarian')!;
  const c = newCharacter(edition);
  const features = k.levels.filter((l) => l.level <= level).flatMap((l) => l.features).map((f, i) => ({ id: `f${i}`, name: f.name, source: 'Barbarian', description: f.desc, usesMax: 0, usesUsed: 0, recharge: 'long' }) as Feature);
  return { ...c, locked: true, features, abilities: { ...c.abilities, str: 20, con: 18 }, hp: { max: 200, current: 200, temp: 0 }, classes: [{ name: 'Barbarian', classId: 'barbarian', level, hitDie: 12, hitDiceUsed: 0 }] };
}

describe('class features that count by themselves', () => {
  it('Primal Champion raises Strength and Constitution, and hit points with them', () => {
    const at = (c: Character) => [abilityScore(c, 'str'), abilityScore(c, 'con'), maxHp(c)];
    expect([at(hero('2014', 19)), at(hero('2014', 20)), at(hero('2024', 20))]).toEqual([[20, 18, 200], [24, 22, 240], [24, 22, 240]]);
    const strong = (e: Edition) => { const c = hero(e, 20); return abilityScore({ ...c, abilities: { ...c.abilities, str: 22 } }, 'str'); };
    expect([strong('2014'), strong('2024')]).toEqual([24, 25]);
    expect(abilityScore({ ...hero('2014', 20), locked: false }, 'str')).toBe(20);
  });
  it('Danger Sense and Feral Instinct give advantage', () => {
    const notes = (c: Character, kind: 'save' | 'initiative') => rollSituations(c, { kind, ability: 'dex' });
    expect(notes(hero('2024', 7), 'save').notes.map((n) => n.effect)).toEqual(['adv']);
    expect(notes({ ...hero('2024', 7), conditions: ['Stunned'] }, 'save').notes).toEqual([]);
    const old = notes(hero('2014', 7), 'save');
    expect([old.notes.length, old.options.map((o) => [o.effect, o.on, o.label])]).toEqual([0, [['adv', false, 'Advantage against what you can see']]]);
    expect(notes({ ...hero('2014', 7), conditions: ['Blinded'] }, 'save').options).toEqual([]);
    expect([notes(hero('2014', 7), 'initiative').notes.length, notes(hero('2014', 6), 'initiative').notes.length]).toEqual([1, 0]);
  });
  it('Indomitable Might sets the least a Strength check can be', () => {
    const at = (e: Edition, kind: 'check' | 'save' | 'attack', ability = 'str') => mightFloor(hero(e, 18), { kind, ability });
    expect([at('2014', 'check'), at('2014', 'save'), at('2024', 'save'), at('2024', 'attack'), at('2024', 'check', 'dex')]).toEqual([20, 0, 20, 0, 0]);
    expect(mightFloor(hero('2024', 18), { kind: 'check', ability: 'dex' }, true)).toBe(20);
  });
});
