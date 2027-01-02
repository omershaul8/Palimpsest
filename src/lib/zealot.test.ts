import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { defenseList } from './defenses';
import { deathSave, isDead, isDoomed, isStable } from './dying';
import { readOlderSubclass } from './olderBook';
import { passTurn } from './passTurn';
import { healthStage } from './portrait';
import { damageCuts, noReactions, reactionsOf, spendReaction } from './reactions';
import { answerRelentless, endRage, godsForm, rageResists, restorePresence, startRage, watchRage } from './rage';
import { applyDamage, applyHealing, longRest, sensesAndSpeeds } from './rules';
import type { Character, Edition, Feature } from './types';
import { battleCry, divineFury, focusBonus, furyPick, healPool, healWithDice } from './zealot';

const feat = (name: string, over: Partial<Feature> = {}): Feature => ({ id: name, name, source: 'Path of the Zealot', description: '', usesMax: 0, usesUsed: 0, recharge: 'long', ...over }) as Feature;
function hero(edition: Edition, level: number, ...more: Feature[]): Character {
  const c = newCharacter(edition);
  return { ...c, locked: true, speed: 30, abilities: { ...c.abilities, str: 18, con: 16 }, hp: { max: 50, current: 50, temp: 0 }, classes: [{ name: 'Barbarian', classId: 'barbarian', level, hitDie: 12, hitDiceUsed: 0 }],
    features: [feat('Rage', { source: 'Barbarian', usesMax: 4 }), ...more] } as Character;
}
const fury = feat('Divine Fury', { description: 'The first creature you hit each turn takes more damage.' });
const axe = { kind: 'attack', attackId: 'axe' };
const hurt = (c: Character, n: number) => watchRage(c, applyDamage(c, n));

describe('Divine Fury', () => {
  it('fits attacks on your own turn while raging, and grows with the level', () => {
    const c = startRage(hero('2014', 5, fury));
    expect(divineFury(c, axe)).toMatchObject({ dice: '1d6+2', choose: true });
    expect(divineFury(hero('2014', 5, fury), axe)).toBeNull();
    for (const x of [{ reaction: true }, { spell: true }, { who: {} }, { kind: 'save' }]) expect(divineFury(c, { ...axe, ...x })).toBeNull();
    expect(divineFury(startRage(hero('2014', 5, feat('Divine Fury', { description: 'Each creature within 5 feet of you takes damage.' }))), axe)).toBeNull();
  });
  it('uses the type that was picked; 2024 can still change it', () => {
    const pick = feat('Divine Fury damage: Necrotic');
    expect(furyPick(hero('2014', 3, pick))).toBe('necrotic');
    expect((['2014', '2024'] as const).map((e) => divineFury(startRage(hero(e, 3, fury, pick)), axe))).toEqual([{ dice: '1d6+1', type: 'necrotic', choose: false }, { dice: '1d6+1', type: 'necrotic', choose: true }]);
  });
  it('asks for the type in books that only tell it in words', () => {
    const r = readOlderSubclass({ class: 'barbarian', features: [{ level: 3, name: 'Divine Fury', text: 'The damage is necrotic or radiant.' }] });
    expect(r.features[0].choose.from.map((x: { name: string }) => x.name)).toEqual(['Necrotic', 'Radiant']);
    const own = { class: 'barbarian', features: [{ level: 3, name: 'Divine Fury', text: 'necrotic or radiant', choose: { count: 1 } }] };
    expect(readOlderSubclass(own)).toEqual(own);
  });
});

describe('Fanatical Focus', () => {
  it('works once per rage, in 2024 with the rage damage', () => {
    const at = (e: Edition) => { const c = startRage(hero(e, 9, feat('Fanatical Focus'))); return [focusBonus(c, c.rage), focusBonus(c, { ...c.rage, focus: true }), focusBonus(c, undefined)]; };
    expect([at('2014'), at('2024')]).toEqual([[0, null, null], [3, null, null]]);
  });
  it('stays used after the Relentless Rage save it helped with', () => {
    const c = { ...startRage(hero('2024', 11, feat('Relentless Rage'))) };
    expect(answerRelentless({ ...c, rage: { focus: true, saving: true } }, true).rage).toEqual({ focus: true });
  });
});

