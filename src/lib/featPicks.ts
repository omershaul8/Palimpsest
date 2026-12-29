// What feats and species traits from Library books ask for: scores to raise, skills, tools, languages, options,
// expertise and spells from a list. The creator, Level up and Lessons of the First Ones all ask through this. Pure logic, no React.
import { idRules, listRules, spellIds, spellIs } from './editions';
import { newId } from './character';
import { applyFx, featureFields, grantSave, grantSkill, type Grant } from './effects';
import { syncItemAttack } from './items';
import { knownMetamagic } from './metamagic';
import { checkNeeds, meetsNeeds } from './prereq';
import { ABILITIES, proficiencyBonus, SKILLS, totalLevel, weaponKey } from './rules';
import { SRD, type AskedPicks, type ClassChoice, type FeatRaise, type FeatureFx, type OptionNamed, type SpellPick, type SrdSpell } from './srd';
import { srdSpell } from './spells';
import { masteryKinds } from './weaponKinds';
import type { Ability, Character, Feature } from './types';

/** A feat, or anything else that asks the same way. */
export interface Asking extends FeatRaise { name: string; picks?: AskedPicks; fx?: FeatureFx; needs?: string[];
  /** Something else already says what its spells are cast with. */
  knownAbility?: boolean }
export interface FeatAnswers {
  raise: Ability[];
  choices: Record<string, string[]>;
  expertise: string[];
  spells: Record<string, string[]>;
  /** Casts the feat's spells. */
  ability: Ability | null;
  /** Scores raised by options picked in it, by option name. */
  raises?: Record<string, Ability[]>;
  /** Requirements the app can't check that the player says are met. */
  confirmed?: string[];
}
export const noAnswers = (): FeatAnswers => ({ raise: [], choices: {}, expertise: [], spells: {}, ability: null });

/** Skills, spells and training ("tool:Drum", "language:Elvish") other picks already take, so nothing is picked twice. */
export interface Taken { skills: string[]; spells: string[]; expertise?: string[]; training?: string[] }
const NONE: Taken = { skills: [], spells: [] };

const MENTAL: Ability[] = ['int', 'wis', 'cha'];
/** What the feat's spells can be cast with. */
export const castOptions = (f: Asking): Ability[] => (Array.isArray(f.picks?.castWith) ? f.picks!.castWith : MENTAL);
/** How many spells to pick. */
export const spellCount = (c: Character, p: SpellPick): number => (p.perProf ? Math.floor(proficiencyBonus(totalLevel(c)) / (p.perProf === 'half' ? 2 : 1)) - (p.perProf === 'less' ? 1 : 0) : p.count);

// ---------- scores ----------

/** Scores that can still go up. Without a sheet (the creator, before scores are set) all of them. */
export const raiseOptions = (f: FeatRaise, scores?: Record<Ability, number>): Ability[] =>
  (f.increase ?? []).filter((a) => !scores || scores[a] < (f.maxScore ?? 20));
