import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { addSrdItem } from './items';
import { SRD } from './srd';
import { sneakDice, sneakFor, sneakLeft, strikeMax, strikesOf, toggleStrike } from './sneak';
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

describe('Cunning Strike', () => {
  const data = SRD['2024'].classes.find((k) => k.id === 'rogue')!;
  /** A rogue with the real features of the free rules up to this level. */
  const real = (level: number): Character => ({
    ...rogue(level), classes: [{ name: 'Rogue', classId: 'rogue', level, hitDie: 8, hitDiceUsed: 0 }], abilities: { str: 10, dex: 18, con: 10, int: 10, wis: 10, cha: 10 },
    features: data.levels.slice(0, level).flatMap((l) => l.features ?? []).map((f, i) => ({ ...feature, id: String(i), name: f.name, description: f.desc })),
  });
  const costs = (c: Character) => strikesOf(c).map((s) => `${s.name} ${s.cost}`);

  it('comes at rogue level 5 and grows at 11 and 14', () => {
    expect(costs(real(4))).toEqual([]);
    expect(costs(real(5))).toEqual(['Poison 1', 'Trip 1', 'Withdraw 1']);
    expect([5, 10, 11, 20].map((l) => strikeMax(real(l)))).toEqual([1, 1, 2, 2]);
    expect(costs(real(14))).toEqual(['Poison 1', 'Trip 1', 'Withdraw 1', 'Daze 2', 'Obscure 3', 'Knock Out 6']);
  });

  it('works out the save DC and asks for the kit only when it is missing', () => {
    const c = real(5);
    expect(strikesOf(c)[1].text).toContain('DEX save, DC 15');
    expect(strikesOf(c)[0].text).toContain("Poisoner's Kit");
    const kit = SRD['2024'].gear.find((g) => /poisoner.s kit/i.test(g.name))!;
    expect(strikesOf(addSrdItem(c, SRD['2024'], kit.id))[0].text).not.toContain("Poisoner's Kit");
  });

  it('gives up dice, and swaps when there is no room', () => {
    const at5 = real(5), at14 = real(14);
    const [poison, trip, , daze, , knock] = strikesOf(at14);
    expect(sneakLeft('3d6', toggleStrike(at5, '3d6', [], trip))).toBe('2d6');
    expect(toggleStrike(at5, '3d6', [trip], poison)).toEqual([poison]);
    expect(toggleStrike(at5, '3d6', [trip], trip)).toEqual([]);
    expect(sneakLeft('7d6', toggleStrike(at14, '7d6', [trip], daze))).toBe('4d6');
    expect(toggleStrike(at14, '7d6', [daze], knock)).toEqual([knock]);
    expect(sneakLeft('7d6', toggleStrike(at14, '7d6', [trip], knock))).toBe('0');
    expect(toggleStrike(at14, '5d6', [trip], knock)).toEqual([trip]);
  });

  it("reads the effects of a book's subclass from its text", () => {
    const c = real(9);
    c.features.push({ ...feature, id: 'b', name: 'Harbour Tricks', description: 'You gain a new option.\n  Tangle (Cost: 2d6). The target must succeed on a Strength saving throw or lose its reaction.' });
    expect(strikesOf(c).at(-1)).toEqual({ id: 'tangle', name: 'Tangle', cost: 2, text: 'The target must succeed on a Strength saving throw or lose its reaction. (DC 16)' });
  });
});
