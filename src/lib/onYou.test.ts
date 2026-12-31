import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { defenseList } from './defenses';
import { addSrdItem } from './items';
import { castSpell } from './metamagic';
import { effectText } from './onYouText';
import { allEffects, firstPicks, isMany, isSelf, offered, noteCast, onYou, picksOf, putOn, spellSources, takeOff, watchSpells } from './onYou';
import { longRestLines, shortRestLines } from './rest';
import { acBreakdown, attackToHit, attackDamage, longRest, maxHp, passive, saveBonus, sensesAndSpeeds, shortRest, skillBonus, speedBreakdown } from './rules';
import { bonusGroups, scoreTable, spellMark, spellRows } from './scores';
import { canPay, rollSituations, settle, steadyExtra } from './situations';
import { srdSpell } from './spells';
import { SRD } from './srd';
import type { Character, Edition } from './types';

const hero = (ed: Edition = '2024', ...spells: [string, ...string[]][]): Character =>
  spells.reduce((c, [name, ...pick]) => putOn(c, { name, ...(pick.length ? { pick } : {}) }), { ...newCharacter(ed), locked: true, speed: 30, hp: { max: 20, current: 20, temp: 0 } } as Character);
const key = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
const srd = (ed: Edition, name: string) => SRD[ed].spells.find((s) => key(s.name) === key(name));

describe('the list of spells', () => {
  for (const ed of ['2014', '2024'] as const) it(`matches the ${ed} rules`, () => {
    for (const e of allEffects(ed)) {
      const s = srd(ed, e.name);
      expect(s, e.name).toBeTruthy();
      const lasts = /24 hours/.test(`${s!.duration} ${s!.duration === 'Instantaneous' ? s!.desc : ''}`) ? 'day' : /8 hours/.test(s!.duration) ? 'long' : /round/.test(s!.duration) ? 'turn' : undefined;
      expect(e.lasts, e.name).toBe(lasts);
      const c = { ...hero(ed), items: addSrdItem(hero(ed), SRD[ed], 'dagger').items };
      const pick = firstPicks(c, e.name, 3);
      expect(effectText(c, e.name, pick)).not.toMatch(/undefined|NaN/);
      expect(spellSources(putOn(c, { name: e.name, pick })).flatMap((x) => x.modifiers).length, e.name).toBeGreaterThan(0);
      if (e.on === 'self') expect(s!.range, e.name).toMatch(/Self|30 feet|90 feet/);
    }
  });
});

