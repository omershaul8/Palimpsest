import { afterEach, describe, expect, it } from 'vitest';
import { readBookFile, type Raw } from './bookFile';
import { abilityBonuses, buildCharacter, newDraft, proficiencyGroups, speciesFeats, speciesTraitChoices, stepIssues, askers, type Draft } from './creation';
import { byFamily, familyOf } from './families';
import { applyBooks, mergeBooks } from './library';
import { SRD } from './srd';

const race = (name: string, traits: Raw[] = [], over: Raw = {}): Raw => ({ id: name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, ''), name, source: 'T', size: ['Medium'], speed: 25, abilityBonuses: { con: 2, str: 2 }, languages: ['Common', 'Dwarvish'], traits, text: 'Made up.', ...over });
const use = (species: Raw[]) => {
  const file = readBookFile(JSON.stringify({ format: 'palimpsest-data', version: 1, sources: [{ id: 'T', name: 'Test', rules: '2014' }], species }));
  expect(file.books[0].entries.flatMap((e) => e.errors)).toEqual([]);
  applyBooks(mergeBooks([], file, () => true, () => true));
};
const draft = (id: string): Draft => ({ ...newDraft('2014'), name: 'Borin', speciesId: `T:${id}` });
afterEach(() => applyBooks([]));

describe('familyOf', () => {
  const free = SRD['2014'].species;
  it('finds the race in the name', () => {
    const of = (n: string) => familyOf(n, free);
    expect(['Reef Dwarf', 'Duergar', 'Duergar (Gray Dwarf) (Legacy)', 'Dwarf (Kaladesh)'].map(of)).toEqual(Array(4).fill('dwarf'));
    expect(['Dark Elf (Drow)', 'Shadar-kai', 'Elf (Zendikar, Mul Daya Nation)'].map(of)).toEqual(Array(3).fill('elf'));
    expect(['Wood Elf Ancestry Half-Elf', 'Mark of Finding Half-Orc', 'Tiefling of the Reef'].map(of)).toEqual(['half-elf', 'half-orc', 'tiefling']);
    expect(['Half-Dwarf', 'Near-Human', 'Dwarf Heritage Darakhul', 'Tortle', 'Goblin (Dwarf-friend)'].map(of)).toEqual(Array(5).fill(null));
  });
  it('puts subraces of books inside their race and leaves the rest in the list', () => {
    use([race('Reef Dwarf'), race('Tidefolk'), race('Dwarf', [], { lineages: [{ id: 'x', name: 'X', traits: [] }] })]);
    const { top, kin } = byFamily(SRD['2014'].species);
    expect(kin.get('dwarf')!.map((s) => s.name)).toEqual(['Reef Dwarf']);
    expect(top.filter((s) => s.book).map((s) => s.name)).toEqual(['Tidefolk', 'Dwarf']);
  });
});

