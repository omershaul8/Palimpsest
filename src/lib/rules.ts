import { hurtWhileDown } from './dying';
import { carried } from './containers';
import { archery, dueling } from './featEffects';
import { held } from './hands';
import { restSpells, spellSources } from './onYou';
import { restPsi } from './psionics';
import { endRage, rageDamage } from './rageCore';
import { classFeatures } from './classFeatures';
import { speedFeatures, tooHeavy } from './speedFeatures';
import type { Ability, Attack, Character, Edition, Item, ItemModifier, ProfLevel } from './types';

export interface Part { label: string; value: number }

export const ABILITIES: { id: Ability; name: string }[] = [
  { id: 'str', name: 'Strength' },
  { id: 'dex', name: 'Dexterity' },
  { id: 'con', name: 'Constitution' },
  { id: 'int', name: 'Intelligence' },
  { id: 'wis', name: 'Wisdom' },
  { id: 'cha', name: 'Charisma' },
];

export const SKILLS: { id: string; name: string; ability: Ability }[] = [
  { id: 'acrobatics', name: 'Acrobatics', ability: 'dex' },
  { id: 'animalHandling', name: 'Animal Handling', ability: 'wis' },
  { id: 'arcana', name: 'Arcana', ability: 'int' },
  { id: 'athletics', name: 'Athletics', ability: 'str' },
  { id: 'deception', name: 'Deception', ability: 'cha' },
  { id: 'history', name: 'History', ability: 'int' },
  { id: 'insight', name: 'Insight', ability: 'wis' },
  { id: 'intimidation', name: 'Intimidation', ability: 'cha' },
  { id: 'investigation', name: 'Investigation', ability: 'int' },
  { id: 'medicine', name: 'Medicine', ability: 'wis' },
  { id: 'nature', name: 'Nature', ability: 'int' },
  { id: 'perception', name: 'Perception', ability: 'wis' },
  { id: 'performance', name: 'Performance', ability: 'cha' },
  { id: 'persuasion', name: 'Persuasion', ability: 'cha' },
  { id: 'religion', name: 'Religion', ability: 'int' },
  { id: 'sleightOfHand', name: 'Sleight of Hand', ability: 'dex' },
  { id: 'stealth', name: 'Stealth', ability: 'dex' },
  { id: 'survival', name: 'Survival', ability: 'wis' },
];

export const CONDITIONS = [
  'Blinded', 'Charmed', 'Deafened', 'Frightened', 'Grappled', 'Incapacitated', 'Invisible',
  'Paralyzed', 'Petrified', 'Poisoned', 'Prone', 'Restrained', 'Stunned', 'Unconscious',
];

export const MASTERIES_2024 = ['Cleave', 'Graze', 'Nick', 'Push', 'Sap', 'Slow', 'Topple', 'Vex'];

export const modifier = (score: number): number => Math.floor((score - 10) / 2);

export const signed = (n: number): string => (n >= 0 ? `+${n}` : `${n}`);

export const totalLevel = (c: Pick<Character, 'classes'>): number =>
  Math.max(1, c.classes.reduce((sum, k) => sum + Math.max(0, k.level), 0));

export const proficiencyBonus = (level: number): number => 2 + Math.floor((Math.max(1, Math.min(20, level)) - 1) / 4);

// ---------- item bonuses ----------

/** Items whose bonuses apply now: equipped, and attuned if they need attunement. */
export const activeItems = (c: Character): Item[] =>
  (c.items ?? []).filter((i) => i.equipped && (!i.requiresAttunement || i.attuned) && i.modifiers?.some(isOn))
    .map((i) => (i.modifiers!.every(isOn) ? i : { ...i, modifiers: i.modifiers!.filter(isOn) }));
/** Bonuses with a switch count only while it is on (itemEffects.ts). */
function isOn(m: ItemModifier): boolean { return !m.switch || !!m.on; }

/** Active items, features that change numbers (the ones that only count sometimes: while switched on) and the spells that are on the character. */
export const modifierSources = (c: Character): { name: string; modifiers?: ItemModifier[] }[] =>
  [...activeItems(c), ...(c.features ?? []).filter((f) => f.modifiers?.length && (!f.when || f.on)), ...speedFeatures(c), ...classFeatures(c), ...spellSources(c)];

/** Keep current HP within the highest HP after an item that raised it comes off. */
/** Where every proficiency came from, also those the player took off by hand: what the rules already gave. */
export function grantedSources(c: Pick<Character, 'profSources' | 'byHand'>): Record<string, string[]> {
  const out = { ...c.profSources };
  for (const [key, from] of Object.entries(c.byHand?.gone ?? {})) out[key] = [...from, ...(out[key] ?? [])];
  return out;
}

