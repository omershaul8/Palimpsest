import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readBookFile } from './bookFile';
import { newCharacter } from './character';
import { newDraft, spellGroupOptions as draftOptions, spellGroups } from './creation';
import { applyBooks, mergeBooks } from './library';
import { applyLevelUp, cleanLevelDraft, levelChoiceOptions, levelChoices, levelSpellGroups, missedChoices, newLevelDraft, pickMissed, repairLevels, spellGroupOptions, spellSwapOptions, type LevelDraft } from './levelup';
import { findSpells } from './spells';
import { SRD } from './srd';
import type { Character, Edition } from './types';

const spells = [['Kind', 'cure-wounds'], ['Cruel', 'inflict-wounds']];
const book = {
  format: 'palimpsest-data', version: 1,
  sources: [{ id: 'TIDE 2014', name: 'Tidewrack Coast', rules: '2014' }],
  subclasses: [{
    id: 'saint-of-the-shoals', name: 'Saint of the Shoals', source: 'TIDE 2014', class: 'sorcerer', alsoLearns: ['cleric'],
    features: [
      { level: 1, name: 'Sea Prayer', text: 'You also learn from the cleric list.', choose: { count: 1, label: 'Calling', from: spells.map(([name, spell]) => ({ name, text: name, gives: { spells: [{ spell }] } })) } },
      { level: 1, name: 'Blessed by the Tide', text: 'Once.', uses: { max: 1, recharge: 'short rest' } },
    ],
  }],
};
const ID = 'TIDE 2014:saint-of-the-shoals';
beforeAll(() => applyBooks(mergeBooks([], readBookFile(JSON.stringify(book)), () => true, () => false).map((b) => ({ ...b, on: true }))));
afterAll(() => applyBooks([]));

const hero = (edition: Edition, level: number, sub?: string): Character => {
  const k = SRD[edition].classes.find((x) => x.id === 'sorcerer')!;
  return { ...newCharacter(edition, 'Test'), locked: true, bothEditions: true, abilities: { str: 10, dex: 14, con: 14, int: 10, wis: 10, cha: 16 }, hp: { max: 8, current: 8, temp: 0 },
    classes: [{ name: k.name, classId: 'sorcerer', level, hitDie: 6, hitDiceUsed: 0, ...(sub ? { subclass: 'Saint of the Shoals', subclassId: sub } : {}) }] };
};
const onlyCleric = (e: Edition, level: number) => SRD[e].spells.filter((s) => s.level === level && s.classes.includes('cleric') && !s.classes.includes('sorcerer')).map((s) => s.id);
const draft = (c: Character, over: Partial<LevelDraft>) => cleanLevelDraft(c, { ...newLevelDraft(c), ...over });

describe('a subclass that learns from another class’s list', () => {
  it('offers both lists in the 2014 creator, and gives only the picked spell', () => {
    const d = { ...newDraft('2014'), classId: 'sorcerer', subclassId: ID };
    const group = (key: string) => spellGroups(d).find((g) => g.key === key)!;
    expect(group('class-cantrips').options).toEqual(expect.arrayContaining(onlyCleric('2014', 0)));
    expect(group('class-level1').options).toEqual(expect.arrayContaining(onlyCleric('2014', 1)));
    expect(group('class-level1').hint).toBe('Spells you know, from the Sorcerer and Cleric lists.');
    const picked = { ...d, classChoices: { [SRD['2014'].classes.find((x) => x.id === 'sorcerer')!.subclasses.find((s) => s.id === ID)!.choices[0].id]: ['Kind'] } };
    const options = draftOptions(picked, group('class-level1'));
    expect(options).not.toContain('cure-wounds');
    expect(options).toContain('inflict-wounds');
    const plain = { ...d, subclassId: SRD['2014'].classes.find((x) => x.id === 'sorcerer')!.subclasses[0].id };
    expect(spellGroups(plain).find((g) => g.key === 'class-level1')!.options).not.toContain('bless');
  });

  it('offers both lists at Level up, for new spells and swaps', () => {
    const c: Character = { ...hero('2014', 2, ID), spells: [] };
    const d = draft(c, {});
    expect(levelSpellGroups(c, d).find((g) => g.key === 'spells')!.options).toEqual(expect.arrayContaining(onlyCleric('2014', 2)));
    const known = { ...c, spells: [{ id: 's', srdId: 'shield', name: 'Shield', level: 1, prepared: true, source: 'Sorcerer' }] as unknown as Character['spells'] };
    expect(spellSwapOptions(known, draft(known, {}))!.to).toContain('spiritual-weapon');
    expect(findSpells(SRD['2014'], c, { q: 'spiritual weapon', level: null, mineOnly: true })).toHaveLength(1);
  });

  it('works for a 2024 sorcerer, who picks the subclass at level 3', () => {
    const c = hero('2024', 2), sub = `2014:${ID}`;
    let d = draft(c, { subclassId: sub });
    const ch = levelChoices(c, d).find((x) => x.label === 'Calling')!;
    expect(levelChoiceOptions(c, d, ch)).toEqual(['Kind', 'Cruel']);
    d = draft(c, { subclassId: sub, choices: { ...d.choices, [ch.id]: ['Kind'] } });
    const g = levelSpellGroups(c, d).find((x) => x.key === 'spells')!;
    // Two more prepared at level 3, not everything a level 3 sorcerer prepares.
    expect(g.count).toBe(levelSpellGroups(c, draft(c, {})).find((x) => x.key === 'spells')!.count);
    const options = spellGroupOptions(c, d, g);
    expect(options).toEqual(expect.arrayContaining(['bless', 'spiritual-weapon']));
    expect(options).not.toContain('cure-wounds');
    const up = applyLevelUp(c, { ...d, spells: { [g.key]: ['bless', 'spiritual-weapon'].slice(0, g.count) } });
    expect(up.spells.filter((s) => /Wounds/.test(s.name)).map((s) => [s.name, s.source, s.ability])).toEqual([['Cure Wounds', 'Sorcerer', 'cha']]);
  });

  it('puts right a sheet from before: one spell instead of all, no doubled counter', () => {
    const late = (id: string, name: string) => ({ id, srdId: id, name, level: 1, prepared: true, source: 'Saint of the Shoals' });
    const old = { ...hero('2014', 3, ID), spells: [late('cure-wounds', 'Cure Wounds'), late('inflict-wounds', 'Inflict Wounds')] as unknown as Character['spells'],
      features: ['Blessed by the Tide', 'Blessed by Tide'].map((name, i) => ({ id: name, name, source: 'Saint of the Shoals', description: i ? `Counts the uses of ${name}.` : 'Once.', usesMax: 1, usesUsed: 0, recharge: 'short' as const })) };
    const c = repairLevels(old);
    expect(c.features.filter((f) => f.name.startsWith('Blessed')).map((f) => f.name)).toEqual(['Blessed by the Tide']);
    const m = missedChoices(c).find((x) => x.choice.label === 'Calling')!;
    const done = pickMissed(c, m, ['Cruel']);
    expect(done.spells.map((s) => s.name)).toEqual(['Inflict Wounds']);
    expect(missedChoices(done).some((x) => x.choice.label === 'Calling')).toBe(false);
  });
});