/** Scores the feat names that are at its maximum already, and why they can't be picked. */
export const raiseFull = (f: FeatRaise, scores?: Record<Ability, number>): Ability[] => (f.increase ?? []).filter((a) => !raiseOptions(f, scores).includes(a));
export function fullNote(f: FeatRaise, scores: Record<Ability, number>): string {
  const full = inOrder(raiseFull(f, scores));
  const max = f.maxScore ?? 20;
  if (!full.length) return '';
  const over = full.some((a) => scores[a] > max);
  const names = full.map((a) => a.toUpperCase() + (over ? ` (${scores[a]})` : ''));
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return over ? `${list} can’t go up: this feat stops at ${max}.` : `${list} ${names.length > 1 ? 'are' : 'is'} already ${max}, the highest this feat allows.`;
}
/** In the sheet's order, STR to CHA. */
export const inOrder = (list: Ability[]): Ability[] => ABILITIES.map((a) => a.id).filter((a) => list.includes(a));
export const raiseCount = (f: FeatRaise, scores?: Record<Ability, number>): number => Math.min(f.raiseCount ?? 1, raiseOptions(f, scores).length);
/** The scores a feat raises: all of them when there is nothing to choose. */
export function raised(f: FeatRaise, a: FeatAnswers | null | undefined, scores?: Record<Ability, number>): Ability[] {
  const options = raiseOptions(f, scores);
  return options.length <= (f.raiseCount ?? 1) ? options : [...new Set(a?.raise ?? [])].filter((x) => options.includes(x)).slice(0, f.raiseCount ?? 1);
}
const lift = (scores: Record<Ability, number>, f: FeatRaise, up: Ability[]): Record<Ability, number> => {
  const out = { ...scores };
  for (const x of up) out[x] = Math.max(out[x], Math.min(f.maxScore ?? 20, out[x] + (f.raiseBy ?? 1)));
  return out;
};
/** A feat picked inside the feat that raises scores too: its raise, the scores before it, and what goes up. */
export interface InnerRaise { name: string; raise: FeatRaise; scores?: Record<Ability, number>; picked: Ability[] }
export function innerRaises(f: Asking, a: FeatAnswers | null | undefined, scores?: Record<Ability, number>): InnerRaise[] {
  let now = scores && lift(scores, f, raised(f, a, scores));
  return openOptions(f, a).filter((o) => o.raise?.increase?.length).map((o) => {
    const x = { name: o.name, raise: o.raise!, scores: now, picked: raised(o.raise!, { ...noAnswers(), raise: a?.raises?.[o.name] ?? [] }, now) };
    if (now) now = lift(now, x.raise, x.picked);
    return x;
  });
}
/** Scores after everything the feat raises, also through feats picked inside it. */
export function raiseScores(scores: Record<Ability, number>, f: Asking, a: FeatAnswers | null | undefined): Record<Ability, number> {
  let out = lift(scores, f, raised(f, a, scores));
  for (const x of innerRaises(f, a, scores)) out = lift(out, x.raise, x.picked);
  return out;
}
/** Points added per score, without a cap (the creator, before scores are set). */
export function raisePoints(f: Asking, a: FeatAnswers | null | undefined): [Ability, number][] {
  return [{ raise: f as FeatRaise, picked: raised(f, a) }, ...innerRaises(f, a)].flatMap(({ raise, picked }) => picked.map((x): [Ability, number] => [x, raise.raiseBy ?? 1]));
}

// ---------- options ----------

const chosen = (ch: ClassChoice, a: FeatAnswers | null | undefined): OptionNamed[] => (ch.kind === 'option' ? (ch.options ?? []).filter((o) => a?.choices[ch.id]?.includes(o.name)) : []);
/** Everything asked for right now: the feat's own picks, plus those of the options picked in it. */
export function openPicks(f: Asking | undefined | null, a: FeatAnswers | null | undefined): AskedPicks {
  const out: AskedPicks = { choices: [], expertise: 0, spells: [] };
  const add = (p: AskedPicks | undefined) => {
    if (!p) return;
    out.expertise += p.expertise;
    if (p.castWith && !out.castWith) out.castWith = p.castWith;
    out.spells.push(...p.spells.filter((s) => !out.spells.some((x) => x.key === s.key)));
    for (const ch of p.choices) {
      if (out.choices.some((x) => x.id === ch.id)) continue;
      out.choices.push(ch);
      for (const o of chosen(ch, a)) add(o.picks);
    }
  };
  add(f?.picks);
  return out;
}
/** The options picked, also those inside other options. */
const openOptions = (f: Asking | undefined | null, a: FeatAnswers | null | undefined): OptionNamed[] => openPicks(f, a).choices.flatMap((ch) => chosen(ch, a));

