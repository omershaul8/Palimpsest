import { describe, expect, it } from 'vitest';
import { addFeat, allFeats, newPicked, removeFeat } from './addFeat';
import { newCharacter } from './character';
import { defenseList } from './defenses';
import { boonsOf, featWorks, greatWeapon, greatWeaponDice, greatWeaponLine, recallDie, savageFor, setFate, syncFeatUses, takeBoon, threeDice } from './featEffects';
import { addSrdItem } from './items';
import { applyLevelUp, initiateSwapOptions, levelStepIssues, newLevelDraft } from './levelup';
import { castSlots, castSpell } from './metamagic';
import { reactionsOf } from './reactions';
import { attackDamage, attackToHit, damageParts, initiative, initiativeParts, toHitParts } from './rules';
import { rollSituations } from './situations';
import { SRD } from './srd';
import { srdSpell } from './spells';
import type { Character, Edition } from './types';

const hero = (edition: Edition, features: string[] = [], bag: string[] = [], level = 5): Character => {
  let c = newCharacter(edition);
  c.locked = true;
  c.classes = [{ name: 'Fighter', classId: 'fighter', level, hitDie: 10, hitDiceUsed: 0 } as Character['classes'][number]];
  c.abilities = { str: 16, dex: 14, con: 12, int: 10, wis: 10, cha: 8 };
  c.features = features.map((name, i) => ({ id: `f${i}`, name, source: 'Fighter', description: '', usesMax: 0, usesUsed: 0, recharge: 'long' }));
  for (const id of bag) c = addSrdItem(c, SRD[edition], id);
  return { ...c, items: c.items.map((i) => ({ ...i, equipped: true })), attacks: c.attacks.map((a) => ({ ...a, proficient: true })) };
};
const atk = (c: Character, name: RegExp) => c.attacks.find((a) => name.test(a.name))!;
const withFeat = (c: Character, name: string, raise?: 'str') => {
  const f = allFeats(c).find((x) => x.name === name)!;
  const p = newPicked();
  return addFeat(c, f, raise ? { ...p, answers: { ...p.answers!, raise: [raise] } } : p, 'feat');
};
const add = (c: Character, id: string, over: object = {}): Character => ({ ...c, spells: [...c.spells, { ...srdSpell(SRD[c.edition].spells.find((s) => s.id === id)!), id: `s-${id}`, prepared: true, ...over }] });

describe('fighting styles', () => {
  it.each(['2014', '2024'] as const)('Archery adds 2 to hit with ranged weapons only (%s)', (ed) => {
    const plain = hero(ed, [], ['longbow', 'dagger']), c = { ...plain, features: hero(ed, ['Fighting Style: Archery']).features };
    expect(attackToHit(c, atk(c, /longbow/i).id)).toBe(attackToHit(plain, atk(plain, /longbow/i).id) + 2);
    expect(attackToHit(c, atk(c, /dagger/i).id)).toBe(attackToHit(plain, atk(plain, /dagger/i).id));
    expect(toHitParts(c, atk(c, /longbow/i).id).map((p) => p.label)).toEqual(['DEX', 'Proficiency', 'Archery']);
  });
  it('a feat with its own bonus is not counted twice', () => {
    const c = hero('2024', ['Archery'], ['longbow']);
    c.features[0].modifiers = [{ target: 'attack', amount: 2 }];
    expect(attackToHit(c, c.attacks[0].id)).toBe(2 + 3 + 2);
  });
  it('Dueling needs one weapon in one hand; a shield is fine', () => {
    const c = hero('2014', ['Fighting Style: Dueling'], ['longsword', 'shield']);
    const id = atk(c, /longsword/i).id;
    expect(attackDamage(c, id)).toBe('1d8+5');
    expect(damageParts(c, id)).toEqual([{ label: 'STR', value: 3 }, { label: 'Dueling', value: 2 }]);
    expect(attackDamage(c, id, { twoHands: true })).toBe('1d10+3');
    const two = hero('2014', ['Fighting Style: Dueling'], ['shortsword', 'dagger']);
    expect(attackDamage(two, atk(two, /shortsword/i).id)).toBe('1d6+3');
    const heavy = hero('2014', ['Fighting Style: Dueling'], ['greatsword']);
    expect(attackDamage(heavy, heavy.attacks[0].id)).toBe('2d6+3');
  });
  it('Great Weapon Fighting: 1 and 2 count as 3 (2024) or are rolled again (2014)', () => {
    const c = hero('2024', ['Fighting Style: Great Weapon Fighting'], ['greatsword', 'longsword']);
    expect(greatWeapon(c, atk(c, /greatsword/i))).toBe(true);
    expect(greatWeapon(c, atk(c, /longsword/i))).toBe(false);
    expect(greatWeapon(c, atk(c, /longsword/i), true)).toBe(true);
    const roll = { dice: [{ sides: 6, value: 1, sign: 1 as const }, { sides: 6, value: 5, sign: 1 as const }], flat: 3, total: 9 };
    expect(greatWeaponDice(c, roll)).toMatchObject({ total: 11, dice: [{ value: 3, was: 1 }, { value: 5 }] });
    expect(greatWeaponLine(c, greatWeaponDice(c, roll))).toBe('Great Weapon Fighting: a 1 counts as 3.');
    // The new roll counts, even a 1.
    expect(greatWeaponDice({ ...c, edition: '2014' }, roll, () => 0).total).toBe(9);
    expect(greatWeaponDice({ ...c, edition: '2014' }, roll, () => 0.99).total).toBe(14);
  });
  it('Protection is a reaction that needs a shield', () => {
    const line = (bag: string[]) => reactionsOf(hero('2014', ['Fighting Style: Protection'], bag)).find((r) => r.name === 'Protection')!;
    expect(line([]).blocked).toBe('needs a shield');
    expect(line(['shield']).blocked).toBeUndefined();
  });
});

