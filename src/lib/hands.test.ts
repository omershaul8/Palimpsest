import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { canPair, extraAttack, held, holdMain, holdOff, noExtraWhy, offChoices } from './hands';
import { addSrdItem } from './items';
import { SRD } from './srd';
import type { Character, Edition } from './types';

function hero(names: string[], over: Partial<Character> = {}, edition: Edition = '2024'): Character {
  const start: Character = { ...newCharacter(edition), abilities: { str: 10, dex: 16, con: 10, int: 10, wis: 10, cha: 10 }, ...over };
  return names.reduce((c, n) => { const [name, qty] = n.split(' x'); return addSrdItem(c, SRD[edition], SRD[edition].gear.find((g) => g.name === name)!.id, Number(qty ?? 1)); }, start);
}
const id = (c: Character, name: string) => c.items.find((i) => i.name === name)!.id;
const feature = (name: string) => ({ id: name, name, source: 'x', description: '', usesMax: 0, usesUsed: 0, recharge: '' }) as unknown as Character['features'][number];
const now = (c: Character) => { const h = held(c); return [h.main?.name, h.both ? 'both' : h.shield?.name ?? h.off?.name]; };

describe('off hand', () => {
  it('shows only with two weapons that go together', () => {
    expect(canPair(hero([]))).toBe(false);
    expect(canPair(hero(['Longsword', 'Dagger', 'Longbow', 'Shield']))).toBe(false);
    expect(canPair(hero(['Shortsword', 'Dagger']))).toBe(true);
    expect(canPair(hero(['Dagger']))).toBe(false);
    expect(canPair(hero(['Dagger x2']))).toBe(true);
    // 2024 allows a Light hand crossbow; 2014 asks for melee weapons.
    expect(canPair(hero(['Shortsword', 'Hand Crossbow']))).toBe(true);
    expect(canPair(hero(['Shortsword', 'Crossbow, hand'], {}, '2014'))).toBe(false);
    expect(canPair(hero(['Shortsword', 'Dagger'], {}, '2014'))).toBe(true);
  });

  it('follows Dual Wielder in both editions', () => {
    const feat = { features: [feature('Dual Wielder')] };
    expect(canPair(hero(['Longsword', 'Rapier'], feat, '2014'))).toBe(true);
    expect(canPair(hero(['Longsword', 'Rapier'], feat))).toBe(false);
    expect(extraAttack(hero(['Shortsword', 'Rapier'], feat))).toMatchObject({ attack: { name: 'Rapier' }, nick: false });
    expect(canPair(hero(['Greatsword', 'Dagger'], feat, '2014'))).toBe(false);
  });

  it('leaves the ability modifier out of the damage, unless it is negative or a fighting style keeps it', () => {
    const c = hero(['Shortsword', 'Dagger']);
    expect(extraAttack(c)).toMatchObject({ attack: { name: 'Dagger' }, toHit: 5, damage: '1d4', nick: true, mod: 3, style: false });
    for (const name of ['Fighting Style: Two Weapon Fighting', 'Fighting Style: Two-Weapon Fighting']) expect(extraAttack({ ...c, features: [feature(name)] })).toMatchObject({ damage: '1d4+3', style: true });
    const weak = hero(['Shortsword', 'Dagger'], { abilities: { str: 6, dex: 8, con: 10, int: 10, wis: 10, cha: 10 } });
    expect(extraAttack(weak)).toMatchObject({ damage: '1d4-1', mod: 0 });
    const magic = { ...c, items: c.items.map((i) => (i.name === 'Dagger' ? { ...i, magicBonus: 1 } : i)), attacks: c.attacks.map((a) => (a.name === 'Dagger' ? { ...a, bonus: 1 } : a)) };
    expect(extraAttack(magic)).toMatchObject({ toHit: 6, damage: '1d4+1' });
  });

  it('saves the bonus action only with a mastered Nick weapon in the off hand', () => {
    const c = hero(['Shortsword', 'Dagger']);
    const turned = holdMain(c, id(c, 'Dagger'));
    expect(now(turned)).toEqual(['Dagger', 'Shortsword']);
    expect(extraAttack(turned)).toMatchObject({ nick: false, swap: true });
    expect(extraAttack({ ...c, attacks: c.attacks.map((a) => ({ ...a, mastery: '' })) })).toMatchObject({ nick: false, swap: false });
    expect(extraAttack(hero(['Shortsword', 'Dagger'], {}, '2014'))).toMatchObject({ nick: false, swap: false });
  });

  it('keeps shield, off-hand weapon and two-handed weapons apart', () => {
    const c = hero(['Shortsword', 'Dagger', 'Longsword', 'Longbow', 'Shield']);
    expect(now(c)).toEqual(['Shortsword', 'Dagger']);
    const guarded = holdOff(c, id(c, 'Shield'));
    expect([now(guarded), extraAttack(guarded), guarded.items.find((i) => i.name === 'Shield')!.equipped]).toEqual([['Shortsword', 'Shield'], null, true]);
    // Changing the main weapon keeps the shield; a bow needs both hands.
    expect(now(holdMain(guarded, id(c, 'Longsword')))).toEqual(['Longsword', 'Shield']);
    const bow = holdMain(guarded, id(c, 'Longbow'));
    expect([now(bow), bow.items.find((i) => i.name === 'Shield')!.equipped]).toEqual([['Longbow', 'both'], false]);
    expect(now(holdOff(bow, id(c, 'Dagger')))).toEqual(['Shortsword', 'Dagger']);
    // Back to a second weapon: the shield goes away.
    const pair = holdOff(guarded, id(c, 'Dagger'));
    expect([now(pair), pair.items.find((i) => i.name === 'Shield')!.equipped]).toEqual([['Shortsword', 'Dagger'], false]);
    expect(now(holdOff(pair, null))).toEqual(['Shortsword', undefined]);
    expect(noExtraWhy(holdMain(pair, id(c, 'Longsword')))).toBe('No extra attack: Longsword isn’t Light.');
    expect(offChoices(c).map((i) => i.name)).toEqual(['Dagger', 'Longsword', 'Shield']);
  });

  it('holds two of a stack, and lets go of what is gone', () => {
    const two = hero(['Dagger x2']);
    expect(now(two)).toEqual(['Dagger', 'Dagger']);
    const picked = holdOff(two, two.items[0].id);
    expect(now({ ...picked, items: picked.items.map((i) => ({ ...i, qty: 1 })) })).toEqual(['Dagger', undefined]);
    const c = hero(['Shortsword', 'Dagger']);
    expect(now({ ...c, hands: { main: 'gone', off: 'gone' } })).toEqual(['Shortsword', undefined]);
  });
});
