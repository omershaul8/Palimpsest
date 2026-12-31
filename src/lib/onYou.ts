// Spells that are on the character now, cast by them or by someone else (Bless, Haste, Pass without Trace…), and what each one adds.
// Every spell of the free rules that changes your own numbers or rolls is in the list below. Omer picked C, one window with the
// conditions (project files active-spells/). rules.ts counts them like items, so this file must not import it.
import type { Ability, Character, Edition, ItemModifier, OnYou, Spell } from './types';

export interface SpellPick { label: string; options: { id: string; name: string }[] }
interface SpellEffect {
  name: string;
  /** What it does for you, in a line. `p` = what was picked. */
  text: string | ((p: string[], ed: Edition) => string);
  mods?: (p: string[], ed: Edition) => ItemModifier[];
  picks?: (c: Character, ed: Edition) => SpellPick[];
  /** Only in this edition of the free rules. */
  only?: Edition;
  /** 'self': always on the caster. 'many': can be on you and others. Otherwise on one creature, you or someone else. */
  on?: 'self' | 'many';
  foe?: boolean;
  /** How long it can last: past a short rest, past a long rest, or only until your next turn. */
  lasts?: 'long' | 'day' | 'turn';
}

const AB: [Ability, string][] = [['str', 'Strength'], ['dex', 'Dexterity'], ['con', 'Constitution'], ['int', 'Intelligence'], ['wis', 'Wisdom'], ['cha', 'Charisma']];
const SKILL_NAMES: [string, string][] = [['acrobatics', 'Acrobatics'], ['animalHandling', 'Animal Handling'], ['arcana', 'Arcana'], ['athletics', 'Athletics'], ['deception', 'Deception'], ['history', 'History'], ['insight', 'Insight'], ['intimidation', 'Intimidation'], ['investigation', 'Investigation'], ['medicine', 'Medicine'], ['nature', 'Nature'], ['perception', 'Perception'], ['performance', 'Performance'], ['persuasion', 'Persuasion'], ['religion', 'Religion'], ['sleightOfHand', 'Sleight of Hand'], ['stealth', 'Stealth'], ['survival', 'Survival']];
const opts = (list: [string, string][]) => list.map(([id, name]) => ({ id, name }));
const same = (...names: string[]) => names.map((n) => ({ id: n.toLowerCase(), name: n }));
const nameOf = (list: [string, string][], id: string) => list.find((x) => x[0] === id)?.[1] ?? id;
const m = (target: string, amount = 0, more: Partial<ItemModifier> = {}): ItemModifier => ({ target, amount, ...more });
const BPS = ['bludgeoning', 'piercing', 'slashing'];
const ATTACKED = m('dis:attacked');

