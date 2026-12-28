import { describe, expect, it } from 'vitest';
import { ITEM_ICONS, itemIconByName, itemIconOf } from './itemIcons';
import { checkEntry } from './bookFile';
import { containerInfo } from './containers';
import { srdItem } from './items';
import { SRD } from './srd';

const icon = (name: string, more = {}) => itemIconOf({ name, ...more });

describe('the drawing of an item', () => {
  it('fits what is in a Diplomat’s Pack and other everyday things', () => {
    const names = ['Clothes, Fine', 'Ink', 'Ink Pen', 'Lamp', 'Flask', 'Oil', 'Paper', 'Parchment', 'Perfume', 'Tinderbox', 'Rations', 'Rope', 'Torch', 'Waterskin', 'Bedroll', "Thieves' Tools", 'Ink (1 ounce bottle)', 'Ball bearings (bag of 1,000)'];
    expect(names.map((n) => icon(n))).toEqual(['clothes', 'ink', 'feather', 'lamp', 'flask', 'oil', 'paper', 'parchment', 'perfume', 'tinderbox', 'food', 'rope', 'torch', 'waterskin', 'bedroll', 'key', 'ink', 'balls']);
  });
  it('finds one for nearly everything in the free rules', () => {
    for (const e of ['2014', '2024'] as const) {
      const plain = SRD[e].gear.filter((g) => !g.contents.length).map((g) => srdItem(SRD[e], g.id)!).filter((i) => !containerInfo(e, i) && ['parcel', 'star'].includes(itemIconOf(i)));
      expect(plain.map((i) => i.name).sort()).toEqual([...(e === '2014' ? ['Alms box'] : []), 'Apparatus of the Crab', 'Instant Fortress', 'Well of Many Worlds'].sort());
    }
  });
  it('goes by the kind when the name says nothing, and by the ordinary weapon', () => {
    expect([icon('Moonwhisper', { kind: 'weapon' }), icon('Moonwhisper', { kind: 'weapon', weapon: { ranged: true } }), icon('Moonwhisper', { kind: 'weapon', baseId: 'battleaxe' }), icon('Ring of the Ram', { kind: 'ring' }), icon('Grandma’s secret'), icon('Grandma’s secret', { kind: 'wondrous' })])
      .toEqual(['sword', 'bow', 'axe', 'ring', 'parcel', 'star']);
  });
  it('is the chosen one before anything else', () => {
    expect([icon('Lamp', { icon: 'gem' }), itemIconByName({ name: 'Lamp', icon: 'gem' })]).toEqual(['gem', 'lamp']);
    expect(new Set(ITEM_ICONS.map((i) => i.id)).size).toBe(ITEM_ICONS.length);
  });
  it('can be named by a book, and a wrong name is reported', () => {
    const entry = (more: object) => checkEntry('items', { id: 'x', name: 'X', source: 'T', kind: 'gear', ...more }).errors;
    expect([entry({}), entry({ icon: 'lamp' }), entry({ icon: 'lamps' }).length]).toEqual([[], [], 1]);
  });
});