export const fitHp = (c: Character): Character => (c.hp.current > maxHp(c) ? { ...c, hp: { ...c.hp, current: maxHp(c) } } : c);

/** Conditions the sheet can check for a bonus (`ItemModifier.if`). */
export const WORN: Record<string, { text: string; holds: (c: Character) => boolean }> = (() => {
  const wears = (c: Character, ...kinds: string[]) => c.items.some((i) => i.equipped && i.armor && kinds.includes(i.armor.category));
  const body = ['Light', 'Medium', 'Heavy'];
  return {
    armored: { text: 'in armor', holds: (c) => wears(c, ...body) }, 'no-armor': { text: 'without armor', holds: (c) => !wears(c, ...body) },
    'light-armor': { text: 'in light armor', holds: (c) => wears(c, 'Light') }, 'medium-armor': { text: 'in medium armor', holds: (c) => wears(c, 'Medium') }, 'heavy-armor': { text: 'in heavy armor', holds: (c) => wears(c, 'Heavy') },
    'no-medium': { text: 'without medium armor', holds: (c) => !wears(c, 'Medium') }, 'no-heavy': { text: 'without heavy armor', holds: (c) => !wears(c, 'Heavy') },
    shield: { text: 'with a shield', holds: (c) => wears(c, 'Shield') }, 'no-shield': { text: 'without a shield', holds: (c) => !wears(c, 'Shield') },
    'two-weapons': { text: 'with a melee weapon in each hand', holds: (c) => { const h = held(c); return !!h.main && !!h.off && !h.main.weapon?.ranged && !h.off.weapon?.ranged; } },
    'one-weapon': { text: 'with a single weapon in hand', holds: (c) => { const h = held(c); return !!h.main && !h.off; } },
    'finesse-weapon': { text: 'with a finesse weapon in hand', holds: (c) => !!held(c).main?.weapon?.properties.includes('Finesse') },
    'versatile-weapon': { text: 'with a versatile weapon in hand', holds: (c) => !!held(c).main?.weapon?.versatile },
    'armor-or-shield': { text: 'in armor or with a shield', holds: (c) => wears(c, ...body, 'Shield') },
    bloodied: { text: 'at half your Hit Points or less', holds: (c) => c.hp.current > 0 && c.hp.current <= c.hp.max / 2 },
  };
})();

/** Whether a bonus with a condition counts now. One for a situation ("against spells") is never in the numbers, nor is one that is rolled. */
function counts(c: Character, m: ItemModifier): boolean {
  if (m.when || m.dice || m.uses || m.itemId) return false;
  return holds(c, m);
}
/** The part of a bonus's conditions that the sheet can check. */
export function holds(c: Character, m: Pick<ItemModifier, 'if'>): boolean {
  if (!m.if) return true;
  if (m.if === 'unarmored') return !c.items.some((i) => i.equipped && i.armor);
  if (m.if === 'giant-strength') {
    const worn = (id: string) => activeItems(c).some((i) => i.srdId?.replace(/^20\d\d:/, '').startsWith(id));
    const belt = worn('belt-of-giant-strength'), gloves = worn('gauntlets-of-ogre-power');
    return c.edition === '2014' ? belt && gloves : belt || gloves;
  }
  return m.if.split(' ').every((w) => WORN[w]?.holds(c) ?? true);
}

/** Words a bonus can take its amount from. */
export const SCALES: Record<string, string> = { prof: 'proficiency bonus', 'half-prof': 'half your proficiency bonus', level: 'level', 'half-level': 'half your level', speed: 'speed', ...Object.fromEntries(ABILITIES.flatMap((a) => [[a.id, `${a.name} modifier`], [`${a.id}-score`, `${a.name} score`]])) };
/** What a bonus comes to on this sheet. */
export function scaled(c: Character, by: string | undefined, amount: number): number {
  if (!by) return amount;
  const level = totalLevel(c), pb = proficiencyBonus(level);
  const n = by === 'prof' ? pb : by === 'half-prof' ? Math.ceil(pb / 2) : by === 'level' ? level : by === 'half-level' ? Math.floor(level / 2) : by === 'speed' ? speedBreakdown(c).total : by.endsWith('-score') ? abilityScore(c, by.slice(0, 3) as Ability) : abilityMod(c, by as Ability);
  return n * amount;
}

