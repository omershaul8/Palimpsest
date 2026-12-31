// The Abilities page of a created character, changed by hand: scores, saving throws, skills and other proficiencies.
// The sheet remembers what the rules gave, so every change can be put back, also after a level up. Pure logic, no React.
import { both, settle } from './addFeat';
import { fitHp, grantedSources, maxHp, weaponKey } from './rules';
import { skilledPicks, SRD } from './srd';
import { isMagicWeapon } from './weaponKinds';
import type { Ability, Character, ProfLevel } from './types';

/** The source a proficiency gets that the player added: "Proficient from your own change." */
export const BY_HAND = 'your own change';
export const MIN_SCORE = 1;
export const MAX_SCORE = 30;
export type Training = 'armor' | 'weapon' | 'tool' | 'language';

type Hand = NonNullable<Character['byHand']>;
const clean = (n: Character): Character => {
  const h = n.byHand;
  if (!h) return n;
  for (const k of Object.keys(h) as (keyof Hand)[]) if (k === 'hp' ? !h.hp : !Object.keys(h[k] ?? {}).length) delete h[k];
  if (!Object.keys(h).length) delete n.byHand;
  return n;
};

/** Run a change on the sheet and on the one kept for Undo level up, with hit points, attacks and uses following. */
const change = (c: Character, fn: (n: Character) => void): Character => both(c, (was) => {
  const n = structuredClone(was);
  fn(n);
  clean(n);
  const out = settle(n, was);
  // Current hit points move with the maximum both ways, so trying a score out and going back changes nothing.
  const moved = was.hp.current + maxHp(out) - maxHp(was);
  const current = was.hp.current <= 0 ? was.hp.current : Math.min(maxHp(out), Math.max(1, moved));
  return { ...out, hp: { ...out.hp, current } };
});

// ---------- scores ----------

/** What the rules make of a score, without the player's change. */
export const ruleScore = (c: Character, a: Ability): number => c.abilities[a] - (c.byHand?.scores?.[a] ?? 0);
export function setScore(c: Character, a: Ability, value: number): Character {
  const by = Math.min(MAX_SCORE, Math.max(MIN_SCORE, Math.round(value))) - c.abilities[a];
  if (!by) return c;
  return change(c, (n) => {
    const moved = (n.byHand?.scores?.[a] ?? 0) + by;
    n.abilities[a] += by;
    const scores = ((n.byHand ??= {}).scores ??= {});
    if (moved) scores[a] = moved; else delete scores[a];
  });
}

// ---------- highest HP ----------

/** What the rules make of the highest HP, without the player's change. */
export const ruleMaxHp = (c: Character): number => maxHp(c) - (c.byHand?.hp ?? 0);
/** Set the highest HP. Current HP stays, unless it is more than that now. Only how far it moved is kept, so levels, CON and items still count on top. */
export function setMaxHp(c: Character, value: number): Character {
  const max = Math.max(1, Math.round(value));
  if (!c.locked) return fitHp({ ...c, hp: { ...c.hp, max } });
  const by = max - maxHp(c);
  if (!by) return c;
  return fitHp(both(c, (was) => {
    const n = structuredClone(was);
    n.hp.max += by;
    (n.byHand ??= {}).hp = (n.byHand.hp ?? 0) + by;
    return clean(n);
  }));
}

// ---------- sources ----------

/** Give a proficiency its own sources back and forget the player's change to it. */
function restore(n: Character, key: string): string[] {
  const sources = (n.profSources ??= {});
  const all = [...new Set([...(n.byHand?.gone?.[key] ?? []), ...(sources[key] ?? []).filter((s) => s !== BY_HAND)])];
  if (all.length) sources[key] = all; else delete sources[key];
  if (n.byHand?.gone) delete n.byHand.gone[key];
  return all;
}
/** Make the sources say that the player has it, or hasn't. */
function put(n: Character, key: string, on: boolean): void {
  const sources = (n.profSources ??= {});
  if (on && !sources[key]) sources[key] = [BY_HAND];
  if (!on && sources[key]) { ((n.byHand ??= {}).gone ??= {})[key] = sources[key]; delete sources[key]; }
}
const without = (c: Character, key: string) => (grantedSources(c)[key] ?? []).some((s) => s !== BY_HAND);

// ---------- saving throws and skills ----------

export const ruleSave = (c: Character, a: Ability): boolean => (c.byHand?.saves?.[a] !== undefined ? without(c, `save:${a}`) || c.byHand.saves[a]! : c.saveProfs.includes(a));
/** A level up can give what the player had already added; then it isn't a change any more. */
export const saveChanged = (c: Character, a: Ability): boolean => ruleSave(c, a) !== c.saveProfs.includes(a);
export function setSave(c: Character, a: Ability, on: boolean): Character {
  return change(c, (n) => {
    const key = `save:${a}`;
    const rule = ruleSave(n, a);
    const sourced = restore(n, key).length > 0;
    const saves = ((n.byHand ??= {}).saves ??= {});
    delete saves[a];
    n.saveProfs = n.saveProfs.filter((x) => x !== a);
    if (on) n.saveProfs.push(a);
    if (on === rule) return;
    saves[a] = rule && !sourced;
    put(n, key, on);
  });
}