describe('picks that a race only tells in words', () => {
  const tools = (text: string, over: Raw = {}) => { use([race('Reef Dwarf', [{ name: 'Craft', text }], over)]); return askers(draft('reef-dwarf')).flatMap((a) => a.ask.picks!.choices); };
  it('reads the tools by name', () => {
    const [c] = tools("You gain proficiency with the artisan's tools of your choice: Smith's tools, brewer's supplies, or mason's tools.");
    expect([c.kind, c.count, c.options!.map((o) => o.name)]).toEqual(['tool', 1, ["Smith's Tools", "Brewer's Supplies", "Mason's Tools"]]);
  });
  it('reads kinds of tools, and skills beside them', () => {
    expect(tools("You gain proficiency with two kinds of artisan's tools of your choice.")[0]).toMatchObject({ kind: 'tool', count: 2 });
    expect(tools('You have proficiency with one musical instrument of your choice.')[0].options).toHaveLength(10);
    expect(tools('You gain one skill proficiency and one tool proficiency of your choice.').map((c) => [c.kind, c.count])).toEqual([['skill', 1], ['tool', 1]]);
    expect(tools('You have proficiency with any combination of two other skills or tools of your choice.')[0]).toMatchObject({ kind: 'training', count: 2 });
  });
  it('a kind of tool in the list of tools is a pick', () => {
    expect(tools("You gain proficiency in one type of Artisan's Tools of your choice", { tools: ["One type of artisan's tools"] })).toHaveLength(1);
    expect(SRD['2014'].species.find((s) => s.book)!.profs).toEqual([]);
  });
  it('leaves passing gains, alternatives and what the book says itself alone', () => {
    expect(tools('Whenever you finish a long rest, you gain proficiency with one tool of your choice.')).toEqual([]);
    expect(tools('You gain proficiency with one musical instrument or the Performance skill.')).toEqual([]);
    expect(tools('Choose one of the following gifts.\n\nCraft. You have proficiency with one tool of your choice.')).toEqual([]);
    expect(tools('Until your next rest you have proficiency with one tool of your choice.')).toEqual([]);
    use([race('Reef Dwarf', [{ name: 'Craft', text: 'You gain proficiency with one tool of your choice.' }], { tools: ["Smith's Tools"] })]);
    expect(askers(draft('reef-dwarf'))).toEqual([]);
  });
  it('a race that gives a feat asks for it, and the sheet has it', () => {
    use([race('Variant Human', [{ name: 'Feat', text: 'You gain one feat of your choice.' }])]);
    const d = draft('variant-human');
    expect(stepIssues(d, 'species')).toEqual(['Choose a feat.']);
    const feat = speciesFeats(d)[0];
    expect(buildCharacter({ ...d, classId: 'fighter', backgroundId: 'acolyte', speciesFeat: feat.id }).features.map((f) => f.name)).toContain(feat.name);
  });
  it('reads a cantrip and its ability', () => {
    use([race('Reef Elf', [{ name: 'Cantrip', text: 'You know one cantrip of your choice from the wizard spell list. Intelligence is your spellcasting ability for it.' }])]);
    expect(askers(draft('reef-elf'))[0].ask.picks).toMatchObject({ castWith: ['int'], spells: [{ count: 1, cantrips: true, list: 'wizard' }] });
    expect([proficiencyGroups(draft('reef-elf')), speciesTraitChoices(draft('reef-elf'))]).toEqual([[], []]);
  });
});

describe('the newer 2014 races', () => {
  const six = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const open = (abilityBonuses: Raw) => { use([race('Tidefolk', [], { abilityBonuses, abilityBonusChoice: { choose: 3, amount: 1, from: six } })]); return draft('tidefolk'); };
  it('give +2 and +1, or three +1, never both', () => {
    for (const given of [{ str: 2, con: 1 }, {}]) {
      const d = open(given);
      expect(stepIssues(d, 'species')).toEqual(['Choose which ability scores go up.']);
      const two: Draft = { ...d, raceBonus: { mode: '2-1', two: 'dex', one: 'wis' } };
      expect([stepIssues(two, 'species'), abilityBonuses(two)]).toEqual([[], { str: 0, dex: 2, con: 0, int: 0, wis: 1, cha: 0 }]);
      const three: Draft = { ...two, raceBonus: { mode: '1-1-1', two: 'dex', one: 'wis' }, bonusChoice: ['str', 'int', 'cha'] };
      expect([stepIssues(three, 'species'), abilityBonuses(three)]).toEqual([[], { str: 1, dex: 0, con: 0, int: 1, wis: 0, cha: 1 }]);
      expect(stepIssues({ ...three, bonusChoice: ['str'] }, 'species')).toHaveLength(1);
    }
  });
  it('other picks stay as the book has them', () => {
    use([race('Tidefolk', [], { abilityBonuses: { cha: 2 }, abilityBonusChoice: { choose: 2, amount: 1, from: six.slice(0, 5) } })]);
    expect(abilityBonuses({ ...draft('tidefolk'), bonusChoice: ['str', 'dex'] })).toMatchObject({ str: 1, dex: 1, cha: 2 });
  });
});