const isUnarmed = (a: Attack): boolean => /\bunarmed\b|\bfists?\b|\bkick\b/i.test(a.name);
/** Does this attack match one of the words ("ranged", "melee heavy", "unarmed", "Longsword")? */
export function weaponFits(c: Character, a: Attack | undefined, only: string[] | undefined): boolean {
  if (!only) return true;
  if (!a) return false;
  const w = c.items.find((i) => i.id === a.itemId)?.weapon;
  const ranged = w ? w.ranged : /ammunition/i.test(a.properties) || (/^\d+/.test(a.range) && parseInt(a.range, 10) > 15 && !/thrown/i.test(a.properties));
  const props = (w ? w.properties.join(' ') : a.properties).toLowerCase();
  const key = attackWeapon(c, a), unarmed = isUnarmed(a);
  const word = (x: string): boolean => {
    switch (x) {
      case 'any': return true;
      case 'weapon': return !unarmed;
      case 'unarmed': return unarmed;
      case 'ranged': return ranged;
      case 'melee': return !ranged;
      case 'one-handed': return !unarmed && !props.includes('two-handed');
      case 'simple': case 'martial': return w?.category.toLowerCase() === x;
      default: return props.includes(x);
    }
  };
  return only.some((o) => weaponKey(o) === key || o.toLowerCase().split(' ').every(word));
}

/** Each item or feature bonus to a target, for breakdowns. Bonuses for some weapons only count when `weapon` is one of them. */
const addsSpeed = (m: ItemModifier) => m.target === 'speed' && m.by === 'speed' && !m.set;
export const itemBonusParts = (c: Character, target: string, weapon?: string, attack?: Attack): Part[] =>
  modifierSources(c).flatMap((i) => i.modifiers!.filter((m) => m.target === target && !addsSpeed(m) && !m.set && !m.max && (counts(c, m) || (!!m.itemId && m.itemId === attack?.itemId)) && (!m.weapons || (!!weapon && m.weapons.some((w) => weaponKey(w) === weapon))) && (!m.only || weaponFits(c, attack, m.only)))
    .map((m) => ({ label: i.name, value: scaled(c, m.by, m.amount) })));

export const itemBonus = (c: Character, ...targets: string[]): number =>
  targets.reduce((n, t) => n + itemBonusParts(c, t).reduce((x, p) => x + p.value, 0), 0);

/** Items that set a number ("your Strength is 19", "your speed becomes 30"): the highest one. */
const itemSet = (c: Character, target: string): Part | undefined =>
  modifierSources(c).flatMap((i) => i.modifiers!.filter((m) => m.target === target && m.set && counts(c, m)).map((m) => ({ label: i.name, value: scaled(c, m.by, m.amount) }))).sort((x, y) => y.value - x.value)[0];

/** Proficiency bonus, with an Ioun Stone of Mastery. */
export const profBonus = (c: Character): number => proficiencyBonus(totalLevel(c)) + itemBonus(c, 'prof');

/** What an item or feature adds to an ability score. `to`: it sets the score to this number. */
export interface ScoreStep { name: string; by: number; to?: number; item: boolean; spell?: boolean }
/** Each item's, feature's and spell's share of an ability score, in the order it counts: capped bonuses, then the highest "set" one, then bonuses. Max 30. */
export function scoreSteps(c: Character, a: Ability): ScoreStep[] {
  const out: ScoreStep[] = [];
  let now = c.abilities[a];
  const go = (src: { name: string; spell?: boolean }, next: number, to?: number) => {
    if (next !== now) out.push({ name: src.name, by: next - now, ...(to ? { to } : {}), item: (c.items ?? []).some((i) => i === src), ...(src.spell ? { spell: true } : {}) });
    now = next;
  };
  const mine = modifierSources(c).flatMap((src) => src.modifiers!.filter((m) => m.target === `score:${a}` && counts(c, m)).map((m) => ({ src, m })));
  for (const { src, m } of mine) if (m.max) go(src, Math.max(now, Math.min(m.max, now + m.amount)));
  const set = mine.filter(({ m }) => m.set).map(({ src, m }) => ({ src, to: scaled(c, m.by, m.amount) })).sort((x, y) => y.to - x.to)[0];
  if (set && set.to > now) go(set.src, Math.min(30, set.to), Math.min(30, set.to));
  for (const { src, m } of mine) if (!m.max && !m.set) go(src, Math.min(30, now + scaled(c, m.by, m.amount)));
  return out;
}
/** Ability score after items: "set" items raise it to their number, then bonuses add. Max 30, or the item's own maximum. */
export const abilityScore = (c: Character, a: Ability): number => scoreSteps(c, a).reduce((n, s) => n + s.by, c.abilities[a]);

