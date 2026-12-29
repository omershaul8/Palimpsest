import { afterEach, describe, expect, it } from 'vitest';
import { addFeat, allFeats, newPicked, removeFeat, type Picked } from './addFeat';
import { featGives, missedFeats, pickMissedFeat, refreshBookFeats } from './bookFeats';
import { readBookFile, type Raw } from './bookFile';
import { newCharacter } from './character';
import { otherProfsText } from './creation';
import { fullNote, noAnswers, openPicks, raiseFull } from './featPicks';
import { extraAttack } from './hands';
import { addSrdItem } from './items';
import { applyBooks, mergeBooks } from './library';
import { castSlots, castSpell, setPoints, sorceryPoints } from './metamagic';
import { afterCut, damageCuts, reactionIn, spendReaction } from './reactions';
import { acBreakdown, attackAbility, attackDamage, attackToHit, critFrom, maxAttuned, maxHp, passive, saveBonus, sensesAndSpeeds } from './rules';
import { rollSituations } from './situations';
import { SRD } from './srd';
import type { Character } from './types';

const feat = (over: Raw): Raw => ({ id: 'x', name: 'Tidal Gift', source: 'T', category: 'general', text: 'A made-up gift.', ...over });
/** Switch on a book with these feats; every one must pass the check without a remark. */
function load(...feats: Raw[]) {
  const file = readBookFile(JSON.stringify({ format: 'palimpsest-data', version: 1, sources: [{ id: 'T', name: 'Test', rules: '2024' }], feats: feats.map(feat) }));
  expect(file.books[0].entries.flatMap((e) => [...e.errors, ...e.notes])).toEqual([]);
  applyBooks(mergeBooks([], file, () => true, () => true));
}
afterEach(() => applyBooks([]));

function hero(over: Partial<Character> = {}): Character {
  const c: Character = { ...newCharacter('2024', 'Test'), locked: true, classes: [{ name: 'Fighter', classId: 'fighter', level: 9, hitDie: 10, hitDiceUsed: 0 }], abilities: { str: 16, dex: 14, con: 12, int: 10, wis: 12, cha: 10 },
    hp: { max: 70, current: 70, temp: 0 }, profSources: { 'skill:perception': ['Fighter (class)'], 'language:Common': ['Everyone'], 'weapon:Simple Weapons': ['Fighter (class)'], 'weapon:Martial Weapons': ['Fighter (class)'] }, skills: { perception: 1 }, ...over };
  return { ...c, otherProfs: otherProfsText(c.profSources!) };
}
const armed = (...ids: string[]): Character => {
  const c = ids.reduce((x, id) => addSrdItem(x, SRD['2024'], id), hero());
  return { ...c, items: c.items.map((i) => ({ ...i, equipped: true })), attacks: c.attacks.map((a) => ({ ...a, proficient: true })) };
};
const given = (c: Character, answers: Partial<Picked['answers']> = {}, name = 'Tidal Gift') => {
  const p = newPicked();
  return addFeat(c, allFeats(c).find((f) => f.name === name)!, { ...p, answers: { ...p.answers, ...answers } }, 'gift');
};
/** Adding and removing leaves the sheet as it was. */
const back = (n: Character, c: Character) => expect({ ...removeFeat(n, 'gift'), updatedAt: 0 }).toEqual({ ...c, updatedAt: 0 });

