import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { benefits, featFrom, featLine, isFeat } from './featLine';
import type { Feature } from './types';

const f = (name: string, source: string, over: Partial<Feature> = {}): Feature => ({ id: name, name, source, description: '', usesMax: 0, usesUsed: 0, recharge: 'long', ...over });
const c = newCharacter('2024', 'Test');

describe('feats on the Features page', () => {
  it('knows a feat by where it came from', () => {
    for (const s of ['Criminal (origin feat)', 'Ranger 4 (feat)', 'Fighter 19 (epic boon)', 'Lessons of the First Ones', 'Added feats']) expect(isFeat(f('X', s))).toBe(true);
    for (const s of ['Ranger', 'Human', 'Sage', '']) expect(isFeat(f('Fighting Style: Defense', s))).toBe(false);
    expect(['Criminal (origin feat)', 'Ranger 4 (feat)', 'Fighter 19 (epic boon)', 'Lessons of the First Ones'].map((s) => featFrom(f('X', s)))).toEqual(['Criminal, origin feat', 'Ranger level 4', 'Fighter level 19, epic boon', 'Lessons of the First Ones']);
    expect(featFrom(f('X', 'Added feats', { added: { level: 5 } }))).toBe('Added at level 5');
  });
  it('says what a feat does with the picks made for it', () => {
    expect(featLine(c, f('Grappler', 'Ranger 4 (feat)', { raised: { str: 1 } }))).toMatch(/^\+1 STR\. Punch and grapple/);
    const spells = [['Guidance', 0], ['Light', 0], ['Bless', 1]].map(([name, level]) => ({ name, level, source: 'Magic Initiate (Cleric)', ability: 'wis' }));
    expect(featLine({ ...c, spells: spells as never }, f('Magic Initiate (Cleric)', 'Added feats'))).toBe('Guidance, Light and Bless, cast with WIS.');
    expect(featLine({ ...c, profSources: { 'skill:arcana': ['Skilled (added)'], 'tool:Lute': ['Skilled (added)'], 'skill:stealth': ['Rogue'] } }, f('Skilled', 'Added feats', { added: { level: 1 } }))).toBe('Proficiency in Arcana and Lute.');
    expect(featLine(c, f('My feat', 'Added feats', { added: { level: 1, custom: true }, description: '' }))).toBe('');
  });
  it('shortens the text of a feat from a book', () => {
    expect(benefits('You gain the following benefits.\n\nAbility Score Increase. Increase your Dexterity score by 1, to a maximum of 20.\n\nTide Walker. You can walk on water. It lasts an hour.\n\nYou can do this twice.\n\nDeep Breath. You can hold your breath for an hour.')).toBe('You can walk on water. You can hold your breath for an hour.');
    const long = 'When the tide is high and the moon is full, you can call on every fish in the harbor to help you, and each of them does its best to do so.';
    expect(benefits(`You gain the following benefits:\n- Increase your Wisdom score by 1, to a maximum of 20.\nTide Call. ${long}\nNet Mending. You mend nets in a minute.`)).toBe(`${long} Also Net Mending.`);
    expect(benefits('')).toBe('');
  });
});