/** What spells alone add: on hand-made sheets the typed numbers can't have them in yet. */
const spellParts = (c: Character, target: string): Part[] => spellSources(c).flatMap((s) => s.modifiers.filter((m) => m.target === target && !m.set).map((m) => ({ label: s.name, value: m.amount })));
/** Highest HP: a Constitution raised by an item counts for every level, and so does a Berserker Axe, as long as it is worn. Hand-made sheets: as typed, plus spells such as Aid. */
export function maxHp(c: Character): number {
  if (!c.locked) return c.hp.max + spellParts(c, 'hp').reduce((n, p) => n + p.value, 0);
  return Math.max(1, c.hp.max + (abilityMod(c, 'con') - modifier(c.abilities.con) + itemBonus(c, 'hp-level')) * totalLevel(c) + itemBonus(c, 'hp'));
}

export const abilityMod = (c: Character, a: Ability): number => modifier(abilityScore(c, a));

const partsTotal = (parts: Part[]) => parts.reduce((n, p) => n + p.value, 0);
const several = (c: Character, ...targets: string[]): Part[] => targets.flatMap((t) => itemBonusParts(c, t));
const abilityPart = (c: Character, a: Ability): Part => ({ label: a.toUpperCase(), value: abilityMod(c, a) });

/** What a saving throw adds up to. */
export const saveParts = (c: Character, a: Ability): Part[] =>
  [abilityPart(c, a), ...(c.saveProfs.includes(a) ? [{ label: 'Proficiency', value: profBonus(c) }] : []), ...several(c, 'saves', `save:${a}`)];
export const saveBonus = (c: Character, a: Ability): number => partsTotal(saveParts(c, a));

/** Ability check with its proficiency level; Jack of All Trades adds half proficiency (rounded down) when untrained. */
export function checkParts(c: Character, a: Ability, prof: ProfLevel): Part[] {
  const pb = profBonus(c);
  const extra: Part[] = prof === 2 ? [{ label: 'Expertise', value: pb * 2 }] : prof === 1 ? [{ label: 'Proficiency', value: pb }] : c.jackOfAllTrades ? [{ label: 'Jack of All Trades', value: Math.floor(pb / 2) }] : [];
  return [abilityPart(c, a), ...extra, ...several(c, 'checks', `check:${a}`)];
}
export const checkBonus = (c: Character, a: Ability, prof: ProfLevel): number => partsTotal(checkParts(c, a, prof));

export function skillParts(c: Character, skillId: string): Part[] {
  const skill = SKILLS.find((s) => s.id === skillId);
  if (!skill) throw new Error(`Unknown skill ${skillId}`);
  return [...checkParts(c, skill.ability, c.skills[skillId] ?? 0), ...several(c, `skill:${skillId}`)];
}
export const skillBonus = (c: Character, skillId: string): number => partsTotal(skillParts(c, skillId));

/** Passive score: advantage that always counts (a Sentinel Shield) adds 5. */
export function passive(c: Character, skillId: string): number {
  const all = modifierSources(c).flatMap((i) => i.modifiers!).filter((m) => !m.when).map((m) => m.target);
  const has = (side: string) => all.includes(`${side}:skill:${skillId}`) || all.includes(`${side}:checks`) || all.includes(`${side}:check:${SKILLS.find((s) => s.id === skillId)?.ability}`);
  return 10 + skillBonus(c, skillId) + itemBonus(c, `passive:${skillId}`) + (has('adv') ? 5 : 0) - (has('dis') ? 5 : 0);
}

/** Initiative; the Alert feat (2024) keeps its share in `initiativeBonus`. */
export function initiativeParts(c: Character): Part[] {
  const feat = c.features?.find((f) => f.name === 'Alert' && (f.edition ?? c.edition) === '2024');
  const alert = feat ? feat.added?.initiative ?? (c.locked ? c.initiativeBonus : 0) : 0;
  return [...checkParts(c, 'dex', 0), { label: 'Alert', value: alert }, { label: 'Bonus', value: c.initiativeBonus - alert }, ...several(c, 'initiative')].filter((p, i) => i === 0 || p.value);
}
export const initiative = (c: Character): number => partsTotal(initiativeParts(c));

export function spellSaveDC(c: Character, a: Ability | '' | null = c.spellcasting.ability): number | null {
  return a ? 8 + profBonus(c) + abilityMod(c, a) + itemBonus(c, 'spell-dc') : null;
}

export function spellAttack(c: Character, a: Ability | '' | null = c.spellcasting.ability): number | null {
  return a ? profBonus(c) + abilityMod(c, a) + itemBonus(c, 'spell-attack') : null;
}

