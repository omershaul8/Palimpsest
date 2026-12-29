// Feats added by hand on the Features page: any feat of the rules or the books, requirements met or not, and the
// player's own. The feat remembers what it changed (`Feature.added`), so it can be taken off again. Pure logic, no React.
import { newId } from './character';
import { otherProfsText } from './creation';
import { addFeatureExtras, applyFx, featureFields, featureHp, usesNow, withParts } from './effects';
import { syncFeatUses } from './featEffects';
import { setFeatureLimits } from './featureUses';
import { applyAnswers, askIssues, castAbility, noAnswers, raiseIssues, raiseScores, type Asking, type FeatAnswers } from './featPicks';
import { syncItemAttack } from './items';
import { addInitiateSpells, featLists, initiateIssues, initiateText, isMagicInitiate, miName, newFeatPick, syncAlert, type FeatPick } from './originFeat';
import { facts, featLacks } from './prereq';
import { ABILITIES, fitHp, itemBonus, modifier, proficiencyBonus, totalLevel } from './rules';
import { matches } from './search';
import { guestRules, otherEdition } from './editions';
import { keyOf, SRD, takenAt, type Srd, type SrdLevelFeat } from './srd';
import type { Ability, Character, Edition, Feature, ItemModifier, ProfLevel, UsesRule } from './types';

export const ADDED = 'Added feats';

/** The kinds of feat in the list, as the filter shows them. */
export const FEAT_KINDS: Record<string, string> = { origin: 'Origin', general: 'General', 'fighting-style': 'Fighting Style', 'epic-boon': 'Epic Boon' };
const STYLE = 'Fighting Style';

/** Every feat of this edition, switched-on books included, by name. */
export const allFeats = (c: Character): SrdLevelFeat[] =>
  [...featsOf(SRD[c.edition], c), ...(c.bothEditions ? featsOf(guestRules(c), c, otherEdition(c.edition)) : [])].sort((a, b) => a.name.localeCompare(b.name));
function featsOf(srd: Srd, c: Character, guest?: Edition): SrdLevelFeat[] {
  const plain = { minLevel: 1, scoreAny: [], increase: [] as Ability[], maxScore: 20 };
  const have = new Set(srd.levelFeats.map((f) => f.id));
  // In the 2024 rules fighting styles are feats too; the data has them as the fighter's options.
  const styles = (guest ?? c.edition) === '2024' ? srd.classes.find((k) => keyOf(k) === 'fighter' && !k.book)?.choices.find((ch) => ch.label === STYLE)?.options ?? [] : [];
  return [
    ...srd.levelFeats.map((f) => takenAt(f, totalLevel(c))),
    ...srd.feats.filter((f) => !have.has(f.id)).map((f): SrdLevelFeat => ({ ...plain, ...f })),
    ...styles.map((o): SrdLevelFeat => ({ ...plain, ...o.raise, ...(guest ? { edition: guest } : {}), id: `${guest ? `${guest}:` : ''}style:${o.book ?? ''}:${o.name}`, ...(o.book ? { book: o.book } : {}), name: o.name, type: 'fighting-style', desc: o.desc, ...(o.fx ? { fx: o.fx } : {}), ...(o.picks ? { picks: o.picks } : {}), ...(o.needs ? { needs: o.needs } : {}) })),
  ];
}

const featureName = (f: SrdLevelFeat) => (f.type === 'fighting-style' ? `${STYLE}: ${f.name}` : f.name);
const copies = (c: Character, f: SrdLevelFeat) => { const n = featureName(f); return c.features.filter((x) => x.name === n || x.name.startsWith(`${n} (`)).length; };
export const ownsFeat = (c: Character, f: SrdLevelFeat): boolean => copies(c, f) > 0;
/** Magic Initiate asks for its list and spells on its own terms. */
export const isInitiate = (c: Character, f: SrdLevelFeat): boolean => (f.edition ?? c.edition) === '2024' && isMagicInitiate(f.id);
/** Not on the sheet yet, or a feat that can be taken more than once. */
export const canAddFeat = (c: Character, f: SrdLevelFeat): boolean =>
  (isInitiate(c, f) ? featLists(c).length > 0 : !ownsFeat(c, f) || /\brepeatable\b|more than once|multiple times/i.test(f.desc));

export interface FeatRow { feat: SrdLevelFeat; lacks: string[]; owned: boolean }
export function findFeats(c: Character, x: { q: string; type: string | null; book: string | null; fits: boolean }): FeatRow[] {
  const known = facts(c);
  return allFeats(c).filter((f) => (!x.type || f.type === x.type) && (x.book === null || (f.book ?? '') === x.book) && matches(x.q, f.name))
    .map((feat) => ({ feat, lacks: featLacks(c, feat, undefined, known), owned: ownsFeat(c, feat) })).filter((r) => !x.fits || !r.lacks.length);
}

