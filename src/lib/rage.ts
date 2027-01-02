// The barbarian's Rage: starting it, what it does to rolls and damage, and what ends it. Pure logic, no React.
import { endConcentration } from './concentration';
import { baseName } from './featureUses';
import { STOPS } from './stops';
import { abilityScore } from './rules';
import { beyondDeath, endRage, inHeavy, level, named, rageBonus, rageDamage, rageFeature, rageHelps, rules, switchOn, weaponOf } from './rageCore';
import type { RollContext, RollOption } from './situations';
import type { RollEffects } from './dice';
import type { Character, Feature } from './types';

export { beyondDeath, endRage, rageBonus, rageDamage, rageFeature, rageHelps };

/** Rages left; null when there is no limit. */
export const ragesLeft = (f: Feature): number | null => (f.unlimited || !f.usesMax ? null : Math.max(0, f.usesMax - f.usesUsed));

/** Why the character can't start a rage now, or null. */
export function rageBlocked(c: Character): string | null {
  const f = rageFeature(c);
  if (!f) return 'no Rage';
  if (c.hp.current <= 0) return 'not at 0 HP';
  const stop = STOPS.find((s) => c.conditions.includes(s));
  if (stop) return `not while ${stop}`;
  if (c.edition === '2024' && inHeavy(c)) return 'not in heavy armor';
  if (ragesLeft(f) === 0) return 'no rages left';
  return c.turn.bonus ? 'bonus action used' : null;
}

/** 2024 Zealot, Rage of the Gods: a form that can be taken when a rage begins. Null without it, or once it is used. */
export const godsForm = (c: Character): Feature | null => { const f = named(c, 'rage of the gods'); return f && !(f.usesMax && f.usesUsed >= f.usesMax) ? f : null; };

export function startRage(c: Character, gods = false): Character {
  const f = rageFeature(c);
  if (!f || rageBlocked(c)) return c;
  const form = gods ? godsForm(c) : null;
  const d: Character = { ...c, spellcasting: { ...c.spellcasting }, rage: { fresh: true, ...(form ? { gods: true } : {}) }, turn: { ...c.turn, bonus: true } };
  d.features = switchOn(c.features.map((x) => ((x === f && ragesLeft(f) !== null) || (x === form && x.usesMax) ? { ...x, usesUsed: x.usesUsed + 1 } : x)), true);
  endConcentration(d, 'rage');
  // 2024: these end when you enter the rage. In 2014 they only wait, see `calmed`.
  const mind = named(c, 'mindless rage');
  if (mind && rules(c, mind) === '2024') d.conditions = c.conditions.filter((x) => x !== 'Charmed' && x !== 'Frightened');
  return d;
}

/** 2014 Berserker: a frenzy is chosen for the whole rage. */
export const canFrenzy = (c: Character): boolean => { const f = named(c, 'frenzy'); return !!f && rules(c, f) === '2014'; };

/** 2014 Mindless Rage: Charmed and Frightened don't count while you rage. */
export const calmed = (c: Character): string[] => (rageHelps(c) && named(c, 'mindless rage') ? c.conditions.filter((x) => x !== 'Charmed' && x !== 'Frightened') : c.conditions);

/** Indomitable Might: the Strength score is the least a Strength check can come to (2024: a Strength save too). 0 without it. */
export function mightFloor(c: Character, x: { kind: RollContext['kind']; ability?: string }, usesStr = false): number {
  const f = named(c, 'indomitable might');
  if (!f || (x.ability !== 'str' && !usesStr)) return 0;
  return x.kind === 'check' || (x.kind === 'save' && rules(c, f) === '2024') ? abilityScore(c, 'str') : 0;
}

const PRIMAL = ['acrobatics', 'intimidation', 'perception', 'stealth', 'survival'];

/** What the rage does to a roll: lines that count by themselves, and things to tick. `mods` are the ability modifiers. */
export function rageSituations(c: Character, x: RollContext, mods: (a: NonNullable<RollContext['ability']>) => number): { notes: RollEffects['notes']; options: RollOption[] } {
  const notes: RollEffects['notes'] = [], options: RollOption[] = [];
  if (!rageHelps(c)) return { notes, options };
  if ((x.kind === 'check' || x.kind === 'save') && x.ability === 'str') notes.push({ text: `Rage: advantage on Strength ${x.kind === 'save' ? 'saves' : 'checks'}`, effect: 'adv' });
  const primal = named(c, 'primal knowledge');
  if (x.kind === 'check' && x.skill && x.ability && x.ability !== 'str' && PRIMAL.includes(x.skill) && primal && rules(c, primal) === '2024') {
    const more = mods('str') - mods(x.ability);
    options.push({ id: 'primal', source: 'Primal Knowledge', label: `Use Strength: ${more < 0 ? '−' : '+'}${Math.abs(more)}, advantage`, effect: 'adv', bonus: more, on: false });
  }
  const a = x.attackId ? c.attacks.find((y) => y.id === x.attackId) : undefined;
  if (a && (x.kind === 'attack' || x.kind === 'damage') && rageDamage(c, a)) {
    if (c.edition === '2014' && weaponOf(c, a)?.properties.includes('Thrown')) notes.push({ text: `Rage: if you throw it, take off ${rageBonus(c)} damage`, effect: 'info' });
    const frenzy = named(c, 'frenzy');
    if (frenzy && rules(c, frenzy) === '2024') options.push({ id: 'frenzy', source: 'Frenzy', label: `+${rageBonus(c)}d6 after Reckless Attack, first hit this turn`, dice: `${rageBonus(c)}d6`, type: a.damageType || 'damage', on: false });
  }
  return { notes, options };
}

