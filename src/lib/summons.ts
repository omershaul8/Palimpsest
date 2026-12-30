// The free rules' spells that bring creatures: which ones each slot level can bring and how many, and groups of equal
// creatures kept as one follower. Familiars, Find Steed and Summon Dragon are in followers.ts. Pure logic, no React.
import {
  baseType, crValue, draconicSpirit, fromMonster, monsters, newFollower, otherworldlySteed, srdMonster, summon, summonSpells,
  type Monster, type SummonSpell,
} from './followers';
import { abilityMod, proficiencyBonus, spellAttack, spellSaveDC, totalLevel } from './rules';
import type { Ability, Character, Edition, Follower, Spell, StatBlock } from './types';

/** One of the things a spell can bring: up to `n` creatures. */
export interface SummonOption {
  id: string;
  label: string;
  n: number;
  /** Creatures to choose from. */
  forms?: string[];
  /** Or any creature of these types up to this challenge rating. */
  types?: string[];
  maxCr?: number;
  /** Or a stat block of the spell's own. */
  block?: StatBlock;
}

export interface GroupSpell extends SummonSpell {
  /** What the slot can bring, best first. */
  options: (c: Character, level: number) => SummonOption[];
  /** What is different about the creature once summoned. */
  change?: (b: StatBlock) => void;
  /** Does a higher slot change anything? */
  grows: boolean;
  hint?: string;
}

const crText = (n: number): string => (n === 0.5 ? '1/2' : n === 0.25 ? '1/4' : String(n));
/** The 2014 spells that bring one, two, four or eight, and more of them from higher slots. */
const herd = (types: string[], times: (level: number) => number) => (_c: Character, level: number): SummonOption[] =>
  [[1, 2], [2, 1], [4, 0.5], [8, 0.25]].map(([n, cr]) => ({ id: `cr${cr}`, label: `${n * times(level)} of CR ${crText(cr)}`, n: n * times(level), types, maxCr: cr }));
const one = (types: string[], cr: (level: number) => number) => (_c: Character, level: number): SummonOption[] =>
  [{ id: 'one', label: `CR ${cr(level)} or lower`, n: 1, types, maxCr: cr(level) }];
const deadOptions = (_c: Character, level: number): SummonOption[] => {
  const n = 1 + 2 * (level - 3);
  return [{ id: 'dead', label: n > 1 ? `Up to ${n}` : 'One', n, forms: ['skeleton', 'zombie'] }];
};
const undeadOptions = (_c: Character, level: number): SummonOption[] => [
  { id: 'ghouls', label: `${Math.min(6, level - 3)} ghouls`, n: Math.min(6, level - 3), forms: ['ghoul'] },
  ...(level >= 8 ? [{ id: 'ghasts', label: `${level - 6} ghasts or wights`, n: level - 6, forms: ['ghast', 'wight'] }] : []),
  ...(level >= 9 ? [{ id: 'mummies', label: '2 mummies', n: 2, forms: ['mummy'] }] : []),
];
const phantom = (b: StatBlock): void => {
  b.name = 'Phantom Steed';
  b.speed = '100 ft.';
  b.traits = [...b.traits, { n: 'Quasi-Real', d: 'The spell ends if the steed takes any damage. When it ends, the steed fades and gives its rider 1 minute to dismount.' }];
};

/** The ability a summon spell is cast with: the one on the sheet's spell, else the main one. */
const castWith = (c: Character, spell: string): Ability | '' => c.spells.find((s) => s.name === spell)?.ability || c.spellcasting.ability;
const plus = (n: number): string => (n ? (n < 0 ? `-${-n}` : `+${n}`) : '');
const SIZE_NAMES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge'];