/** Options for a choice, without those the character already has. */
export function choiceOptions(c: Character, ch: ClassChoice): string[] {
  if (ch.kind === 'skill') return (ch.options ?? []).filter((o) => (ch.expert ? c.skills[o.skill!] !== 2 : ch.better ? c.skills[o.skill!] !== 2 : !c.skills[o.skill!])).map((o) => o.name);
  if (ch.kind === 'save') return (ch.options ?? []).filter((o) => !c.saveProfs.includes(o.name.slice(0, 3).toLowerCase() as Ability)).map((o) => o.name);
  if (ch.kind === 'mastery') {
    const known = c.masteries.split(',').map((m) => weaponKey(m.replace(/\(.*\)/, ''))).filter(Boolean);
    const from = ch.options?.map((o) => weaponKey(o.name));
    return masteryKinds(SRD[c.edition]).filter((w) => !known.includes(weaponKey(w.name)) && (!from?.length || from.includes(weaponKey(w.name)))).map((w) => w.name);
  }
  if (ch.kind === 'weapon') {
    const have = new Set(Object.keys(c.profSources ?? {}).filter((k) => k.startsWith('weapon:')).map((k) => weaponKey(k.slice(7))));
    const srd = SRD[c.edition], from = ch.options?.map((o) => o.name) ?? [];
    return from.filter((n) => { const w = srd.weapons.find((x) => x.name === n); return !have.has(weaponKey(n)) && !(w && have.has(w.category === 'Simple' ? 'simple-weapon' : 'martial-weapon')); });
  }
  if (ch.kind === 'training') return (ch.options ?? []).filter((o) => (o.skill ? !c.skills[o.skill] : !c.profSources?.[`tool:${o.name}`])).map((o) => o.name);
  if (ch.kind === 'language' || ch.kind === 'tool') return (ch.options ?? []).map((o) => o.name).filter((n) => !c.profSources?.[`${ch.kind}:${n}`]);
  const known = ch.id === 'metamagic' ? knownMetamagic(c).map((o) => o.name) : [];
  return (ch.options ?? []).map((o) => o.name).filter((n) => !known.includes(n) && !c.features.some((f) => f.name === `${ch.label}: ${n}`) && meetsNeeds(c, ch.options!.find((o) => o.name === n)?.needs));
}

const skillOf = (ch: ClassChoice, name: string) => ch.options?.find((o) => o.name === name)?.skill ?? '';
/** Skills picked in these answers, except in one choice. */
export const askedSkills = (f: Asking | undefined | null, a: FeatAnswers | null | undefined, except = ''): string[] =>
  openPicks(f, a).choices.filter((ch) => (ch.kind === 'skill' || ch.kind === 'training') && ch.id !== except).flatMap((ch) => (a?.choices[ch.id] ?? []).map((n) => skillOf(ch, n)).filter(Boolean));
/** Tools and languages picked in these answers, as proficiency keys. */
export const askedTraining = (f: Asking | undefined | null, a: FeatAnswers | null | undefined, except = ''): string[] =>
  openPicks(f, a).choices.filter((ch) => ['tool', 'language', 'training'].includes(ch.kind) && ch.id !== except)
    .flatMap((ch) => (a?.choices[ch.id] ?? []).filter((n) => !skillOf(ch, n)).map((n) => `${ch.kind === 'language' ? 'language' : 'tool'}:${n}`));
export const askedSpells = (a: FeatAnswers | null | undefined): string[] => Object.values(a?.spells ?? {}).flat();

/** What a feat's choice offers: not what the sheet, the other picks or the feat's own other picks already give. */
export function askedOptions(c: Character, f: Asking, a: FeatAnswers, ch: ClassChoice, taken: Taken = NONE): string[] {
  const list = choiceOptions(c, ch);
  if (ch.kind === 'option' || ch.kind === 'text' || ch.kind === 'save' || ch.kind === 'weapon' || ch.kind === 'mastery') return list;
  const grants = [f.fx, ...openOptions(f, a).map((o) => o.fx)].map((fx) => fx?.grants);
  const skills = [...taken.skills, ...askedSkills(f, a, ch.id), ...grants.flatMap((g) => g?.skills ?? [])];
  const training = [...(taken.training ?? []), ...askedTraining(f, a, ch.id), ...grants.flatMap((g) => [...(g?.tools ?? []).map((t) => `tool:${t}`), ...(g?.languages ?? []).map((l) => `language:${l}`)])];
  // Expertise in a known skill can also go to one these picks give.
  if (ch.expert) return (ch.options ?? []).filter((o) => { const s = o.skill!; return c.skills[s] !== 2 && (c.skills[s] === 1 || skills.includes(s)) && !taken.expertise?.includes(s); }).map((o) => o.name);
  return list.filter((n) => { const s = skillOf(ch, n); return s ? !skills.includes(s) : !training.includes(`${ch.kind === 'language' ? 'language' : 'tool'}:${n}`); });
}
export function askedExpertise(c: Character, f: Asking, a: FeatAnswers, taken: Taken = NONE): string[] {
  const mine = [...taken.skills, ...askedSkills(f, a), ...[f.fx, ...openOptions(f, a).map((o) => o.fx)].flatMap((fx) => fx?.grants?.skills ?? [])];
  return SKILLS.map((s) => s.id).filter((s) => c.skills[s] !== 2 && (c.skills[s] === 1 || mine.includes(s)) && !taken.expertise?.includes(s));
}
/** Can this spell be picked here? */
export const fitsPick = (p: SpellPick, s: SrdSpell): boolean => (p.lists ? p.lists.some((l) => s.classes.includes(l)) : !p.list || s.classes.includes(p.list))
  && (p.cantrips ? s.level === 0 : s.level > 0 && (p.exact ? s.level === p.maxLevel : s.level <= (p.maxLevel ?? 1))) && (!p.schools || p.schools.includes(s.school.toLowerCase()))
  && (!p.ritual || s.ritual) && (!p.ids || p.ids.includes(s.id)) && (!p.attack || /spell attack/i.test(s.desc));
