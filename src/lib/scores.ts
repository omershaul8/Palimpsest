// Where an ability score comes from: the base value and everything added to it, for the "Where it comes from" window.
// Feats keep their own raises (Feature.raised) and changes by hand theirs (byHand.scores); the rest is in Character.scoreFrom. Pure logic, no React.
import { both } from './addFeat';
import { BY_HAND } from './byHand';
import { classRules } from './editions';
import { ABILITIES, abilityMod, abilityScore, holds, modifierSources, itemBonusParts, profBonus, scaled, scoreSteps, SKILLS, spellAttack, spellSaveDC } from './rules';
import { spellSources } from './onYou';
import { diceWord } from './situations';
import { SRD } from './srd';
import type { Ability, Character, ItemModifier, ScoreRaise } from './types';

type Scores = Record<Ability, number>;
type Some = Partial<Scores>;
const IDS = ABILITIES.map((a) => a.id);
const total = (by: Some): number => IDS.reduce((n, a) => n + (by[a] ?? 0), 0);
const minus = (x: Some, y: Some): Scores => Object.fromEntries(IDS.map((a) => [a, (x[a] ?? 0) - (y[a] ?? 0)])) as Scores;
const sum = (list: Some[]): Scores => list.reduce<Scores>((out, by) => Object.fromEntries(IDS.map((a) => [a, out[a] + (by[a] ?? 0)])) as Scores, minus({}, {}));
const trim = (by: Some): Some => Object.fromEntries(Object.entries(by).filter(([, n]) => n));

/** What the feats on the sheet raised. */
const featRaises = (c: Character): ScoreRaise[] => c.features.filter((f) => f.raised && total(f.raised)).map((f) => ({ kind: 'feat', from: f.name, by: f.raised! }));

/** Everything known to have been added to the base scores, in the order it came. */
export function raises(c: Character): ScoreRaise[] {
  const log = c.scoreFrom?.raises ?? [];
  const start = log.some((r) => r.kind === 'start' && !r.guess) ? [] : raceStart(c);
  const hand = trim(c.byHand?.scores ?? {});
  return [...start, ...log, ...featRaises(c), ...(Object.keys(hand).length ? [{ kind: 'hand' as const, from: 'By hand', by: hand }] : [])];
}

/** Scores went up, other than by a feat that remembers it itself: write down by what. `was` is the sheet before. */
export function noteRaise(n: Character, was: Character, kind: ScoreRaise['kind'], from: string): Character {
  const own = (c: Character) => minus(minus(c.abilities, sum(featRaises(c).map((r) => r.by))), c.byHand?.scores ?? {});
  const by = trim(minus(own(n), own(was)));
  return Object.keys(by).length ? { ...n, scoreFrom: { ...n.scoreFrom, raises: [...(n.scoreFrom?.raises ?? []), { kind, from, by }] } } : n;
}

/** The creator's log: what each part added, with nothing going over 20. */
export function startLog(base: Scores, parts: { kind: ScoreRaise['kind']; from: string; by: Some }[]): NonNullable<Character['scoreFrom']> {
  const now = { ...base };
  const out: ScoreRaise[] = [];
  for (const p of parts) {
    const by: Some = {};
    for (const a of IDS) { const next = Math.max(now[a], Math.min(20, now[a] + (p.by[a] ?? 0))); if (next > now[a]) by[a] = next - now[a]; now[a] = next; }
    if (Object.keys(by).length) out.push({ kind: p.kind, from: p.from, by });
  }
  return { base, raises: out };
}

// ---------- characters from before the app kept the base ----------

/** 2014 races whose bonuses leave nothing to choose are known without asking. */
function raceStart(c: Character): ScoreRaise[] {
  if (c.edition !== '2014' || !c.speciesId) return [];
  const sp = SRD['2014'].species.find((s) => s.id === c.speciesId);
  const sub = sp?.subraces.find((s) => s.id === c.subraceId);
  if (!sp || (sp.subraces.length && !sub)) return [];
  return [{ from: sp.name, by: sp.bonuses }, ...(sub ? [{ from: sub.name, by: sub.bonuses }] : [])]
    .filter((r) => total(r.by)).map((r) => ({ kind: 'start', ...r }));
}

