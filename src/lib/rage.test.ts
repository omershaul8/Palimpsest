import { describe, expect, it } from 'vitest';
import { newCharacter } from './character';
import { defenseList } from './defenses';
import { afterCut, damageCuts } from './reactions';
import { answerRelentless, calmed, endRage, rageBlocked, rageBonus, rageResists, regainRages, relentlessDC, startRage, watchRage } from './rage';
import { applyDamage, applyHealing, attackDamage, longRest, shortRest } from './rules';
import { rollSituations } from './situations';
import { spellBlocked } from './turn';
import { watchConcentration } from './concentration';
import type { Attack, Character, Edition, Feature, Item, Spell } from './types';

const feat = (name: string, over: Partial<Feature> = {}): Feature => ({ id: name, name, source: 'Barbarian', description: '', usesMax: 0, usesUsed: 0, recharge: 'long', ...over }) as Feature;
const attack = (id: string, ability: 'str' | 'dex', itemId?: string): Attack => ({ id, name: id, ability, proficient: true, bonus: 0, damage: '1d6', damageType: 'slashing', range: '', properties: '', mastery: '', ...(itemId ? { itemId } : {}) }) as Attack;
function hero(edition: Edition, level = 5, ...more: Feature[]): Character {
  const c = newCharacter(edition);
  return {
    ...c, abilities: { ...c.abilities, str: 18, con: 16 }, hp: { max: 50, current: 50, temp: 0 }, classes: [{ name: 'Barbarian', classId: 'barbarian', level, hitDie: 12, hitDiceUsed: 0 }],
    features: [feat('Rage', { usesMax: 3, ...(edition === '2024' ? { shortRegain: 1 } : {}) }), ...more], attacks: [attack('axe', 'str'), attack('bow', 'dex')],
  } as Character;
}
const plate = { id: 'p', name: 'Plate', qty: 1, equipped: true, armor: { category: 'Heavy', base: 18 } } as unknown as Item;
/** The change as the sheet saves it. */
const save = (before: Character, after: Character) => watchRage(before, watchConcentration(before, after));

