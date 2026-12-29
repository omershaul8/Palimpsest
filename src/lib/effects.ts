// What features from Library books do on the sheet, besides showing their text. Most of it is copied onto the
// feature itself, so a character keeps working when the book is switched off. Pure logic, no React.
import { newId } from './character';
import { abilityMod, modifier, proficiencyBonus, SKILLS, totalLevel } from './rules';
import { idRules, spellIs } from './editions';
import type { FeatureFx } from './srd';
import { diceNow } from './situations';
import { srdSpell } from './spells';
import type { Ability, Attack, Character, Feature, FeatSpell, UsesRule } from './types';

/** The part of the effects that lives on the feature. */
export const featureFields = (fx?: FeatureFx): Partial<Feature> => (fx ? {
  ...(fx.edition ? { edition: fx.edition } : {}), ...(fx.uses ? { uses: fx.uses } : {}), ...(fx.modifiers?.length ? { modifiers: fx.modifiers } : {}), ...(fx.when ? { when: fx.when } : {}),
  ...(fx.hpPerLevel ? { hpPerLevel: fx.hpPerLevel } : {}), ...(fx.spells?.length ? { spells: fx.spells } : {}),
  ...(fx.onHit?.length ? { onHit: fx.onHit } : {}), ...(fx.weaponDice?.length ? { weaponDice: fx.weaponDice } : {}), ...(fx.attackWith?.length ? { attackWith: fx.attackWith } : {}),
  ...(fx.reminders?.length ? { reminders: fx.reminders } : {}), ...(fx.attacks?.length ? { attacks: fx.attacks } : {}), ...(fx.unarmored ? { unarmored: fx.unarmored } : {}),
  ...(fx.lessDamage?.length ? { lessDamage: fx.lessDamage } : {}), ...(fx.spellList?.length ? { spellList: fx.spellList } : {}), ...(fx.prepareLists ? { prepareLists: true } : {}),
} : {});

/** Spells that feats add to the lists the character's classes learn from. */
export const featSpellList = (c: Pick<Character, 'features'>): string[] => (c.features ?? []).flatMap((f) => f.spellList ?? []);

export type Grant = (key: string, source: string) => void;
/** Proficiencies and unarmored AC a feature gives; changes `n`. */
export function applyFx(n: Character, fx: FeatureFx | undefined, source: string, grant: Grant): void {
  if (!fx) return;
  const g = fx.grants ?? {};
  for (const s of g.skills ?? []) grantSkill(n, s, source, grant, g.better);
  for (const s of g.experts ?? []) { grant(`expertise:${s}`, source); if (isSkill(s)) n.skills[s] = 2; }
  for (const a of g.saves ?? []) grantSave(n, a, source, grant);
  for (const kind of ['armor', 'weapons', 'tools', 'languages'] as const) for (const x of g[kind] ?? []) grant(`${kind.replace(/s$/, '')}:${x}`, source);
}
const isSkill = (id: string) => SKILLS.some((s) => s.id === id);
/** Proficiency in a skill; `better`: Expertise when it is already known. */
export function grantSkill(n: Character, s: string, source: string, grant: Grant, better?: boolean): void {
  grant(`skill:${s}`, source);
  if (!n.skills[s]) n.skills[s] = 1;
  else if (better) { grant(`expertise:${s}`, source); n.skills[s] = 2; }
}
export function grantSave(n: Character, a: Ability, source: string, grant: Grant): void {
  grant(`save:${a}`, source);
  if (!n.saveProfs.includes(a)) n.saveProfs = [...n.saveProfs, a];
}

/** Bonuses to numbers that only count sometimes ("while raging") and can be switched on. Resistances always show with their condition. */
export const sometimes = (c: Character): Feature[] => c.features.filter((f) => f.when && f.modifiers?.some((m) => !/^(resist|immune|vuln):/.test(m.target)));

/** Hit points per level from features already on the sheet. */
export const featureHp = (c: Character): number => c.features.reduce((n, f) => n + (f.hpPerLevel ?? 0), 0);

/** The number a uses rule comes to for this character. */
export function usesNow(c: Character, f: Pick<Feature, 'source' | 'raised'>, rule: UsesRule): number | 'unlimited' {
  const total = totalLevel(c);
  const { max } = rule;
  if (typeof max === 'number' || max === 'unlimited') return max;
  if (max === 'proficiency') return proficiencyBonus(total);
  if (max === 'raised') {
    const mine = Object.keys(f.raised ?? {}) as Ability[];
    return Math.max(1, ...(mine.length ? mine : (['int', 'wis', 'cha'] as const)).map((a) => modifier(c.abilities[a])));
  }
  if (typeof max === 'string') return Math.max(1, modifier(c.abilities[max as Ability]));
  const level = c.classes.find((k) => k.name === f.source || k.subclass === f.source)?.level ?? total;
  let out: number | 'unlimited' = 0;
  for (const [from, n] of Object.entries(max).sort((a, b) => Number(a[0]) - Number(b[0]))) if (level >= Number(from)) out = n;
  return out;
}