/** The ordinary weapon behind an attack: "Oathbow (Longbow)" is a longbow. */
function attackWeapon(c: Character, atk: Attack): string {
  const item = atk.itemId ? c.items.find((i) => i.id === atk.itemId) : undefined;
  return weaponKey(item?.baseId ?? item?.srdId ?? atk.name);
}
const attackOf = (c: Character, attackId: string): Attack => {
  const atk = c.attacks.find((x) => x.id === attackId);
  if (!atk) throw new Error(`Unknown attack ${attackId}`);
  return atk;
};
const ownBonus = (atk: Attack): Part => ({ label: atk.itemId ? 'Magic weapon' : 'Bonus', value: atk.bonus });
const real = (parts: Part[]): Part[] => parts.filter((p, i) => i === 0 || p.value);

/** The ability an attack uses: its own, or a better one a feat allows (Strength with a bow). */
export const attackAbility = (c: Character, atk: Attack): Ability =>
  (c.features ?? []).flatMap((f) => f.attackWith ?? []).filter((x) => weaponFits(c, atk, x.only)).reduce((best, x) => (abilityMod(c, x.ability) > abilityMod(c, best) ? x.ability : best), atk.ability);

const average = (dice: string): number => { const m = /^(\d+)d(\d+)/.exec(dice.trim()); return m ? (Number(m[1]) * (Number(m[2]) + 1)) / 2 : Number(dice) || 0; };
/** The attack's damage dice, or better ones a feat gives this weapon. */
export function attackDice(c: Character, atk: Attack, twoHands?: boolean): string {
  const versatile = c.items.find((i) => i.id === atk.itemId)?.weapon?.versatile;
  const own = (twoHands && versatile) || atk.damage.trim() || '0';
  return (c.features ?? []).flatMap((f) => f.weaponDice ?? []).filter((x) => weaponFits(c, atk, x.only)).map((x) => (twoHands ? x.versatile ?? x.damage : x.damage))
    .reduce<string>((best, d) => (d && average(d) > average(best) ? d : best), own);
}

/** Natural rolls from this number up are critical hits with this attack. */
export const critFrom = (c: Character, atk: Attack | undefined): number =>
  Math.min(20, ...modifierSources(c).flatMap((s) => s.modifiers!.filter((m) => m.target === 'crit' && m.set && counts(c, m) && weaponFits(c, atk, m.only)).map((m) => m.amount)));

/** What an attack roll adds up to: ability, proficiency, the weapon, fighting style and items. */
export function toHitParts(c: Character, attackId: string): Part[] {
  const atk = attackOf(c, attackId);
  const weapon = attackWeapon(c, atk);
  // Bracers of Archery also make you proficient with the bows they help.
  const proficient = atk.proficient || activeItems(c).some((i) => i.modifiers!.some((m) => m.weapons?.some((w) => weaponKey(w) === weapon)));
  return real([abilityPart(c, attackAbility(c, atk)), { label: 'Proficiency', value: proficient ? profBonus(c) : 0 }, ownBonus(atk), { label: 'Archery', value: archery(c, atk) }, ...itemBonusParts(c, 'attack', weapon, atk)]);
}
export const attackToHit = (c: Character, attackId: string): number => partsTotal(toHitParts(c, attackId));

/** `extra`: the attack with the other hand, which leaves out the ability modifier unless it is negative. `twoHands`: a versatile weapon held in both. */
export interface Swing { extra?: boolean; twoHands?: boolean }
/** What is added to an attack's damage dice. */
export function damageParts(c: Character, attackId: string, { extra, twoHands }: Swing = {}): Part[] {
  const atk = attackOf(c, attackId);
  const own = abilityPart(c, attackAbility(c, atk));
  return real([extra ? { ...own, value: Math.min(0, own.value) } : own, ownBonus(atk), { label: 'Dueling', value: dueling(c, atk, twoHands) }, { label: 'Rage', value: rageDamage(c, atk) }, ...itemBonusParts(c, 'damage', attackWeapon(c, atk), atk)]);
}
export function attackDamage(c: Character, attackId: string, swing: Swing = {}): string {
  const atk = attackOf(c, attackId);
  const flat = partsTotal(damageParts(c, attackId, swing));
  const dice = attackDice(c, atk, swing.twoHands);
  return flat === 0 ? dice : `${dice}${flat > 0 ? '+' : ''}${flat}`;
}

export const carryingCapacity = (c: Character): number => abilityScore(c, 'str') * 15;

/** Without what was left behind or lies in a Bag of Holding. */
export const carriedWeight = (c: Character): number => carried(c);

export const attunedCount = (c: Character): number => c.items.filter((i) => i.attuned).length;
/** Items you can attune to: 3, or more with some feats. */
export const maxAttuned = (c: Character): number => 3 + itemBonus(c, 'attunement');