describe('origin and general feats', () => {
  it('Alert shows as its own part of initiative', () => {
    for (const locked of [true, false]) {
      const c = withFeat({ ...hero('2024'), locked }, 'Alert');
      expect(initiative(c)).toBe(5);
      expect(initiativeParts(c)).toEqual([{ label: 'DEX', value: 2 }, { label: 'Alert', value: 3 }]);
      expect(featWorks(c, c.features[0])).toMatch(/^\+3 /);
      expect(initiativeParts(removeFeat(c, 'feat'))).toEqual([{ label: 'DEX', value: 2 }]);
    }
  });
  it('Savage Attacker: weapons only, once a turn, again on a reaction', () => {
    const c = hero('2024', ['Savage Attacker'], ['longsword']);
    const x = { kind: 'attack' as const, attackId: c.attacks[0].id };
    expect(savageFor(c, x)).toBe(true);
    const used = { ...c, turn: { ...c.turn, savage: true } };
    expect(savageFor(used, x)).toBe(false);
    expect(savageFor(used, { ...x, reaction: true })).toBe(true);
    expect(savageFor(c, { kind: 'attack', spell: true })).toBe(false);
  });
  it.each(['2014', '2024'] as const)('Grappler offers advantage (%s)', (ed) => {
    const c = hero(ed, ['Grappler'], ['longsword']);
    expect(rollSituations(c, { kind: 'attack', attackId: c.attacks[0].id }).options).toMatchObject([{ effect: 'adv', on: false }]);
    expect(rollSituations(c, { kind: 'attack', label: 'Unarmed Strike' }).notes).toHaveLength(ed === '2024' ? 1 : 0);
  });
  it('Magic Initiate casts its level 1 spell once without a slot', () => {
    const c = syncFeatUses(add(add(hero('2024', ['Magic Initiate (Wizard)']), 'shield', { source: 'Magic Initiate (Wizard)', ability: 'int' }), 'light', { source: 'Magic Initiate (Wizard)', ability: 'int' }));
    const s = c.spells[0];
    expect(castSlots(c, s).map((x) => x.key)).toEqual(['free']);
    const cast = castSpell(c, s, 'free', [])!;
    expect(cast.features[0]).toMatchObject({ usesMax: 1, usesUsed: 1, recharge: 'long' });
    expect(castSlots(cast, s)).toEqual([]);
    expect(syncFeatUses(cast)).toBe(cast);
  });
  it('Magic Initiate can swap a spell at any level up', () => {
    const c = syncFeatUses(add(hero('2024', ['Magic Initiate (Wizard)'], [], 4), 'shield', { source: 'Magic Initiate (Wizard)', ability: 'int' }));
    const from = c.spells[0].id, key = 'Magic Initiate (Wizard)';
    const d = { ...newLevelDraft(c), initiateSwaps: { [key]: { from, to: '' } } };
    const [sw] = initiateSwapOptions(c, d);
    expect(sw.to).toContain('magic-missile');
    expect(sw.to).not.toContain('light');
    expect(levelStepIssues(c, d, 'spells')).toEqual([`${key} swap: pick what replaces Shield.`]);
    const n = applyLevelUp(c, { ...d, initiateSwaps: { [key]: { from, to: 'magic-missile' } } });
    expect(n.spells.map((s) => [s.srdId, s.source, s.ability])).toEqual([['magic-missile', key, 'int']]);
    expect(n.features.find((f) => f.name === key)).toMatchObject({ spellId: 'magic-missile', usesMax: 1 });
  });
});