describe('what a book feat gives', () => {
  it('the save of the score it raised', () => {
    load({ abilityIncrease: { choose: 1, from: ['str', 'wis'] }, gives: { saves: 'raised' } });
    const c = hero(), n = given(c, { raise: ['wis'] });
    expect(n.abilities.wis).toBe(13);
    expect(saveBonus(n, 'wis')).toBe(1 + 4);
    back(n, c);
  });
  it('expertise in a skill that was known already, a new skill otherwise', () => {
    load({ gives: { skills: { choose: 1, from: ['perception', 'insight'] }, orExpertise: true } });
    const id = openPicks({ ...allFeats(hero()).find((f) => f.name === 'Tidal Gift')! }, null).choices[0].id;
    const c = hero(), n = given(c, { choices: { [id]: ['Perception'] } });
    expect(n.skills.perception).toBe(2);
    back(n, c);
    expect(given(c, { choices: { [id]: ['Insight'] } }).skills.insight).toBe(1);
  });
  it('senses, speeds, passive scores, hit points and attunement', () => {
    load({ gives: { bonuses: [{ to: 'sense:darkvision', set: 60, orMore: 30 }, { to: 'speed:swim', set: 'speed' }, { to: 'speed:climb', set: 'con score' }, { to: 'passive:perception', amount: 5 }, { to: 'hp', amount: 10 }, { to: 'attunement', amount: 1 }] } });
    const c = hero(), n = given(c);
    expect(sensesAndSpeeds(n)).toEqual(expect.arrayContaining([{ name: 'Darkvision', feet: 60 }, { name: 'Swim speed', feet: 30 }, { name: 'Climb speed', feet: 15 }]));
    expect(passive(n, 'perception')).toBe(passive(c, 'perception') + 5);
    expect(maxHp(n)).toBe(maxHp(c) + 10);
    expect(maxAttuned(n)).toBe(4);
  });
  it('Armor Class: with DEX, and fixed', () => {
    load({ gives: { unarmoredAC: { base: 13, add: ['dex'] } } });
    expect(acBreakdown(given(hero())).total).toBe(15);
    load({ gives: { unarmoredAC: { base: 17 } } });
    expect(acBreakdown(given(hero())).total).toBe(17);
  });
  it('bonuses only for some weapons, and only while worn that way', () => {
    load({ gives: { bonuses: [{ to: 'attack', amount: 2, only: ['ranged'] }, { to: 'ac', amount: 1, while: 'armored no-shield' }] } });
    const c = armed('longsword', 'longbow'), n = given(c);
    const id = (name: string) => c.attacks.find((a) => a.name === name)!.id;
    expect(attackToHit(n, id('Longbow'))).toBe(attackToHit(c, id('Longbow')) + 2);
    expect(attackToHit(n, id('Longsword'))).toBe(attackToHit(c, id('Longsword')));
    expect(acBreakdown(n).total).toBe(acBreakdown(c).total);
    const mail = armed('chain-mail');
    expect(acBreakdown(given(mail)).total).toBe(acBreakdown(mail).total + 1);
  });
  it('better weapon dice, another ability to attack with, and critical hits from 19', () => {
    load({ gives: { weaponDice: [{ only: ['Spear'], damage: '1d8', versatile: '1d10' }], attackWith: [{ only: ['Longbow'], ability: 'str' }], bonuses: [{ to: 'crit', set: 19, only: ['melee'] }] } });
    const c = armed('spear', 'longbow'), n = given(c), [spear, bow] = n.attacks;
    expect(attackDamage(c, spear.id)).toMatch(/^1d6/);
    expect(attackDamage(n, spear.id)).toMatch(/^1d8/);
    expect([attackAbility(c, bow), attackAbility(n, bow)]).toEqual(['dex', 'str']);
    expect([critFrom(n, spear), critFrom(n, bow)]).toEqual([19, 20]);
  });
  it('an attack that grows with the level, and leaves with the feat', () => {
    load({ gives: { attacks: [{ name: 'Fin', ability: ['str', 'dex'], damage: { 1: '1d6', 5: '1d8', 11: '1d10' }, damageType: 'slashing' }] } });
    const c = hero(), n = given(c), fin = n.attacks.find((a) => a.name === 'Fin')!;
    expect(attackDamage(n, fin.id)).toBe('1d8+3');
    back(n, c);
  });
});