export const SENSES = ['darkvision', 'blindsight', 'tremorsense', 'truesight'] as const;
export const MOVES = ['climb', 'swim', 'fly', 'burrow'] as const;
/** Senses and extra speeds in feet: from traits named after them, and from feats and items. */
export function sensesAndSpeeds(c: Character): { name: string; feet: number }[] {
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const sense = (id: string): number => {
    const traits = (c.features ?? []).filter((f) => new RegExp(`\\b${id}\\b`, 'i').test(f.name)).map((f) => Number(/(\d+)[ -]?(?:feet|foot|ft)/i.exec(`${f.name} ${f.description}`)?.[1] ?? 0));
    const all = modifierSources(c).flatMap((s) => s.modifiers!).filter((m) => m.target === `sense:${id}` && m.set && counts(c, m));
    const plain = Math.max(0, ...all.filter((m) => !m.orMore).map((m) => scaled(c, m.by, m.amount)), ...traits);
    // "60 feet, or 30 feet more if you already have it."
    const more = all.filter((m) => m.orMore).reduce((n, m) => (n ? n + m.orMore! : m.amount), plain);
    return more + itemBonus(c, `sense:${id}`);
  };
  return [...SENSES.map((id) => ({ name: cap(id), feet: sense(id) })), ...MOVES.map((id) => ({ name: `${cap(id)} speed`, feet: Math.ceil((Math.max(itemSet(c, `speed:${id}`)?.value ?? 0, id === 'fly' && c.rage?.gods ? speedBreakdown(c).total : 0) + itemBonus(c, `speed:${id}`)) / 5) * 5 }))].filter((x) => x.feet > 0);
}

/** What the current exhaustion level does under the character's rules. */
export function exhaustionEffects(edition: Edition, level: number): string[] {
  if (level <= 0) return [];
  if (level >= 6) return ['Death'];
  if (edition === '2024') return [`−${2 * level} to d20 tests`, `−${5 * level} ft speed`];
  const table = [
    'Disadvantage on ability checks',
    'Speed halved',
    'Disadvantage on attack rolls and saving throws',
    'Hit point maximum halved',
    'Speed reduced to 0',
  ];
  return table.slice(0, level);
}

export const inspirationLabel = (edition: Edition): string => (edition === '2024' ? 'Heroic Inspiration' : 'Inspiration');

/** Damage goes to temp HP first. Returns a new character. */
export function applyDamage(c: Character, amount: number): Character {
  const n = Math.max(0, Math.floor(amount));
  const fromTemp = Math.min(c.hp.temp, n);
  const current = Math.max(0, c.hp.current - (n - fromTemp));
  // Dropping to 0 HP leaves you incapacitated, which ends concentration.
  const spellcasting = current === 0 && c.spellcasting.concentration ? { ...c.spellcasting, concentration: '' } : c.spellcasting;
  // Damage while already at 0 is a failed death save.
  const deathSaves = c.hp.current <= 0 ? hurtWhileDown(c.deathSaves, n - fromTemp, maxHp(c)) : c.deathSaves;
  return { ...c, hp: { ...c.hp, temp: c.hp.temp - fromTemp, current }, deathSaves, spellcasting };
}

/** Healing can't go above max; coming back from 0 HP clears death saves. */
export function applyHealing(c: Character, amount: number): Character {
  const n = Math.max(0, Math.floor(amount));
  const current = Math.min(maxHp(c), c.hp.current + n);
  const deathSaves = c.hp.current === 0 && current > 0 ? { successes: 0, failures: 0 } : c.deathSaves;
  return { ...c, hp: { ...c.hp, current }, deathSaves };
}

/** Does the spell you concentrate on end during this rest? A short rest takes an hour; spells that can last longer with a higher slot are left alone. */
export function restEndsConcentration(c: Character, long: boolean): boolean {
  const name = c.spellcasting.concentration;
  if (!name || long) return !!name;
  const s = c.spells.find((x) => x.name === name);
  return /\b(round|minute)s?\b|\b1 hour\b/i.test(s?.duration ?? '') && !/\bhours\b/i.test(s?.higher ?? '');
}
const restConcentration = (c: Character, long: boolean): Pick<Character, 'concEnded'> => (restEndsConcentration(c, long)
  ? { concEnded: { spell: c.spellcasting.concentration, why: 'rest', detail: long ? 'long' : 'short' } } : {});

/** Short rest: pact slots and short-rest features come back. Hit dice are spent separately. */
export function shortRest(was: Character): Character {
  const { relentless: _again, ...c } = endRage(was);
  return {
    ...c,
    ...(c.onYou?.length ? { onYou: restSpells(c, false).kept } : {}),
    ...restConcentration(c, false),
    spellcasting: { ...c.spellcasting, concentration: restEndsConcentration(c, false) ? '' : c.spellcasting.concentration, pact: { ...c.spellcasting.pact, used: 0 }, innate: false, metaNote: null },
    features: c.features.map((f) => restPsi(f.recharge === 'short' ? { ...f, usesUsed: 0 } : f.shortRegain ? { ...f, usesUsed: Math.max(0, f.usesUsed - f.shortRegain) } : f, false)),
    items: regainCharges(c.items, ['short rest', 'short or long rest']),
    turn: { action: false, bonus: false, reaction: false, movement: false },
  };
}

