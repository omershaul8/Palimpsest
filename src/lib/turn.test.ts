import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { castSpell } from './metamagic';
import { actionSurge, attackBlocked, attackCost, attacksLeft, attacksPerAction, newTurn, setTurn, spellBlocked, spellCost, spendAttack, surgeReady, turnLine } from './turn';
import type { Attack, Character, Edition, Feature, Spell } from './types';

const feat = (name: string, description = '', usesMax = 0): Feature => ({ id: name, name, source: 'x', description, usesMax, usesUsed: 0, recharge: 'short' }) as Feature;
const spell = (castingTime: string, level = 1, over: Partial<Spell> = {}): Spell => ({ id: castingTime, name: castingTime, level, prepared: true, concentration: false, ritual: false, notes: '', castingTime, ...over }) as Spell;
function hero(features: Feature[] = [], edition: Edition = '2024', monk = 0): Character {
  const c = newCharacter(edition);
  return { ...c, features, classes: [{ name: monk ? 'Monk' : 'Fighter', classId: monk ? 'monk' : 'fighter', level: monk || 11, hitDie: 8, hitDiceUsed: 0 }], spellcasting: { ...c.spellcasting, slots: c.spellcasting.slots.map(() => ({ max: 4, used: 0 })) } };
}
const hit = (c: Character, cost: 'action' | 'bonus' | 'nick' = 'action', a?: Attack): Character => ({ ...c, turn: spendAttack(c, cost, a) });

describe('attacks on your turn', () => {
  it('counts Extra Attack in both editions and in words from books', () => {
    const n = (...f: Feature[]) => attacksPerAction(hero(f));
    expect([n(), n(feat('Extra Attack')), n(feat('Extra Attack (2)')), n(feat('Extra Attack (3)')), n(feat('Extra Attack'), feat('Two Extra Attacks')), n(feat('Three Extra Attacks'))]).toEqual([1, 2, 3, 4, 3, 4]);
    expect([n(feat('Eldritch Invocation: Thirsting Blade')), n(feat('Extra Attack', 'You can attack three times when you take the Attack action.')), n(feat('Action Surge'))]).toEqual([2, 3, 1]);
  });

  it('uses the action on the first attack and stops after the last', () => {
    let c = hero([feat('Extra Attack')]);
    expect(turnLine(c)).toBe('2 attacks ready · bonus ready');
    c = hit(c);
    expect([c.turn.action, attacksLeft(c), attackBlocked(c, 'action')]).toEqual([true, 1, null]);
    // The action went to attacking, so it can't also cast.
    expect(spellBlocked(c, spell('Action'))).toBe('Your action is used this turn.');
    c = hit(c);
    expect(attackBlocked(c, 'action')).toBe('Your action’s 2 attacks are used.');
    expect(hit(c).turn).toBe(c.turn);
    expect(attackBlocked({ ...c, turn: newTurn() }, 'action')).toBeNull();
  });

  it('blocks attacks after a spell, or after ticking the action by hand', () => {
    const c = hero([feat('Extra Attack')]);
    const cast = castSpell(c, spell('Action'), '1', [])!;
    expect([cast.turn.action, attackBlocked(cast, 'action'), attackBlocked(cast, 'nick'), attackBlocked(cast, 'bonus')]).toEqual([true, 'Your action is used this turn.', 'Nick needs the Attack action, and your action is used.', null]);
    expect(attacksLeft({ ...c, turn: setTurn(c.turn, 'action', true) })).toBe(0);
    // Unticking it gives everything back.
    expect(attacksLeft({ ...c, turn: setTurn(hit(c).turn, 'action', false) })).toBe(2);
  });

  it('counts the bonus action and Nick apart from the action', () => {
    const c = hit(hero());
    expect([hit(c, 'bonus').turn.bonus, attackBlocked(hit(c, 'bonus'), 'bonus')]).toEqual([true, 'Your bonus action is used this turn.']);
    const nick = hit(c, 'nick');
    expect([nick.turn.bonus, attackBlocked(nick, 'nick'), attackBlocked(nick, 'bonus')]).toEqual([false, 'The Nick attack is used this turn.', null]);
    expect([attackCost({ name: 'Psychic Blade (bonus action)' } as Attack), attackCost({ name: 'Kick', bonusAction: true } as Attack), attackCost({ name: 'Axe' } as Attack)]).toEqual(['bonus', 'bonus', 'action']);
  });

  it('lets a monk make every strike of a Flurry', () => {
    const fist = { name: 'Unarmed Strike' } as Attack;
    const two = hit(hit(hero([], '2014', 5), 'bonus', fist), 'bonus', fist);
    expect(attackBlocked(hit(hero([], '2014', 5), 'bonus', fist), 'bonus', fist)).toBeNull();
    expect(attackBlocked(two, 'bonus', fist)).not.toBeNull();
    expect(attackBlocked(hit(hit(hero([], '2024', 10), 'bonus', fist), 'bonus', fist), 'bonus', fist)).toBeNull();
    expect(attackBlocked(hit(hero([], '2014', 1), 'bonus', fist), 'bonus', fist)).not.toBeNull();
  });

  it('gives another action with Action Surge, once a turn and not for a 2024 spell', () => {
    const c = hit(hero([feat('Action Surge (2 uses)', '', 2)]));
    const s = actionSurge(c);
    expect([s.features[0].usesUsed, s.turn.action, attacksLeft(s), surgeReady(hit(s))]).toEqual([1, false, 1, null]);
    expect(spellBlocked(s, spell('Action'))).toContain('Action Surge');
    expect(spellBlocked({ ...s, edition: '2014' }, spell('1 action'))).toBeNull();
    expect(surgeReady(hero([feat('Action Surge', '', 1)]))).toBeNull();
  });
});

describe('spells on your turn', () => {
  it('knows what each casting time costs', () => {
    const cost = (t: string, metas: string[] = [], slot: string | null = null) => spellCost(spell(t), metas, slot);
    expect(['1 action', 'Action', '', '1 bonus action', 'Bonus Action, which you take after a hit', '1 reaction', 'Reaction, which you take when hit', '1 minute', '10 minutes', '8 hours'].map((t) => cost(t)))
      .toEqual(['action', 'action', 'action', 'bonus', 'bonus', 'reaction', 'reaction', null, null, null]);
    expect([cost('Action', ['Quickened Spell']), cost('Action', [], 'ritual')]).toEqual(['bonus', null]);
  });

  it('refuses a second spell of the same kind without spending the slot', () => {
    const c = castSpell(hero(), spell('Bonus Action'), '1', [])!;
    expect([c.turn.bonus, c.turn.action, castSpell(c, spell('Bonus Action'), '1', [])]).toEqual([true, false, null]);
    const both = castSpell(c, spell('Action'), '1', [])!;
    expect([both.turn.action, castSpell(both, spell('1 action'), '1', []), castSpell(both, spell('10 minutes'), '1', [])?.turn]).toEqual([true, null, both.turn]);
  });

  it('lets a cantrip replace an attack when a feature says so', () => {
    const c = hit(hero([feat('Extra Attack', 'You can attack twice. You can cast one of your cantrips in place of one of those attacks.')]));
    expect(spellBlocked(c, spell('Action', 0))).toBeNull();
    const next = castSpell(c, spell('Action', 0), null, [])!;
    expect([attacksLeft(next), spellBlocked(next, spell('Action', 0)), spellBlocked(c, spell('Action', 1))]).toEqual([0, 'Your action is used this turn.', 'Your action is used this turn.']);
  });
});
