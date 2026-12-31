import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readBookFile } from './bookFile';
import { applyBooks, mergeBooks } from './library';
import { readOlderSubclass } from './olderBook';
import { SRD } from './srd';

const text = 'You can choose the new spell from the cleric spell list or the sorcerer spell list.\nAlso, choose a tide. You learn an additional spell based on that tide.\n\nTides:\nTide | Spell\nHigh | cure wounds\nLow | inflict wounds';
const old = {
  id: 'saint-of-the-shoals', name: 'Saint of the Shoals', source: 'TIDE 2014', class: 'sorcerer',
  spells: [{ level: 1, spell: 'cure-wounds' }, { level: 1, spell: 'inflict-wounds' }],
  features: [
    { level: 1, name: 'Sea Prayer', text },
    { level: 1, name: 'Blessed by the Tide', text: 'Once.', uses: { max: 1, recharge: 'short rest' } },
    { level: 1, name: 'Blessed by Tide', text: 'Counts the uses of Blessed by Tide.', uses: { max: 1, recharge: 'short rest' } },
  ],
};
beforeAll(() => applyBooks(mergeBooks([], readBookFile(JSON.stringify({ format: 'palimpsest-data', version: 1, sources: [{ id: 'TIDE 2014', name: 'Tidewrack Coast', rules: '2014' }], subclasses: [old] })), () => true, () => false).map((b) => ({ ...b, on: true }))));
afterAll(() => applyBooks([]));

describe('a subclass from an older book file', () => {
  it('asks for one spell of the table, learns from both lists and lists a feature once', () => {
    const sub = SRD['2014'].classes.find((c) => c.id === 'sorcerer')!.subclasses.find((s) => s.name === old.name)!;
    expect(sub.spells).toEqual([]);
    expect(sub.choices[0]).toMatchObject({ label: 'Sea Tide', count: 1, late: true });
    expect(sub.choices[0].options!.map((o) => o.name)).toEqual(['High', 'Low']);
    expect(sub.alsoLists).toEqual(['cleric']);
    expect(sub.features.map((f) => f.name)).not.toContain('Blessed by Tide');
  });

  it('leaves everything else alone', () => {
    const given = { ...old, features: [{ level: 1, name: 'Sea Prayer', text: 'These spells are always prepared.\nTide | Spell\nHigh | cure wounds\nLow | inflict wounds' }, { level: 1, name: 'Undertow', text: 'Counts the uses of Undertow.', uses: { max: 1 } }] };
    expect(readOlderSubclass(given)).toBe(given);
    const own = { ...old, alsoLearns: ['druid'] };
    expect(readOlderSubclass(own).alsoLearns).toEqual(['druid']);
  });
});