/** Items that regain all their charges at one of these times get them back. Dice amounts are rolled in the rest sheet. */
export function regainCharges(items: Item[], times: string[]): Item[] {
  return items.map((i) => (i.charges && i.charges.regain === 'all' && times.includes(i.charges.when) ? { ...i, charges: { ...i.charges, used: 0 } } : i));
}

/**
 * Long rest: full HP, slots and features reset, exhaustion −1.
 * Hit dice: 2014 regains half the total (min 1), 2024 regains all.
 */
export function longRest(was: Character): Character {
  const c = endRage(was);
  const total = c.classes.reduce((s, k) => s + k.level, 0);
  let regain = c.edition === '2024' ? total : Math.max(1, Math.floor(total / 2));
  // Give back the biggest dice first.
  const order = c.classes.map((_k, i) => i).sort((a, b) => c.classes[b].hitDie - c.classes[a].hitDie);
  const classes = c.classes.map((k) => ({ ...k }));
  for (const i of order) {
    const back = Math.min(regain, classes[i].hitDiceUsed);
    classes[i].hitDiceUsed -= back;
    regain -= back;
  }
  const s = shortRest(c);
  const onYou = c.onYou?.length ? { onYou: restSpells(c, true).kept } : {};
  return {
    ...s,
    ...onYou,
    classes,
    hp: { ...c.hp, current: maxHp({ ...c, ...onYou }), temp: 0 },
    deathSaves: { successes: 0, failures: 0 },
    exhaustion: Math.max(0, c.exhaustion - 1),
    ...restConcentration(c, true),
    spellcasting: {
      ...s.spellcasting,
      concentration: '',
      slots: c.spellcasting.slots.map((sl) => ({ ...sl, used: 0 })),
      // Font of Magic slots vanish; Sorcerous Restoration can be used again.
      made: undefined,
      restoreUsed: false,
    },
    features: c.features.map((f) => restPsi({ ...f, usesUsed: 0 }, true)),
    // A long rest stands in for a night: dawn, dusk and midnight items recharge too.
    items: regainCharges(s.items, ['long rest', 'dawn', 'dusk', 'midnight']),
    // Allies rest with you.
    followers: c.followers?.map((f) => (f.block ? { ...f, hp: { ...f.hp, current: f.hp.max, temp: 0 }, ...(f.group ? { group: f.group.map((x) => ({ current: x.current > 0 ? f.hp.max : 0, temp: 0 })) } : {}) } : f)),
  };
}

export const classSummary = (c: Character): string =>
  c.classes.filter((k) => k.name.trim()).map((k) => `${k.name} ${k.level}`).join(' / ') || `Level ${totalLevel(c)}`;

/**
 * AC and what adds up to it. Created characters: equipped armor (or the best unarmored rule) plus an equipped shield.
 * Hand-made sheets: the number typed in.
 */
