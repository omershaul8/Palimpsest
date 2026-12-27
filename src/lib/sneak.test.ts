import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { addSrdItem } from './items';
import { SRD } from './srd';
import { sneakDice, sneakFor } from './sneak';
import type { Attack, Character, Edition, Feature } from './types';

const feature: Feature = { id: 's', name: 'Sneak Attack', source: 'Rogue', description: '', usesMax: 0, usesUsed: 0, recharge: 'long' };
const rogue = (level: number, edition: Edition = '2024'): Character => ({ ...newCharacter(edition), classes: [{ name: 'Fighter', level: 3, hitDie: 10, hitDiceUsed: 0 }, { name: 'Rogue', classId: 'rogue', level, hitDie: 8, hitDiceUsed: 0 }], features: [feature] });

describe('Sneak Attack', () => {
  it('grows at every odd rogue level', () => {
    expect([1, 2, 3, 5, 10, 11, 19, 20].map((l) => sneakDice(rogue(l)))).toEqual(['1d6', '1d6', '2d6', '3d6', '5d6', '6d6', '10d6', '10d6']);
    expect(sneakDice({ ...rogue(5), features: [] })).toBeNull();
    expect(sneakDice({ ...rogue(5), classes: [{ name: 'Fighter', level: 5, hitDie: 10, hitDiceUsed: 0 }] })).toBeNull();
  });

  it('fits finesse and ranged weapons only', () => {
    for (const e of ['2014', '2024'] as const) {
      const names = ['Dagger', 'Rapier', 'Shortbow', 'Mace', 'Handaxe'];
      const c = names.reduce((x, n) => addSrdItem(x, SRD[e], SRD[e].gear.find((g) => g.name === n)!.id), rogue(5, e));
      expect(c.attacks.map((a) => sneakFor(c, { kind: 'attack', attackId: a.id }))).toEqual(['3d6', '3d6', '3d6', null, null]);
    }
  });

  it('reads attacks added by hand, and never helps spells, checks or followers', () => {
    const by = (id: string, properties: string): Attack => ({ id, name: id, ability: 'dex', proficient: true, bonus: 0, damage: '1d6', damageType: '', range: '', properties, mastery: '' });
    const c = { ...rogue(3), attacks: [by('blade', 'Finesse, Thrown'), by('axe', 'Heavy'), by('unknown', '')] };
    expect(['blade', 'axe', 'unknown'].map((attackId) => sneakFor(c, { kind: 'damage', attackId }))).toEqual(['2d6', null, '2d6']);
    expect(sneakFor(c, { kind: 'attack', spell: true })).toBeNull();
    expect(sneakFor(c, { kind: 'check' })).toBeNull();
    expect(sneakFor(c, { kind: 'attack', attackId: 'blade', who: {} })).toBeNull();
  });
});
