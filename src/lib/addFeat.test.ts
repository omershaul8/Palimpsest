import { afterEach, describe, expect, it } from 'vitest';
import { ADDED, addFeat, addIssues, allFeats, canAddFeat, findFeats, newCustomFeat, newPicked, removeFeat, saveCustomFeat } from './addFeat';
import { newCharacter } from './character';
import { applyLevelUp, cleanLevelDraft, newLevelDraft, undoLevelUp } from './levelup';
import { defenseList } from './defenses';
import { abilityScore, itemBonus, maxHp } from './rules';
import { SRD, type SrdLevelFeat } from './srd';
import type { Character } from './types';

const levelFeats = [...SRD['2024'].levelFeats];
afterEach(() => { SRD['2024'].levelFeats = [...levelFeats]; });

function hero(over: Partial<Character> = {}): Character {
  const c = newCharacter('2024', 'Test');
  return { ...c, locked: true, classes: [{ name: 'Rogue', classId: 'rogue', level: 3, hitDie: 8, hitDiceUsed: 0 }], abilities: { str: 10, dex: 17, con: 13, int: 12, wis: 12, cha: 10 },
    hp: { max: 20, current: 20, temp: 0 }, profSources: { 'skill:stealth': ['Rogue (class)'], 'language:Common': ['Everyone'] }, skills: { stealth: 1 }, otherProfs: 'Languages: Common', ...over };
}
const feat = (c: Character, name: string) => allFeats(c).find((f) => f.name === name)!;
/** Without the times and the undo copy, which differ anyway. */
const plain = (c: Character) => ({ ...c, updatedAt: 0, levelUndo: null });
const book: SrdLevelFeat = { id: 'T:sturdy', name: 'Sturdy', type: 'general', desc: 'Made up.', minLevel: 4, scoreAny: [], increase: ['con'], maxScore: 20,
  fx: { hpPerLevel: 2, modifiers: [{ target: 'initiative', amount: 1 }], grants: { skills: ['athletics'], armor: ['Shields'] }, spells: [{ level: 1, id: 'light' }, { level: 4, id: 'shield' }] } };