export function acBreakdown(c: Character): { total: number; parts: Part[] } {
  const dex = abilityMod(c, 'dex');
  // Barkskin: AC can't be less than this, whatever it is made of.
  const finish = (parts: Part[]) => {
    const least = itemSet(c, 'ac-least');
    if (least && least.value > partsTotal(parts)) parts.push({ label: `${least.label} (at least ${least.value})`, value: least.value - partsTotal(parts) });
    return { total: partsTotal(parts), parts };
  };
  if (!c.locked) {
    const parts: Part[] = [{ label: 'Set by hand', value: c.ac }];
    const mage = spellSources(c).find((s) => s.modifiers.some((m) => m.target === 'ac' && m.set));
    if (mage && !c.items.some((i) => i.equipped && i.armor && i.armor.category !== 'Shield') && 13 + dex > c.ac) parts.push({ label: mage.name, value: 13 + dex - c.ac });
    return finish([...parts, ...spellParts(c, 'ac')]);
  }
  const equipped = c.items.filter((i) => i.equipped && i.armor);
  const armor = equipped.find((i) => i.armor!.category !== 'Shield');
  const shield = equipped.find((i) => i.armor!.category === 'Shield');
  let parts: Part[];
  if (armor) {
    const a = armor.armor!;
    parts = [{ label: armor.name, value: a.base }];
    if (armor.magicBonus) parts.push({ label: `${armor.name} (magic)`, value: armor.magicBonus });
    const maxDex = a.maxDex === null ? null : a.maxDex + (a.category === 'Medium' ? itemBonus(c, 'medium-dex') : 0);
    if (a.dex) parts.push({ label: maxDex === null ? 'DEX' : `DEX (max ${maxDex})`, value: maxDex === null ? dex : Math.min(dex, maxDex) });
    // Defense fighting style: +1 AC while wearing armor.
    if (c.features.some((f) => f.name === 'Fighting Style: Defense')) parts.push({ label: 'Defense (fighting style)', value: 1 });
  } else {
    parts = [{ label: 'Unarmored', value: 10 }, { label: 'DEX', value: dex }];
    for (const u of [c.unarmored, ...c.features.map((f) => f.unarmored)]) {
      if (!u || (shield && !u.shieldAllowed)) continue;
      const alt: Part[] = [{ label: u.name, value: u.base }, ...(u.noDex ? [] : [{ label: 'DEX', value: dex }]), ...u.abilities.map((a) => ({ label: a.toUpperCase(), value: abilityMod(c, a) }))];
      if (partsTotal(alt) > partsTotal(parts)) parts = alt;
    }
    // A Robe of the Archmagi: base AC 15 without armor.
    const robe = itemSet(c, 'ac');
    if (robe && robe.value + dex > partsTotal(parts)) parts = [robe, { label: 'DEX', value: dex }];
  }
  if (shield) parts.push({ label: shield.name, value: shield.armor!.base + (shield.magicBonus ?? 0) });
  // Worn items such as a Ring of Protection; an item that needs attunement only counts once attuned.
  parts.push(...itemBonusParts(c, 'ac'));
  return finish(parts);
}

/** Speed after exhaustion, and where it comes from. */
export function speedBreakdown(c: Character): { total: number; parts: Part[] } {
  const parts: Part[] = [{ label: c.locked ? c.speedSource || 'Species' : 'Set by hand', value: c.speed }, ...(c.locked ? itemBonusParts(c, 'speed') : spellParts(c, 'speed'))];
  const heavy = c.locked ? tooHeavy(c, abilityScore(c, 'str')) : null;
  if (heavy) parts.push({ label: `${heavy.name} (needs STR ${heavy.needs})`, value: -10 });
  // "Your speed becomes 30 feet, unless it is higher."
  const least = c.locked ? itemSet(c, 'speed') : undefined;
  if (least && least.value > partsTotal(parts)) parts.push({ label: least.label, value: least.value - partsTotal(parts) });
  // Items that add your speed once more, such as winged shoes that double it (never in the sum above: it would count itself).
  if (c.locked) for (const i of modifierSources(c)) for (const m of i.modifiers!) if (addsSpeed(m) && counts(c, m)) parts.push({ label: `${i.name} (doubled)`, value: partsTotal(parts) });
  // Haste doubles it, Slow halves it.
  for (const s of spellSources(c)) for (const m of s.modifiers) if (m.target === 'speed-times') parts.push({ label: `${s.name} (${m.amount > 1 ? 'doubled' : 'halved'})`, value: m.amount > 1 ? partsTotal(parts) : -Math.ceil(partsTotal(parts) / 2) });
  const ex = c.exhaustion;
  const base = partsTotal(parts);
  if (ex > 0 && c.edition === '2024') parts.push({ label: `Exhaustion ${ex}`, value: -5 * ex });
  if (ex >= 5 && c.edition === '2014') parts.push({ label: `Exhaustion ${ex} (speed 0)`, value: -base });
  else if (ex >= 2 && c.edition === '2014') parts.push({ label: `Exhaustion ${ex} (halved)`, value: -Math.ceil(base / 2) });
  return { total: Math.max(0, partsTotal(parts)), parts };
}

/** Canonical key for a weapon or weapon proficiency: "Crossbows, light", "light-crossbow", "crossbow-light" all match. */
export const weaponKey = (s: string): string =>
  s.toLowerCase().split(/[^a-z]+/).filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .sort().join('-');

/** DC of the CON save to keep concentrating after damage: 10 or half the damage, whichever is higher (2024: max 30). */
export function concentrationDC(edition: Edition, damage: number): number {
  const dc = Math.max(10, Math.floor(Math.max(0, damage) / 2));
  return edition === '2024' ? Math.min(30, dc) : dc;
}

/** What the save to keep concentrating says. No natural 1 or 20 here: only the total counts. */
export const concentrationSave = (keep: { spell: string; dc: number }, total: number): { good: boolean; text: string } =>
  (total >= keep.dc ? { good: true, text: `DC ${keep.dc}: you keep ${keep.spell}.` } : { good: false, text: `DC ${keep.dc}: you lose ${keep.spell}.` });