/** What the feat still asks for on the page. Its own requirements are only a note there: the DM decides. */
export const featAsk = (f: SrdLevelFeat): Asking => ({ ...f, needs: undefined });
export interface Picked { answers: FeatAnswers; initiate: FeatPick }
export const newPicked = (): Picked => ({ answers: noAnswers(), initiate: newFeatPick('magic-initiate') });
export const addIssues = (c: Character, f: SrdLevelFeat, p: Picked): string[] =>
  (isInitiate(c, f) ? initiateIssues(c, p.initiate) : [...raiseIssues(c, featAsk(f), p.answers, c.abilities), ...askIssues(c, featAsk(f), p.answers, undefined, c.abilities)]);

/** The same change on the sheet kept for undoing the last level up, so undoing neither loses the change nor brings it back. */
export const both = (c: Character, change: (x: Character) => Character): Character => {
  const n = change(c);
  return n.levelUndo ? { ...n, levelUndo: { ...n.levelUndo, before: change(n.levelUndo.before) } } : n;
};

/** Hit points, uses, attacks and proficiency text after a feat came or went. `was` is the sheet before. */
export function settle(n: Character, was: Character): Character {
  if (!n.locked) return { ...n, features: n.features.map((f) => { const max = f.added && f.uses ? usesNow(n, f, f.uses) : 0; return typeof max === 'number' && max ? { ...f, usesMax: max, usesUsed: Math.min(f.usesUsed, max) } : f; }) };
  n.otherProfs = otherProfsText(n.profSources ?? {});
  const hp = (featureHp(n) - featureHp(was) + modifier(n.abilities.con) - modifier(was.abilities.con)) * totalLevel(n);
  if (hp) { const max = Math.max(1, n.hp.max + hp); n.hp = { ...n.hp, max, current: hp > 0 ? n.hp.current + hp : n.hp.current }; }
  n.hp = { ...n.hp, current: n.hp.current + Math.max(0, itemBonus(n, 'hp') - itemBonus(was, 'hp')) };
  for (const it of n.items) if (it.weapon) n.attacks = syncItemAttack(n, it.id).attacks;
  return fitHp(setFeatureLimits(syncAlert(n)));
}

/** Remember on an added feat which skills, saves and masteries it changed, so that removing it can take them back. */
export function noteAdded(feature: Feature, n: Character, was: Character): void {
  const added = (feature.added ??= { level: totalLevel(was) });
  const saves = n.saveProfs.filter((a) => !was.saveProfs.includes(a));
  if (saves.length) added.saves = [...(added.saves ?? []), ...saves];
  const known = was.masteries.split(/,\s*/);
  const masteries = n.masteries.split(/,\s*/).filter((m) => m && !known.includes(m));
  if (masteries.length) added.masteries = [...(added.masteries ?? []), ...masteries];
  const skills = Object.keys(n.skills).filter((s) => (n.skills[s] ?? 0) !== (was.skills[s] ?? 0));
  if (skills.length) added.skills = { ...Object.fromEntries(skills.map((s) => [s, was.skills[s] ?? 0])), ...added.skills } as Record<string, ProfLevel>;
}

/** Put a feat on the sheet with its picks. */
export function addFeat(c: Character, feat: SrdLevelFeat, picked: Picked, id = newId()): Character {
  return both(c, (was) => {
    const n: Character = structuredClone(was);
    const initiate = isInitiate(was, feat);
    const base = initiate ? miName(picked.initiate.list!) : featureName(feat);
    const nth = initiate ? 0 : copies(was, feat);
    const name = nth ? `${base} (${nth + 1})` : base;
    const tag = `${name} (added)`;
    const written: string[] = [];
    const grant = (key: string, source: string) => {
      if (!n.locked) { if (!/^(skill|expertise|save):/.test(key)) written.push(key.slice(key.indexOf(':') + 1)); return; }
      const list = ((n.profSources ??= {})[key] ??= []);
      if (!list.includes(source)) list.push(source);
    };
    const added: NonNullable<Feature['added']> = { level: totalLevel(was) };
    const feature: Feature = { id, name, source: ADDED, description: feat.desc + (initiate ? initiateText(picked.initiate) : ''), usesMax: 0, usesUsed: 0, recharge: feat.fx?.uses?.recharge ?? 'long', ...featureFields(feat.fx), added };
    n.features.push(feature);
    applyFx(n, feat.fx, tag, grant);
    if (initiate) addInitiateSpells(n, picked.initiate);
    else {
      const ask = featAsk(feat);
      n.abilities = raiseScores(was.abilities, ask, picked.answers);
      const up = ABILITIES.flatMap(({ id: a }) => (n.abilities[a] !== was.abilities[a] ? [[a, n.abilities[a] - was.abilities[a]]] : []));
      if (up.length) feature.raised = Object.fromEntries(up);
      applyAnswers(n, { ...ask, name }, picked.answers, feature, grant, tag, castAbility(ask, picked.answers, was.abilities), was.abilities);
    }
    if (!n.locked && (feat.edition ?? c.edition) === '2024' && feat.name === 'Alert') { added.initiative = proficiencyBonus(totalLevel(was)); n.initiativeBonus += added.initiative; }
    noteAdded(feature, n, was);
    if (written.length) { added.profs = `${name}: ${written.join(', ')}`; n.otherProfs = [n.otherProfs.trimEnd(), added.profs].filter(Boolean).join('\n'); }
    const full = addFeatureExtras(n);
    const spells = full.spells.filter((s) => !was.spells.some((x) => x.id === s.id)).map((s) => s.id);
    if (spells.length) added.spells = spells;
    return syncFeatUses(settle(full === n ? n : { ...full }, was));
  });
}