/** 2014 Animate Objects: the numbers go by the object's size. */
function animated2014(c: Character, i: number): StatBlock {
  const [hp, ac, atk, dmg, str, dex] = [[20, 18, 8, '1d4+4', 4, 18], [25, 16, 6, '1d8+2', 6, 14], [40, 13, 5, '2d6+1', 10, 12], [50, 10, 6, '2d10+2', 14, 10], [80, 10, 8, '2d12+4', 18, 6]][i] as [number, number, number, string, number, number];
  return {
    name: `${SIZE_NAMES[i]} Object`, size: SIZE_NAMES[i], type: 'construct', align: 'unaligned', ac, acNote: '', hp, hd: '', speed: '30 ft. (fly 30 ft. if it has no legs)',
    scores: [str, dex, 10, 3, 3, 1], senses: 'Blindsight 30 ft. (blind beyond that)', languages: '', cr: 'None', pb: proficiencyBonus(totalLevel(c)), traits: [],
    actions: [{ n: 'Slam', d: `Melee Weapon Attack: +${atk} to hit, reach 5 ft. Hit: ${dmg.replace('+', ' + ')} bludgeoning damage (or slashing or piercing, if your GM says the object suits it).`, atk, dmg, type: 'bludgeoning' }],
  };
}
const objects2014 = (c: Character, level: number): SummonOption[] => {
  const room = 10 + 2 * (level - 5);
  return SIZE_NAMES.map((size, i) => { const n = Math.floor(room / [1, 1, 2, 4, 8][i]); return { id: size, label: `${n} ${size}`, n, block: animated2014(c, i) }; });
};

/** 2024 Animate Objects: how many goes by the casting ability, damage by size and slot. */
const objects2024 = (c: Character, level: number): SummonOption[] => {
  const ability = castWith(c, 'Animate Objects'), mod = ability ? abilityMod(c, ability) : 1, atk = spellAttack(c, ability), more = level - 5;
  return [
    { size: 'Medium', name: 'Animated Object', label: 'Medium or smaller', room: 1, hp: 10, dmg: `${1 + more}d4+3` },
    { size: 'Large', name: 'Large Animated Object', label: 'Large', room: 2, hp: 20, dmg: `2d6${more ? `+${more}d6` : ''}${plus(3 + mod)}` },
    { size: 'Huge', name: 'Huge Animated Object', label: 'Huge', room: 3, hp: 40, dmg: `2d12${more ? `+${more}d12` : ''}${plus(3 + mod)}` },
  ].map((o) => ({ ...o, n: Math.floor(mod / o.room) })).filter((o) => o.n > 0 || o.room === 1).map((o) => {
    const n = Math.max(1, o.n), dmg = o.dmg.replace(/^2d(\d+)\+(\d+)d\d+/, (_m, d: string, x: string) => `${2 + Number(x)}d${d}`);
    return {
      id: o.size, label: `${n} ${o.label}`, n,
      block: {
        name: o.name, size: o.size, type: 'construct', align: 'unaligned', ac: 15, acNote: '', hp: o.hp, hd: '', speed: '30 ft.', scores: [16, 10, 10, 3, 3, 1],
        imm: 'Poison, Psychic', condImm: 'Charmed, Exhaustion, Frightened, Paralyzed, Poisoned', senses: 'Blindsight 30 ft.; Passive Perception 6', languages: 'Understands the languages you know',
        cr: 'None', pb: proficiencyBonus(totalLevel(c)), traits: [],
        actions: [{ n: 'Slam', d: `Melee Attack Roll: ${atk === null ? 'Bonus equals your spell attack modifier' : `+${atk}`}, reach 5 ft. Hit: ${dmg.replace(/([+-])/g, ' $1 ')} Force damage.`, atk: atk ?? undefined, dmg, type: 'force' }],
      },
    };
  });
};

