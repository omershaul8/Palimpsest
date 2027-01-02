import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { defenseList } from './defenses';
import { allBlocked, effectLine, effectsOf, turnEffect } from './itemEffects';
import { addSrdItem } from './items';
import { maxHp, speedBreakdown } from './rules';
import { SRD } from './srd';
import type { Character, Item } from './types';

const cloak = (more: Partial<Item> = {}): Item => ({ id: 'a', name: 'Cloak of Embers', qty: 1, weight: 1, equipped: true, attuned: false, kind: 'clothing', charges: { max: 3, used: 0, regain: 'all', when: 'dawn' },
  modifiers: [{ target: 'ac', amount: 1 }, { target: 'speed', amount: 10, switch: true, charges: 1 }, { target: 'resist:fire', amount: 0, switch: true, charges: 2 }, { target: 'hp', amount: 5, switch: true }], ...more });
const wearing = (it: Item): Character => ({ ...newCharacter('2024'), locked: true, items: [it] });
const speed = (c: Character) => speedBreakdown(c).total;
const used = (c: Character) => c.items[0].charges!.used;

describe('effects with a switch', () => {
  it('count only while they are on, and each takes its own charges', () => {
    const c = wearing(cloak()), base = speed(wearing(cloak({ modifiers: [] })));
    expect(speed(c)).toBe(base);
    const fast = turnEffect(c, 'a', 'modifiers', 1, true);
    expect([speed(fast), used(fast), defenseList(fast).some((d) => d.name.toLowerCase() === 'fire')]).toEqual([base + 10, 1, false]);
    const both = turnEffect(fast, 'a', 'modifiers', 2, true);
    expect([used(both), defenseList(both).some((d) => d.name.toLowerCase() === 'fire')]).toEqual([3, true]);
    const off = turnEffect(both, 'a', 'modifiers', 1, false);
    expect([speed(off), used(off)]).toEqual([base, 3]);
    expect(turnEffect(off, 'a', 'modifiers', 1, true)).toBe(off);
    expect(effectsOf(off.items[0]).map((e) => effectLine(off.items[0], e))).toEqual(['Needs 1 charge, 0 left', 'On', 'Costs nothing']);
  });
  it('carry the player’s own words, and keep them when turned on', () => {
    const own = cloak({ modifiers: [{ target: 'speed', amount: 10, switch: true, about: ' Warm. ' }] });
    expect(effectsOf(own)[0].about).toBe('Warm.');
    expect(turnEffect(wearing(own), 'a', 'modifiers', 0, true).items[0].modifiers![0]).toMatchObject({ on: true, about: ' Warm. ' });
  });
  it('need the item worn, and attuned if it asks for it', () => {
    const line = (more: Partial<Item>, on = false) => { const it = cloak(more); if (on) it.modifiers![1] = { ...it.modifiers![1], on: true }; return effectLine(it, effectsOf(it)[0]); };
    expect([line({}), line({ equipped: false }), line({ requiresAttunement: true }), line({ equipped: false }, true)]).toEqual(['Costs 1 charge', 'Costs 1 charge', 'Costs 1 charge', 'On, but it doesn’t count now']);
    expect([allBlocked(cloak()), allBlocked(cloak({ equipped: false })), allBlocked(cloak({ requiresAttunement: true }))]).toEqual(['', 'Equip it first', 'Attune to it first']);
    // A weapon's own extra damage doesn't wait for the equipped tick, so the others say it themselves.
    const axe = cloak({ equipped: false, charges: null, weapon: {} as Item['weapon'], onHit: [{ dice: '1d6', lasting: true }] });
    expect([allBlocked(axe), ...effectsOf(axe).map((e) => effectLine(axe, e))]).toEqual(['', 'Equip it first', 'Equip it first', 'Equip it first', 'Off']);
    const c = wearing(cloak({ equipped: false }));
    expect(turnEffect(c, 'a', 'modifiers', 1, true)).toBe(c);
  });
  it('without charges cost nothing, and hit points that go away are gone', () => {
    const c = wearing(cloak({ charges: null })), up = turnEffect(c, 'a', 'modifiers', 3, true);
    expect(maxHp(up)).toBe(maxHp(c) + 5);
    const full = { ...up, hp: { ...up.hp, current: maxHp(up) } };
    expect(turnEffect(full, 'a', 'modifiers', 3, false).hp.current).toBe(maxHp(c));
    expect(effectsOf(c.items[0]).map((e) => e.cost)).toEqual([0, 0, 0]);
  });
  it('a Flame Tongue lit before v1.247 stays lit until it is put out', () => {
    const c = addSrdItem(newCharacter('2024'), SRD['2024'], 'flame-tongue', 1, { base: 'longsword' });
    c.items[0] = { ...c.items[0], lit: true, attuned: true };
    const [fire] = effectsOf(c.items[0]);
    expect([fire.on, fire.at]).toEqual([true, 'onHit']);
    expect(effectsOf(turnEffect(c, c.items[0].id, 'onHit', fire.i, false).items[0])[0].on).toBe(false);
  });
});
