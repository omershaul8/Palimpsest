import { afterEach, describe, expect, it } from 'vitest';
import { readBookFile, type Raw } from './bookFile';
import { cleanDraft, masteryWeapons, newDraft, type Draft } from './creation';
import { addSrdItem } from './items';
import { masteryOptions, newLevelDraft, repairLevels } from './levelup';
import { applyBooks, mergeBooks } from './library';
import { newCharacter } from './character';
import { BASE_SRD, SRD } from './srd';
import type { Character } from './types';
import { masteryKinds } from './weaponKinds';

const dagger = { category: 'simple', type: 'melee', damage: '1d4', damageType: 'piercing', range: '20/60', properties: ['Finesse', 'Light', 'Thrown'], mastery: 'Nick' };
const scimitar = { category: 'martial', type: 'melee', damage: '1d6', damageType: 'slashing', properties: ['Finesse', 'Light'], mastery: 'Nick' };
const flail = { category: 'simple', type: 'melee', damage: '1d8', damageType: 'bludgeoning', properties: [], mastery: 'Sap' };
const hook = { category: 'martial', type: 'melee', damage: '1d10', damageType: 'slashing', properties: ['Finesse'], mastery: 'Vex' };
const item = (id: string, name: string, weapon: Raw, more: Raw = {}): Raw => ({ id, name, source: 'T', kind: 'weapon', weapon, ...more });
const load = () => {
  const file = readBookFile(JSON.stringify({ format: 'palimpsest-data', version: 1, sources: [{ id: 'T', name: 'Test', rules: '2024' }], items: [
    item('dagger-1', 'Dagger +1', dagger, { magicBonus: 1 }), item('dagger-2', '+2 Dagger', dagger), item('venom', 'Dagger of Venom', dagger, { rarity: 'rare' }),
    item('tide-edge', 'Tide Edge', scimitar, { rarity: 'rare', attunement: true }), item('flail-1', 'Flail +1', flail, { magicBonus: 1 }),
    item('hook', 'Hook Blade', hook), item('hook-1', 'Hook Blade +1', hook, { magicBonus: 1 }), item('odd', 'Moon Ring', { ...hook, damage: '2d4' }, { rarity: 'rare' }),
    item('club', 'Club', { category: 'simple', type: 'melee', damage: '1d4', damageType: 'bludgeoning', properties: ['Light'], mastery: 'Slow' }),
  ] }));
  expect(file.books.flatMap((b) => b.entries.flatMap((e) => e.errors))).toEqual([]);
  applyBooks(mergeBooks([], file, () => true, () => true));
};
afterEach(() => applyBooks([]));

describe('magic weapons from books', () => {
  it('count as their ordinary weapon, by name or by stats', () => {
    load();
    const base = (id: string) => SRD['2024'].weapons.find((w) => w.id === `T:${id}`)!.base;
    expect(['dagger-1', 'dagger-2', 'venom'].map(base)).toEqual(['dagger', 'dagger', 'dagger']);
    expect([base('tide-edge'), base('flail-1'), base('hook-1')]).toEqual(['scimitar', 'flail', 'T:hook']);
    expect([base('hook'), base('odd'), base('club')]).toEqual([undefined, undefined, undefined]);
  });

  it('are left out of Weapon Mastery in the creator and in Level up, and out of starting equipment', () => {
    const plain = masteryKinds(BASE_SRD['2024']).map((w) => w.name);
    load();
    expect(masteryKinds(SRD['2024']).map((w) => w.name)).toEqual([...plain, 'Hook Blade', 'Moon Ring']);
    const d: Draft = { ...newDraft('2024'), classId: 'rogue' };
    const names = masteryWeapons(d).map((w) => w.name);
    expect(names).toContain('Dagger');
    expect(names.filter((n) => /\+|Venom|Tide|Flail/.test(n))).toEqual([]);
    expect(cleanDraft({ ...d, picks: { masteries: ['T:dagger-1', 'scimitar'] } }).picks.masteries).toEqual(['scimitar']);
    const c = { ...newCharacter('2024'), classes: [{ id: 'k', name: 'Fighter', classId: 'fighter', subclass: '', level: 3, hitDie: 10, hitDiceUsed: 0 }] };
    expect(masteryOptions(c, { ...newLevelDraft(c), classId: 'fighter' }).filter((w) => /\+/.test(w.name))).toEqual([]);
    expect(SRD['2024'].categories['simple-weapons']).toContain('T:club');
    expect(SRD['2024'].categories['simple-weapons']).not.toContain('T:dagger-2');
  });

  it('get the mastery and the training of the ordinary weapon', () => {
    load();
    const c: Character = { ...newCharacter('2024'), locked: true, masteries: 'Dagger (Nick), Scimitar (Nick)', profSources: { 'weapon:Dagger': ['Test'], 'weapon:Scimitar': ['Test'] } };
    const got = ['T:venom', 'T:tide-edge', 'T:flail-1'].reduce((x, id) => addSrdItem(x, SRD['2024'], id), c);
    expect(got.attacks.map((a) => [a.mastery, a.proficient])).toEqual([['Nick', true], ['Nick', true], ['', false]]);
  });

  it('are corrected on characters made before', () => {
    load();
    const c = addSrdItem({ ...newCharacter('2024'), locked: true, masteries: 'Dagger +1 (Nick), Shortsword (Vex)', profSources: {} }, SRD['2024'], 'T:tide-edge');
    const old = { ...c, items: c.items.map(({ baseId: _b, ...i }) => i) };
    const now = repairLevels(old);
    expect(now.masteries).toBe('Dagger (Nick), Shortsword (Vex)');
    expect(now.items[0].baseId).toBe('scimitar');
    expect(repairLevels(now)).toBe(now);
  });
});