const LIST: SpellEffect[] = [
  { name: 'Aid', on: 'many', lasts: 'long', picks: () => [{ label: 'Hit points', options: [5, 10, 15, 20, 25, 30, 35, 40].map((n) => ({ id: `${n}`, name: `+${n}` })) }],
    text: (p) => `+${p[0] ?? 5} to your hit points and their maximum`, mods: (p) => [m('hp', Number(p[0] ?? 5))] },
  { name: 'Aura of Life', only: '2024', on: 'self', text: 'Resistance to necrotic damage', mods: () => [m('resist:necrotic')] },
  { name: 'Bane', foe: true, text: '−1d4 to attack rolls and saving throws', mods: () => [m('attack', 0, { dice: '-1d4' }), m('saves', 0, { dice: '-1d4' })] },
  { name: 'Barkskin', text: (_p, ed) => `Your AC is at least ${ed === '2024' ? 17 : 16}`, mods: (_p, ed) => [m('ac-least', ed === '2024' ? 17 : 16, { set: true })] },
  { name: 'Beacon of Hope', on: 'many', text: 'Advantage on Wisdom saves and death saves, and dice that heal you count as their maximum', mods: () => [m('adv:save:wis'), m('adv:death')] },
  { name: 'Bless', on: 'many', text: '+1d4 to attack rolls and saving throws', mods: () => [m('attack', 0, { dice: '1d4' }), m('saves', 0, { dice: '1d4' })] },
  { name: 'Blur', on: 'self', text: 'Attacks against you have disadvantage', mods: () => [ATTACKED] },
  { name: 'Darkvision', lasts: 'long', text: (_p, ed) => `Darkvision ${ed === '2024' ? 150 : 60} ft`, mods: (_p, ed) => [m('sense:darkvision', ed === '2024' ? 150 : 60, { set: true })] },
  { name: 'Divine Favor', on: 'self', text: '+1d4 radiant damage on weapon hits', mods: () => [m('damage', 0, { dice: '1d4', type: 'radiant', only: ['weapon'] })] },
  { name: 'Enhance Ability', picks: (_c, ed) => [{ label: 'Ability', options: opts(AB.filter(([a]) => ed === '2014' || a !== 'con')) }],
    text: (p) => (p[0] ? `Advantage on ${nameOf(AB, p[0])} checks` : 'Advantage on checks with one ability'), mods: (p) => [m(`adv:check:${p[0]}`)] },
  { name: 'Enlarge/Reduce', picks: () => [{ label: 'You are', options: same('Enlarged', 'Reduced') }],
    text: (p) => (!p[0] ? 'Changes your size, Strength checks and saves, and weapon damage' : p[0] === 'reduced' ? 'Reduced: disadvantage on Strength checks and saves, −1d4 weapon damage' : 'Enlarged: advantage on Strength checks and saves, +1d4 weapon damage'),
    mods: (p, ed) => { const side = p[0] === 'reduced' ? 'dis' : 'adv'; return [m(`${side}:check:str`), m(`${side}:save:str`), m('damage', 0, { dice: side === 'dis' ? '-1d4' : '1d4', ...(ed === '2014' ? { only: ['weapon'] } : {}) })]; } },
  { name: 'Fire Shield', on: 'self', picks: () => [{ label: 'Shield', options: same('Warm', 'Chill') }],
    text: (p) => (p[0] ? `Resistance to ${p[0] === 'chill' ? 'fire' : 'cold'} damage` : 'Resistance to cold or fire damage'), mods: (p) => [m(`resist:${p[0] === 'chill' ? 'fire' : 'cold'}`)] },
  { name: 'Fly', on: 'many', text: 'Flying speed 60 ft', mods: () => [m('speed:fly', 60, { set: true })] },
  { name: 'Foresight', lasts: 'long', text: 'Advantage on attack rolls, checks and saves, and attacks against you have disadvantage', mods: () => [m('adv:attack'), m('adv:checks'), m('adv:saves'), ATTACKED] },
  { name: 'Gaseous Form', text: (_p, ed) => `Advantage on Strength, Dexterity and Constitution saves, and resistance to ${ed === '2024' ? 'bludgeoning, piercing and slashing' : 'nonmagical'} damage`,
    mods: (_p, ed) => [...['str', 'dex', 'con'].map((a) => m(`adv:save:${a}`)), ...(ed === '2024' ? [...BPS.map((t) => m(`resist:${t}`)), m('immune:Prone')] : [m('resist:nonmagical damage')])] },
  { name: 'Guidance', only: '2024', picks: () => [{ label: 'Skill', options: opts(SKILL_NAMES) }], text: (p) => `+1d4 to ${p[0] ? nameOf(SKILL_NAMES, p[0]) : 'checks with one skill'}`, mods: (p) => [m(`skill:${p[0]}`, 0, { dice: '1d4' })] },
  { name: 'Guidance', only: '2014', text: '+1d4 to one ability check, then it ends', mods: () => [m('checks', 0, { dice: '1d4', once: true })] },
  { name: 'Haste', text: '+2 AC, advantage on Dexterity saves, double speed and an extra action', mods: () => [m('ac', 2), m('adv:save:dex'), m('speed-times', 2)] },
  { name: 'Heroes’ Feast', on: 'many', lasts: 'day', picks: () => [{ label: 'Hit points (2d10)', options: Array.from({ length: 19 }, (_x, i) => ({ id: `${i + 2}`, name: `+${i + 2}` })) }],
    text: (p, ed) => `+${p[0] ?? '2d10'} to your hit points and their maximum, ${ed === '2024' ? 'resistance to poison, can’t be frightened or poisoned' : 'immune to poison and fear, advantage on Wisdom saves'}`,
    mods: (p, ed) => [m('hp', Number(p[0] ?? 11)), m('immune:Frightened'), ...(ed === '2024' ? [m('resist:poison'), m('immune:Poisoned')] : [m('immune:poison'), m('adv:save:wis')])] },
  { name: 'Heroism', on: 'many', text: 'Can’t be frightened. Add its temporary hit points yourself each turn', mods: () => [m('immune:Frightened')] },
  { name: 'Hex', only: '2024', on: 'self', text: '+1d6 necrotic damage when an attack hits the target you cursed', mods: () => ['damage', 'spell-damage'].map((t) => m(t, 0, { dice: '1d6', type: 'necrotic', when: 'against your cursed target' })) },
  { name: 'Holy Aura', on: 'self', text: 'Advantage on all saves, and attacks against you have disadvantage', mods: () => [m('adv:saves'), ATTACKED] },
  { name: 'Hunter’s Mark', on: 'self', text: (_p, ed) => `+1d6 ${ed === '2024' ? 'force ' : ''}damage when ${ed === '2024' ? 'an attack' : 'a weapon attack'} hits the target you marked`,
    mods: (_p, ed) => [m('damage', 0, { dice: '1d6', when: 'against your marked target', ...(ed === '2024' ? { type: 'force' } : { only: ['weapon'] }) }), ...(ed === '2024' ? [m('spell-damage', 0, { dice: '1d6', type: 'force', when: 'against your marked target' })] : []), ...['perception', 'survival'].map((s) => m(`adv:skill:${s}`, 0, { when: 'to find your marked target' }))] },
  { name: 'Longstrider', on: 'many', text: '+10 ft speed', mods: () => [m('speed', 10)] },
  { name: 'Mage Armor', lasts: 'long', text: 'AC 13 + DEX without armor', mods: () => [m('ac', 13, { set: true })] },
  { name: 'Magic Weapon', picks: (c) => [
      { label: 'Weapon', options: c.items.filter((i) => i.weapon && !i.magicBonus).filter((i, n, all) => all.findIndex((x) => x.name === i.name) === n).map((i) => ({ id: i.id, name: i.name })) },
      { label: 'Bonus', options: [1, 2, 3].map((n) => ({ id: `${n}`, name: `+${n}` })) }],
    text: (p) => (p[0] ? `+${p[1] ?? 1} to hit and damage with the weapon` : 'A bonus to hit and damage with one weapon'),
    mods: (p) => ['attack', 'damage'].map((t) => m(t, Number(p[1] ?? 1), { itemId: p[0] })) },
  { name: 'Mind Blank', lasts: 'day', text: 'Immune to psychic damage and to being charmed', mods: () => [m('immune:psychic'), m('immune:Charmed')] },
  { name: 'Pass without Trace', on: 'self', text: '+10 to Stealth checks', mods: () => [m('skill:stealth', 10)] },
  { name: 'Protection from Energy', picks: () => [{ label: 'Damage', options: same('Acid', 'Cold', 'Fire', 'Lightning', 'Thunder') }], text: (p) => `Resistance to ${p[0] ?? 'one type of'} damage`, mods: (p) => [m(`resist:${p[0]}`)] },
  { name: 'Protection from Evil and Good', text: 'Aberrations, celestials, elementals, fey, fiends and undead have disadvantage on attacks against you',
    mods: () => [m('dis:attacked', 0, { when: 'by aberrations, celestials, elementals, fey, fiends and undead' })] },
  { name: 'Protection from Poison', text: 'Advantage on saves against poison, and resistance to poison damage', mods: () => [m('adv:saves', 0, { when: 'against being poisoned' }), m('resist:poison')] },
  { name: 'Resistance', only: '2014', text: '+1d4 to one saving throw, then it ends', mods: () => [m('saves', 0, { dice: '1d4', once: true })] },
  { name: 'Shield', on: 'self', lasts: 'turn', text: '+5 AC until your next turn', mods: () => [m('ac', 5)] },
  { name: 'Shield of Faith', text: '+2 AC', mods: () => [m('ac', 2)] },
  { name: 'Slow', foe: true, text: '−2 AC and Dexterity saves, half speed, no reactions', mods: () => [m('ac', -2), m('save:dex', -2), m('speed-times', 0.5)] },
  { name: 'Spider Climb', text: 'Climbing speed equal to your speed', mods: () => [m('speed:climb', 1, { set: true, by: 'speed' })] },
  { name: 'Stoneskin', text: (_p, ed) => `Resistance to ${ed === '2014' ? 'nonmagical ' : ''}bludgeoning, piercing and slashing damage`, mods: (_p, ed) => BPS.map((t) => m(`resist:${ed === '2014' ? 'nonmagical ' : ''}${t}`)) },
  { name: 'Thaumaturgy', only: '2024', on: 'self', text: 'Advantage on Intimidation checks', mods: () => [m('adv:skill:intimidation')] },
  { name: 'True Seeing', text: 'Truesight 120 ft', mods: () => [m('sense:truesight', 120, { set: true })] },
  { name: 'Warding Bond', text: '+1 AC and saving throws, resistance to all damage', mods: () => [m('ac', 1), m('saves', 1), m('resist:all damage')] },
];

