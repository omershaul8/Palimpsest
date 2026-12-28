import { catalog } from './items';
import { BASE_SRD } from './srd';
import { describe, expect, it } from 'vitest';
import { CONTAINER_ICONS, iconByName, iconOf } from './containerIcons';
import { newCharacter } from './character';
import { containerInfo } from './containers';
import { addSrdItem, srdItem } from './items';
import { SRD } from './srd';

describe('the drawing of a container', () => {
  it('fits every container of the free rules', () => {
    const want: Record<string, string> = {
      Backpack: 'backpack', Sack: 'sack', Pouch: 'pouch', Basket: 'basket', Chest: 'chest', Barrel: 'barrel', Bucket: 'barrel', Saddlebags: 'saddlebags', Quiver: 'quiver',
      'Case, Crossbow Bolt': 'bolt-case', 'Case, Map or Scroll': 'map-case', 'Bag of Holding': 'magic-bag', 'Handy Haversack': 'backpack', 'Portable Hole': 'magic-bag', 'Efficient Quiver': 'quiver', 'Bag of Devouring': 'magic-bag',
    };
    for (const e of ['2014', '2024'] as const) for (const g of SRD[e].gear) {
      const item = srdItem(SRD[e], g.id)!;
      if (containerInfo(e, item)) expect([g.name, iconOf(item)]).toEqual([g.name, Object.entries(want).find(([n]) => n.toLowerCase() === g.name.toLowerCase())?.[1]]);
    }
  });
  it('stays when a container is renamed, and follows the box a pack comes in', () => {
    const c = addSrdItem(newCharacter('2024'), SRD['2024'], 'explorers-pack');
    const box = c.items.find((i) => i.srdId === 'backpack')!;
    expect([box.name, iconOf(box), iconOf({ ...box, name: 'My treasure chest' })]).toEqual(["Explorer's Pack", 'backpack', 'backpack']);
  });
  it('goes by the name of a custom one, until the player chooses', () => {
    const icon = (name: string, container = {}) => iconOf({ name, container });
    expect(['Old sea chest', 'Saddle bag', 'Tool box', 'Spell scroll tube', 'Belt purse', 'Hiking pack', 'Bag of plenty', 'Potato bag', '', 'Grandma'].map((n) => icon(n)))
      .toEqual(['chest', 'saddlebags', 'crate', 'map-case', 'pouch', 'backpack', 'magic-bag', 'sack', 'sack', 'sack']);
    expect(icon('Star satin', { weightless: true })).toBe('magic-bag');
    expect(icon('Old sea chest', { icon: 'barrel' })).toBe('barrel');
    expect(iconByName({ name: 'Old sea chest', container: { icon: 'barrel' } })).toBe('chest');
    expect(new Set(CONTAINER_ICONS.map((i) => i.id)).size).toBe(12);
  });
});

describe('the Add item list', () => {
  it('shows every container of the free rules as one, with its drawing', () => {
    for (const edition of ['2014', '2024'] as const) {
      const list = catalog(BASE_SRD[edition]);
      const bag = list.find((e) => e.id === 'bag-of-holding')!;
      expect([bag.icon, bag.detail, bag.also]).toEqual(['magic-bag', 'Container · uncommon', 'container']);
      expect(list.find((e) => e.id === 'backpack')!.icon).toBe('backpack');
      // Not everything called a bag is one, and a pack is a pack.
      expect(list.find((e) => e.id === 'bag-of-beans')!.icon).toBeUndefined();
      expect(list.filter((e) => e.group === 'pack' && e.icon)).toEqual([]);
    }
  });
});
