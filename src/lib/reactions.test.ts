import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { addSrdItem } from './items';
import { castSpell } from './metamagic';
import { payPsi, psiPools } from './psionics';
import { afterCut, damageCuts, noReactions, reactionIn, reactionsOf, spendReaction } from './reactions';
import { addSpell } from './spells';
import { SRD } from './srd';
import type { Character, Edition, Feature } from './types';

const feat = (name: string, description = '', usesMax = 0): Feature => ({ id: name, name, source: 'x', description, usesMax, usesUsed: 0, recharge: 'long' }) as Feature;
function hero(cls: string, level: number, over: Partial<Character> = {}, edition: Edition = '2024'): Character {
  const c = newCharacter(edition);
  return { ...c, abilities: { str: 10, dex: 16, con: 14, int: 16, wis: 10, cha: 14 }, hp: { max: 40, current: 40, temp: 0 }, classes: [{ name: cls, classId: cls.toLowerCase(), level, hitDie: 8, hitDiceUsed: 0 }], ...over } as Character;
}
const withItem = (c: Character, name: string, equipped = true): Character => {
  const next = addSrdItem(c, SRD[c.edition], SRD[c.edition].gear.find((g) => g.name === name)!.id);
  return { ...next, items: next.items.map((i) => (i.name === name ? { ...i, equipped } : i)) };
};
const withSpell = (c: Character, name: string, prepared = true): Character => {
  const next = addSpell(c, { ...SRD[c.edition].spells.find((s) => s.name === name)!, prepared });
  return { ...next, spells: next.spells.map((s) => (s.name === name ? { ...s, prepared } : s)) };
};
const named = (c: Character, name: string) => reactionsOf(c).find((r) => r.name === name);
const names = (c: Character) => reactionsOf(c).map((r) => r.name);

