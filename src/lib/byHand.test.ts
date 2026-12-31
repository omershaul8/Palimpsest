import { describe, expect, it } from 'vitest';
import { addFeat, allFeats, newPicked, removeFeat } from './addFeat';
import { BY_HAND, changedCount, putAllBack, ruleMaxHp, ruleScore, ruleSkill, saveChanged, setMaxHp, setSave, setScore, setSkill, setTraining, skillChanged, trainingAdded, trainingGone, trainingOptions } from './byHand';
import { newCharacter } from './character';
import { addSrdItem, weaponProficient } from './items';
import { applyLevelUp, cleanLevelDraft, missedChoices, newLevelDraft, undoLevelUp } from './levelup';
import { maxHp } from './rules';
import { SRD } from './srd';
import type { Character } from './types';

function hero(over: Partial<Character> = {}): Character {
  const c = newCharacter('2024', 'Test');
  return { ...c, locked: true, classes: [{ name: 'Rogue', classId: 'rogue', level: 3, hitDie: 8, hitDiceUsed: 0 }], abilities: { str: 10, dex: 17, con: 13, int: 12, wis: 12, cha: 10 },
    hp: { max: 20, current: 15, temp: 0 }, saveProfs: ['dex', 'int'], skills: { stealth: 2, acrobatics: 1 },
    profSources: { 'save:dex': ['Rogue (class)'], 'save:int': ['Rogue (class)'], 'skill:stealth': ['Rogue (class)'], 'expertise:stealth': ['Rogue Expertise'], 'skill:acrobatics': ['Rogue (class)'], 'weapon:Simple Weapons': ['Rogue (class)'], "tool:Thieves' Tools": ['Rogue (class)'], "expertise:Thieves' Tools": ['X'], 'language:Common': ['Everyone'] }, ...over };
}
const plain = (c: Character) => ({ ...c, updatedAt: 0, otherProfs: '', saveProfs: [...c.saveProfs].sort() });

describe('highest HP by hand', () => {
  it('moves the maximum only, caps the current HP, and goes back', () => {
    const c = hero();
    const up = setMaxHp(c, 30);
    expect(up.hp).toMatchObject({ max: 30, current: 15 });
    expect(ruleMaxHp(up)).toBe(20);
    expect(plain(setMaxHp(up, 20))).toEqual(plain(c));
    expect(setMaxHp(c, 8).hp).toMatchObject({ max: 8, current: 8 });
    expect(setMaxHp(c, 0).hp.max).toBe(1);
  });
  it('stays with a raised CON, a level up and its undo', () => {
    const up = setMaxHp(hero(), 30);
    expect(maxHp(setScore(up, 'con', 16))).toBe(36);
    const lv = applyLevelUp(up, cleanLevelDraft(up, newLevelDraft(up)));
    expect(maxHp(lv)).toBe(36);
    expect(ruleMaxHp(lv)).toBe(26);
    expect(maxHp(undoLevelUp(lv))).toBe(30);
    expect(maxHp(undoLevelUp(setMaxHp(lv, 40)))).toBe(34);
  });
  it('is what you type on a hand-made sheet', () => {
    const c = setMaxHp(hero({ locked: false }), 12);
    expect(c.hp).toMatchObject({ max: 12, current: 12 });
    expect(c.byHand).toBeUndefined();
  });
});

describe('scores by hand', () => {
  it('moves the score, the hit points and back', () => {
    const c = hero();
    const up = setScore(c, 'con', 16);
    expect(up.abilities.con).toBe(16);
    expect(up.hp).toMatchObject({ max: 26, current: 21 });
    expect(ruleScore(up, 'con')).toBe(13);
    expect(changedCount(up)).toBe(1);
    expect(plain(setScore(up, 'con', 13))).toEqual(plain(c));
    expect(plain(setScore(setScore(c, 'con', 8), 'con', 13))).toEqual(plain(c));
  });
  it('stays between 1 and 30, and leaves a character at 0 hit points down', () => {
    expect(setScore(hero(), 'str', 99).abilities.str).toBe(30);
    expect(setScore(hero(), 'str', -4).abilities.str).toBe(1);
    expect(setScore(hero({ hp: { max: 20, current: 0, temp: 0 } }), 'con', 18).hp.current).toBe(0);
  });
  it('survives leveling up and undoing it', () => {
    const c = setScore(setSkill(hero(), 'arcana', 1), 'str', 14);
    const next = applyLevelUp(c, cleanLevelDraft(c, newLevelDraft(c)));
    const later = setSave(setScore(next, 'str', 15), 'con', true);
    const back = undoLevelUp(later);
    expect(back.abilities.str).toBe(15);
    expect(back.saveProfs).toContain('con');
    expect(back.skills.arcana).toBe(1);
    expect(ruleScore(back, 'str')).toBe(10);
    expect(changedCount(putAllBack(back))).toBe(0);
    expect(putAllBack(back).abilities).toEqual(hero().abilities);
  });
});

