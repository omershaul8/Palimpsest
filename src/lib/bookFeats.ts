// Feats from Library books that are already on a sheet: when the book is replaced by a better version, they get what the
// new one says, and the player is asked for picks the old one didn't have. Also what a feat gives, in words. Pure logic, no React.
import { ADDED, noteAdded } from './addFeat';
import { addFeatureExtras, applyFx, featureFields, featureHp, grantSave } from './effects';
import { applyAnswers, castAbility, fitsPick, hasPicks, openPicks, spellCount, type Asking, type FeatAnswers } from './featPicks';
import { otherProfsText } from './creation';
import { setFeatureLimits } from './featureUses';
import { hitWith, modText, onHitText, onlyText } from './items';
import { totalLevel, grantedSources } from './rules';
import { guestRules, idRules, spellIs } from './editions';
import { SRD, type FeatureFx, type Srd } from './srd';
import type { Ability, Character, Feature } from './types';

/** The part of a feature that comes from its book's entry. */
const FIELDS = ['uses', 'modifiers', 'when', 'hpPerLevel', 'spells', 'onHit', 'weaponDice', 'attackWith', 'reminders', 'attacks', 'unarmored', 'lessDamage', 'spellList', 'prepareLists'] as const;
const STYLE = 'Fighting Style: ';

interface BookFeat { name: string; desc: string; fx?: FeatureFx; ask: Asking }
/** The book entry of a feat on the sheet: the same name and text, so two books' feats of one name are told apart. */
function entryOf(f: Feature, list: BookFeat[]): BookFeat | undefined {
  if (!f.description || f.added?.custom || !(f.added || f.name.startsWith(STYLE) || /(?:\((?:feat|epic boon|origin feat)\)|Lessons of the First Ones)$/.test(f.source))) return undefined;
  const name = f.name.replace(/ \(\d+\)$/, '');
  return list.find((x) => x.fx?.edition === f.edition && (x.name === name || `${STYLE}${x.name}` === name) && f.description.startsWith(x.desc));
}
const guestFeats = (c: Character) => c.features.some((f) => f.edition);
const anyBooks = (c: Character) => SRD[c.edition].levelFeats.some((f) => f.book) || (guestFeats(c) && guestRules(c).levelFeats.some((f) => f.book));
const bookFeats = (c: Character): BookFeat[] => [...feats(SRD[c.edition]), ...(guestFeats(c) ? feats(guestRules(c)) : [])];
function feats(srd: Srd): BookFeat[] {
  const styles = srd.classes.flatMap((k) => [...k.choices, ...k.levels.flatMap((l) => l.choices)]).flatMap((ch) => (ch.label === 'Fighting Style' ? ch.options ?? [] : []));
  return [
    ...[...srd.levelFeats, ...srd.feats].filter((f) => f.book).map((f) => ({ name: f.name, desc: f.desc, fx: f.fx, ask: { ...f, needs: undefined } as Asking })),
    ...styles.filter((o) => o.book).map((o) => ({ name: o.name, desc: o.desc, fx: o.fx, ask: { name: o.name, ...o.raise, fx: o.fx, ...(o.picks ? { picks: o.picks } : {}) } })),
  ];
}

const tagOf = (f: Feature) => (f.source === ADDED ? `${f.name} (added)` : `${f.name} (${f.source})`);
/** The tags a feat's picks may carry on the sheet. */
export const tagsOf = (f: Feature) => [tagOf(f), `${f.name} (feat)`, `${f.name} (origin feat)`, `${f.name} (Lessons of the First Ones)`, ...(f.name.startsWith(STYLE) ? [f.name.slice(STYLE.length)] : [])];

/** Bring feats in line with the books that are switched on now. Returns the same sheet when nothing changes. */
export function refreshBookFeats(c: Character): Character {
  if (!anyBooks(c)) return c;
  const list = bookFeats(c);
  const n: Character = structuredClone(c);
  const sources = (n.profSources ??= {});
  const grant = (key: string, source: string) => { (sources[key] ??= []).includes(source) || sources[key].push(source); };
  for (const f of n.features) {
    const e = entryOf(f, list);
    if (!e) continue;
    const now = featureFields(e.fx) as Partial<Feature>;
    // Free castings of spells the player picked are kept next to the book's own.
    const picked = (f.spells ?? []).filter((s) => s.free && !now.spells?.some((x) => x.id === s.id));
    if (picked.length) now.spells = [...(now.spells ?? []), ...picked];
    for (const k of FIELDS) { if (now[k] === undefined) delete f[k]; else Object.assign(f, { [k]: structuredClone(now[k]) }); }
    if (!c.locked) continue;
    const before = structuredClone(n);
    const tag = tagOf(f), g = e.fx?.grants;
    if (g) applyFx(n, { grants: { ...g, skills: g.skills?.filter((s) => !sources[`skill:${s}`]?.includes(tag)) } }, tag, grant);
    if (e.fx?.saveRaised) for (const a of Object.keys(f.raised ?? {}) as Ability[]) grantSave(n, a, tag, grant);
    if (f.added) noteAdded(f, n, before);
  }
  const hp = n.locked ? (featureHp(n) - featureHp(c)) * totalLevel(n) : 0;
  if (hp) { const max = Math.max(1, n.hp.max + hp); n.hp = { ...n.hp, max, current: Math.min(max, Math.max(hp > 0 ? n.hp.current + hp : n.hp.current, 0)) }; }
  if (!c.profSources && !Object.keys(sources).length) delete n.profSources;
  if (JSON.stringify(n) === JSON.stringify(c)) return c;
  if (n.locked) n.otherProfs = otherProfsText(n.profSources ?? {});
  return n;
}