/** 2024 Giant Insect: its own stat block, by slot level. */
const insects2024 = (c: Character, level: number): SummonOption[] => ['Centipede', 'Spider', 'Wasp'].map((form) => {
  const ability = castWith(c, 'Giant Insect'), atk = spellAttack(c, ability), dc = spellSaveDC(c, ability), n = Math.floor(level / 2);
  const hit = atk === null ? 'Bonus equals your spell attack modifier' : `+${atk}`;
  return {
    id: form, label: form, n: 1,
    block: {
      name: `Giant Insect (${form})`, size: 'Large', type: 'beast', align: 'unaligned', ac: 11 + level, acNote: '', hp: 30 + 10 * (level - 4), hd: '',
      speed: `40 ft., climb 40 ft.${form === 'Wasp' ? ', fly 40 ft.' : ''}`, scores: [17, 13, 15, 4, 14, 3], senses: 'Darkvision 60 ft.; Passive Perception 12', languages: 'Understands the languages you know',
      cr: 'None', pb: proficiencyBonus(totalLevel(c)),
      traits: [{ n: 'Spider Climb', d: 'The insect can climb difficult surfaces, including along ceilings, without needing to make an ability check.' }],
      actions: [
        { n: 'Multiattack', d: `The insect makes ${n} attacks.` },
        { n: 'Poison Jab', d: `Melee Attack Roll: ${hit}, reach 10 ft. Hit: 1d6 + ${3 + level} Piercing damage plus 1d4 Poison damage.`, atk: atk ?? undefined, dmg: `1d6+${3 + level}+1d4`, type: 'piercing and poison' },
        ...(form === 'Spider' ? [{ n: 'Web Bolt', d: `Ranged Attack Roll: ${hit}, range 60 ft. Hit: 1d10 + ${3 + level} Bludgeoning damage, and the target’s Speed is reduced to 0 until the start of the insect’s next turn.`, atk: atk ?? undefined, dmg: `1d10+${3 + level}`, type: 'bludgeoning' }] : []),
      ],
      ...(form === 'Centipede' ? { bonus: [{ n: 'Venomous Spew', d: `Constitution Saving Throw: ${dc === null ? 'your spell save DC' : `DC ${dc}`}, one creature the insect can see within 10 feet. Failure: The target has the Poisoned condition until the start of the insect’s next turn.`, dc: dc ?? undefined }] } : {}),
    },
  };
});

const insects2014 = (): SummonOption[] => ([['giant-centipede', 10, 'centipedes'], ['giant-spider', 3, 'spiders'], ['giant-wasp', 5, 'wasps'], ['giant-scorpion', 1, 'scorpion']] as const)
  .map(([id, n, name]) => ({ id, label: `${n} ${name}`, n, forms: [id] }));

const spell = (id: string, name: string, level: number, concentration: boolean, options: GroupSpell['options'], more: Partial<GroupSpell> = {}): GroupSpell =>
  ({ id, name, level, concentration, kind: 'summon', options, grows: true, ...more });

const CONTROL = 'You control them for 24 hours. Cast the spell again before that to keep them.';
const dead = spell('animate-dead', 'Animate Dead', 3, false, deadOptions, { hint: `Skeletons from bones, zombies from corpses. ${CONTROL}` });
const undead = spell('create-undead', 'Create Undead', 6, false, undeadOptions, { hint: CONTROL });
const steed = spell('phantom-steed', 'Phantom Steed', 3, false, () => [{ id: 'steed', label: 'One', n: 1, forms: ['riding-horse'] }], { kind: 'mount', change: phantom, grows: false, hint: 'It stays for an hour, or until it takes damage.' });
const byTwos = (first: number) => (level: number) => (level >= first + 2 ? 3 : level >= first ? 2 : 1);

