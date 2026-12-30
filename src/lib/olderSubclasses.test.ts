import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { classRules, idRules, spellIs } from './editions';
import { applyLevelUp, canLevelUp, chosenClass, cleanLevelDraft, invocationCount, levelAskers, levelChoiceOptions, levelChoices, levelInvocationOptions, levelSpellGroups, levelStepIssues, landOptions, masteryGain, masteryOptions, expertiseCount, expertiseOptions, newLevelDraft, repairLevels, spellGroupOptions, subclassChoices, subclassFits, undoLevelUp, type LevelDraft } from './levelup';
import { acBreakdown } from './rules';
import { SRD, spellListOf } from './srd';
import type { Character, Edition } from './types';

const hero = (cls: string, level = 1, over: Partial<Character> = {}, edition: Edition = '2024'): Character => {
  const k = SRD[edition].classes.find((x) => x.id === cls)!;
  return { ...newCharacter(edition, 'Test'), locked: true, bothEditions: true, abilities: { str: 14, dex: 14, con: 14, int: 14, wis: 14, cha: 16 }, hp: { max: 10, current: 10, temp: 0 },
    classes: [{ name: k.name, classId: cls, level, hitDie: k.hitDie, hitDiceUsed: 0 }], ...over };
};
/** One level, with the first pick for every question. */
function up(c: Character, subclassId: string): Character {
  let d: LevelDraft = { ...newLevelDraft(c), subclassId };
  for (let i = 0; i < 4; i++) {
    d = cleanLevelDraft(c, d);
    const x = d;
    d = { ...x,
      choices: Object.fromEntries(levelChoices(c, x).map((ch) => [ch.id, ch.kind === 'text' ? Array(ch.count).fill('x') : x.choices[ch.id]?.length ? x.choices[ch.id] : levelChoiceOptions(c, x, ch).slice(0, ch.count)])),
      expertise: expertiseOptions(c, x).slice(0, expertiseCount(c, x)), invocations: levelInvocationOptions(c, x).slice(0, Math.max(0, invocationCount(c, x))).map((v) => v.name),
      masteries: masteryOptions(c, x).slice(0, masteryGain(c, x)).map((w) => w.id), asi: { mode: 'two', abilities: ['con'], featId: null } };
    for (const g of levelSpellGroups(c, d)) d = { ...d, spells: { ...d.spells, [g.key]: spellGroupOptions(c, d, g).slice(0, g.count) } };
  }
  expect(levelAskers(c, d)).toEqual([]);
  expect(levelStepIssues(c, d, 'features')).toEqual([]);
  expect(levelStepIssues(c, d, 'spells')).toEqual([]);
  return applyLevelUp(c, d);
}
const to = (c: Character, level: number, sub: string) => { while (c.classes[0].level < level) c = up(c, sub); return c; };
const subs = (c: Character) => subclassChoices(c, cleanLevelDraft(c, newLevelDraft(c)));
const names = (c: Character) => c.features.map((f) => f.name);