const key = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** Whether two spell names are the same, whatever their apostrophes and capitals. */
export const sameSpell = (a: string, b: string): boolean => key(a) === key(b);
/** What the free rules' list says about a spell. */
export const listed = (name: string, ed: Edition): SpellEffect | undefined => LIST.find((s) => sameSpell(s.name, name) && (!s.only || s.only === ed));
/** Every spell of the list that can be on a character of this edition. */
export const allEffects = (ed: Edition): SpellEffect[] => LIST.filter((s) => !s.only || s.only === ed);

const bad = (x: ItemModifier) => (x.target.startsWith('adv:') ? x.target === 'adv:attacked' : x.target.startsWith('dis:') ? x.target !== 'dis:attacked' : x.target.startsWith('vuln:') || (x.dice ? x.dice.startsWith('-') : !x.set && x.amount < 0));
/** How long a spell lasts, read from its duration. A duration that says nothing ends with any rest. */
function lastsOf(duration = ''): SpellEffect['lasts'] {
  const hours = Number(/(\d+) hours?/i.exec(duration)?.[1] ?? 0);
  if (hours >= 24 || /\bdays?\b|dispelled|permanent|instantaneous/i.test(duration)) return 'day';
  return hours > 1 ? 'long' : /^1 round/i.test(duration) ? 'turn' : undefined;
}
/** A spell on the sheet with bonuses the player set on its card (Omer chose C, project files spell-bonuses/). The rest is read from the spell. */
const ownEffect = (s: Spell): SpellEffect => ({
  name: s.name, text: '', mods: () => s.mods!, lasts: lastsOf(s.duration),
  ...(s.mods!.every(bad) ? { foe: true } : {}),
  ...(/^self/i.test(s.range ?? '') ? { on: 'self' as const } : /creatures/i.test(s.description ?? '') ? { on: 'many' as const } : {}),
});
const ownSpells = (c: Character): Spell[] => (c.spells ?? []).filter((s) => s.mods?.length);
/** The bonuses the player set for a spell, if any. */
export const ownMods = (c: Character, name: string): ItemModifier[] | undefined => ownSpells(c).find((s) => sameSpell(s.name, name))?.mods;
const effectOf = (c: Character, name: string, ed: Edition = c.edition): SpellEffect | undefined => {
  const own = ownSpells(c).find((s) => sameSpell(s.name, name));
  return own ? ownEffect(own) : listed(name, ed);
};
/** What can be put on this character: the list, and the spells with bonuses of the player's own. */
export const offered = (c: Character): SpellEffect[] => {
  const own = ownSpells(c).map(ownEffect);
  return [...allEffects(c.edition).filter((e) => !own.some((o) => sameSpell(o.name, e.name))), ...own].sort((a, b) => a.name.localeCompare(b.name));
};