describe('feats added by hand', () => {
  it('lists origin feats, fighting styles and boons, with what is missing', () => {
    const c = hero();
    const rows = findFeats(c, { q: '', type: null, book: null, fits: false });
    expect(rows.map((r) => r.feat.name)).toEqual(expect.arrayContaining(['Alert', 'Skilled', 'Grappler', 'Boon of Fate', 'Defense']));
    expect(rows.find((r) => r.feat.name === 'Grappler')!.lacks).toEqual(['level 4']);
    expect(findFeats(c, { q: '', type: null, book: null, fits: true }).some((r) => r.feat.name === 'Grappler')).toBe(false);
    expect(findFeats(c, { q: 'boon', type: 'origin', book: null, fits: false })).toEqual([]);
  });

  it('adds a feat with a score to pick, below its level, and takes it off again', () => {
    const c = hero(), f = feat(c, 'Grappler');
    const p = newPicked();
    expect(addIssues(c, f, p)).toHaveLength(1);
    p.answers.raise = ['dex'];
    expect(addIssues(c, f, p)).toEqual([]);
    const n = addFeat(c, f, p);
    expect(n.abilities.dex).toBe(18);
    expect(n.features[0]).toMatchObject({ name: 'Grappler', source: ADDED, raised: { dex: 1 } });
    expect(canAddFeat(n, f)).toBe(false);
    expect(plain(removeFeat(n, n.features[0].id))).toEqual(plain(c));
  });

  it('gives everything a book feat says, and takes all of it back', () => {
    SRD['2024'].levelFeats.push(book);
    const c = hero();
    const n = addFeat(c, book, newPicked());
    expect(n.abilities.con).toBe(14);
    expect(n.hp).toMatchObject({ max: 29, current: 29 }); // +2 a level and +1 CON modifier, at level 3
    expect(n.skills.athletics).toBe(1);
    expect(n.otherProfs).toContain('Armor: Shields');
    expect(itemBonus(n, 'initiative')).toBe(1);
    expect(n.spells.map((s) => s.name)).toEqual(['Light']);
    expect(plain(removeFeat(n, n.features[0].id))).toEqual(plain(c));
    // A spell that came with a later level goes too.
    const up = applyLevelUp(n, cleanLevelDraft(n, { ...newLevelDraft(n), classId: 'rogue', asi: { mode: 'two', abilities: ['dex'], featId: null } }));
    expect(up.spells.map((s) => s.name)).toEqual(['Light', 'Shield']);
    expect(removeFeat(up, n.features[0].id).spells).toEqual([]);
  });

  it('Magic Initiate, Alert and Fighting Style work as they do elsewhere', () => {
    const c = hero();
    const p = newPicked();
    expect(addIssues(c, feat(c, 'Magic Initiate'), p)).toEqual(['Magic Initiate: pick a spell list.']);
    p.initiate = { ...p.initiate, list: 'Wizard', ability: 'int', cantrips: ['light', 'mage-hand'], spell: ['shield'] };
    let n = addFeat(c, feat(c, 'Magic Initiate'), p);
    expect(n.features[0].name).toBe('Magic Initiate (Wizard)');
    expect(n.spells).toHaveLength(3);
    expect(canAddFeat(n, feat(c, 'Magic Initiate'))).toBe(true);
    n = addFeat(n, feat(c, 'Alert'), newPicked());
    expect(n.initiativeBonus).toBe(2);
    n = addFeat(n, feat(c, 'Defense'), newPicked());
    expect(n.features[2].name).toBe('Fighting Style: Defense');
    for (const f of n.features) n = removeFeat(n, f.id);
    expect(plain(n)).toEqual(plain(c));
  });

  it('survives undoing a level up, and stays off when it was removed', () => {
    const c = hero();
    const up = applyLevelUp(c, cleanLevelDraft(c, { ...newLevelDraft(c), classId: 'rogue', asi: { mode: 'split', abilities: ['int', 'wis'], featId: null } }));
    const n = addFeat(up, feat(c, 'Savage Attacker'), newPicked());
    const back = undoLevelUp(n);
    expect(back.classes[0].level).toBe(3);
    expect(back.features.some((f) => f.name === 'Savage Attacker')).toBe(true);
    expect(undoLevelUp(removeFeat(n, n.features.find((f) => f.name === 'Savage Attacker')!.id)).features.some((f) => f.name === 'Savage Attacker')).toBe(false);
  });

  it('custom feats: uses, bonuses and resistances, and changing them', () => {
    const c = hero();
    const x = { ...newCustomFeat(), name: ' Storm-Touched ', uses: { max: 'proficiency' as const, recharge: 'short' as const }, modifiers: [{ target: 'score:con', amount: 1 }, { target: 'resist:lightning', amount: 0 }] };
    const n = saveCustomFeat(c, x, 'x');
    expect(n.features[0]).toMatchObject({ name: 'Storm-Touched', usesMax: 2, recharge: 'short', added: { custom: true, level: 3 } });
    expect(abilityScore(n, 'con')).toBe(14);
    expect(maxHp(n)).toBe(23);
    expect(defenseList(n).map((e) => e.name.toLowerCase())).toContain('lightning');
    const e = saveCustomFeat(n, { ...x, uses: null, modifiers: [] }, 'x');
    expect(e.features).toHaveLength(1);
    expect(e.features[0].usesMax).toBe(0);
    expect(plain(removeFeat(e, 'x'))).toEqual(plain(c));
  });

  it('on a hand-made sheet HP stays as typed and proficiencies get a line of their own', () => {
    const c = hero({ locked: false, profSources: undefined, otherProfs: 'Drum' });
    const n = addFeat(c, book, newPicked());
    expect(n.hp.max).toBe(20);
    expect(n.otherProfs).toBe('Drum\nSturdy: Shields');
    expect(plain(removeFeat(n, n.features[0].id))).toEqual(plain(c));
  });
});