/** All ways the background (2024) or a race with a choice (2014) can have raised the scores. */
function startWays(c: Character): { from: string; ways: Some[] } | null {
  if (c.edition === '2024') {
    const bg = SRD['2024'].backgrounds.find((b) => b.name === c.background);
    if (!bg?.abilityOptions.length) return null;
    const o = bg.abilityOptions;
    return { from: bg.name, ways: [...o.flatMap((a) => o.filter((b) => b !== a).map((b): Some => ({ [a]: 2, [b]: 1 }))), Object.fromEntries(o.map((a) => [a, 1]))] };
  }
  const race = SRD['2014'].species.find((s) => s.id === c.speciesId);
  const six: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const pick = race?.bonusSplit ? { choose: 3, amount: 1, from: six } : race?.bonusChoice;
  if (!pick) return null;
  const sets = (from: Ability[], n: number): Ability[][] => (n ? from.flatMap((a, i) => sets(from.slice(i + 1), n - 1).map((r) => [a, ...r])) : [[]]);
  return { from: c.species, ways: [...(race?.bonusSplit ? six.flatMap((a) => six.filter((b) => b !== a).map((b): Some => ({ [a]: 2, [b]: 1 }))) : []), ...sets(pick.from, pick.choose).map((s) => Object.fromEntries(s.map((a) => [a, pick.amount])))] };
}

/** Points that levels gave and that nothing on the sheet accounts for yet; a feat taken at a level used that level up. */
function levelPoints(c: Character): number {
  const rows = c.classes.reduce((n, k) => {
    const cls = classRules(c).classes.find((x) => x.id === k.classId);
    return n + (cls?.levels.filter((l) => l.level <= k.level && (l.asi || l.epicBoon)).length ?? 0);
  }, 0);
  const feats = c.features.filter((f) => /\((feat|epic boon)\)$/.test(f.source)).length;
  const logged = (c.scoreFrom?.raises ?? []).filter((r) => r.kind === 'level').length;
  return Math.max(0, rows - feats - logged) * 2;
}

/** The highest base that fits: the score without everything that is known to have been added. */
export const highestBase = (c: Character): Scores => minus(c.abilities, sum(raises({ ...c, scoreFrom: c.scoreFrom && { ...c.scoreFrom, raises: keptRaises(c) } }).map((r) => r.by)));
/** What was logged while playing, without what an earlier filling in worked out. */
const keptRaises = (c: Character): ScoreRaise[] => (c.scoreFrom?.raises ?? []).filter((r) => !r.guess);

/** The player filled in the base scores. What is left between them and the scores goes to the background and the levels where only one way fits. */
export function setBase(c: Character, base: Scores): Character {
  return both(c, (was) => {
    const n: Character = { ...was, scoreFrom: { base, typed: true, raises: keptRaises(was) } };
    const left = minus(highestBase(n), base);
    if (!IDS.some((a) => left[a])) return n;
    const points = levelPoints(n), start = startWays(n);
    const guess: ScoreRaise[] = [];
    const fit = (start?.ways ?? [{}]).filter((w) => { const rest = minus(left, w); return IDS.every((a) => rest[a] >= 0) && total(rest) === points; });
    if (fit.length === 1) {
      if (start) guess.push({ kind: 'start', from: start.from, by: fit[0], guess: true });
      const rest = trim(minus(left, fit[0]));
      if (Object.keys(rest).length) guess.push({ kind: 'level', from: 'earlier levels', by: rest, guess: true });
    } else guess.push({ kind: 'other', from: 'Other', by: trim(left), guess: true });
    return { ...n, scoreFrom: { ...n.scoreFrom, raises: [...guess, ...n.scoreFrom!.raises!] } };
  });
}

// ---------- the table ----------

export interface ScoreColumn { title: string; by: Some; /** Where a column comes from more than one thing, or its title doesn't name it. */ parts: { source: string; text: string }[] }
export interface ScoreTable { base: Scores | null; columns: ScoreColumn[]; /** With items and features on. */ total: Scores }

const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
/** "+5 CON (sets it to 19)" */
const part = (r: Step) => ({ source: r.from, text: Object.entries(trim(r.by)).map(([a, n]) => `${signed(n!)} ${a.toUpperCase()}${r.to?.[a as Ability] ? ` (sets it to ${r.to[a as Ability]})` : ''}`).join(', ') });
type Step = Omit<ScoreRaise, 'kind'> & { kind: ScoreRaise['kind'] | 'item' | 'spell'; to?: Some };

