import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { canKeep, carried, clash, containerInfo, fillOf, holderOf, isAway, itemsIn, packBox, packUp, weightOf } from './containers';
import { addItem, addSrdItem, attunedIn, canEquip, moveItem, removeItem, srdItem } from './items';
import { holdMain } from './hands';
import { SRD } from './srd';
import type { Character, Edition } from './types';

const bag = (edition: Edition, ...ids: (string | [string, number])[]): Character =>
  ids.reduce<Character>((c, x) => { const [id, n] = typeof x === 'string' ? [x, 1] as const : x; return addItem(c, srdItem(SRD[edition], id, n)!); }, newCharacter(edition));
const of = (c: Character, name: string) => c.items.find((i) => i.name === name)!;
const put = (c: Character, name: string, box: string | null, n?: number) => moveItem(c, of(c, name).id, box && of(c, box).id, n);

describe('what is a container', () => {
  it('knows those of both editions, and custom ones', () => {
    for (const e of ['2014', '2024'] as const) {
      const holds = (id: string) => { const it = srdItem(SRD[e], id); return it && containerInfo(e, it); };
      expect([holds('backpack')?.holds, holds('pouch')?.holds, holds('chest')?.holds, holds('quiver')?.pieces, holds('case-crossbow-bolt')?.pieces, holds('bag-of-holding')?.holds]).toEqual([30, 6, 300, 20, 20, 500]);
      expect(holds('torch')).toBeNull();
      expect(canEquip({ ...srdItem(SRD[e], 'bag-of-holding')!, id: 'b' })).toBe(false);
    }
    expect(containerInfo('2014', { name: 'Handy Haversack' })?.holds).toBe(120);
    expect(containerInfo('2024', { name: 'Handy Haversack' })?.holds).toBe(900);
    expect(containerInfo('2024', { name: 'Saddle box', container: { holds: 60 } })).toEqual({ holds: 60 });
  });
});

describe('weight', () => {
  it('counts what is in a backpack, not what is in a Bag of Holding or left behind', () => {
    let c = bag('2024', 'backpack', 'bag-of-holding', 'chest', ['torch', 6], 'rope', 'bedroll');
    const all = carried(c);
    c = put(c, 'Torch', 'Backpack');
    expect(carried(c)).toBe(all);
    expect(fillOf(c, of(c, 'Backpack'))).toEqual({ used: 6, max: 30, unit: 'lb', full: false });
    c = put(c, 'Rope', 'Bag of Holding');
    expect(carried(c)).toBe(all - 5);
    c = put(put(c, 'Rope', null), 'Backpack', 'Chest');
    c = { ...c, items: c.items.map((i) => (i.name === 'Chest' ? { ...i, away: true } : i)) };
    expect(isAway(c, of(c, 'Torch'))).toBe(true);
    expect(carried(c)).toBe(5 + 5 + 7);
    expect(weightOf(c, of(c, 'Chest'))).toBe(25 + 5 + 6);
  });
  it('says when a container is too full', () => {
    const c = put(bag('2024', 'pouch', ['torch', 7]), 'Torch', 'Pouch');
    expect(fillOf(c, of(c, 'Pouch'))).toMatchObject({ used: 7, max: 6, full: true });
  });
});