const edOf = (c: Pick<Character, 'edition'>, o: Pick<OnYou, 'edition'>): Edition => o.edition ?? c.edition;
/** Your own concentration spell only counts while you concentrate on it; undoing the end brings it back. */
const isOn = (c: Character, o: OnYou): boolean => !o.conc || key(c.spellcasting?.concentration ?? '') === key(o.name);

/** The spells that are on the character now. */
export const onYou = (c: Character): OnYou[] => (c.onYou ?? []).filter((o) => isOn(c, o) && effectOf(c, o.name, edOf(c, o)));
/** Their bonuses, in the form items have. */
export const spellSources = (c: Character): { name: string; modifiers: ItemModifier[]; spell: true }[] =>
  onYou(c).map((o) => ({ name: o.name, spell: true, modifiers: effectOf(c, o.name, edOf(c, o))!.mods?.(o.pick ?? [], edOf(c, o)) ?? [] }));

const gainHp = (o: OnYou | undefined, c: Character): number => (o ? spellSources({ ...c, onYou: [o] }).flatMap((s) => s.modifiers).filter((x) => x.target === 'hp').reduce((n, x) => n + x.amount, 0) : 0);
const find = (c: Character, name: string) => onYou(c).find((o) => key(o.name) === key(name));

/** Put a spell on the character; the same one again replaces it. Aid also heals by what it adds. */
export function putOn(c: Character, o: OnYou): Character {
  const old = find(c, o.name);
  const n: Character = { ...c, onYou: [...(c.onYou ?? []).filter((x) => key(x.name) !== key(o.name)), o] };
  const more = Math.max(0, gainHp(o, n) - gainHp(old, c));
  return more ? { ...n, hp: { ...n.hp, current: n.hp.current + more } } : n;
}
/** Take it off. The caller keeps current HP within the maximum (`fitHp`). */
export const takeOff = (c: Character, name: string): Character => ({ ...c, onYou: (c.onYou ?? []).filter((o) => key(o.name) !== key(name)) });