export function askedSpellOptions(c: Character, f: Asking, a: FeatAnswers, p: SpellPick, taken: Taken = NONE): string[] {
  const gone = new Set([...taken.spells, ...Object.entries(a.spells).filter(([k]) => k !== p.key).flatMap(([, v]) => v), ...[f.fx, ...openOptions(f, a).map((o) => o.fx)].flatMap((fx) => fx?.spells ?? []).map((s) => s.id), ...spellIds(c)]);
  return listRules(c).spells.filter((s) => !gone.has(s.id) && fitsPick(p, s))
    .sort((x, y) => x.level - y.level || x.name.localeCompare(y.name)).map((s) => s.id);
}

/** Does the feat give spells whose casting ability is still open? A feat that raises one mental score casts with that one. */
export const givesSpells = (f: Asking, a?: FeatAnswers | null): boolean => !!(openPicks(f, a).spells.length || f.fx?.spells?.length || openOptions(f, a).some((o) => o.fx?.spells?.length));
const castsWithRaised = (f: Asking) => !!f.increase?.length && (f.raiseCount ?? 1) === 1 && (f.picks?.castWith === 'raised' || (!f.picks?.castWith && f.increase.every((x) => MENTAL.includes(x))));
export const asksAbility = (f: Asking, a?: FeatAnswers | null): boolean => givesSpells(f, a) && !f.knownAbility && !castsWithRaised(f) && castOptions(f).length > 1;
export const castAbility = (f: Asking, a: FeatAnswers | null | undefined, scores?: Record<Ability, number>): Ability | null =>
  (!givesSpells(f, a) ? null : !castsWithRaised(f) && castOptions(f).length === 1 ? castOptions(f)[0] : castsWithRaised(f) ? raised(f, a, scores)[0] ?? a?.ability ?? null : a?.ability ?? null);

/** Requirements of the options picked in it that only the player can confirm. */
export const innerAsks = (c: Character, f: Asking, a: FeatAnswers | null | undefined): string[] => [...new Set(openOptions(f, a).flatMap((o) => checkNeeds(c, o.needs).ask))];
/** The same for the feat itself. */
export const ownAsks = (c: Character, f: Asking): string[] => checkNeeds(c, f.needs).ask;
const unconfirmed = (name: string, asks: string[], a: FeatAnswers | null | undefined): string[] =>
  asks.filter((t) => !a?.confirmed?.includes(t)).map((t) => `${name}: tick that your character meets “${t}”.`);

/** Does it ask for anything at all, scores and requirements included? */
export const asksAnything = (f: Asking | undefined | null): f is Asking => !!f && (!!f.increase?.length || !!f.needs?.length || hasPicks(f));
/** Does it ask for anything besides scores? */
export const hasPicks = (f: Asking | undefined | null): f is Asking => !!f && (!!f.picks?.choices.length || !!f.picks?.expertise || givesSpells(f));

// ---------- validation ----------

const some = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
export function raiseIssues(c: Character, f: Asking, a: FeatAnswers | null | undefined, scores?: Record<Ability, number>): string[] {
  const need = raiseCount(f, scores);
  const up = raised(f, a, scores);
  // Resilient: a save the character already has would be wasted.
  const wasted = f.fx?.saveRaised && scores && up.some((x) => c.saveProfs.includes(x)) && raiseOptions(f, scores).some((x) => !c.saveProfs.includes(x));
  return [...unconfirmed(f.name, ownAsks(c, f), a), ...(wasted ? [`${f.name}: pick a score whose saving throw you aren’t proficient in.`] : []), ...(raised(f, a, scores).length < need ? [need === 1 ? 'Pick the score the feat raises.' : `Pick ${need} scores the feat raises.`] : [])];
}