describe('moving', () => {
  it('moves part of a stack, and joins it again', () => {
    let c = put(bag('2024', 'backpack', ['torch', 6]), 'Torch', 'Backpack', 4);
    expect(c.items.filter((i) => i.name === 'Torch').map((i) => [i.qty, !!i.inside])).toEqual([[2, false], [4, true]]);
    c = put(c, 'Torch', 'Backpack');
    expect(c.items.filter((i) => i.name === 'Torch').map((i) => [i.qty, !!i.inside])).toEqual([[6, true]]);
    // New torches stay on you.
    expect(addSrdItem(c, SRD['2024'], 'torch', 1).items.filter((i) => i.name === 'Torch').map((i) => i.qty).sort()).toEqual([1, 6]);
  });
  it('gives each part of a weapon stack its attack, and unequips what is put away', () => {
    let c = bag('2024', 'backpack', ['dagger', 3]);
    c = { ...c, items: c.items.map((i) => (i.name === 'Dagger' ? { ...i, equipped: true } : i)) };
    c = put(c, 'Dagger', 'Backpack', 2);
    expect(c.items.filter((i) => i.name === 'Dagger').map((i) => [i.qty, i.equipped])).toEqual([[1, true], [2, false]]);
    expect(c.attacks).toHaveLength(2);
    // Taking it in hand takes it out.
    const stowed = c.items.find((i) => i.name === 'Dagger' && i.inside)!;
    expect(holdMain(c, stowed.id).items.find((i) => i.id === stowed.id)).toMatchObject({ equipped: true, inside: undefined });
  });
  it('refuses circles and takes contents along', () => {
    let c = put(put(bag('2024', 'backpack', 'pouch', 'rope'), 'Rope', 'Pouch'), 'Pouch', 'Backpack');
    expect(canKeep(c, of(c, 'Backpack'), of(c, 'Pouch'))).toBe(false);
    expect(put(c, 'Backpack', 'Pouch')).toBe(c);
    expect(fillOf(c, of(c, 'Backpack')).used).toBe(6);
    c = removeItem(c, of(c, 'Pouch').id);
    expect(holderOf(c, of(c, 'Rope'))?.name).toBe('Backpack');
    c = removeItem(c, of(c, 'Backpack').id);
    expect(holderOf(c, of(c, 'Rope'))).toBeNull();
  });
  it('warns about magic bags in each other, however deep', () => {
    let c = bag('2024', 'bag-of-holding', 'handy-haversack', 'pouch', 'sack');
    expect(clash(c, of(c, 'Bag of Holding'), of(c, 'Handy Haversack'))).toEqual(['Bag of Holding', 'Handy Haversack']);
    expect(clash(c, of(c, 'Pouch'), of(c, 'Bag of Holding'))).toBeNull();
    c = put(c, 'Handy Haversack', 'Sack');
    expect(clash(c, of(c, 'Sack'), of(c, 'Bag of Holding'))).not.toBeNull();
  });
  it('keeps attunement', () => {
    let c = bag('2024', 'chest', 'cloak-of-protection');
    c = { ...c, items: c.items.map((i) => (i.name === 'Chest' ? i : { ...i, attuned: true, equipped: true })) };
    c = put(c, 'Cloak of Protection', 'Chest');
    expect(of(c, 'Cloak of Protection')).toMatchObject({ attuned: true, equipped: false });
    expect(attunedIn(c, of(c, 'Chest')).map((i) => i.name)).toEqual(['Cloak of Protection']);
  });
});

describe('packs', () => {
  it('are packed in the creator too, and arrows go in the quiver', () => {
    const c = newCharacter('2024');
    const ids = ['backpack', 'bedroll', 'rations', 'torch', 'quiver', 'arrows'];
    let made: Character = { ...c, items: ids.map((id) => ({ ...srdItem(SRD['2024'], id, id === 'rations' ? 10 : id === 'arrows' ? 20 : 1)!, id })) };
    made = packUp(packUp(made, packBox('2024', made.items)!.id, ids.slice(1, 4)), 'quiver', ['arrows']);
    expect(made.items.map((i) => [i.id, i.inside])).toEqual([['backpack', undefined], ['bedroll', 'backpack'], ['rations', 'backpack'], ['torch', 'backpack'], ['quiver', undefined], ['arrows', 'quiver']]);
  });
  it('come with all their things in the backpack, also when that is too much, and nothing gets lost', () => {
    const tooFull: string[] = [];
    for (const e of ['2014', '2024'] as const) for (const pack of SRD[e].gear.filter((g) => g.contents.length)) {
      const c = addSrdItem(newCharacter(e), SRD[e], pack.id);
      expect([pack.id, c.items.reduce((n, i) => n + i.qty, 0)]).toEqual([pack.id, pack.contents.reduce((n, p) => n + p.qty, 0)]);
      const box = c.items.find((i) => i.name === pack.name);
      if (box) expect([pack.id, itemsIn(c, null).map((i) => i.name)]).toEqual([pack.id, [pack.name]]);
      if (box && fillOf(c, box).full) tooFull.push(`${e} ${pack.id}`);
    }
    expect(tooFull).toContain('2024 explorers-pack');
    const c = addSrdItem(newCharacter('2024'), SRD['2024'], 'explorers-pack');
    expect(itemsIn(c, of(c, "Explorer's Pack")).map((i) => i.name)).toContain('Rations');
    // A second pack brings its own backpack, called after the pack.
    const two = addSrdItem(c, SRD['2024'], 'scholars-pack');
    expect(two.items.filter((i) => i.srdId === 'backpack').map((i) => i.name)).toEqual(["Explorer's Pack", "Scholar's Pack"]);
    expect(two.items.some((i) => i.name === 'Backpack')).toBe(false);
  });
  it('a renamed container still holds things', () => {
    const c = addSrdItem(newCharacter('2024'), SRD['2024'], 'explorers-pack');
    const box = { ...of(c, "Explorer's Pack"), name: 'Old red bag' };
    expect(containerInfo('2024', box)?.holds).toBe(30);
    expect(containerInfo('2014', { name: 'Haversack', srdId: 'handy-haversack' })?.holds).toBe(120);
  });
});