/**
 * Add what features bring besides numbers: the spells they teach at this character level, castings without a slot, and
 * attacks such as claws. Returns the same sheet when nothing changes.
 */
export const addFeatureExtras = (c: Character): Character => addAttacks(addFreeCastings(addFeatureSpells(c)));

function addAttacks(c: Character): Character {
  const gone = c.attacks.some((a) => a.from && !c.features.some((f) => f.id === a.from && f.attacks?.some((x) => x.name === a.name)));
  const attacks = gone ? c.attacks.filter((a) => !a.from || c.features.some((f) => f.id === a.from && f.attacks?.some((x) => x.name === a.name))) : [...c.attacks];
  let changed = gone;
  for (const f of c.features) for (const given of f.attacks ?? []) {
    const x = { ...given, damage: diceNow(given.grows, totalLevel(c)) ?? given.damage };
    const ability = x.abilities.reduce((best, a) => (abilityMod(c, a) > abilityMod(c, best) ? a : best));
    const next: Attack = { id: newId(), name: x.name, ability, proficient: true, bonus: 0, damage: x.damage, damageType: x.damageType, range: x.range, properties: x.properties, mastery: '', from: f.id, ...(x.bonusAction ? { bonusAction: true } : {}) };
    const i = attacks.findIndex((a) => a.from === f.id && a.name === x.name);
    if (i < 0) { attacks.push(next); changed = true; }
    else if (attacks[i].damage !== x.damage || attacks[i].damageType !== x.damageType) { attacks[i] = { ...attacks[i], damage: x.damage, damageType: x.damageType }; changed = true; }
  }
  return changed ? { ...c, attacks } : c;
}

/** A feature with everything that came from it: its picked options, and their free castings. */
export function withParts(features: Feature[], id: string): Feature[] {
  const ids = new Set([id]);
  for (let n = 0; n < ids.size;) {
    n = ids.size;
    for (const f of features) if (f.from && ids.has(f.from)) ids.add(f.id);
  }
  return features.filter((f) => ids.has(f.id));
}

/** "Free casting" features for spells that can be cast without a slot. */
function addFreeCastings(c: Character): Character {
  const total = totalLevel(c);
  const more: Feature[] = [];
  for (const f of c.features) for (const x of f.spells ?? []) {
    if (!x.free || x.level > total || c.features.some((y) => y.from === f.id && y.spellId === x.id) || more.some((y) => y.from === f.id && y.spellId === x.id)) continue;
    const rule = idRules(c).spells.find((s) => s.id === x.id);
    if (rule?.level) more.push({
      id: newId(), name: `${x.free === 'will' ? 'At will' : 'Free casting'}: ${rule.name}`, source: f.source, spellId: x.id, ...(x.castLevel ? { spellLevel: x.castLevel } : {}), from: f.id,
      ...(x.free === 'uses' ? { usesMax: 0, recharge: 'long' as const, paidBy: x.usesOf ?? '' } : x.free === 'will' ? { usesMax: 0, recharge: 'long' as const, unlimited: true } : { usesMax: 1, recharge: x.free }), usesUsed: 0,
      description: x.free === 'will' ? `${f.name}: cast ${rule.name} at will, without a spell slot.` : x.free === 'uses' ? `${f.name}: cast ${rule.name} without a spell slot for one use of ${x.usesOf ?? f.name}.` : `${f.name}: cast ${rule.name}${x.castLevel ? ` as a level ${x.castLevel} spell` : ''} once without a spell slot. Comes back on a ${x.free === 'short' ? 'short or long' : 'long'} rest.`,
    });
  }
  return more.length ? { ...c, features: [...c.features, ...more] } : c;
}

/** Add the spells that features teach at this character level. */
function addFeatureSpells(c: Character): Character {
  const spells = [...c.spells];
  const total = totalLevel(c);
  // A feat can prepare everything another feat put on the class lists, as far as this level's slots go.
  const all = c.features.some((f) => f.prepareLists);
  const listed = (f: Feature): FeatSpell[] => (all ? f.spellList ?? [] : []).map((id) => ({ id, level: 2 * (idRules(c).spells.find((s) => s.id === id)?.level ?? 1) - 1 }));
  for (const f of c.features) for (const x of [...(f.spells ?? []), ...listed(f)]) {
    if (x.level > total || spells.some((s) => spellIs(s, x.id))) continue;
    const rule = idRules(c).spells.find((s) => s.id === x.id);
    if (rule) spells.push({ ...srdSpell(rule), id: newId(), prepared: true, source: f.spellAbility || f.added ? f.name : f.source, ...(f.spellAbility ? { ability: f.spellAbility } : {}) });
  }
  return spells.length === c.spells.length ? c : { ...c, spells };
}
