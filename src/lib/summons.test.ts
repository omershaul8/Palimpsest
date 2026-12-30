import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { crValue, damageFollower, endedSummons, healFollower } from './followers';
import { longRestLines } from './rest';
import { longRest } from './rules';
import { allSummons, canKeep, sheetSpell, summonFor, summonList, changeGroup, groupName, optionCreatures, plural, slotMatters, standing, summonGroup, summonOptions, turnsHostile } from './summons';
import type { Character, Edition } from './types';
import { parseDice } from './dice';

const caster = (edition: Edition): Character => {
  const c = newCharacter(edition, 'A');
  c.classes = [{ name: 'Wizard', level: 9, hitDie: 6, hitDiceUsed: 0 }];
  c.abilities.int = 18;
  c.spellcasting.ability = 'int';
  return c;
};
const spell = (edition: Edition, id: string) => allSummons(edition).find((s) => s.id === id)!;
const labels = (edition: Edition, id: string, level: number) => summonOptions(caster(edition), spell(edition, id), level).map((o) => o.label);

describe('what each slot brings', () => {
  it('every spell and slot has something to choose, with numbers the dice can roll', () => {
    for (const ed of ['2014', '2024'] as const) for (const s of allSummons(ed)) for (let level = s.level; level <= 9; level++) {
      const c = caster(ed);
      for (const o of summonOptions(c, s, level)) {
        const list = optionCreatures(ed, o);
        expect(!!o.block || list.length > 0, `${ed} ${s.name} ${level} ${o.label}`).toBe(true);
        const f = summonGroup(c, s, level, o, list[0]?.id ?? '')!;
        expect(f.group?.length ?? 1).toBe(o.n);
        expect(f.spell).toEqual({ name: s.name, level, concentration: s.concentration });
        for (const a of f.block!.actions) if (a.dmg) expect(parseDice(a.dmg), a.dmg).toBeTruthy();
      }
    }
  });
  it('2014 Conjure Animals: more of them from slots 5 and 7, and the creatures fit', () => {
    expect(labels('2014', 'conjure-animals', 4)).toEqual(['1 of CR 2', '2 of CR 1', '4 of CR 1/2', '8 of CR 1/4']);
    expect(labels('2014', 'conjure-animals', 5)[3]).toBe('16 of CR 1/4');
    expect(labels('2014', 'conjure-animals', 7)[3]).toBe('24 of CR 1/4');
    expect(labels('2014', 'conjure-woodland-beings', 5)[0]).toBe('1 of CR 2');
    expect(labels('2014', 'conjure-woodland-beings', 8)[0]).toBe('3 of CR 2');
    const o = summonOptions(caster('2014'), spell('2014', 'conjure-animals'), 3)[3];
    const list = optionCreatures('2014', o);
    expect(list.every((m) => crValue(m.cr) <= 0.25 && /^beast/.test(m.type))).toBe(true);
    expect(list.map((m) => m.id)).toContain('wolf');
    expect(summonGroup(caster('2014'), spell('2014', 'conjure-animals'), 3, o, 'wolf')!.block!.type).toBe('beast (fey)');
  });
  it('one strong creature by slot', () => {
    expect([labels('2014', 'conjure-celestial', 8), labels('2014', 'conjure-celestial', 9)]).toEqual([['CR 4 or lower'], ['CR 5 or lower']]);
    expect(labels('2014', 'conjure-elemental', 6)).toEqual(['CR 6 or lower']);
    expect(labels('2014', 'conjure-fey', 6)).toEqual(['CR 6 or lower']);
  });
  it('the undead', () => {
    expect([labels('2024', 'animate-dead', 3), labels('2024', 'animate-dead', 5)]).toEqual([['One'], ['Up to 5']]);
    expect(labels('2024', 'create-undead', 6)).toEqual(['3 ghouls']);
    expect(labels('2014', 'create-undead', 9)).toEqual(['6 ghouls', '3 ghasts or wights', '2 mummies']);
    expect(labels('2014', 'create-undead', 8)).toEqual(['5 ghouls', '2 ghasts or wights']);
  });
  it('Animate Objects in both editions', () => {
    expect(labels('2014', 'animate-objects', 5)).toEqual(['10 Tiny', '10 Small', '5 Medium', '2 Large', '1 Huge']);
    expect(labels('2024', 'animate-objects', 5)).toEqual(['4 Medium or smaller', '2 Large', '1 Huge']);
    const dmg = (level: number) => summonOptions(caster('2024'), spell('2024', 'animate-objects'), level).map((o) => o.block!.actions[0].dmg);
    expect(dmg(5)).toEqual(['1d4+3', '2d6+7', '2d12+7']);
    expect(dmg(7)).toEqual(['3d4+3', '4d6+7', '4d12+7']);
    expect(summonOptions(caster('2014'), spell('2014', 'animate-objects'), 5)[0].block).toMatchObject({ ac: 18, hp: 20, actions: [{ atk: 8, dmg: '1d4+4' }] });
  });
  it('2024 Giant Insect grows with the slot, with the spell’s own casting ability', () => {
    const c = caster('2024');
    const at = () => summonOptions(c, spell('2024', 'giant-insect'), 6);
    expect(at()[1].block).toMatchObject({ ac: 17, hp: 50, actions: [{ d: 'The insect makes 3 attacks.' }, { atk: 8, dmg: '1d6+9+1d4' }, { n: 'Web Bolt', dmg: '1d10+9' }] });
    expect(at()[0].block!.bonus![0].dc).toBe(16);
    expect(at()[2].block!.speed).toContain('fly 40');
    c.spells = [{ name: 'Giant Insect', ability: 'wis' } as Character['spells'][number]];
    expect(at()[1].block!.actions[1].atk).toBe(4);
  });
  it('Phantom Steed is a fast riding horse, and the slot doesn’t matter', () => {
    const s = spell('2024', 'phantom-steed'), c = caster('2024');
    const f = summonGroup(c, s, 3, summonOptions(c, s, 3)[0], 'riding-horse')!;
    expect([f.name, f.block!.speed, f.kind, slotMatters(s)]).toEqual(['Phantom Steed', '100 ft.', 'mount', false]);
  });
});

