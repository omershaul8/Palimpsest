import { describe, expect, it } from 'vitest';
import { setScore } from './byHand';
import { applyLevelUp, cleanLevelDraft, newLevelDraft, undoLevelUp } from './levelup';
import { newCharacter } from './character';
import { highestBase, noteRaise, scoreTable, setBase, sourceGroups, startLog } from './scores';
import type { Character } from './types';

const base = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };
const at3 = (extra: Partial<Character> = {}): Character => ({
  ...newCharacter('2024', 'Test'), locked: true, background: 'Sage', species: 'Elf',
  classes: [{ name: 'Warlock', classId: 'warlock', level: 3, hitDie: 8, hitDiceUsed: 0 }],
  abilities: { ...base, con: 14, int: 14 }, ...extra,
});
const raise = (c: Character, mode: 'two' | 'split', abilities: ('cha' | 'con' | 'wis')[]) =>
  applyLevelUp(c, cleanLevelDraft(c, { ...newLevelDraft(c), classId: 'warlock', asi: { mode, abilities, featId: null } }));
/** Every row adds up. */
const addsUp = (c: Character) => { const t = scoreTable(c); for (const a of Object.keys(base) as (keyof typeof base)[]) expect(t.base![a] + t.columns.reduce((n, x) => n + (x.by[a] ?? 0), 0)).toBe(c.abilities[a]); return t; };

describe('where scores come from', () => {
  it('keeps the base and what the creator added, up to 20', () => {
    const log = startLog({ ...base, str: 18 }, [{ kind: 'start', from: 'Sage', by: { con: 1, int: 2 } }, { kind: 'feat', from: 'Strong', by: { str: 3 } }]);
    expect(log.raises).toEqual([{ kind: 'start', from: 'Sage', by: { con: 1, int: 2 } }, { kind: 'feat', from: 'Strong', by: { str: 2 } }]);
  });
  it('adds a level, a change by hand, and forgets the level when it is undone', () => {
    const c = at3({ scoreFrom: startLog(base, [{ kind: 'start', from: 'Sage', by: { con: 1, int: 2 } }]) });
    const up = raise(c, 'two', ['cha']);
    expect(addsUp(up).columns.map((x) => [x.title, x.by])).toEqual([['Sage', { con: 1, int: 2 }], ['Warlock 4', { cha: 2 }]]);
    const hand = setScore(up, 'dex', 12);
    expect(addsUp(hand).columns.at(-1)).toEqual({ title: 'By hand', by: { dex: -2 }, parts: [] });
    expect(undoLevelUp(up).scoreFrom).toEqual(c.scoreFrom);
  });
  it('works out an older character once the base is filled in', () => {
    const old = raise(at3(), 'two', ['cha']);
    delete old.scoreFrom; old.levelUndo = null;
    expect(scoreTable(old).base).toBeNull();
    const t = addsUp(setBase(old, base));
    expect(t.columns.map((x) => [x.title, x.by])).toEqual([['Sage', { con: 1, int: 2 }], ['Levels', { cha: 2 }]]);
    // Filling it in again starts over.
    expect(addsUp(setBase(setBase(old, { ...base, cha: 10 }), base))).toEqual(t);
  });
  it('says Other when more than one way fits', () => {
    const old = raise(at3(), 'split', ['con', 'wis']);
    delete old.scoreFrom; old.levelUndo = null;
    expect(addsUp(setBase(old, base)).columns.map((x) => x.title)).toEqual(['Other']);
  });
  it('keeps a level gained after the update apart, also before the base is filled in', () => {
    const up = raise(at3(), 'two', ['cha']);
    expect(scoreTable(up).columns.map((x) => x.title)).toEqual(['Warlock 4']);
    expect(highestBase(up).cha).toBe(8);
    expect(addsUp(setBase(up, base)).columns.map((x) => x.title)).toEqual(['Sage', 'Warlock 4']);
  });
  it('knows the bonuses of a 2014 race', () => {
    const c: Character = { ...newCharacter('2014', 'Test'), locked: true, species: 'Hill Dwarf', speciesId: 'dwarf', subraceId: 'hill-dwarf', abilities: { ...base, con: 15, wis: 11 } };
    expect(highestBase(c)).toEqual(base);
    expect(addsUp(setBase(c, base)).columns.map((x) => x.title)).toEqual(['Dwarf', 'Hill Dwarf']);
    const half: Character = { ...c, species: 'Half-Elf', speciesId: 'half-elf', subraceId: undefined, abilities: { ...base, str: 16, dex: 15, cha: 10 } };
    expect(addsUp(setBase(half, base)).columns.map((x) => [x.title, x.by])).toEqual([['Half-Elf', { str: 1, dex: 1, cha: 2 }]]);
  });
  it('writes nothing down when no score changed', () => { const c = at3(); expect(noteRaise(c, c, 'level', 'x')).toBe(c); });
  it('groups proficiencies by source', () => {
    const c = at3({ skills: { arcana: 2, stealth: 1, history: 1 }, saveProfs: ['wis'], profSources: { 'save:wis': ['Warlock (class)'], 'skill:arcana': ['Sage (background)'], 'expertise:arcana': ['Scholar'], 'skill:stealth': ['your own change'] } });
    expect(sourceGroups(c, 'save')).toEqual([{ source: 'Warlock', proficient: ['Wisdom'], expertise: [] }]);
    expect(sourceGroups(c, 'skill').map((g) => [g.source, g.proficient, g.expertise])).toEqual([['Sage', ['Arcana'], []], ['Scholar', [], ['Arcana']], ['By hand', ['Stealth'], []], ['Not recorded', ['History'], []]]);
  });
});