/** What worn items, features (books) and spells on the character add on top, one entry for each. */
function wornRaises(c: Character): Step[] {
  const out: Step[] = [];
  for (const a of IDS) for (const s of scoreSteps(c, a)) {
    const kind = s.spell ? 'spell' : s.item ? 'item' : 'feat';
    let r = out.find((x) => x.kind === kind && x.from === s.name && !x.by[a]);
    if (!r) out.push(r = { kind, from: s.name, by: {} });
    r.by[a] = s.by;
    if (s.to) (r.to ??= {})[a] = s.to;
  }
  return out;
}

export function scoreTable(c: Character): ScoreTable {
  const base = c.scoreFrom?.base ?? null;
  const all: Step[] = raises(c);
  // Anything the log doesn't explain is still shown, so a row always adds up.
  const gap = base ? trim(minus(minus(c.abilities, base), sum(all.map((r) => r.by)))) : {};
  if (Object.keys(gap).length) all.push({ kind: 'other', from: 'Other', by: gap });
  all.push(...wornRaises(c));
  const of = (kind: Step['kind']) => all.filter((r) => r.kind === kind);
  const joined = (list: Step[], one: string, many: string, say: boolean): ScoreColumn[] =>
    (list.length ? [{ title: list.length === 1 ? one : many, by: trim(sum(list.map((r) => r.by))), parts: say || list.length > 1 ? list.map(part) : [] }] : []);
  return {
    base,
    columns: [
      ...[...new Set(of('start').map((r) => r.from))].map((from) => ({ title: from, by: trim(sum(of('start').filter((r) => r.from === from).map((r) => r.by))), parts: [] })),
      ...joined(of('level'), of('level')[0]?.guess ? 'Levels' : of('level')[0]?.from ?? '', 'Levels', false),
      ...joined(of('feat'), 'Feat', 'Feats', true),
      ...joined(of('other'), 'Other', 'Other', false).map((x) => ({ ...x, parts: [] })),
      ...joined(of('hand'), 'By hand', 'By hand', false),
      ...joined(of('item'), 'Items', 'Items', true),
      ...joined(of('spell'), 'Spells', 'Spells', true),
    ],
    total: Object.fromEntries(IDS.map((a) => [a, abilityScore(c, a)])) as Scores,
  };
}

// ---------- proficiencies ----------

export interface SourceGroup { source: string; proficient: string[]; expertise: string[] }

/** "Sage (background)" → "Sage": the window has no room for what kind of thing it is. */
const shortSource = (s: string): string => (s === BY_HAND ? 'By hand' : /^Replacement\b/.test(s) ? 'Your replacement pick' : /^Chosen\b/.test(s) ? 'Your choice' : s.replace(/ \((background|class|subclass|feat|added)\)$/, ''));

/** Proficient saving throws or skills, grouped by where they come from. */
export function sourceGroups(c: Character, kind: 'save' | 'skill'): SourceGroup[] {
  const src = c.profSources ?? {};
  const list = kind === 'save' ? ABILITIES.map((a) => ({ id: a.id as string, name: a.name, level: c.saveProfs.includes(a.id) ? 1 : 0 })) : SKILLS.map((s) => ({ id: s.id as string, name: s.name, level: c.skills[s.id] ?? 0 }));
  const out = new Map<string, SourceGroup>();
  const put = (from: string[] | undefined, key: 'proficient' | 'expertise', name: string) => {
    for (const source of new Set(from?.length ? from.map(shortSource) : ['Not recorded'])) {
      if (!out.has(source)) out.set(source, { source, proficient: [], expertise: [] });
      out.get(source)![key].push(name);
    }
  };
  for (const x of list) {
    if (x.level) put(src[`${kind}:${x.id}`], 'proficient', x.name);
    if (x.level === 2) put(src[`expertise:${x.id}`], 'expertise', x.name);
  }
  const last = (s: string) => (s === 'Not recorded' ? 2 : s === 'By hand' ? 1 : 0);
  return [...out.values()].sort((a, b) => last(a.source) - last(b.source));
}