describe('what a spell on you does', () => {
  it('Bless adds its die to attacks and saves, not to checks', () => {
    const c = hero('2024', ['Bless']);
    expect(rollSituations(c, { kind: 'save', ability: 'wis' }).options).toEqual([expect.objectContaining({ plus: '1d4', on: true, steady: true, label: '+1d4', source: 'Bless' })]);
    expect(rollSituations(c, { kind: 'attack', spell: true }).options).toHaveLength(1);
    expect(rollSituations(c, { kind: 'save', death: true }).options).toHaveLength(1);
    expect(rollSituations(c, { kind: 'check', ability: 'wis' }).options).toEqual([]);
    expect(spellMark(c, ['saves', 'save:wis'])).toEqual({ dice: '+1d4', changed: false });
    expect(bonusGroups(c, 'save')).toEqual([{ source: 'Bless', lines: ['+1d4 to every saving throw'] }]);
  });
  it('Bane takes it away', () => {
    expect(rollSituations(hero('2014', ['Bane']), { kind: 'save', ability: 'con' }).options[0]).toMatchObject({ plus: '-1d4', label: '−1d4' });
  });
  it('AC: Shield of Faith, Haste, Mage Armor and Barkskin', () => {
    const plain = acBreakdown(hero()).total;
    expect(acBreakdown(hero('2024', ['Shield of Faith'], ['Haste'])).total).toBe(plain + 4);
    expect(acBreakdown(hero('2024', ['Mage Armor'])).total).toBe(plain + 3);
    expect(acBreakdown(hero('2024', ['Barkskin'])).total).toBe(17);
    expect(acBreakdown(hero('2014', ['Barkskin'], ['Shield of Faith'])).total).toBe(16);
  });
  it('a hand-made sheet keeps the typed numbers and adds the spells to them', () => {
    const c = { ...hero('2024', ['Shield of Faith'], ['Longstrider'], ['Aid', '10']), locked: false, ac: 14 };
    expect([acBreakdown(c).total, speedBreakdown(c).total, maxHp(c), c.hp.max]).toEqual([16, 40, 30, 20]);
    expect(acBreakdown({ ...hero('2024', ['Mage Armor']), locked: false, ac: 10 }).total).toBe(13);
  });
  it('speed: Haste doubles, Slow halves, exhaustion comes after', () => {
    expect(speedBreakdown(hero('2024', ['Longstrider'], ['Haste'])).total).toBe(80);
    expect(speedBreakdown(hero('2024', ['Slow'])).total).toBe(15);
    expect(speedBreakdown({ ...hero('2024', ['Haste']), exhaustion: 1 }).total).toBe(55);
    expect(sensesAndSpeeds(hero('2024', ['Spider Climb']))).toContainEqual({ name: 'Climb speed', feet: 30 });
  });
  it('Slow lowers Dexterity saves; Pass without Trace raises Stealth; Foresight helps passive scores', () => {
    expect(saveBonus(hero('2024', ['Slow']), 'dex')).toBe(-2);
    expect(skillBonus(hero('2024', ['Pass without Trace']), 'stealth')).toBe(10);
    expect(passive(hero('2024', ['Foresight']), 'perception')).toBe(15);
    expect(passive(hero('2024', ['Enhance Ability', 'wis']), 'perception')).toBe(15);
  });
  it('Aid raises and heals, and taking it off keeps HP within the maximum', () => {
    const c = hero('2024', ['Aid', '5']);
    expect([maxHp(c), c.hp.current]).toEqual([25, 25]);
    expect(putOn(c, { name: 'Aid', pick: ['5'] }).hp.current).toBe(25);
    expect(maxHp(takeOff(c, 'Aid'))).toBe(20);
  });
  it('Magic Weapon helps only that weapon; Divine Favor and Reduce change damage', () => {
    let c = addSrdItem(addSrdItem(hero(), SRD['2024'], 'dagger'), SRD['2024'], 'mace');
    c = { ...c, items: c.items.map((i) => ({ ...i, equipped: true })) };
    const [a, b] = c.attacks;
    const m = putOn(c, { name: 'Magic Weapon', pick: [a.itemId!, '2'] });
    expect([attackToHit(m, a.id) - attackToHit(c, a.id), attackToHit(m, b.id) - attackToHit(c, b.id)]).toEqual([2, 0]);
    expect(attackDamage(m, a.id)).toBe('1d4+2');
    expect(steadyExtra(putOn(c, { name: 'Divine Favor' }), a.id)).toBe('1d4 radiant');
    expect(rollSituations(putOn(c, { name: 'Enlarge/Reduce', pick: ['reduced'] }), { kind: 'damage', attackId: a.id, damageType: 'piercing' }).options[0]).toMatchObject({ dice: '-1d4', label: '−1d4 damage', on: true });
  });
  it('resistances are listed under Defenses', () => {
    expect(defenseList(hero('2024', ['Fire Shield', 'chill'], ['Protection from Energy', 'cold'])).map((d) => `${d.kind} ${d.name}: ${d.source}`)).toEqual(['resist Fire: Fire Shield (spell)', 'resist Cold: Protection from Energy (spell)']);
  });
  it('Hunter’s Mark is offered, not counted', () => {
    const [o] = rollSituations(hero('2024', ['Hunter’s Mark']), { kind: 'attack', spell: true }).options;
    expect(o).toMatchObject({ on: false, dice: '1d6', type: 'force' });
  });
});

describe('how a spell ends', () => {
  it('2014 Guidance is used up by one check, with your concentration on it', () => {
    const c = hero('2014'); c.spellcasting.concentration = 'Guidance';
    const g = putOn(c, { name: 'Guidance', conc: true });
    const [o] = rollSituations(g, { kind: 'check', ability: 'int' }).options;
    expect(o).toMatchObject({ on: false, label: '+1d4 once' });
    const used = structuredClone(g); settle(used, o);
    expect([onYou(used), used.spellcasting.concentration, canPay(used, o)]).toEqual([[], '', false]);
    settle(used, o, true);
    expect([onYou(used).length, used.spellcasting.concentration]).toEqual([1, 'Guidance']);
  });
  it('your own spell counts only while you concentrate; an ally’s stays', () => {
    const c = putOn(putOn(hero(), { name: 'Bless', conc: true }), { name: 'Haste' });
    expect(onYou(c).map((o) => o.name)).toEqual(['Haste']);
    const on = { ...c, spellcasting: { ...c.spellcasting, concentration: 'Bless' } };
    expect(onYou(on)).toHaveLength(2);
    const other = { ...c, spellcasting: { ...c.spellcasting, concentration: 'Hex' } };
    expect(watchSpells(on, other).onYou!.map((o) => o.name)).toEqual(['Haste']);
  });
  it('Shield ends with a new turn, rests end the rest', () => {
    const c = { ...hero('2024', ['Shield'], ['Mage Armor'], ['Mind Blank']), turn: { action: false, bonus: false, reaction: true, movement: false } };
    expect(watchSpells(c, { ...structuredClone(c), turn: { ...c.turn, reaction: false } }).onYou!.map((o) => o.name)).toEqual(['Mage Armor', 'Mind Blank']);
    expect(shortRest(c).onYou!.map((o) => o.name)).toEqual(['Mage Armor', 'Mind Blank']);
    expect(longRest(c).onYou!.map((o) => o.name)).toEqual(['Mind Blank']);
    expect(shortRestLines(c)).toContainEqual({ label: 'Spells on you', detail: 'Shield ends' });
    expect(longRestLines(c)).toContainEqual({ label: 'Spells on you', detail: 'Shield, Mage Armor end' });
    const aid = hero('2024', ['Aid', '5']);
    expect(longRest(aid).hp.current).toBe(20);
  });
});

