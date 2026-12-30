import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { idRules } from './editions';
import { srdItem } from './items';
import { asSpell, canCast, castList, castingItems, castings, castItem, chargesLeft, costWords, itemSpellLine, itemSpells, itemText, lastChargeRule, newCast, plainItem, readItemSpells, rollLastCharge, watchCharges } from './itemSpells';
import type { Character, Edition, Item } from './types';

const holding = (edition: Edition, ...names: string[]): Character => {
  const c = { ...newCharacter(), edition };
  c.spellcasting.ability = 'int';
  c.items = names.map((n, i) => ({ id: `i${i}`, notes: '', ...srdItem(idRules(c), idRules(c).gear.find((g) => g.name === n)!.id), equipped: true, attuned: true }) as Item);
  return c;
};
const read = (c: Character, i = 0) => itemSpells(c, c.items[i]).map((x) => `${x.spell.name} ${costWords(c.items[i], x)}`);

describe('what an item casts', () => {
  it('lists, tables and lines, in both editions', () => {
    expect(read(holding('2014', 'Staff of Fire'))).toEqual(['Burning Hands 1 charge', 'Fireball 3 charges', 'Wall of Fire 4 charges']);
    expect(read(holding('2024', 'Staff of Fire'))).toEqual(['Burning Hands 1 charge', 'Fireball 3 charges', 'Wall of Fire 4 charges']);
    expect(read(holding('2024', 'Ring of Animal Influence'))).toEqual(['Animal Friendship 1 charge', 'Fear 1 charge', 'Speak with Animals 1 charge']);
    expect(read(holding('2024', 'Ring of Fire Elemental Command'))).toContain('Fire Storm 4 charges');
    expect(read(holding('2024', 'Rod of Resurrection'))).toEqual(['Heal 1 charge', 'Resurrection 5 charges']);
    expect(read(holding('2024', 'Cubic Gate'))).toEqual(['Gate 1 charge', 'Plane Shift 1 charge']);
    expect(itemSpells(holding('2024', 'Staff of the Magi'), holding('2024', 'Staff of the Magi').items[0])).toHaveLength(19);
  });
  it('an item written by the player', () => {
    const own = (description: string) => {
      const c = { ...newCharacter(), edition: '2024' as Edition };
      c.items = [{ ...srdItem(idRules(c), idRules(c).gear.find((g) => g.name === 'Wand of Fireballs')!.id), id: 'i0', notes: '', srdId: undefined, name: 'Test Wand', description, charges: { max: 5, used: 0, regain: '1d4+1', when: 'dawn' } } as Item];
      return c;
    };
    const three = ['Magic Missile 1 charge', 'Fireball 3 charges', 'Fly 2 charges'];
    const last = " If you expend the wand's last charge, roll a d20. On a 1, the wand crumbles into ashes and is destroyed.";
    for (const t of [
      'You can expend 1 charge to cast Magic Missile, 3 charges to cast Fireball (save DC 15), or 2 charges to cast Fly.',
      'You can cast Magic Missile (1 charge), Fireball (3 charges, save DC 15), or Fly (2 charges) from this wand.',
      'You can cast Magic Missile for 1 charge, Fireball for 3 charges or Fly for 2 charges.',
      'You can expend charges to cast one of the following spells: Magic Missile (1 charge), Fireball (3 charges), or Fly (2 charges).',
    ]) {
      const c = own(t + last);
      expect(read(c).sort(), t).toEqual([...three].sort());
      expect(lastChargeRule(c.items[0].description!)?.roll).toBe(true);
    }
    expect(read(own('You can expend 1 charge to cast Fly or Fireball.'))).toEqual(['Fly 1 charge', 'Fireball 1 charge']);
  });
  it('the player\u2019s own list goes before the text', () => {
    const c = holding('2024', 'Wand of Fireballs'), wand = c.items[0];
    expect(castList(c, wand)).toMatchObject([{ id: 'fireball', name: 'Fireball', cost: 1, level: 3, dc: 15 }]);
    const fly = idRules(c).spells.find((s) => s.id === 'fly')!;
    wand.casts = [...castList(c, wand).map((x) => ({ ...x, cost: 2, upTo: undefined, dc: 17 })), newCast(wand, fly)];
    expect(read(c)).toEqual(['Fireball 2 charges', 'Fly 1 charge']);
    expect(itemSpellLine(c, wand, itemSpells(c, wand)[0], 3)).toContain('save DC 17');
    // Without charges only what is free stays; a spell whose book is off is skipped.
    wand.charges = null;
    wand.casts = [...wand.casts, { id: 'light', name: 'Light', cost: 0, level: 0 }, { id: 'X:gone', name: 'Gone Spell', cost: 0, level: 1 }];
    expect(read(c)).toEqual(['Light at will']);
    wand.casts = [];
    expect(read(c)).toEqual([]);
  });
  it('one use a day, at will, and darkness that is only the weather', () => {
    expect(read(holding('2014', 'Cloak of the Bat'))).toEqual(['Polymorph one use']);
    expect(read(holding('2014', 'Rod of Alertness'))).toContain('Detect Magic at will');
    expect(read(holding('2024', 'Hat of Disguise'))).toEqual(['Disguise Self at will']);
    expect(read(holding('2024', 'Chime of Opening'))).toEqual(['Knock limited uses']);
    for (const n of ['Robe of Eyes', 'Armor of Vulnerability', 'Efreeti Bottle', 'Wand of Paralysis']) expect(read(holding('2024', n))).toEqual([]);
  });
  it('more charges for a higher level', () => {
    const c = holding('2024', 'Wand of Fireballs', 'Staff of Healing'), x = itemSpells(c, c.items[0])[0];
    expect(castings(x)).toEqual([{ cost: 1, level: 3 }, { cost: 2, level: 4 }, { cost: 3, level: 5 }]);
    expect(itemSpellLine(c, c.items[0], x, 4)).toBe('DEX save DC 15 · 9d6 fire');
    expect(read(c, 1)[0]).toBe('Cure Wounds 1 to 4 charges');
    const old = holding('2014', 'Wand of Fireballs');
    expect(castings(itemSpells(old, old.items[0])[0]).at(-1)).toEqual({ cost: 7, level: 9 });
  });
  it('its own numbers, or yours', () => {
    const c = holding('2024', 'Circlet of Blasting', 'Staff of Fire');
    c.abilities.int = 18;
    expect(itemSpellLine(c, c.items[0], itemSpells(c, c.items[0])[0], 2)).toContain('+5 to hit');
    expect(itemSpellLine(c, c.items[1], itemSpells(c, c.items[1])[1], 3)).toContain('DC 14');
    c.spellcasting.ability = '';
    expect(itemSpellLine(c, c.items[1], itemSpells(c, c.items[1])[1], 3)).toContain('DC 10');
  });
  it('a custom item goes by its own words', () => {
    const spells = idRules(holding('2024')).spells;
    expect(readItemSpells('While holding it, you can expend 2 charges to cast Fireball (save DC 16) from it.', spells, { max: 5 })[0]).toMatchObject({ cost: 2, dc: 16, level: 3 });
    expect(readItemSpells('You can cast one of the spells below (save DC 14).\n\nSpell | Charge Cost\nFireball | 3\nWeb | 1\n\n01 | You cast Sleep.', spells, { max: 5 }).map((x) => [x.spell.name, x.cost, x.dc])).toEqual([['Fireball', 3, 14], ['Web', 1, 14]]);
    expect(readItemSpells('As an action, you can spend 3 charges and cast the Ice Storm spell.', spells, { max: 5 })[0].cost).toBe(3);
    expect(readItemSpells('When you cast Fireball, you can expend 1 charge to reroll its damage.', spells, { max: 5 })).toEqual([]);
    expect(readItemSpells('You have resistance to damage from Fireball.', spells, { max: 5 })).toEqual([]);
    expect(readItemSpells('If a creature casts Fireball at you, you can expend 1 charge to ignore it.', spells, { max: 5 })).toEqual([]);
  });
});

