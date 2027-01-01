import { expect, it } from 'vitest';
import { newCharacter } from './character';
import { addSrdItem } from './items';
import { applyLevelUp, cleanLevelDraft, newLevelDraft } from './levelup';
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
  expect([speed(wearing(five, 'half-plate-armor')), speed(wearing(five, 'shield')), speed(wearing(five, 'chain-mail'))]).toEqual([40, 40, 30]);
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
  expect(moves(wearing(r, 'chain-mail'))).toEqual(['Climb speed 30', 'Swim speed 30']);
  const thief = SRD['2024'].classes.find((x) => x.id === 'rogue')!.subclasses[0].features.find((f) => f.name === 'Second-Story Work')!;
  expect(moves({ ...hero('2024', 'rogue', 3), features: [{ id: 't', name: thief.name, source: 'Thief', description: thief.desc, usesMax: 0, usesUsed: 0, recharge: 'long' }] })).toEqual(['Climb speed 30']);
});

it('leaves a book’s own version alone', () => {
  const f: Feature = { id: 'x', name: 'Fast Movement', source: 'Dancer', description: 'Your walking speed increases by 10 feet.', usesMax: 0, usesUsed: 0, recharge: 'long' };
  const c = { ...hero('2014', 'bard', 3), features: [f] };
  expect(speed(c)).toBe(30);
  expect(speed({ ...c, features: [{ ...f, description: 'While you aren’t wearing heavy armor.', modifiers: [{ target: 'speed', amount: 10 }] }] })).toBe(40);
});