describe('epic boons', () => {
  const boon = (name: string, bag: string[] = []) => withFeat(hero('2024', [], bag, 19), name, 'str');
  it('all seven are listed on the Combat page', () => {
    for (const f of allFeats(hero('2024')).filter((x) => x.type === 'epic-boon')) {
      const c = boon(f.name);
      expect(boonsOf(c), f.name).toHaveLength(1);
      expect(featWorks(c, c.features[0]), f.name).toBeTruthy();
    }
  });
  it('Irresistible Offense adds the raised score on a natural 20', () => {
    const c = boon('Boon of Irresistible Offense', ['longsword']);
    expect(rollSituations(c, { kind: 'attack', attackId: c.attacks[0].id, damageType: 'slashing' })).toMatchObject({ notes: [{ effect: 'good' }], options: [{ damageBonus: 17, nat20: true, on: true }] });
  });
  it('Fate has one use, back with initiative or a rest', () => {
    const c = boon('Boon of Fate');
    expect(c.features[0]).toMatchObject({ usesMax: 1, recharge: 'short' });
    const used = takeBoon(c, boonsOf(c)[0]);
    expect(boonsOf(used)[0].blocked).toBe(true);
    setFate(used, false);
    expect(used.features[0].usesUsed).toBe(0);
  });
  it('Spell Recall keeps the slot when the d4 shows its level', () => {
    let c = add(boon('Boon of Spell Recall'), 'magic-missile');
    c = { ...c, spellcasting: { ...c.spellcasting, slots: c.spellcasting.slots.map((s, i) => (i === 1 ? { max: 2, used: 0 } : s)) } };
    const used = (die: number) => castSpell(c, c.spells[0], '2', [], [], die)!.spellcasting.slots[1].used;
    expect([used(2), used(3)]).toEqual([0, 1]);
    expect(recallDie(c, '2', 2, () => 0.99)).toBe(4);
    expect(recallDie(c, '5', 5)).toBeNull();
    expect(recallDie(c, 'free', 1)).toBeNull();
  });
  it('Night Spirit: Invisible for a bonus action, and a resistance in the dark', () => {
    const c = boon('Boon of the Night Spirit');
    const on = takeBoon(c, boonsOf(c)[0]);
    expect([on.conditions, on.turn.bonus]).toEqual([['Invisible'], true]);
    expect(takeBoon(on, boonsOf(on)[0]).conditions).toEqual([]);
    expect(defenseList(c)).toMatchObject([{ kind: 'resist', when: 'only in dim light or darkness' }]);
  });
});

describe('Elven Accuracy', () => {
  it('rolls a third d20 for attacks with DEX, INT, WIS or CHA and for spell attacks', () => {
    const c = hero('2014', ['Elven Accuracy']);
    c.features[0].reminders = [{ on: 'attack', text: 'reroll' }, { on: 'spell-attack', text: 'reroll' }];
    expect(threeDice(c, { kind: 'attack', ability: 'dex' })).toBe(true);
    expect(threeDice(c, { kind: 'attack', spell: true })).toBe(true);
    expect(threeDice(c, { kind: 'attack', ability: 'str' })).toBe(false);
    expect(threeDice(c, { kind: 'check', ability: 'dex' })).toBe(false);
    expect(threeDice(c, { kind: 'attack', ability: 'dex', who: {} })).toBe(false);
    expect(threeDice(hero('2014'), { kind: 'attack', ability: 'dex' })).toBe(false);
    expect(rollSituations(c, { kind: 'attack', ability: 'dex', spell: true }).notes).toEqual([]);
    expect(featWorks(c, c.features[0])).toMatch(/three d20s/);
  });
});
