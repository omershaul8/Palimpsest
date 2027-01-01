import { expect, it } from 'vitest';
import { newCharacter } from './character';
import { addSrdItem } from './items';
import { applyLevelUp, cleanLevelDraft, newLevelDraft } from './levelup';
import { strengthNeeded } from './speedFeatures';
import { sensesAndSpeeds, speedBreakdown } from './rules';
import { SRD } from './srd';
import type { Character, Edition, Feature } from './types';

const EDITIONS: Edition[] = ['2014', '2024'];
function hero(edition: Edition, cls: string, level: number): Character {
  const c = newCharacter(edition, 'Test');
  const rules = SRD[edition].classes.find((x) => x.id === cls)!;
  const features = rules.levels.slice(0, level).flatMap((l, i) => l.features.map((f, j): Feature => ({ id: `${i}-${j}`, name: f.name, source: rules.name, description: f.desc, usesMax: 0, usesUsed: 0, recharge: 'long' })));
  return { ...c, locked: true, speed: 30, features, classes: [{ name: rules.name, classId: cls, level, hitDie: 8, hitDiceUsed: 0 }] };
}
const speed = (c: Character) => speedBreakdown(c).total;
const wearing = (c: Character, id: string): Character => { const n = addSrdItem(c, SRD[c.edition], id); return { ...n, items: n.items.map((i) => ({ ...i, equipped: true })) }; };
const moves = (c: Character) => sensesAndSpeeds(c).map((x) => `${x.name} ${x.feet}`);

it.each(EDITIONS)('Fast Movement comes with level 5 and goes with heavy armor (%s)', (ed) => {
  const four = hero(ed, 'barbarian', 4);
  expect(speed(four)).toBe(30);
  const five = applyLevelUp(four, cleanLevelDraft(four, newLevelDraft(four)));
  expect(speedBreakdown(five)).toMatchObject({ total: 40, parts: [{ value: 30 }, { label: 'Fast Movement', value: 10 }] });
  expect([speed(wearing(five, 'half-plate-armor')), speed(wearing(five, 'shield')), speed(wearing(five, 'chain-mail'))]).toEqual([40, 40, 20]);
  expect(speed({ ...five, locked: false })).toBe(30);
});

it.each(EDITIONS)('Unarmored Movement grows with monk levels, without armor or a shield (%s)', (ed) => {
  expect([1, 2, 5, 6, 9, 10, 14, 18, 20].map((l) => speed(hero(ed, 'monk', l)))).toEqual([30, 40, 40, 45, 45, 50, 55, 60, 60]);
  const c = hero(ed, 'monk', 6);
  expect([speed(wearing(c, 'shield')), speed(wearing(c, 'leather-armor'))]).toEqual([30, 30]);
  const both = { ...c, features: [...c.features, ...hero(ed, 'barbarian', 5).features], classes: [...c.classes, ...hero(ed, 'barbarian', 5).classes] };
  expect(speed(both)).toBe(55);
});

it('2024 climb and swim speeds follow the speed', () => {
  const r = hero('2024', 'ranger', 6);
  expect([speed(r), moves(r)]).toEqual([40, ['Climb speed 40', 'Swim speed 40']]);
  expect(moves(wearing(r, 'chain-mail'))).toEqual(['Climb speed 20', 'Swim speed 20']);
  const thief = SRD['2024'].classes.find((x) => x.id === 'rogue')!.subclasses[0].features.find((f) => f.name === 'Second-Story Work')!;
  expect(moves({ ...hero('2024', 'rogue', 3), features: [{ id: 't', name: thief.name, source: 'Thief', description: thief.desc, usesMax: 0, usesUsed: 0, recharge: 'long' }] })).toEqual(['Climb speed 30']);
});

it('leaves a book’s own version alone', () => {
  const f: Feature = { id: 'x', name: 'Fast Movement', source: 'Dancer', description: 'Your walking speed increases by 10 feet.', usesMax: 0, usesUsed: 0, recharge: 'long' };
  const c = { ...hero('2014', 'bard', 3), features: [f] };
  expect(speed(c)).toBe(30);
  expect(speed({ ...c, features: [{ ...f, description: 'While you aren’t wearing heavy armor.', modifiers: [{ target: 'speed', amount: 10 }] }] })).toBe(40);
});

const strong = (c: Character, str: number): Character => ({ ...c, abilities: { ...c.abilities, str } });
it.each(EDITIONS)('heavy armor is 10 feet slower without the Strength for it (%s)', (ed) => {
  const at = (str: number, id: string, over: Partial<Character> = {}) => speed(wearing(strong({ ...hero(ed, 'fighter', 3), species: 'Human', ...over }, str), id));
  expect([at(12, 'chain-mail'), at(13, 'chain-mail'), at(14, 'plate-armor'), at(15, 'plate-armor'), at(14, 'splint-armor'), at(8, 'ring-mail'), at(8, 'half-plate-armor')]).toEqual([20, 30, 20, 30, 20, 30, 30]);
  expect(speedBreakdown(wearing(strong(hero(ed, 'fighter', 3), 10), 'plate-armor')).parts[1]).toEqual({ label: 'Plate Armor (needs STR 15)', value: -10 });
  expect(at(10, 'plate-armor', { locked: false })).toBe(30);
  // Only 2014 dwarves are free of it, whatever their subrace.
  for (const species of ['Dwarf', 'Hill Dwarf', 'Mountain Dwarf', 'Duergar']) expect(at(8, 'plate-armor', { species }), species).toBe(ed === '2014' ? 30 : 20);
  const c = wearing(strong(hero(ed, 'fighter', 3), 10), 'plate-armor');
  const boots = wearing(c, 'boots-of-striding-and-springing');
  expect([speed(boots), speed({ ...boots, items: boots.items.map((i) => ({ ...i, attuned: true })) })]).toEqual([20, 30]);
  // A belt that makes you strong enough counts.
  expect(speed({ ...c, items: [...c.items, { ...c.items[0], id: 'belt', name: 'Belt', armor: undefined, modifiers: [{ target: 'score:str', amount: 21, set: true }] }] })).toBe(30);
  // 2014: exhaustion halves what is left.
  expect(speed({ ...c, exhaustion: 2 })).toBe(10);
});

it('armor that says it needs no Strength', () => {
  const plate = wearing(hero('2014', 'fighter', 3), 'plate-armor').items[0];
  expect(strengthNeeded(plate)).toBe(15);
  expect(strengthNeeded({ ...plate, armor: { ...plate.armor!, strMin: undefined } })).toBe(15);
  for (const description of ['If the armor has a Strength requirement, the light version of the armor doesn\'t.', 'This armor has no Strength requirement.']) expect(strengthNeeded({ ...plate, description })).toBe(0);
  expect(strengthNeeded({ ...plate, description: 'If the wearer has a Strength score lower than 15, their speed is reduced by 10 feet.' })).toBe(15);
});