/** What stays after a rest, and the names of what ends. A long rest outlasts everything but the spells of a whole day. */
export function restSpells(c: Character, long: boolean): { kept: OnYou[]; ended: string[] } {
  const stays = (o: OnYou) => { const l = effectOf(c, o.name, edOf(c, o))?.lasts; return l === 'day' || (l === 'long' && !long); };
  const now = onYou(c);
  return { kept: now.filter(stays), ended: now.filter((o) => !stays(o)).map((o) => o.name) };
}

export const picksOf = (c: Character, name: string, edition?: Edition): SpellPick[] => effectOf(c, name, edition)?.picks?.(c, edition ?? c.edition) ?? [];
/** What a slot of this level gives, for the first choice in the lists. */
export function firstPicks(c: Character, name: string, level: number, edition?: Edition): string[] {
  const ed = edition ?? c.edition;
  return picksOf(c, name, ed).map((p) => (key(name) === 'aid' ? `${Math.max(1, Math.min(8, level - 1)) * 5}`
    : p.label === 'Bonus' ? `${level >= 6 ? 3 : level >= (ed === '2024' ? 3 : 4) ? 2 : 1}` : p.options[0]?.id ?? ''));
}

/** After casting: a spell that is always on you is put on at once, one that can be on you is asked about. */
export function noteCast(c: Character, s: Pick<Spell, 'name' | 'concentration'> & { edition?: Edition }, level: number): Character {
  const edition = s.edition && s.edition !== c.edition ? s.edition : undefined;
  const e = effectOf(c, s.name, edition);
  if (!e || e.foe) return c;
  const o: OnYou = { name: e.name, ...(edition ? { edition } : {}), ...(s.concentration ? { conc: true } : {}) };
  // Cast anew: the last casting is over.
  if (e.on === 'self' && !e.picks) return { ...putOn(c, o), askOnYou: undefined };
  return { ...c, askOnYou: { ...o, level } };
}
export const isMany = (o: Pick<OnYou, 'name' | 'edition'>, c: Character): boolean => effectOf(c, o.name, edOf(c, o))?.on === 'many';
export const isSelf = (o: Pick<OnYou, 'name' | 'edition'>, c: Character): boolean => effectOf(c, o.name, edOf(c, o))?.on === 'self';

/** Runs on every change of the sheet: Shield ends with a new turn, and your own spell is forgotten once you concentrate on another one, and so is one whose own bonuses are gone. */
export function watchSpells(before: Character, after: Character): Character {
  if (!after.onYou?.length) return after;
  const turned = before.turn.reaction && !after.turn.reaction;
  const conc = after.spellcasting.concentration;
  const kept = after.onYou.filter((o) => effectOf(after, o.name, edOf(after, o)) && !(turned && before.onYou?.some((x) => x.name === o.name) && effectOf(after, o.name, edOf(after, o))?.lasts === 'turn') && !(o.conc && conc && key(conc) !== key(o.name)));
  return kept.length === after.onYou.length ? after : { ...after, onYou: kept };
}