/** What is still open besides the scores. */
export function askIssues(c: Character, f: Asking, answers: FeatAnswers | null | undefined, taken: Taken = NONE, scores?: Record<Ability, number>): string[] {
  const a = answers ?? noAnswers();
  const out: string[] = unconfirmed(f.name, innerAsks(c, f, a), a);
  for (const x of innerRaises(f, a, scores)) {
    const need = raiseCount(x.raise, x.scores);
    if (x.picked.length < need) out.push(`${x.name}: pick ${some(need, 'score')} to raise.`);
  }
  const open = openPicks(f, a);
  for (const ch of open.choices) {
    const got = (a.choices[ch.id] ?? []).filter((x) => x.trim());
    if (ch.kind === 'text') { if (got.length < ch.count) out.push(`${ch.label}: fill in ${ch.count}.`); continue; }
    const options = askedOptions(c, f, a, ch, taken);
    const need = Math.min(ch.count, options.length);
    if (got.filter((x) => options.includes(x)).length < need) out.push(`${ch.label}: pick ${need}.`);
  }
  const experts = askedExpertise(c, f, a, taken);
  const ex = Math.min(open.expertise, experts.length);
  if (a.expertise.filter((s) => experts.includes(s)).length < ex) out.push(`${f.name}: pick ${some(ex, 'skill')} for Expertise.`);
  for (const p of open.spells) {
    const options = askedSpellOptions(c, f, a, p, taken);
    const need = Math.min(spellCount(c, p), options.length);
    if ((a.spells[p.key] ?? []).filter((x) => options.includes(x)).length < need) out.push(`${p.label}: pick ${need}.`);
  }
  if (asksAbility(f, a) && !a.ability) out.push(`${f.name}: pick the spellcasting ability.`);
  return out;
}

/** Drop picks that no longer fit. */
export function cleanAnswers(c: Character, f: Asking | undefined | null, a: FeatAnswers | null | undefined, taken: Taken = NONE, scores?: Record<Ability, number>): FeatAnswers {
  if (!f || !a) return noAnswers();
  const out: FeatAnswers = { ...noAnswers(), raise: raised(f, a, scores), choices: { ...a.choices }, spells: { ...a.spells } };
  // Outer picks first: dropping an option also drops what was picked inside it.
  const seen = new Set<string>();
  for (let ch: ClassChoice | undefined; (ch = openPicks(f, out).choices.find((x) => !seen.has(x.id))); ) {
    seen.add(ch.id);
    const options = ch.kind === 'text' ? null : askedOptions(c, f, out, ch, taken);
    out.choices[ch.id] = (a.choices[ch.id] ?? []).filter((x) => !options || options.includes(x)).slice(0, ch.count);
  }
  const open = openPicks(f, out);
  out.choices = Object.fromEntries(open.choices.map((ch) => [ch.id, out.choices[ch.id]]));
  out.spells = Object.fromEntries(open.spells.map((p) => [p.key, a.spells[p.key] ?? []]));
  for (const p of open.spells) { const options = askedSpellOptions(c, f, out, p, taken); out.spells[p.key] = out.spells[p.key].filter((x) => options.includes(x)).slice(0, spellCount(c, p)); }
  const experts = askedExpertise(c, f, out, taken);
  out.expertise = a.expertise.filter((s) => experts.includes(s)).slice(0, open.expertise);
  out.ability = asksAbility(f, out) && a.ability && castOptions(f).includes(a.ability) ? a.ability : null;
  const inner = innerRaises(f, { ...out, raises: a.raises }, scores);
  if (inner.length) out.raises = Object.fromEntries(inner.map((x) => [x.name, x.picked]));
  if (a.confirmed?.length) out.confirmed = a.confirmed;
  return out;
}

// ---------- applying ----------

