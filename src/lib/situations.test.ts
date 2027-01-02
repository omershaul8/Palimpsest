import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { rollEffects, modeOf } from './dice';
import { addSrdItem, situate } from './items';
import { acBreakdown, concentrationSave } from './rules';
import { acSituations, canPay, rollSituations, saveNotes, settle, steadyExtra } from './situations';
import { SRD } from './srd';
import type { Character, Edition } from './types';

const hero = (ed: Edition, ...ids: [string, { base?: string; option?: string }?][]): Character => {
  const c = ids.reduce((x, [id, pick]) => addSrdItem(x, SRD[ed], id, 1, pick), { ...newCharacter(ed), locked: true, profSources: { 'weapon:Martial weapons': ['x'], 'weapon:Simple weapons': ['x'] } } as Character);
  return { ...c, items: c.items.map((i) => ({ ...i, equipped: true, attuned: !!i.requiresAttunement })) };
};

describe('what items do to a roll', () => {
  it('a Flame Tongue’s fire is a switch that stays on', () => {
    const c = hero('2024', ['flame-tongue', { base: 'longsword' }]);
    const x = { kind: 'attack' as const, attackId: c.attacks[0].id };
    const [fire] = rollSituations(c, x).options;
    expect(fire).toMatchObject({ dice: '2d6', type: 'fire', on: false });
    expect(steadyExtra(c, c.attacks[0].id)).toBe('');
    settle(c, fire);
    expect(rollSituations(c, x).options[0].on).toBe(true);
    expect(steadyExtra(c, c.attacks[0].id)).toBe('2d6 fire');
    settle(c, fire, true);
    expect(c.items[0].onHit![0].on).toBe(false);
  });
  it('without attunement it does nothing, and Frost Brand counts on every hit', () => {
    const c = hero('2024', ['flame-tongue', { base: 'longsword' }], ['frost-brand', { base: 'longsword' }]);
    c.items[0].attuned = false;
    expect(rollSituations(c, { kind: 'attack', attackId: c.attacks[0].id }).options).toEqual([]);
    expect(steadyExtra(c, c.attacks[1].id)).toBe('1d6 cold');
  });
  it('extra damage can go with spell attacks, weapon attacks or both', () => {
    const c = hero('2024', ['longsword'], ['ring-of-protection']);
    const ring = c.items[1];
    const weapon = { kind: 'attack' as const, attackId: c.attacks[0].id };
    const spell = { kind: 'attack' as const, spell: true, damage: '1d10', damageType: 'fire' };
    const count = (hits?: 'spells' | 'all', x: Parameters<typeof rollSituations>[1] = spell) => { ring.onHit = [{ dice: '1d6', auto: 'always', hits }]; return rollSituations(c, x).options.filter((o) => o.dice); };
    expect([count(undefined, weapon), count('spells', weapon), count('all', weapon)].map((o) => o.length)).toEqual([1, 0, 1]);
    expect([count(), count('spells'), count('all')].map((o) => o.length)).toEqual([0, 1, 1]);
    expect(count('all')[0]).toMatchObject({ dice: '1d6', type: 'fire', on: true });
    // A spell with only a save doesn't hit; without a damage roll there is a line; unattuned it does nothing.
    expect(count('all', { ...spell, kind: 'damage' })).toEqual([]);
    expect(count('all', { kind: 'attack', spell: true })).toEqual([]);
    expect(rollSituations(c, { kind: 'attack', spell: true }).notes).toEqual([expect.objectContaining({ text: expect.stringContaining('+1d6 damage on a hit') })]);
    ring.attuned = false;
    expect(rollSituations(c, spell).options).toEqual([]);
  });
  it('a weapon’s extra damage reaches spell attacks only while it is equipped', () => {
    const c = hero('2024', ['quarterstaff']);
    c.items[0].onHit = [{ dice: '1d4', type: 'cold', hits: 'spells', charges: 1 }];
    c.items[0].charges = { max: 3, used: 0, regain: '1', when: 'dawn' };
    const spell = { kind: 'attack' as const, spell: true, damage: '1d10' };
    const [o] = rollSituations(c, spell).options;
    expect(o).toMatchObject({ dice: '1d4', type: 'cold', on: false, cost: { charges: 1 } });
    settle(c, o);
    expect(c.items[0].charges!.used).toBe(1);
    expect(rollSituations(c, { kind: 'attack', attackId: c.attacks[0].id }).options).toEqual([]);
    c.items[0].equipped = false;
    expect(rollSituations(c, spell).options).toEqual([]);
  });
  it('Dragon Slayer is offered, not counted', () => {
    const c = hero('2014', ['dragon-slayer', { base: 'longsword' }]);
    expect(rollSituations(c, { kind: 'damage', attackId: c.attacks[0].id }).options).toEqual([expect.objectContaining({ dice: '3d6', on: false, label: expect.stringContaining('against a dragon') })]);
  });
  it('advantage counts by itself; the 2014 boots only when you move silently', () => {
    const stealth = { kind: 'check' as const, ability: 'dex' as const, skill: 'stealth' };
    const now = rollSituations(hero('2024', ['boots-of-elvenkind']), stealth);
    expect(modeOf(rollEffects(hero('2024'), 'check', 'dex', undefined, now.notes).notes)).toBe('adv');
    const old = rollSituations(hero('2014', ['boots-of-elvenkind']), stealth);
    expect([old.notes, old.options.map((o) => [o.effect, o.on])]).toEqual([[], [['adv', false]]]);
    expect(rollSituations(hero('2024', ['boots-of-elvenkind']), { kind: 'check', ability: 'dex', skill: 'acrobatics' }).notes).toEqual([]);
  });
  it('noisy armor gives disadvantage on Stealth', () => {
    expect(rollSituations(hero('2024', ['chain-mail']), { kind: 'check', ability: 'dex', skill: 'stealth' }).notes).toEqual([expect.objectContaining({ effect: 'dis' })]);
  });
  it('an Arrow-Catching Shield’s bonus stays out of the AC and stands under it', () => {
    const c = hero('2024', ['arrow-catching-shield']);
    expect(acBreakdown(c).total).toBe(acBreakdown(hero('2024', ['shield'])).total);
    expect(acSituations(c)).toEqual([expect.stringMatching(/\+2 AC against ranged attacks/)]);
  });
  it('magic ammunition is offered with a weapon that shoots it and uses one piece', () => {
    const c = hero('2024', ['longbow'], ['longsword'], ['ammunition-1', { base: 'arrows' }]);
    const ammo = c.items.find((i) => i.kind === 'ammunition');
    if (!ammo) throw new Error('no ammunition');
    ammo.qty = 2; ammo.magicBonus ??= 1;
    const o = rollSituations(c, { kind: 'attack', attackId: c.attacks[0].id }).options[0];
    expect(o).toMatchObject({ bonus: 1, damageBonus: 1, on: false });
    expect(rollSituations(c, { kind: 'attack', attackId: c.attacks[1].id }).options).toEqual([]);
    settle(c, o);
    expect([c.items.find((i) => i.id === ammo.id)!.qty, canPay(c, o)]).toEqual([1, true]);
  });
  it('an item from before v1.121 gets its extra damage once', () => {
    const c = hero('2024', ['flame-tongue', { base: 'longsword' }]);
    const { onHit: _o, situated: _s, ...old } = c.items[0];
    const now = situate(SRD['2024'], old);
    expect(now.onHit).toHaveLength(1);
    expect(situate(SRD['2024'], now)).toBe(now);
  });
});