describe('casting', () => {
  it('spends the charges and the action, and starts concentration', () => {
    const c = holding('2024', 'Staff of Fire'), wall = itemSpells(c, c.items[0])[2];
    const n = castItem(c, 'i0', wall, 4)!;
    expect(chargesLeft(n.items[0])).toBe(6);
    expect(n.turn.action).toBe(true);
    expect(n.spellcasting.concentration).toBe('Wall of Fire');
    expect(castItem(n, 'i0', wall, 4)).toBeNull();
  });
  it('needs attunement and enough charges', () => {
    const c = holding('2024', 'Wand of Fireballs'), x = itemSpells(c, c.items[0])[0];
    c.items[0].charges!.used = 6;
    expect(castItem(c, 'i0', x, 2)).toBeNull();
    expect(canCast(c, c.items[0])).toBe(true);
    c.items[0].attuned = false;
    expect(castItem(c, 'i0', x, 1)).toBeNull();
    expect(castingItems(c)).toEqual([]);
  });
  it('takes the time the item says, or the spell’s own', () => {
    const old = holding('2014', 'Ring of Jumping'), cube = holding('2024', 'Cube of Force');
    expect(asSpell(old.items[0], itemSpells(old, old.items[0])[0]).castingTime).toBe('Bonus Action');
    const shield = itemSpells(cube, cube.items[0]).find((x) => x.spell.name === 'Shield')!;
    expect(castItem(cube, 'i0', shield, 1)!.turn).toMatchObject({ reaction: true, action: false });
  });
});