describe('proficiencies by hand', () => {
  it('changes saves and skills and puts them back with their sources', () => {
    const c = hero();
    let n = setSave(setSave(c, 'dex', false), 'wis', true);
    expect(n.saveProfs.sort()).toEqual(['int', 'wis']);
    expect(n.profSources!['save:wis']).toEqual([BY_HAND]);
    expect(saveChanged(n, 'dex') && saveChanged(n, 'wis')).toBe(true);
    n = setSkill(setSkill(n, 'stealth', 0), 'arcana', 2);
    expect(n.skills).toEqual({ acrobatics: 1, arcana: 2 });
    expect(ruleSkill(n, 'stealth')).toBe(2);
    n = setSkill(n, 'stealth', 1);
    expect(n.profSources!['skill:stealth']).toEqual(['Rogue (class)']);
    expect(changedCount(n)).toBe(4);
    expect(plain(putAllBack(n))).toEqual(plain(c));
  });
  it('goes back to what the sheet had when no source was kept', () => {
    const c = hero({ profSources: {} });
    expect(plain(putAllBack(setSave(setSkill(c, 'stealth', 0), 'dex', false)))).toEqual(plain(c));
  });
  it('takes a proficiency the rules give later as theirs', () => {
    const c = setSkill(hero(), 'arcana', 1);
    c.profSources!['skill:arcana'].push('Sage (background)');
    expect(skillChanged(c, 'arcana')).toBe(false);
  });
  it('adds and takes off training, and weapon attacks follow', () => {
    let c = hero();
    const sword = SRD['2024'].weapons.find((w) => w.name === 'Longsword')!;
    c = addSrdItem(c, SRD['2024'], sword.id);
    const item = c.items.find((i) => i.weapon)!;
    expect(weaponProficient(c, item)).toBe(false);
    const n = setTraining(c, 'weapon', ' martial weapons ', true);
    expect(n.attacks.find((a) => a.itemId === item.id)!.proficient).toBe(true);
    const off = setTraining(n, 'tool', "Thieves' Tools", false);
    expect(trainingGone(off, 'tool')).toEqual(["tool:Thieves' Tools"]);
    expect(off.otherProfs).not.toMatch(/Tools:/);
    expect(changedCount(off)).toBe(2);
    expect(setTraining(off, 'language', 'common', true)).toBe(off);
    expect(plain(putAllBack(off))).toEqual(plain(c));
    expect(trainingAdded(setTraining(c, 'language', 'Elvish', true), 'language:Elvish')).toBe(true);
  });
  it('offers what the character lacks', () => {
    const c = hero();
    expect(trainingOptions(c, 'language')).not.toContain('Common');
    expect(trainingOptions(c, 'language')).toContain('Elvish');
    expect(trainingOptions(c, 'armor')).toEqual(['Light Armor', 'Medium Armor', 'Heavy Armor', 'Shields']);
    expect(trainingOptions(c, 'weapon').slice(0, 2)).toEqual(['Martial Weapons', 'Battleaxe']);
    expect(trainingOptions(c, 'tool')).toContain('Lute');
  });
  it('does not make the app ask again for picks the player took off', () => {
    const c = hero();
    const asked = missedChoices(c).length;
    expect(missedChoices(setTraining(setSkill(c, 'stealth', 0), 'language', 'Common', false))).toHaveLength(asked);
  });
  it('forgets a feat that is removed after its proficiency was taken off', () => {
    const c = hero();
    const skilled = allFeats(c).find((f) => f.name === 'Skilled')!;
    const p = newPicked();
    p.answers.choices = { skilled: ['Arcana', 'History', 'Nature'] };
    const n = addFeat(c, skilled, p, 'f1');
    expect(n.skills.arcana).toBe(1);
    const gone = removeFeat(setSkill(n, 'arcana', 0), 'f1');
    expect(ruleSkill(gone, 'arcana')).toBe(0);
    expect(changedCount(gone)).toBe(0);
  });
});