describe('the save to keep concentrating', () => {
  const keep = { spell: 'Bless', dc: 11 };
  const save = { kind: 'save' as const, ability: 'con' as const };
  const feat = (over: object): Character => ({ ...newCharacter('2024'), features: [{ id: 'f', name: 'War Caster', source: '', description: '', usesMax: 0, usesUsed: 0, recharge: '', ...over }] } as unknown as Character);

  it('meets the DC with the total', () => {
    expect(concentrationSave(keep, 11)).toEqual({ good: true, text: 'DC 11: you keep Bless.' });
    expect(concentrationSave(keep, 10).good).toBe(false);
  });
  it('counts what is only for concentration by itself, and leaves it to tick on other saves', () => {
    const c = feat({ modifiers: [{ target: 'adv:save:con', amount: 0, when: 'to keep concentration' }] });
    expect(rollSituations(c, { ...save, keep }).notes).toEqual([{ text: 'War Caster: advantage', effect: 'adv' }]);
    expect(rollSituations(c, { ...save, keep }).options).toEqual([]);
    expect(rollSituations(c, save).notes).toEqual([]);
    expect(rollSituations(c, save).options[0]).toMatchObject({ effect: 'adv', on: false });
  });
  it('knows Eldritch Mind by its text', () => {
    const c = feat({ name: 'Eldritch Invocation: Eldritch Mind', description: 'You have Advantage on Constitution saving throws that you make to maintain Concentration.' });
    expect(rollSituations(c, { ...save, keep }).notes).toEqual([{ text: 'Eldritch Mind: advantage', effect: 'adv' }]);
    expect(rollSituations(c, save).notes).toEqual([]);
    expect(saveNotes(c, 'concentration')).toEqual(['Eldritch Mind: advantage']);
  });
});