describe('the last charge', () => {
  it('is noticed however it was spent, and taken back', () => {
    const c = holding('2024', 'Wand of Fireballs');
    c.items[0].charges!.used = 6;
    const spent = watchCharges(c, castItem(c, 'i0', itemSpells(c, c.items[0])[0], 1)!);
    expect(spent.lastCharge).toBe('i0');
    expect(watchCharges(spent, c).lastCharge).toBeUndefined();
  });
  it('1 destroys, 20 can give charges back, the rest is nothing', () => {
    const wand = holding('2024', 'Wand of Fireballs'), power = holding('2024', 'Staff of Power'), striking = holding('2024', 'Staff of Striking');
    expect(rollLastCharge(wand, wand.items[0], 1)).toMatchObject({ end: 'gone', text: 'The wand crumbles into ashes and is destroyed.' });
    expect(rollLastCharge(wand, wand.items[0], 12)).toMatchObject({ text: 'Nothing happens.' });
    power.items[0].charges!.used = 20;
    expect(chargesLeft(rollLastCharge(power, power.items[0], 20).next.items[0])).toBeGreaterThan(2);
    expect(rollLastCharge(power, power.items[0], 1).next.items[0]).toMatchObject({ charges: null, magicBonus: 2 });
    expect(rollLastCharge(striking, striking.items[0], 1).end).toBe('plain');
    expect(plainItem(striking, 'i0').items[0]).toMatchObject({ charges: null, attuned: false, magicBonus: undefined });
  });
  it('a 20 keeps the pop-up open for its answer', () => {
    const c = holding('2024', 'Staff of Power');
    c.items[0].charges!.used = 20; c.lastCharge = 'i0';
    const r = rollLastCharge(c, c.items[0], 20);
    expect(watchCharges(c, { ...r.next, lastCharge: 'i0', rollLog: [] }).lastCharge).toBe('i0');
  });
  it('some items are simply spent', () => {
    const c = holding('2024', 'Ring of Three Wishes', 'Eyes of Charming');
    expect(lastChargeRule(itemText(c, c.items[0]))).toMatchObject({ roll: false });
    expect(lastChargeRule(itemText(c, c.items[1]))).toBeNull();
  });
});