describe('on the roll card', () => {
  it('−5 for +10 is one tick, only for the weapons it names', () => {
    load({ gives: { bonuses: [{ to: 'attack', amount: -5, damage: 10, only: ['melee heavy'], when: 'a heavy swing' }] } });
    const n = given(armed('greatsword', 'dagger')), of = (i: number) => rollSituations(n, { kind: 'attack', ability: 'str', attackId: n.attacks[i].id }).options;
    expect(of(0)).toMatchObject([{ bonus: -5, damageBonus: 10, on: false }]);
    expect(of(1)).toEqual([]);
  });
  it('dice on a check, extra damage by the proficiency bonus, and reminders', () => {
    load({ uses: { max: 2, recharge: 'long rest' }, gives: { bonuses: [{ to: 'check:wis', dice: { 1: '1d4', 9: '1d6' } }], onHit: [{ amount: 'proficiency', type: 'cold', uses: 1 }], reminders: [{ on: 'save:dex', text: 'you may stay standing' }] } });
    const n = given(armed('greatsword'));
    expect(rollSituations(n, { kind: 'check', ability: 'wis' }).options).toMatchObject([{ plus: '1d6', on: true }]);
    const hit = rollSituations(n, { kind: 'attack', ability: 'str', attackId: n.attacks[0].id }).options;
    expect(hit).toHaveLength(1);
    expect(hit[0]).toMatchObject({ damageBonus: 4, cost: { featureId: 'gift', uses: 1 } });
    expect(rollSituations(n, { kind: 'save', ability: 'dex' }).notes.map((x) => x.text)).toEqual(['Tidal Gift: you may stay standing']);
  });
});

describe('less damage', () => {
  it('half with the reaction, and a number that costs nothing', () => {
    load({ gives: { lessDamage: [{ half: true, reaction: true, when: 'when a wave hits you' }, { amount: 'proficiency', while: 'armored' }] } });
    const n = given(armed('chain-mail')), cuts = damageCuts(n);
    expect(cuts.map((r) => [r.cut, !!r.free])).toEqual([['half', false], [4, true]]);
    expect([afterCut(cuts[0], 15), afterCut(cuts[1], 15)]).toEqual([7, 11]);
    expect(spendReaction(n, cuts[1]).turn.reaction).toBe(false);
    expect(damageCuts(given(hero())).map((r) => r.cut)).toEqual(['half']);
  });
  it('reads a reaction inside a list', () => {
    expect(reactionIn('You gain the following benefits when using a net: • It reaches farther. • When a creature flees, you can use your reaction to pull it back.')).toBe('when a creature flees: pull it back');
  });
});

describe('spells', () => {
  it('a fixed spell with a free casting a day, and a pick by school', () => {
    load({ abilityIncrease: { choose: 1, from: ['int', 'wis'] }, gives: { spellAbility: 'raised', spells: [{ spell: 'misty-step', free: 'long rest' }, { choose: 1, level: 1, schools: ['divination'], free: 'long rest' }] } });
    const c = hero(), key = openPicks({ ...allFeats(c).find((f) => f.name === 'Tidal Gift')! }, null).spells[0].key;
    const n = given(c, { raise: ['wis'], spells: { [key]: ['detect-magic'] } });
    const step = n.spells.find((s) => s.name === 'Misty Step')!;
    expect(step.ability).toBe('wis');
    expect(n.spells.some((s) => s.name === 'Detect Magic')).toBe(true);
    expect(castSlots(n, step).map((s) => s.label)).toEqual(['Free']);
    const cast = castSpell(n, step, 'free', [])!;
    expect(castSlots(cast, step)).toEqual([]);
    back(n, c);
  });
  it('at will never runs out, and “uses” spends the feat’s own', () => {
    load({ uses: { max: 1, recharge: 'long rest' }, gives: { spellAbility: 'wis', spells: [{ spell: 'jump', free: 'at will' }, { spell: 'fly', free: 'uses' }] } });
    const n = given(hero()), jump = n.spells.find((s) => s.name === 'Jump')!, fly = n.spells.find((s) => s.name === 'Fly')!;
    expect(castSlots(castSpell(n, jump, 'free', [])!, jump).map((s) => s.label)).toEqual(['At will']);
    const cast = castSpell(n, fly, 'free', [])!;
    expect(cast.features.find((f) => f.id === 'gift')!.usesUsed).toBe(1);
    expect(castSlots(cast, fly)).toEqual([]);
  });
  it('the points of Metamagic Adept count without a sorcerer level', () => {
    load({ name: 'Metamagic Adept', uses: { max: 2, recharge: 'long rest' } });
    const n = given(hero(), {}, 'Metamagic Adept');
    expect(sorceryPoints(n)).toEqual({ left: 2, max: 2 });
    expect(sorceryPoints(setPoints(n, 1))!.left).toBe(1);
  });
});