/** Take an added feat off again, with everything that came with it. */
export function removeFeat(c: Character, id: string): Character {
  return both(c, (was) => {
    const feat = was.features.find((f) => f.id === id);
    if (!feat?.added) return was;
    const { added } = feat;
    let n: Character = structuredClone(was);
    const gone = withParts(n.features, id);
    n.features = n.features.filter((f) => !gone.some((g) => g.id === f.id));
    // Spells that came later with a level carry the feat's name.
    const later = new Set(gone.flatMap((f) => (f.spells ?? []).map((s) => s.id)));
    n.spells = n.spells.filter((s) => !added.spells?.includes(s.id) && !((later.has(s.srdId ?? '') || later.has(s.ownId ?? '')) && gone.some((f) => f.name === s.source)));
    const held = n.spellcasting.concentration;
    if (held && was.spells.some((s) => s.name === held) && !n.spells.some((s) => s.name === held)) n.spellcasting.concentration = '';
    const tag = `${feat.name} (added)`;
    const sources = n.profSources ?? {};
    for (const [key, from] of Object.entries(sources)) {
      if (!from.includes(tag)) continue;
      const rest = from.filter((s) => s !== tag);
      if (rest.length) sources[key] = rest; else delete sources[key];
    }
    // Also from what the player took off by hand, so putting that back doesn't bring the feat's part along.
    for (const [key, from] of Object.entries(n.byHand?.gone ?? {})) {
      const rest = from.filter((s) => s !== tag);
      if (rest.length) n.byHand!.gone![key] = rest; else delete n.byHand!.gone![key];
    }
    for (const [s, before] of Object.entries(added.skills ?? {})) {
      const now = Math.max(before, sources[`expertise:${s}`] ? 2 : sources[`skill:${s}`] ? 1 : 0) as ProfLevel;
      if (now) n.skills[s] = now; else delete n.skills[s];
    }
    for (const [a, by] of Object.entries(feat.raised ?? {})) n.abilities[a as Ability] -= by;
    if (added.unarmored) n.unarmored = null;
    n.saveProfs = n.saveProfs.filter((a) => !added.saves?.includes(a) || sources[`save:${a}`]);
    if (added.masteries) {
      n.masteries = n.masteries.split(/,\s*/).filter((m) => !added.masteries!.includes(m)).join(', ');
      for (const it of n.items) if (it.weapon) n.attacks = syncItemAttack(n, it.id).attacks;
    }
    n = addFeatureExtras(n);
    if (n.locked && feat.name === 'Alert' && !n.features.some((f) => f.name === 'Alert')) n.initiativeBonus = 0;
    n.initiativeBonus -= added.initiative ?? 0;
    if (added.profs) n.otherProfs = n.otherProfs.split('\n').filter((l) => l !== added.profs).join('\n');
    return settle(n, was);
  });
}

// ---------- the player's own feats ----------

export interface CustomFeat { name: string; description: string; uses: UsesRule | null; modifiers: ItemModifier[] }
export const newCustomFeat = (): CustomFeat => ({ name: '', description: '', uses: null, modifiers: [] });
export const customOf = (f: Feature): CustomFeat => ({ name: f.name, description: f.description, uses: f.uses ?? null, modifiers: f.modifiers ?? [] });

/** Add a feat of the player's own, or change it when `id` is already on the sheet. */
export function saveCustomFeat(c: Character, x: CustomFeat, id = newId()): Character {
  return both(c, (was) => {
    const old = was.features.find((f) => f.id === id);
    const feature: Feature = {
      id, name: x.name.trim(), source: ADDED, description: x.description.trim(), usesMax: 0, usesUsed: old?.usesUsed ?? 0, recharge: x.uses?.recharge ?? 'long',
      ...(x.uses ? { uses: x.uses } : {}), ...(x.modifiers.length ? { modifiers: x.modifiers } : {}), added: old?.added ?? { level: totalLevel(was), custom: true },
    };
    const n: Character = { ...structuredClone(was), features: old ? was.features.map((f) => (f.id === id ? feature : f)) : [...was.features, feature] };
    return settle(n, was);
  });
}