const GROUPS: Record<Edition, GroupSpell[]> = {
  '2014': [
    dead,
    spell('animate-objects', 'Animate Objects', 5, true, objects2014, { hint: 'For objects of different sizes, summon one size first, then come back and use “No slot” for the next. Together they count toward the spell’s limit.' }),
    spell('conjure-animals', 'Conjure Animals', 3, true, herd(['beast'], byTwos(5)), { change: (b) => { b.type = `${b.type} (fey)`; } }),
    spell('conjure-celestial', 'Conjure Celestial', 7, true, one(['celestial'], (l) => (l >= 9 ? 5 : 4))),
    spell('conjure-elemental', 'Conjure Elemental', 5, true, one(['elemental'], (l) => l), { hint: 'If your concentration breaks, it turns on you.' }),
    spell('conjure-fey', 'Conjure Fey', 6, true, one(['fey', 'beast'], (l) => l), { change: (b) => { b.type = 'fey'; }, hint: 'A beast is a fey spirit in that form. If your concentration breaks, it turns on you.' }),
    spell('conjure-minor-elementals', 'Conjure Minor Elementals', 4, true, herd(['elemental'], byTwos(6))),
    spell('conjure-woodland-beings', 'Conjure Woodland Beings', 4, true, herd(['fey'], byTwos(6))),
    undead,
    spell('giant-insect', 'Giant Insect', 4, true, insects2014, { grows: false }),
    steed,
  ],
  '2024': [
    dead,
    spell('animate-objects', 'Animate Objects', 5, true, objects2024, { hint: 'For objects of different sizes, summon one size first, then come back and use “No slot” for the next. Together they count toward the spell’s limit.' }),
    undead,
    spell('giant-insect', 'Giant Insect', 4, true, insects2024),
    steed,
  ],
};

const isGroup = (s: SummonSpell): s is GroupSpell => 'options' in s;

/** Every spell of the free rules that brings a creature with a stat block. */
export const allSummons = (edition: Edition): SummonSpell[] => [...summonSpells(edition), ...GROUPS[edition]].sort((a, b) => a.name.localeCompare(b.name));
/** The summoning spells this character can use here: with both editions on, the other one's too (ids like "2014:conjure-animals"). */
export function summonList(c: Character): SummonSpell[] {
  const other: Edition = c.edition === '2024' ? '2014' : '2024';
  return [...allSummons(c.edition), ...(c.bothEditions ? ofEdition(other) : [])];
}
const ofEdition = (edition: Edition): SummonSpell[] => allSummons(edition).map((s) => ({ ...s, id: `${edition}:${s.id}`, edition }));
const sameSpell = (c: Character, s: SummonSpell, x: Spell): boolean =>
  x.name.toLowerCase() === s.name.toLowerCase() && (x.edition ?? c.edition) === (s.edition ?? c.edition);
/** The sheet's own copy of a summoning spell, and the summoning spell behind a spell on the sheet. */
export const sheetSpell = (c: Character, s: SummonSpell): Spell | undefined => c.spells.find((x) => sameSpell(c, s, x));
export const summonFor = (c: Character, x: Spell): SummonSpell | undefined =>
  (x.edition && x.edition !== c.edition ? ofEdition(x.edition) : allSummons(c.edition)).find((s) => sameSpell(c, s, x));
/** Undead that stay yours when you cast the spell again before the 24 hours are over. */
export const canKeep = (c: Character, s: SummonSpell): Follower[] =>
  /^(Animate Dead|Create Undead)$/.test(s.name) ? (c.followers ?? []).filter((f) => f.spell?.name === s.name) : [];

/** Does the slot level matter for this spell? */
export const slotMatters = (s: SummonSpell): boolean => (isGroup(s) ? s.grows : !!s.scaling);
export const summonHint = (s: SummonSpell): string => (isGroup(s) && s.hint) || '';

/** What this spell can bring with this slot. A spell with one kind of answer has one option. */
export function summonOptions(c: Character, s: SummonSpell, level: number): SummonOption[] {
  if (isGroup(s)) return s.options(c, level);
  if (s.scaling) return s.variants!.map((v) => ({ id: v, label: v, n: 1, block: s.scaling === 'steed' ? otherworldlySteed(c, level, v) : draconicSpirit(c, level, v) }));
  return [{ id: 'form', label: '', n: 1, forms: s.forms }];
}