/** Which damage a rage halves, in words. Some subclasses from books widen it, one of them only for a rage spent as a bear. */
export function rageResists(c: Character): string {
  const plain = c.rage?.gods ? 'bludgeoning, piercing, slashing, necrotic, psychic or radiant' : 'bludgeoning, piercing or slashing';
  for (const f of c.features ?? []) {
    const m = /(?:while (?:you are |you’re |you're )?raging|while your rage is active),? you have resistance to (?:all damage|every damage type) except ([^.]+)/i.exec(f.description ?? '');
    if (!m) continue;
    const but = m[1].replace(/ damage$/i, '').toLowerCase();
    return m.index < 5 ? `anything but ${but}` : `${plain}; with ${baseName(f.name)}’s bear, anything but ${but}`;
  }
  return plain;
}

/** What keeps the rage going from turn to turn, in words. Empty once it lasts by itself. */
export function rageLasts(c: Character): string {
  if (named(c, 'persistent rage')) return '';
  return c.edition === '2014' ? 'ends after a turn in which you neither attacked nor took damage' : 'each turn: attack, force a save or use a bonus action to keep it';
}

/** 2024 Persistent Rage: once per long rest, rolling initiative gives every rage back. */
export function regainRages(c: Character): Character | null {
  const f = rageFeature(c), p = named(c, 'persistent rage');
  if (!f?.usesUsed || !p || rules(c, p) !== '2024' || p.usesUsed >= p.usesMax) return null;
  return { ...c, features: c.features.map((x) => (x === f ? { ...x, usesUsed: 0 } : x === p ? { ...x, usesUsed: x.usesUsed + 1 } : x)) };
}

/** 2024 Intimidating Presence and Zealous Presence: once the use is gone, a rage gives it back. Null when there is nothing to do. */
export function restorePresence(c: Character, name: 'intimidating presence' | 'zealous presence' = 'intimidating presence'): Character | null {
  const f = rageFeature(c), p = named(c, name);
  if (!f || !p || rules(c, p) !== '2024' || !p.usesMax || p.usesUsed < p.usesMax || !ragesLeft(f)) return null;
  return { ...c, features: c.features.map((x) => (x === f ? { ...x, usesUsed: x.usesUsed + 1 } : x === p ? { ...x, usesUsed: 0 } : x)) };
}

/** Relentless Rage: the save to stay up, harder each time until a rest. */
export const relentlessDC = (c: Character): number => 10 + 5 * (c.relentless ?? 0);
/** The save was made or missed. `used` = how often it was used before this save. */
export function answerRelentless(c: Character, good: boolean, used = c.relentless ?? 0): Character {
  const f = named(c, 'relentless rage');
  const next = { ...c, relentless: used + 1 };
  // With Rage beyond Death a missed save doesn't end the rage.
  const { saving: _saving, ...rage } = c.rage ?? {};
  if (!good) return { ...(beyondDeath({ ...c, rage }) ? { ...next, rage } : endRage(next)), hp: { ...c.hp, current: 0 } };
  return { ...next, features: switchOn(c.features, true), hp: { ...c.hp, current: rules(c, f) === '2014' ? 1 : 2 * level(c) }, deathSaves: { successes: 0, failures: 0 }, rage: { ...(rage.frenzy ? { frenzy: true } : {}), ...(rage.focus ? { focus: true } : {}) } };
}

/** Looks at every change of the sheet: 0 HP, conditions and heavy armor end a rage, or ask for the Relentless Rage save first. */
export function watchRage(before: Character, after: Character): Character {
  // Undoing the lost concentration takes the rage back.
  if (after.rage && before.concEnded?.why === 'rage' && after.spellcasting.concentration === before.concEnded.spell) {
    const f = rageFeature(after);
    const form = after.rage.gods ? named(after, 'rage of the gods') : undefined;
    return { ...endRage({ ...after, rage: {} }), turn: { ...after.turn, bonus: false }, features: switchOn(after.features.map((x) => ((x === f && ragesLeft(x) !== null) || x === form ? { ...x, usesUsed: Math.max(0, x.usesUsed - 1) } : x)), false) };
  }
  const hp = (x: Character) => x.hp.current + x.hp.temp;
  if (hp(after) < hp(before) && !after.turn.hurt && rageFeature(after)) after = { ...after, turn: { ...after.turn, hurt: true } };
  if (!after.rage) return after;
  if (after.hp.current <= 0) {
    if (after.rage.saving) return after;
    if (before.hp.current > 0 && named(after, 'relentless rage')) return { ...after, rage: { ...after.rage, saving: true } };
    return beyondDeath(after) ? after : endRage(after);
  }
  // Healed before the save was made: you were unconscious.
  if (after.rage.saving) return endRage(after);
  const lasting = named(after, 'persistent rage');
  const ends = after.edition === '2014' || lasting ? ['Unconscious'] : STOPS;
  return after.conditions.some((k) => ends.includes(k)) || (after.edition === '2024' && inHeavy(after)) ? endRage(after) : after;
}