/** Skills, languages and proficiencies an option gives, with where they come from. */
export function grantChoice(n: Character, ch: ClassChoice, picked: string[], grant: Grant, source = ch.label): void {
  if (ch.kind === 'mastery') {
    const names = picked.flatMap((name) => { const w = masteryKinds(SRD[n.edition]).find((x) => x.name === name); return w ? [`${w.name} (${w.mastery})`] : []; });
    n.masteries = [n.masteries, ...names].filter(Boolean).join(', ');
    for (const it of n.items) if (it.weapon) n.attacks = syncItemAttack(n, it.id).attacks;
    return;
  }
  for (const o of (ch.options ?? []).filter((x) => picked.includes(x.name))) {
    if (ch.kind === 'save') grantSave(n, o.name.slice(0, 3).toLowerCase() as Ability, source, grant);
    else if (ch.kind === 'weapon') grant(`weapon:${o.name}`, source);
    else if ((ch.kind === 'skill' || ch.kind === 'training') && o.skill) {
      if (ch.expert) { grant(`expertise:${o.skill}`, source); n.skills[o.skill] = 2; } else grantSkill(n, o.skill, source, grant, ch.better);
    }
    else if (ch.kind === 'language' || ch.kind === 'tool' || ch.kind === 'training') grant(`${ch.kind === 'language' ? 'language' : 'tool'}:${o.name}`, source);
    for (const p of o.profs ?? []) grant(/armor/i.test(p) ? `armor:${p}` : `weapon:${p}`, source === ch.label ? `${ch.label}: ${o.name}` : source);
  }
}

/** Effects of the options picked in the feat, for hit points. */
export const pickedOptionFx = (f: Asking | undefined | null, a: FeatAnswers | null | undefined): (FeatureFx | undefined)[] =>
  openOptions(f, a).map((o) => o.fx);

/**
 * Put the picks on the sheet; changes `n`. `feature` is the feat's own feature, already on the sheet: its options go
 * next to it, and it remembers the ability its spells use. `tag` names the feat in the proficiency sources. Scores
 * and hit points are left to the caller.
 */
export function applyAnswers(n: Character, f: Asking, a: FeatAnswers, feature: Feature | null, grant: Grant, tag: string, ability: Ability | null = castAbility(f, a), scores?: Record<Ability, number>): void {
  if (f.fx?.saveRaised) for (const x of raised(f, a, scores)) grantSave(n, x, tag, grant);
  if (feature) {
    feature.asked = true;
    // Picked spells that can be cast without a slot.
    const free = openPicks(f, a).spells.filter((p) => p.free).flatMap((p) => (a.spells[p.key] ?? []).map((id) => ({ level: 1, id, free: p.free, ...(p.usesOf ? { usesOf: p.usesOf } : {}), ...(p.castLevel ? { castLevel: p.castLevel } : {}) })));
    if (free.length) { feature.spells = [...(feature.spells ?? []), ...free]; if (ability) feature.spellAbility = ability; }
  }
  for (const ch of openPicks(f, a).choices) {
    const picked = (a.choices[ch.id] ?? []).filter((x) => x.trim());
    if (ch.kind !== 'option' && ch.kind !== 'text') { grantChoice(n, ch, picked, grant, tag); continue; }
    for (const name of picked) {
      const o = ch.kind === 'option' ? ch.options?.find((x) => x.name === name) : { name: name.trim(), desc: '', fx: undefined };
      if (!o) continue;
      applyFx(n, o.fx, tag, grant);
      n.features.push({ id: newId(), name: `${ch.label}: ${o.name}`, source: feature?.source ?? f.name, description: o.desc, usesMax: 0, usesUsed: 0, recharge: 'long', ...featureFields(o.fx), ...(o.fx?.spells?.length && ability ? { spellAbility: ability } : {}), ...(feature ? { from: feature.id } : {}) });
    }
  }
  for (const s of a.expertise) { grant(`expertise:${s}`, tag); n.skills[s] = 2; }
  for (const id of askedSpells(a)) {
    const s = idRules(n).spells.find((x) => x.id === id);
    if (s && !n.spells.some((x) => spellIs(x, id))) n.spells.push({ ...srdSpell(s), id: newId(), prepared: true, source: f.name, ...(ability ? { ability } : {}) });
  }
  if (feature && ability && f.fx?.spells?.length) feature.spellAbility = ability;
}

/** A picked option as something that asks: null when it asks for nothing. `ability`: its spells use the class's ability. */
export function optionAsk(o: OptionNamed, ability?: Ability | null): Asking | null {
  const ask: Asking = { name: o.name, ...o.raise, ...(o.picks ? { picks: o.picks } : {}), ...(o.needs ? { needs: o.needs } : {}), ...(ability ? { knownAbility: true } : {}) };
  return o.picks || o.raise || o.needs?.length ? ask : null;
}

export const abilityLabel = (a: Ability): string => ABILITIES.find((x) => x.id === a)?.name ?? a;