/** The creatures to choose from, the strongest first. Empty when the option has a stat block of its own. */
export function optionCreatures(edition: Edition, o: SummonOption): Monster[] {
  if (o.forms) return o.forms.flatMap((id) => srdMonster(edition, id) ?? []);
  if (!o.types) return [];
  return monsters(edition).filter((m) => o.types!.includes(baseType(m.type)) && crValue(m.cr) <= o.maxCr!).sort((a, b) => crValue(b.cr) - crValue(a.cr) || a.name.localeCompare(b.name));
}

/** The follower a spell brings: `n` creatures as one group. `form` is a creature's id, `type` the kind of spirit. */
export function summonGroup(c: Character, s: SummonSpell, level: number, o: SummonOption, form: string, n = o.n, type = 'Fey'): Follower | null {
  if (!isGroup(s)) return summon(c, s, level, s.scaling ? o.id : form, type);
  const extra = { spell: { name: s.name, level, concentration: s.concentration }, ...(s.edition ? { edition: s.edition } : {}) };
  const m = o.block ? undefined : srdMonster(s.edition ?? c.edition, form);
  if (!o.block && !m) return null;
  const f = m ? fromMonster(m, s.kind, extra) : newFollower(structuredClone(o.block!), s.kind, extra);
  if (s.change) { s.change(f.block!); if (f.block!.name !== m?.name) f.name = f.block!.name; }
  const count = Math.max(1, Math.min(o.n, Math.floor(n)));
  return count > 1 ? { ...f, group: Array.from({ length: count }, () => ({ current: f.hp.max, temp: 0 })) } : f;
}

/** 2014 Conjure Elemental and Conjure Fey: without concentration the creature stays and turns on you. */
export const turnsHostile = (c: Character, f: Follower): boolean => (f.edition ?? c.edition) === '2014' && /^Conjure (Elemental|Fey)$/.test(f.spell?.name ?? '');

// ---------- groups ----------

const SAME = /(sheep|deer|elk|fish|moose|bison)$/i;
/** "Wolf" → "Wolves", "Swarm of Bats" → "Swarms of Bats". */
export function plural(name: string): string {
  const [, head, rest] = /^(.*?)((?: of | \().*)?$/.exec(name)!;
  const many = SAME.test(head) ? head : /[^aeiou]y$/i.test(head) ? head.replace(/y$/i, 'ies') : /wolf$/i.test(head) ? head.replace(/f$/i, 'ves')
    : /mouse$/i.test(head) ? head.replace(/ouse$/i, 'ice') : /(s|x|ch|sh)$/i.test(head) ? `${head}es` : `${head}s`;
  return many + (rest ?? '');
}
/** "8 wolves" for a group (a name of your own keeps its capitals), else the follower's name. */
export function groupName(f: Follower): string {
  if (!f.group) return f.name;
  return f.name === f.block?.name ? `${f.group.length} ${plural(f.name).toLowerCase()}` : `${f.name} (${f.group.length})`;
}
export const standing = (f: Follower): number => (f.group ?? []).filter((x) => x.current > 0).length;

/** One creature of a group (or all that still stand) as a follower of its own, for its hit points. */
export const memberOf = (f: Follower, i: number): Follower => ({ ...f, name: `${f.name} ${i + 1}`, hp: { max: f.hp.max, ...f.group![i] } });
/** Change the hit points of one creature of a group, or with 'all' of every one still standing. */
export function changeGroup(f: Follower, who: number | 'all', change: (x: Follower) => Follower): Follower {
  if (!f.group) return change(f);
  return { ...f, group: f.group.map((g, i) => { if (who === 'all' ? g.current <= 0 : who !== i) return g; const { hp } = change(memberOf(f, i)); return { current: hp.current, temp: hp.temp }; }) };
}