describe('rage', () => {
  it('spends a use and the bonus action, and can’t start twice in a turn or without uses', () => {
    const c = startRage(hero('2014'));
    expect([c.rage, c.features[0].usesUsed, c.turn.bonus]).toEqual([{ fresh: true }, 1, true]);
    expect(rageBlocked(endRage(c))).toBe('bonus action used');
    const spent = { ...hero('2014'), features: [feat('Rage', { usesMax: 3, usesUsed: 3 })] };
    expect([rageBlocked(spent), startRage(spent)]).toEqual(['no rages left', spent]);
    expect(rageBlocked({ ...hero('2014'), features: [feat('Rage', { unlimited: true })] })).toBeNull();
    expect([1, 8, 9, 15, 16, 20].map((l) => rageBonus(hero('2024', l)))).toEqual([2, 2, 3, 3, 4, 4]);
  });

  it('adds damage to Strength attacks only; 2014 not to ranged weapons', () => {
    const c = startRage(hero('2014', 9));
    expect([attackDamage(hero('2014', 9), 'axe'), attackDamage(c, 'axe'), attackDamage(c, 'bow')]).toEqual(['1d6+4', '1d6+7', '1d6']);
    const sling = (e: Edition) => { const x = startRage(hero(e)); return attackDamage({ ...x, items: [{ id: 's', name: 'Sling', qty: 1, equipped: true, weapon: { ranged: true, properties: [] } } as unknown as Item], attacks: [attack('sling', 'str', 's')] }, 'sling'); };
    expect([sling('2014'), sling('2024')]).toEqual(['1d6+4', '1d6+6']);
  });

  it('gives advantage on Strength checks and saves, and halves weapon damage', () => {
    const c = startRage(hero('2024'));
    const adv = (x: Character, kind: 'check' | 'save' | 'attack', ability: 'str' | 'dex') => rollSituations(x, { kind, ability }).notes.some((n) => n.effect === 'adv');
    expect([adv(c, 'check', 'str'), adv(c, 'save', 'str'), adv(c, 'save', 'dex'), adv(c, 'attack', 'str'), adv(endRage(c), 'save', 'str')]).toEqual([true, true, false, false, false]);
    const cut = damageCuts(c).find((r) => r.id === 'rage')!;
    expect([cut.hint, afterCut(cut, 15), damageCuts(endRage(c)).length]).toEqual(['bludgeoning, piercing or slashing', 7, 0]);
    expect(defenseList(c)[0].when).toBeUndefined();
    expect(defenseList(endRage(c))[0].when).toBe('only while raging');
    expect(rageResists({ ...c, features: [feat('Bear', { description: 'While raging, you have resistance to all damage except psychic damage.' })] })).toBe('anything but psychic');
  });

  it('gives nothing in heavy armor; 2024 can’t rage in it', () => {
    const worn = { ...hero('2014'), items: [plate] };
    expect(attackDamage(startRage(worn), 'axe')).toBe('1d6+4');
    expect(rageBlocked({ ...hero('2024'), items: [plate] })).toBe('not in heavy armor');
    const c = startRage(hero('2024'));
    expect(save(c, { ...c, items: [plate] }).rage).toBeUndefined();
  });

  it('stops casting and concentrating; undoing that takes the rage back', () => {
    const before = { ...hero('2024'), spellcasting: { ...hero('2024').spellcasting, concentration: 'Bless' } };
    const c = startRage(before);
    expect([c.spellcasting.concentration, c.concEnded?.why]).toEqual(['', 'rage']);
    expect(spellBlocked(c, { id: 'x', name: 'X', level: 0, castingTime: 'Action' } as Spell)).toMatch(/while raging/);
    const undone = watchRage(c, { ...c, concEnded: undefined, spellcasting: { ...c.spellcasting, concentration: 'Bless' } });
    expect([undone.rage, undone.features[0].usesUsed, undone.turn.bonus]).toEqual([undefined, 0, false]);
  });

  it('ends at 0 HP, with the conditions of each edition, and on rests', () => {
    const at = (e: Edition, k: string, ...f: Feature[]) => { const c = startRage(hero(e, 15, ...f)); return !!save(c, { ...c, conditions: [k] }).rage; };
    expect([at('2014', 'Stunned'), at('2014', 'Unconscious'), at('2024', 'Stunned'), at('2024', 'Stunned', feat('Persistent Rage'))]).toEqual([true, false, false, true]);
    const c = startRage(hero('2014'));
    expect(save(c, applyDamage(c, 60)).rage).toBeUndefined();
    expect([shortRest(c).rage, longRest(c).rage, longRest(c).features[0].usesUsed]).toEqual([undefined, undefined, 0]);
  });

  it('asks for the Relentless Rage save, harder each time until a rest', () => {
    for (const [e, hp] of [['2014', 1], ['2024', 22]] as const) {
      const c = startRage(hero(e, 11, feat('Relentless Rage')));
      const down = save(c, applyDamage(c, 60));
      expect([down.rage, relentlessDC(down)]).toEqual([{ fresh: true, saving: true }, 10]);
      const up = save(down, answerRelentless(down, true));
      expect([up.hp.current, up.rage, relentlessDC(up), relentlessDC(shortRest(up))]).toEqual([hp, {}, 15, 10]);
      const out = save(down, answerRelentless(down, false));
      expect([out.hp.current, out.rage]).toEqual([0, undefined]);
      expect(save(down, applyHealing(down, 5)).rage).toBeUndefined();
    }
  });

  it('knows the Berserker of both editions and Persistent Rage', () => {
    const c14 = startRage({ ...hero('2014', 6, feat('Frenzy'), feat('Mindless Rage')), conditions: ['Frightened', 'Prone'] });
    expect([c14.conditions, calmed(c14)]).toEqual([['Frightened', 'Prone'], ['Prone']]);
    expect(endRage({ ...c14, rage: { frenzy: true } }).exhaustion).toBe(1);
    const c24 = startRage({ ...hero('2024', 6, feat('Frenzy'), feat('Mindless Rage')), conditions: ['Frightened', 'Prone'] });
    expect(c24.conditions).toEqual(['Prone']);
    expect(rollSituations(c24, { kind: 'attack', ability: 'str', attackId: 'axe' }).options.find((o) => o.id === 'frenzy')?.dice).toBe('2d6');
    const all = regainRages(startRage(hero('2024', 15, feat('Persistent Rage', { usesMax: 1 }))))!;
    expect([all.features[0].usesUsed, regainRages(startRage({ ...all, turn: { ...all.turn, bonus: false } }))]).toEqual([0, null]);
  });

  it('lets a 2024 barbarian use Strength for some skills', () => {
    const c = startRage(hero('2024', 3, feat('Primal Knowledge')));
    const o = (skill: string, ability: 'dex' | 'int') => rollSituations(c, { kind: 'check', skill, ability }).options.find((x) => x.id === 'primal');
    expect([o('stealth', 'dex')?.bonus, o('arcana', 'int')]).toEqual([4, undefined]);
  });
});