/** What a bonus goes to, in words, or null when it isn't about saving throws (or skills). */
function goesTo(target: string, kind: 'save' | 'skill'): string | null {
  if (kind === 'save') {
    if (target === 'saves') return 'every saving throw';
    return ABILITIES.find((a) => target === `save:${a.id}`)?.name.concat(' saves') ?? null;
  }
  if (target === 'checks') return 'every skill';
  return ABILITIES.find((a) => target === `check:${a.id}`)?.name.concat(' skills') ?? SKILLS.find((k) => target === `skill:${k.id}`)?.name ?? null;
}
function bonusLine(c: Character, m: ItemModifier, kind: 'save' | 'skill'): string | null {
  if (!holds(c, m)) return null;
  if (m.target === 'prof') return `${signed(scaled(c, m.by, m.amount))} to your proficiency bonus`;
  const side = /^(adv|dis):(.+)$/.exec(m.target);
  const to = goesTo(side ? side[2] : m.target, kind);
  if (!to) return null;
  const what = side ? `${side[1] === 'adv' ? 'Advantage' : 'Disadvantage'} on` : `${m.dice ? diceWord(m.dice) : signed(scaled(c, m.by, m.amount))} to`;
  return `${what} ${to}${m.when ? ` ${m.when}` : ''}${m.once ? ', once' : ''}`;
}

/** What items, feats and features add to saving throws or skills now, a line per source. */
export function bonusGroups(c: Character, kind: 'save' | 'skill'): { source: string; lines: string[] }[] {
  const out = new Map<string, string[]>();
  const put = (source: string, line: string) => { const l = out.get(source) ?? []; if (!l.includes(line)) out.set(source, [...l, line]); };
  if (kind === 'skill' && c.jackOfAllTrades) put('Jack of All Trades', `${signed(Math.floor(profBonus(c) / 2))} to skills you aren’t proficient in`);
  for (const src of modifierSources(c)) for (const m of src.modifiers ?? []) { const line = bonusLine(c, m, kind); if (line) put(src.name, line); }
  if (kind === 'skill') for (const it of c.items) if (it.equipped && it.armor?.stealthDis) put(it.name, 'Disadvantage on Stealth');
  return [...out].map(([source, lines]) => ({ source, lines }));
}

/** What your spell save DC and spell attack are made of, for every ability you cast with, and what else counts on spell attacks. */
export function spellRows(c: Character): { source: string; lines: string[] }[] {
  const used = [...new Set([c.spellcasting.ability, ...c.spells.map((s) => s.ability ?? '')])].filter((a): a is Ability => !!a);
  if (!used.length) return [];
  const more = (target: string) => itemBonusParts(c, target).map((p) => `${p.label} ${signed(p.value)}`);
  const own = (a: Ability) => [`proficiency ${signed(profBonus(c))}`, `${a.toUpperCase()} ${signed(abilityMod(c, a))}`];
  const tag = (a: Ability) => (used.length > 1 ? ` (${a.toUpperCase()})` : '');
  const dice = modifierSources(c).flatMap((s) => (s.modifiers ?? []).filter((m) => holds(c, m) && !m.uses && !m.only && !m.weapons && !m.itemId && !m.with && ((m.target === 'attack' && m.dice) || /^(adv|dis):(spell-)?attack$/.test(m.target)))
    .map((m) => ({ source: s.name, lines: [`${m.dice ? `${diceWord(m.dice)} to` : m.target[0] === 'a' ? 'Advantage on' : 'Disadvantage on'} spell attacks${m.when ? ` ${m.when}` : ''}`] })));
  return [
    ...used.flatMap((a) => [
      { source: `Save DC ${spellSaveDC(c, a)}${tag(a)}`, lines: [['8', ...own(a), ...more('spell-dc')].join(', ')] },
      { source: `Attack ${signed(spellAttack(c, a)!)}${tag(a)}`, lines: [[...own(a), ...more('spell-attack')].join(', ')] },
    ]),
    ...dice,
  ];
}

/** Dice that spells on you add to a saving throw or a skill ("+1d4"), and whether a spell changes its number. */
export function spellMark(c: Character, targets: string[]): { dice: string; changed: boolean } {
  const mods = spellSources(c).flatMap((s) => s.modifiers).filter((m) => targets.includes(m.target) && !m.when && !m.once);
  return { dice: mods.filter((m) => m.dice).map((m) => diceWord(m.dice!)).join(' '), changed: mods.some((m) => !m.dice && !m.set) };
}