describe('after casting', () => {
  const caster = (ed: Edition, name: string) => { const c = hero(ed); c.spellcasting.slots[2] = { max: 2, used: 0 }; return castSpell(c, { ...srdSpell(srd(ed, name)!), id: 'x' }, '3', [])!; };
  it('asks about Bless, puts Pass without Trace on at once, and says nothing for the rest', () => {
    expect(caster('2024', 'Bless').askOnYou).toEqual({ name: 'Bless', conc: true, level: 3 });
    expect(onYou(caster('2014', 'Pass Without Trace')).map((o) => o.name)).toEqual(['Pass without Trace']);
    expect(caster('2024', 'Fireball').askOnYou).toBeUndefined();
    expect(caster('2024', 'Bane').askOnYou).toBeUndefined();
  });
  it('the slot decides the first choice', () => {
    const c = addSrdItem(hero(), SRD['2024'], 'dagger');
    expect(firstPicks(c, 'Aid', 3)).toEqual(['10']);
    expect(firstPicks(c, 'Magic Weapon', 3)[1]).toBe('2');
    expect(firstPicks(c, 'Magic Weapon', 3, '2014')[1]).toBe('1');
    expect(picksOf(c, 'Enhance Ability')[0].options).toHaveLength(5);
    expect(noteCast(c, { name: 'Resistance', concentration: true }, 0)).toBe(c);
  });
});

it('the Spells part says what the save DC and attack are made of', () => {
  const c = hero('2024', ['Bless']); c.spellcasting.ability = 'cha'; c.abilities.cha = 16;
  expect(spellRows(c)).toEqual([{ source: 'Save DC 13', lines: ['8, proficiency +2, CHA +3'] }, { source: 'Attack +5', lines: ['proficiency +2, CHA +3'] }, { source: 'Bless', lines: ['+1d4 to spell attacks'] }]);
});

describe('spells with bonuses of your own', () => {
  const vigor = (more: object = {}) => {
    const c = hero('2024');
    return { ...c, abilities: { ...c.abilities, con: 14 }, spells: [{ id: 'v', name: 'Bear’s Vigor', level: 2, concentration: true, ritual: false, prepared: true, range: 'Touch', duration: 'Up to 1 hour', mods: [{ target: 'score:con', amount: 2 }], ...more }] } as Character;
  };
  it('counts a raised score only while it is on you', () => {
    const c = vigor(), on = putOn(c, { name: 'Bear’s Vigor' });
    expect(saveBonus(on, 'con')).toBe(saveBonus(c, 'con') + 1);
    expect(effectText(c, 'Bear’s Vigor')).toBe('+2 Constitution score');
    expect(offered(c).map((e) => e.name)).toContain('Bear’s Vigor');
    expect(scoreTable(on).columns).toEqual([{ title: 'Spells', by: { con: 2 }, parts: [{ source: 'Bear’s Vigor', text: '+2 CON' }] }]);
    expect(scoreTable(c).columns).toEqual([]);
    expect(onYou(takeOff(on, 'Bear’s Vigor'))).toEqual([]);
  });
  it('is asked about after a cast, or goes on by itself with range Self', () => {
    expect(noteCast(vigor(), vigor().spells[0], 2).askOnYou).toEqual({ name: 'Bear’s Vigor', conc: true, level: 2 });
    const self = vigor({ range: 'Self', concentration: false });
    expect(noteCast(self, self.spells[0], 2).onYou).toEqual([{ name: 'Bear’s Vigor' }]);
    expect(isSelf({ name: 'Bear’s Vigor' }, self)).toBe(true);
    expect(isMany({ name: 'Bear’s Vigor' }, vigor({ description: 'Up to three creatures.' }))).toBe(true);
  });
  it('is not asked about when it only does harm', () => {
    const c = vigor({ mods: [{ target: 'ac', amount: -2 }] });
    expect(noteCast(c, c.spells[0], 2)).toBe(c);
    expect(offered(c).find((e) => e.name === 'Bear’s Vigor')!.foe).toBe(true);
  });
  it('lasts as long as its duration says', () => {
    const left = (duration: string, long: boolean) => (long ? longRest : shortRest)(putOn(vigor({ duration }), { name: 'Bear’s Vigor' })).onYou?.length ?? 0;
    expect([left('1 hour', false), left('8 hours', false), left('8 hours', true), left('24 hours', true)]).toEqual([0, 1, 0, 1]);
  });
  it('is over when the spell or its bonuses are gone, and beats the list for a spell of the same name', () => {
    const on = putOn(vigor(), { name: 'Bear’s Vigor' });
    expect(watchSpells(on, { ...on, spells: [] }).onYou).toEqual([]);
    const c = vigor({ name: 'Bless' });
    expect(effectText(c, 'Bless')).toBe('+2 Constitution score');
    expect(offered(c).filter((e) => e.name === 'Bless')).toHaveLength(1);
  });
  it('knows names in other alphabets apart', () => {
    const c = vigor({ name: 'כוח הדוב' });
    expect(effectText(c, 'כוח הדוב')).toBe('+2 Constitution score');
    expect(effectText(c, 'ברכה')).toBe('');
  });
});