export function ruleSkill(c: Character, s: string): ProfLevel {
  const was = c.byHand?.skills?.[s];
  if (was === undefined) return c.skills[s] ?? 0;
  return Math.max(was, without(c, `expertise:${s}`) ? 2 : without(c, `skill:${s}`) ? 1 : 0) as ProfLevel;
}
export const skillChanged = (c: Character, s: string): boolean => ruleSkill(c, s) !== (c.skills[s] ?? 0);
export function setSkill(c: Character, s: string, level: ProfLevel): Character {
  return change(c, (n) => {
    const rule = ruleSkill(n, s);
    const sourced = restore(n, `expertise:${s}`).length ? 2 : 0;
    const known = Math.max(sourced, restore(n, `skill:${s}`).length ? 1 : 0);
    const skills = ((n.byHand ??= {}).skills ??= {});
    delete skills[s];
    if (level) n.skills[s] = level; else delete n.skills[s];
    if (level === rule) return;
    skills[s] = known === rule ? 0 : rule;
    put(n, `skill:${s}`, level > 0);
    put(n, `expertise:${s}`, level > 1);
  });
}

// ---------- armor, weapons, tools and languages ----------

const isTraining = (key: string) => /^(armor|weapon|tool|language):/.test(key);
export const trainingAdded = (c: Character, key: string): boolean => c.profSources?.[key]?.every((s) => s === BY_HAND) ?? false;
/** Taken off by hand; they stay on the page while editing, crossed out. */
export const trainingGone = (c: Character, kind: Training): string[] => Object.keys(c.byHand?.gone ?? {}).filter((k) => k.startsWith(`${kind}:`) && !c.profSources?.[k]);
export function setTraining(c: Character, kind: Training, name: string, on: boolean): Character {
  const typed = name.trim();
  const same = Object.keys(grantedSources(c)).find((k) => k.toLowerCase() === `${kind}:${typed}`.toLowerCase());
  const key = same ?? `${kind}:${typed}`;
  if (!typed || on === !!c.profSources?.[key]) return c;
  return change(c, (n) => {
    restore(n, key);
    put(n, key, on);
    // Expertise with a tool goes and comes back with it.
    if (kind !== 'tool') return;
    const expert = `expertise:${key.slice(5)}`;
    restore(n, expert);
    if (!on) put(n, expert, false);
  });
}

/** What can still be added to a kind, by name; anything else can be typed. Weapons the kinds already cover are left out. */
export function trainingOptions(c: Character, kind: Training): string[] {
  const have = Object.keys(c.profSources ?? {}).filter((k) => k.startsWith(`${kind}:`)).map((k) => k.slice(kind.length + 1));
  const srd = SRD[c.edition];
  if (kind === 'armor') return have.includes('All armor') ? (have.includes('Shields') ? [] : ['Shields']) : ['Light Armor', 'Medium Armor', 'Heavy Armor', 'Shields'].filter((x) => !have.includes(x));
  if (kind === 'weapon') {
    const keys = new Set(have.map(weaponKey));
    const kinds = ['Simple Weapons', 'Martial Weapons'].filter((x) => !have.includes(x));
    const single = srd.weapons.filter((w) => !isMagicWeapon(w) && !keys.has(weaponKey(w.name)) && kinds.includes(`${w.category} Weapons`)).map((w) => w.name);
    return [...kinds, ...[...new Set(single)].sort((a, b) => a.localeCompare(b))];
  }
  const names = kind === 'language' ? srd.languages : (skilledPicks(c.edition).choices[0].options ?? []).filter((o) => !o.skill).map((o) => o.name);
  return names.filter((x) => !have.includes(x));
}

// ---------- all of it ----------

/** How many things on the page the player changed. */
export function changedCount(c: Character): number {
  const h = c.byHand ?? {};
  return Object.keys(h.scores ?? {}).length + Object.keys(h.saves ?? {}).filter((a) => saveChanged(c, a as Ability)).length + Object.keys(h.skills ?? {}).filter((s) => skillChanged(c, s)).length
    + Object.keys(h.gone ?? {}).filter(isTraining).length + Object.keys(c.profSources ?? {}).filter((k) => isTraining(k) && trainingAdded(c, k)).length;
}
/** Everything back to what the rules gave. */
export function putAllBack(c: Character): Character {
  let n = c;
  for (const a of Object.keys(c.byHand?.scores ?? {}) as Ability[]) n = setScore(n, a, ruleScore(n, a));
  for (const a of Object.keys(c.byHand?.saves ?? {}) as Ability[]) n = setSave(n, a, ruleSave(n, a));
  for (const s of Object.keys(c.byHand?.skills ?? {})) n = setSkill(n, s, ruleSkill(n, s));
  for (const k of Object.keys(c.byHand?.gone ?? {}).filter(isTraining)) n = setTraining(n, k.slice(0, k.indexOf(':')) as Training, k.slice(k.indexOf(':') + 1), true);
  for (const k of Object.keys(n.profSources ?? {}).filter((x) => isTraining(x) && trainingAdded(n, x))) n = setTraining(n, k.slice(0, k.indexOf(':')) as Training, k.slice(k.indexOf(':') + 1), false);
  return n;
}
