import { describe, expect, it } from 'vitest';
import art from '../data/item-art.json';
import { containerInfo } from './containers';
import { ITEM_ICONS } from './itemIcons';
import { srdItem } from './items';
import { FAMILIES, familyOfThing, kindByName, thingName } from './itemKinds';
import { SRD } from './srd';

describe('what a name says an item is', () => {
  it('reads everyday names', () => {
    const names = { 'Cloak of Embers': 'clothing', 'Ring of the Sword': 'ring', 'Flame Greatsword': 'weapon', 'Staff of Frost': 'staff', Quarterstaff: 'weapon', 'Crossbow bolts': 'ammunition', 'Dragon Scale Mail': 'armor', 'Arrow-Catching Shield': 'shield',
      'Bag of Plenty': 'container', 'Potion of Growth': 'potion', 'Spell scroll': 'scroll', 'Dried meat': 'food', Lute: 'instrument', Ruby: 'treasure', 'Grandma’s diary book': 'book', 'Oil lamp': 'gear', 'Ink pen': 'gear', 'Thieves’ tools': 'tool', 'Amulet of Tides': 'amulet', 'War pick': 'weapon', Gizmo: 'gear', '': 'gear' };
    expect(Object.fromEntries(Object.keys(names).map((n) => [n, kindByName(n)]))).toEqual(names);
  });
  it('agrees with the free rules for weapons, armor, rings and the like', () => {
    const sure = ['weapon', 'armor', 'shield', 'ammunition', 'ring', 'rod', 'staff', 'wand', 'potion', 'scroll'];
    const wrong = (['2014', '2024'] as const).flatMap((e) => SRD[e].gear.map((g) => srdItem(SRD[e], g.id)).filter((i) => i && !containerInfo(e, i) && sure.includes(i.kind ?? '')).filter((i) => kindByName(i!.name) !== i!.kind).map((i) => `${i!.name}: ${i!.kind}, read as ${kindByName(i!.name)}`));
    const all = (['2014', '2024'] as const).flatMap((e) => SRD[e].gear.map((g) => srdItem(SRD[e], g.id)).filter((i) => i && sure.includes(i.kind ?? ''))).length;
    if (wrong.length > all * 0.12) console.log([...new Set(wrong)].join('\n'));
    expect(wrong.length).toBeLessThanOrEqual(all * 0.12);
  });
});

describe('the families', () => {
  it('have every drawing, each thing once', () => {
    const all = FAMILIES.flatMap((f) => f.things);
    expect(ITEM_ICONS.filter((i) => !all.some((t) => t.icon === i.id)).map((i) => i.id)).toEqual([]);
    expect(new Set(all.map((t) => `${t.kind} ${t.icon}`)).size).toBe(all.length);
    expect([...ITEM_ICONS.map((i) => i.id), 'pack'].filter((i) => !(i in art))).toEqual([]);
  });
  it('open where the item is', () => {
    expect([familyOfThing('clothing', 'boots'), familyOfThing('weapon', 'staff'), familyOfThing('staff', 'staff'), familyOfThing('gear', 'rope'), familyOfThing('wondrous', 'boots')]).toEqual(['wear', 'fight', 'magic', 'carry', 'magic']);
    expect([thingName('weapon', 'staff'), thingName('staff', 'staff')]).toEqual(['Quarterstaff', 'Staff']);
  });
});