describe('Warrior of the Gods and Zealous Presence', () => {
  it('heals with dice of the pool as a bonus action', () => {
    const c = { ...hero('2024', 6, feat('Warrior of the Gods', { usesMax: 5, usesUsed: 3 })), hp: { max: 50, current: 10, temp: 0 } };
    const r = healWithDice(c, 4)!;
    expect([r.faces.length, r.sheet.hp.current, r.sheet.turn.bonus, healPool(r.sheet)!.left]).toEqual([2, 10 + r.total, true, 0]);
    expect(healWithDice(r.sheet, 1)).toBeNull();
    expect(healPool({ ...c, hp: { max: 50, current: 50, temp: 0 } })!.blocked).toMatch(/all your hit points/);
    expect(healPool(hero('2014', 6, feat('Warrior of the Gods')))).toBeNull();
  });
  it('cries once per long rest; 2024 a rage brings it back', () => {
    const at = (e: Edition) => battleCry(hero(e, 10, feat('Zealous Presence', { usesMax: 1 })))!.cry;
    expect([at('2014').turn.bonus, battleCry(at('2014'))!.used]).toEqual([true, true]);
    expect(restorePresence(at('2014'), 'zealous presence')).toBeNull();
    const back = restorePresence(at('2024'), 'zealous presence')!;
    expect(back.features.map((f) => f.usesUsed)).toEqual([1, 0]);
  });
});

describe('Rage of the Gods', () => {
  const gods = feat('Rage of the Gods', { usesMax: 1, modifiers: [{ target: 'resist:radiant', amount: 0 }] });
  const fly = (c: Character) => sensesAndSpeeds(c).find((x) => x.name === 'Fly speed')?.feet;
  const radiant = (c: Character) => defenseList(c).filter((d) => d.name === 'Radiant').map((d) => d.when);
  it('flies and resists only in its form, once per long rest', () => {
    const c = hero('2024', 14, gods), on = startRage(c, true), plain = startRage(c);
    expect([fly(c), fly(plain), fly(on)]).toEqual([undefined, undefined, 30]);
    expect([radiant(plain), radiant(on)]).toEqual([['only in the form it gives'], [undefined]]);
    expect([rageResists(plain), rageResists(on)].map((x) => x.includes('radiant'))).toEqual([false, true]);
    expect(damageCuts(on)[0].hint).toContain('psychic');
    expect([godsForm(on), !!godsForm(plain), !!godsForm(longRest(on))]).toEqual([null, true, true]);
    expect(endRage(on).rage).toBeUndefined();
  });
  it('saves someone with a reaction and a rage, in its form only', () => {
    const c = hero('2024', 14, gods), on = startRage(c, true);
    const of = (x: Character) => reactionsOf(x).find((r) => r.name === 'Rage of the Gods')!;
    expect(of(startRage(c)).blocked).toBeTruthy();
    expect(of(on).hint).toContain('14 HP');
    expect(spendReaction(on, of(on)).features[0].usesUsed).toBe(2);
  });
});

describe('Rage beyond Death', () => {
  const c = startRage(hero('2014', 14, feat('Rage beyond Death')));
  it('keeps the rage at 0 hit points; three failures kill once it ends', () => {
    let d = hurt(c, 60);
    expect([d.hp.current, !!d.rage, noReactions(d)]).toEqual([0, true, null]);
    for (let i = 0; i < 3; i++) d = hurt(d, 5);
    expect([d.deathSaves.failures, isDead(d), isDoomed(d), healthStage(d)]).toEqual([3, false, true, 'down']);
    expect(deathSave(d, { successes: 0, failures: 2 }, 5, 5).text).toMatch(/when your rage ends/);
    expect([isDead(endRage(d)), healthStage(endRage(d))]).toEqual([true, 'dead']);
    const up = watchRage(d, applyHealing(d, 3));
    expect([up.hp.current, up.deathSaves.failures, !!up.rage]).toEqual([3, 0, true]);
    expect(isStable(d)).toBe(false);
  });
  it('comes after the Relentless Rage save, and doesn’t help without a rage', () => {
    const both = { ...c, features: [...c.features, feat('Relentless Rage')] };
    const down = hurt(both, 60);
    expect(down.rage?.saving).toBe(true);
    const missed = answerRelentless(down, false);
    expect([missed.hp.current, missed.rage?.saving, !!missed.rage]).toEqual([0, undefined, true]);
    expect(watchRage(down, missed).rage).toBeTruthy();
    expect(isDoomed({ ...hero('2014', 14, feat('Rage beyond Death')), hp: { max: 5, current: 0, temp: 0 }, deathSaves: { successes: 0, failures: 3 } })).toBe(false);
  });
  it('a new turn gives Divine Fury back', () => {
    expect(passTurn({ ...c, turn: { ...c.turn, fury: true } }).turn.fury).toBeUndefined();
  });
});