describe('2014 subclasses on a 2024 character', () => {
  it('are only offered with the switch on, after this edition’s own, also when both have the subclass', () => {
    expect(subs(hero('cleric', 2)).map((s) => [s.id, s.edition])).toEqual([['life-domain', undefined], ['2014:life', '2014']]);
    expect(subs(hero('cleric', 2, { bothEditions: undefined })).map((s) => s.id)).toEqual(['life-domain']);
    expect(subs(hero('fighter', 2, {}, '2014')).every((s) => !s.edition)).toBe(true);
    expect(classRules(hero('cleric', 2, { bothEditions: undefined }))).toBe(SRD['2024']);
  });

  it('give level 1 and 2 features at level 3, and leave out what the class now has itself', () => {
    const c = to(hero('cleric', 2), 9, '2014:life');
    expect(names(c)).toEqual(expect.arrayContaining(['Bonus Proficiency', 'Disciple of Life', 'Channel Divinity: Preserve Life', 'Blessed Healer']));
    expect(c.features.filter((f) => f.source === 'Life').map((f) => f.name)).not.toContain('Divine Strike');
    expect(c.profSources?.['armor:Heavy Armor']).toBeTruthy();
    // Domain spells in their 2024 version, prepared.
    const cure = c.spells.find((s) => s.source === 'Life' && s.name === 'Cure Wounds')!;
    expect([cure.srdId, cure.edition, cure.prepared]).toEqual(['cure-wounds', undefined, true]);
    expect(subclassFits(chosenClass(c, newLevelDraft(c))!, subs(hero('cleric', 2))[1]).join(' ')).toMatch(/level 1 and 2 .*Divine Strike/);
  });

  it('keep working when the switch is turned off, and undo takes them away', () => {
    const c = to(hero('cleric', 2), 3, '2014:life');
    const off = repairLevels({ ...c, bothEditions: undefined });
    expect(canLevelUp(off)).toBe(true);
    expect(names(to(off, 6, ''))).toContain('Blessed Healer');
    expect(undoLevelUp(c).classes[0].subclassId).toBeUndefined();
    expect(undoLevelUp(c).features.some((f) => f.edition)).toBe(false);
  });

  it('train heavy armor for a 2014 Life cleric that starts as something else', () => {
    const c = hero('wizard', 1, {}, '2014');
    const d = cleanLevelDraft(c, { ...newLevelDraft(c), classId: 'cleric', subclassId: 'life' });
    expect(applyLevelUp(c, d).profSources?.['armor:Heavy Armor']).toEqual(['Life (subclass)']);
  });

  it('follow their own edition’s rules', () => {
    // The patron's spells are always prepared here; in 2014 they only joined the list.
    const w = to(hero('warlock', 2), 10, '2014:fiend');
    expect(w.spells.filter((s) => s.source === 'Fiend').map((s) => s.name)).toEqual(expect.arrayContaining(['Burning Hands', 'Fireball', 'Flame Strike']));
    expect(w.features.find((f) => f.name === "Dark One's Own Luck")).toMatchObject({ usesMax: 1, recharge: 'short' });
    const monk = to(hero('monk', 2), 11, '2014:open-hand');
    expect(monk.features.find((f) => f.name === 'Wholeness of Body')).toMatchObject({ usesMax: 1 });
    const druid = to(hero('druid', 2), 5, '2014:land');
    expect(landOptions(druid)).toBeNull();
    expect(druid.spells.filter((s) => s.source === 'Land').length).toBeGreaterThan(2);
    // The 2024 fighting styles, not the older ones.
    const f = to(hero('fighter', 2), 10, '2014:champion');
    expect(f.features.filter((x) => x.name.startsWith('Fighting Style: ')).every((x) => !x.edition)).toBe(true);
    const bard = subs(hero('bard', 2)).find((s) => s.edition)!;
    const lore = up(to(hero('bard', 2), 5, bard.id), '');
    expect(lore.features.map((x) => x.name)).toContain('Additional Magical Secrets');
  });

  it('give a dragon sorcerer the Armor Class of the edition the subclass is from', () => {
    const older = to(hero('sorcerer', 2), 3, '2014:draconic'), now = to(hero('sorcerer', 2), 3, 'draconic-sorcery');
    expect(older.features.some((f) => f.name.startsWith('Dragon Ancestor'))).toBe(true);
    expect(acBreakdown(older).total).toBe(15);
    expect(acBreakdown(now).total).toBe(15);
    expect(now.unarmored).toMatchObject({ base: 10, abilities: ['cha'] });
    expect(repairLevels({ ...now, unarmored: { name: 'Draconic Resilience', base: 13, abilities: [], shieldAllowed: true } }).unarmored?.base).toBe(10);
    expect(repairLevels(older).unarmored?.base).toBe(13);
  });

  it('go to level 20 in every class, with every spell found', () => {
    for (const k of SRD['2024'].classes) {
      const sub = subs(hero(k.id, 2)).find((s) => s.edition)!;
      const c = to(hero(k.id, 2), 20, sub.id);
      const all = classRules(c).classes.find((x) => x.id === k.id)!.subclasses.find((s) => s.id === sub.id)!;
      expect(names(c)).toEqual(expect.arrayContaining(all.features.map((f) => f.name)));
      const known = new Set(idRules(c).spells.map((s) => s.id));
      expect(all.spells.filter((s) => !known.has(s.id))).toEqual([]);
      for (const s of all.spells.filter((x) => !x.land)) expect(c.spells.some((x) => spellIs(x, s.id))).toBe(true);
      expect(repairLevels(c).features.length).toBe(c.features.length);
      expect(spellListOf(k)).toBeTruthy();
    }
  });
});