describe('groups', () => {
  const wolves = (n?: number) => { const c = caster('2014'), s = spell('2014', 'conjure-animals'); return summonGroup(c, s, 3, summonOptions(c, s, 3)[3], 'wolf', n)!; };
  it('names', () => {
    expect(['Wolf', 'Mummy', 'Elk', 'Giant Fox', 'Swarm of Bats', 'Giant Insect (Wasp)', 'Monkey'].map(plural)).toEqual(['Wolves', 'Mummies', 'Elk', 'Giant Foxes', 'Swarms of Bats', 'Giant Insects (Wasp)', 'Monkeys']);
    expect(groupName(wolves())).toBe('8 wolves');
    expect(groupName({ ...wolves(3), name: 'The Pack' })).toBe('The Pack (3)');
    expect(wolves(1).group).toBeUndefined();
    expect(wolves(99).group).toHaveLength(8);
  });
  it('hit points per creature, or for all that stand', () => {
    let f = changeGroup(wolves(3), 1, (x) => damageFollower(x, 20));
    expect([f.group!.map((x) => x.current), standing(f)]).toEqual([[11, 0, 11], 2]);
    f = changeGroup(f, 'all', (x) => damageFollower(x, 4));
    expect(f.group!.map((x) => x.current)).toEqual([7, 0, 7]);
    expect(changeGroup(f, 'all', (x) => healFollower(x, 2)).group!.map((x) => x.current)).toEqual([9, 0, 9]);
    const c = { ...caster('2014'), followers: [f] };
    expect(longRestLines(c).find((l) => l.label === 'Allies')!.detail).toBe('3 wolves back to 11 HP each');
    expect(longRest(c).followers![0].group!.map((x) => x.current)).toEqual([11, 0, 11]);
  });
  it('leave when concentration ends, but some 2014 ones turn on you', () => {
    const c = caster('2014'), s = spell('2014', 'conjure-elemental');
    const fire = summonGroup(c, s, 5, summonOptions(c, s, 5)[0], 'fire-elemental')!;
    c.followers = [wolves(), fire];
    expect(endedSummons(c)).toHaveLength(2);
    expect(c.followers.map((f) => turnsHostile(c, f))).toEqual([false, true]);
  });
});

describe('the spell on the sheet', () => {
  it('goes with the summoning spell of its own edition', () => {
    const c = caster('2024');
    const mine = (name: string, edition?: Edition) => ({ name, edition } as Character['spells'][number]);
    c.spells = [mine('Giant Insect'), mine('Conjure Animals'), mine('Conjure Animals', '2014'), mine('Fireball')];
    expect(c.spells.map((x) => summonFor(c, x)?.id)).toEqual(['giant-insect', undefined, '2014:conjure-animals', undefined]);
    expect(summonList(c).some((s) => s.edition)).toBe(false);
    c.bothEditions = true;
    expect(sheetSpell(c, summonList(c).find((s) => s.id === '2014:conjure-animals')!)).toBe(c.spells[2]);
    expect(sheetSpell(c, summonList(c).find((s) => s.id === '2014:giant-insect')!)).toBeUndefined();
  });
  it('undead can be kept by casting it again', () => {
    const c = caster('2014'), s = spell('2014', 'animate-dead');
    expect(canKeep(c, s)).toEqual([]);
    c.followers = [summonGroup(c, s, 4, summonOptions(c, s, 4)[0], 'zombie')!];
    expect(canKeep(c, s)).toHaveLength(1);
    expect(canKeep(c, spell('2014', 'create-undead'))).toEqual([]);
  });
});