export interface MissedFeat { feature: Feature; ask: Asking }
/** Feats whose book now asks for picks that were never made. */
export function missedFeats(c: Character): MissedFeat[] {
  if (!c.locked || !anyBooks(c)) return [];
  const list = bookFeats(c);
  return c.features.flatMap((f): MissedFeat[] => {
    const e = entryOf(f, list);
    if (e && f.asked) {
      // As many spells as the proficiency bonus: it has grown since they were picked.
      const more = (e.ask.picks?.spells ?? []).filter((p) => p.perProf).flatMap((p) => {
        const have = c.spells.filter((s) => { const x = s.source === f.name && idRules(c).spells.find((y) => y.id === s.srdId); return x && fitsPick(p, x); }).length;
        return have < spellCount(c, p) ? [{ ...p, perProf: undefined, count: spellCount(c, p) - have }] : [];
      });
      return more.length ? [{ feature: f, ask: { name: f.name, knownAbility: true, picks: { choices: [], expertise: 0, spells: more } } }] : [];
    }
    if (!e || !hasPicks(e.ask) || !(openPicks(e.ask, null).choices.length || openPicks(e.ask, null).expertise || openPicks(e.ask, null).spells.length)) return [];
    const tags = tagsOf(f), g = e.fx?.grants;
    const fixed = new Set([...(g?.skills ?? []).flatMap((s) => [`skill:${s}`, `expertise:${s}`]), ...(g?.experts ?? []).map((s) => `expertise:${s}`), ...(g?.saves ?? []).map((s) => `save:${s}`),
      ...(['armor', 'weapons', 'tools', 'languages'] as const).flatMap((k) => (g?.[k] ?? []).map((x) => `${k.replace(/s$/, '')}:${x}`)), ...(e.fx?.saveRaised ? Object.keys(f.raised ?? {}).map((a) => `save:${a}`) : [])]);
    const answered = c.features.some((x) => x.from === f.id && !x.spellId) || c.spells.some((s) => s.source === f.name && !e.fx?.spells?.some((x) => spellIs(s, x.id)))
      || Object.entries(grantedSources(c)).some(([key, from]) => !fixed.has(key) && from.some((x) => tags.includes(x)));
    return answered ? [] : [{ feature: f, ask: { ...e.ask, name: f.name, increase: undefined } }];
  });
}

/** Put the late picks of a feat on the sheet. */
export function pickMissedFeat(c: Character, m: MissedFeat, answers: FeatAnswers): Character {
  const n: Character = structuredClone(c);
  const f = n.features.find((x) => x.id === m.feature.id);
  if (!f) return c;
  const sources = (n.profSources ??= {});
  const grant = (key: string, source: string) => { (sources[key] ??= []).includes(source) || sources[key].push(source); };
  const cast = f.raised && m.ask.picks?.castWith === 'raised' ? (Object.keys(f.raised)[0] as Ability) : castAbility(m.ask, answers) ?? f.spellAbility ?? null;
  applyAnswers(n, m.ask, answers, f, grant, tagOf(f), cast);
  if (f.added) noteAdded(f, n, c);
  n.otherProfs = otherProfsText(sources);
  const hp = (featureHp(n) - featureHp(c)) * totalLevel(n);
  if (hp) n.hp = { ...n.hp, max: n.hp.max + hp, current: n.hp.current + hp };
  return addFeatureExtras(setFeatureLimits(n));
}

/** What a feat gives besides scores, in short phrases for the Features page. */
export const featGives = (f: Feature): string[] => [
  ...(f.modifiers ?? []).map(modText), ...(f.hpPerLevel ? [`+${f.hpPerLevel} max HP per level`] : []),
  ...(f.onHit ?? []).map((o) => `${onHitText({ ...o, dice: o.grows ? `${Object.values(o.grows)[0]} (grows)` : o.dice })}${o.only ? ` ${onlyText(o.only)}` : ''}${o.hits ? hitWith(o) : ''}`),
  ...(f.weaponDice ?? []).map((w) => `${[w.damage, w.versatile && `${w.versatile} in two hands`].filter(Boolean).join(', ')} damage ${onlyText(w.only)}`),
  ...(f.attackWith ?? []).map((w) => `${w.ability.toUpperCase()} for attacks ${onlyText(w.only)}`),
  ...(f.attacks ?? []).map((a) => `the attack ${a.name} (${a.damage} ${a.damageType})`),
  ...(f.spellList?.length ? [`${f.spellList.length} more spells on your class list`] : []), ...(f.prepareLists ? ['the spells of your mark are always prepared'] : []),
  ...(f.unarmored ? [`AC ${[f.unarmored.base, ...(f.unarmored.noDex ? [] : ['DEX']), ...f.unarmored.abilities.map((a) => a.toUpperCase())].join(' + ')} without armor`] : []),
];