it('a style named Dual Wielding makes the off-hand attack part of the action, with full damage', () => {
  load({ name: 'Dual Wielding' });
  const c = armed('shortsword', 'dagger'), n = given(c, {}, 'Dual Wielding');
  expect(extraAttack(n)).toMatchObject({ nick: true, nickBy: 'Dual Wielding', style: true });
});

describe('a score that depends on the level', () => {
  it('is raised by a different amount of feats early and late', () => {
    load({ abilityIncrease: { choose: 1, from: ['str', 'con'], fromLevel: 4 } });
    const low = hero({ classes: [{ name: 'Fighter', classId: 'fighter', level: 1, hitDie: 10, hitDiceUsed: 0 }] });
    expect(allFeats(low).find((f) => f.name === 'Tidal Gift')!.increase).toEqual([]);
    expect(allFeats(hero()).find((f) => f.name === 'Tidal Gift')!.increase).toEqual(['str', 'con']);
  });
});

describe('a better version of a book', () => {
  it('brings feats already on the sheet up to date', () => {
    load({});
    const old = given(hero());
    load({ gives: { hpPerLevel: 2, bonuses: [{ to: 'initiative', amount: 'proficiency' }], armor: ['heavy'] } });
    const n = refreshBookFeats(old);
    expect(n.hp.max).toBe(old.hp.max + 18);
    expect(featGives(n.features.find((f) => f.id === 'gift')!).join('; ')).toBe('+Initiative by your proficiency bonus; +2 max HP per level');
    expect(Object.keys(n.profSources!)).toContain('armor:Heavy Armor');
    // Nothing more to do the second time.
    expect(refreshBookFeats(n)).toBe(n);
    expect(removeFeat(n, 'gift').hp.max).toBe(70);
  });
  it('asks for picks the old one didn’t have, once', () => {
    load({});
    const old = given(hero());
    // Sheets from before feats remembered their questions.
    for (const f of old.features) delete f.asked;
    load({ gives: { skills: { choose: 1, from: ['insight', 'survival'] } } });
    const c = refreshBookFeats(old), [m] = missedFeats(c);
    const id = openPicks(m.ask, null).choices[0].id;
    const n = pickMissedFeat(c, m, { ...noAnswers(), choices: { [id]: ['Survival'] } });
    expect(n.skills.survival).toBe(1);
    expect(missedFeats(n)).toEqual([]);
  });
  it('leaves a feat alone that only shares its name', () => {
    load({});
    const n = given(hero());
    load({ text: 'Another book’s gift.', gives: { hpPerLevel: 2 } });
    expect(refreshBookFeats(n)).toBe(n);
  });
});

describe('scores a feat can no longer raise', () => {
  const at = (n: Partial<Record<'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha', number>>) => ({ str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, ...n });
  const f = { increase: ['cha', 'dex', 'int'] as const, maxScore: 20 };
  const feat = { ...f, increase: [...f.increase] };
  it('says which ones and why, in the order of the sheet', () => {
    expect(fullNote(feat, at({}))).toBe('');
    expect(raiseFull(feat, at({ dex: 20, str: 20 }))).toEqual(['dex']);
    expect(fullNote(feat, at({ dex: 20 }))).toBe('DEX is already 20, the highest this feat allows.');
    expect(fullNote(feat, at({ dex: 20, cha: 20 }))).toBe('DEX and CHA are already 20, the highest this feat allows.');
    expect(fullNote(feat, at({ dex: 22 }))).toBe('DEX (22) can’t go up: this feat stops at 20.');
  });
});