describe('reactions', () => {
  it('always has the opportunity attack, with the equipped melee weapon or a fist', () => {
    let c = hero('Rogue', 5);
    expect(named(c, 'Opportunity Attack')).toMatchObject({ button: 'Roll +3', unarmed: { damage: '1', ability: 'str' } });
    c = withItem(withItem(c, 'Longbow'), 'Shortsword', false);
    expect(named(c, 'Opportunity Attack')!.attack).toBeUndefined();
    c = { ...c, items: c.items.map((i) => ({ ...i, equipped: true })) };
    expect(named(c, 'Opportunity Attack')!.attack!.name).toBe('Shortsword');
    expect(reactionsOf(hero('Monk', 5))[0]).toMatchObject({ button: 'Roll +6', unarmed: { damage: '1d8+3', ability: 'dex' } });
  });

  it('lists ready reaction spells only, and says when the slots are gone', () => {
    let c = withSpell(withSpell(withSpell(hero('Wizard', 5), 'Shield'), 'Counterspell', false), 'Magic Missile');
    c = { ...c, spellcasting: { ...c.spellcasting, slots: c.spellcasting.slots.map((s, i) => (i === 0 ? { ...s, max: 4, used: 0 } : { ...s, max: 0, used: 0 })) } };
    expect(names(c)).toEqual(['Opportunity Attack', 'Shield']);
    const shield = c.spells.find((s) => s.name === 'Shield')!;
    const cast = castSpell(c, shield, '1', [], [])!;
    expect(cast.turn).toMatchObject({ reaction: true, reacted: `spell:${shield.id}` });
    expect(castSpell(c, c.spells.find((s) => s.name === 'Magic Missile')!, '1', [], [])!.turn.reaction).toBe(false);
    c = { ...c, spellcasting: { ...c.spellcasting, slots: c.spellcasting.slots.map((s) => ({ ...s, used: s.max })) } };
    expect(named(c, 'Shield')!.blocked).toBe('no slots left');
  });

  it('knows the class features and spends their uses', () => {
    const c = hero('Bard', 5, { features: [feat('Bardic Inspiration (d8)', '', 3), feat('Cutting Words', 'expend one use of your Bardic Inspiration')] });
    const cut = named(c, 'Cutting Words')!;
    expect(cut).toMatchObject({ roll: { dice: '1d8' }, pay: 'Bardic Inspiration (d8)' });
    const used = spendReaction(c, cut);
    expect([used.features[0].usesUsed, used.turn.reaction, used.turn.reacted]).toEqual([1, true, cut.id]);
    // One reaction until the next turn.
    expect(spendReaction(used, cut)).toBe(used);
    const empty = { ...c, features: [{ ...c.features[0], usesUsed: 3 }, c.features[1]] };
    expect(named(empty, 'Cutting Words')!.blocked).toBe('no uses left');
    expect(named(hero('Monk', 6, { features: [feat('Slow Fall'), feat('Deflect Attacks')] }), 'Deflect Attacks')!.roll!.dice).toBe('1d10+9');
  });

  it('reads the wording of features and items from books', () => {
    expect(reactionIn('You grow scales. When a creature you can see within 10 feet hits you, you can take a Reaction to give yourself +2 AC.')).toBe('when a creature you can see within 10 feet hits you: give yourself +2 AC');
    expect(reactionIn('Tide Wall: Immediately after you are hit, you can use your reaction to push the attacker 5 feet.')).toBe('immediately after you are hit: push the attacker 5 feet');
    // A long one stays whole (Omer, Defensive Duelist).
    expect(reactionIn("Parry. If you're holding a Finesse weapon and another creature hits you with a melee attack, you can take a Reaction to add your Proficiency Bonus to your Armor Class, potentially causing the attack to miss you. You gain this bonus until the start of your next turn."))
      .toBe("if you're holding a Finesse weapon and another creature hits you with a melee attack: add your Proficiency Bonus to your Armor Class");
    expect(reactionIn("The target can't take reactions until your next turn.")).toBeNull();
    expect(reactionIn('You can use an action to stop a creature. It can use its reaction to move.')).toBeNull();
    expect(reactionIn('When you hit, you can move without provoking Opportunity Attacks.')).toBeNull();
  });

  it('counts items only while worn, and attuned when needed', () => {
    const c = hero('Fighter', 3);
    const cloak = { id: 'cloak', name: 'Tidal Cloak', qty: 1, equipped: true, requiresAttunement: true, attuned: false, description: 'When you fall, you can use your reaction to land softly.' } as unknown as Character['items'][number];
    expect(names({ ...c, items: [cloak] })).toEqual(['Opportunity Attack']);
    expect(names({ ...c, items: [{ ...cloak, attuned: true }] })).toEqual(['Opportunity Attack', 'Tidal Cloak']);
    expect(names({ ...c, items: [{ ...cloak, attuned: true, equipped: false }] })).toEqual(['Opportunity Attack']);
  });

  it('has none at 0 HP or while stunned', () => {
    const c = hero('Rogue', 5);
    expect(noReactions(c)).toBeNull();
    expect(noReactions({ ...c, conditions: ['Stunned'] })).toBe('not while Stunned');
    const down = { ...c, hp: { ...c.hp, current: 0 } };
    expect(noReactions(down)).toBe('not at 0 HP');
    expect(spendReaction(down, reactionsOf(down)[0])).toBe(down);
  });

  it('knows which ones lower damage, for the HP pad', () => {
    const c = hero('Monk', 5, { features: [feat('Uncanny Dodge'), feat('Deflect Attacks'), feat('Slow Fall'), feat('Retaliation', 'When you take damage, you can take a Reaction to make one melee attack.'),
      feat('Kelp Skin', 'When you take damage, you can use your reaction to give yourself resistance to that damage.'), feat('Reef Guard', 'When another creature near you is hit, you can use your reaction to halve the damage.'),
      feat('Shell Gloves', 'When an arrow hits you, you can use your reaction to reduce the damage by 1d10 + your Dexterity modifier.')] });
    const cuts = damageCuts(c);
    expect(cuts.map((r) => [r.name, r.cut])).toEqual([['Uncanny Dodge', 'half'], ['Deflect Attacks', { dice: '1d10+8' }], ['Slow Fall', 25], ['Kelp Skin', 'half'], ['Shell Gloves', { dice: '1d10+3' }]]);
    expect([afterCut(cuts[0], 15), afterCut(cuts[0], 1), afterCut(cuts[1], 15, 9), afterCut(cuts[1], 5, 9), afterCut(cuts[2], 30)]).toEqual([7, 0, 6, 0, 5]);
    expect(damageCuts({ ...c, conditions: ['Stunned'] })).toEqual([]);
  });

  it('offers Protective Field for a Psionic die', () => {
    const c = hero('Fighter', 5, { classes: [{ name: 'Fighter', classId: 'fighter', subclass: 'Psi Warrior', level: 5, hitDie: 10, hitDiceUsed: 0 }], features: [feat('Psionic Power', '', 6)] });
    const field = named(c, 'Protective Field')!;
    expect(field.psi).toBeDefined();
    const used = spendReaction(c, field);
    expect([used.features[0].usesUsed, used.turn.reacted]).toEqual([1, field.id]);
    expect(payPsi(c, psiPools(c)[0], 'field').turn.reaction).toBe(true);
  });
});
