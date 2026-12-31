import { restSpells } from './onYou';
import { groupName } from './summons';
import { abilityMod, applyHealing, longRest, regainCharges, restEndsConcentration, shortRest } from './rules';
import { restoreAmount, setPoints, shortRestPoints, sorceryPoints, sorcerousRestoration } from './metamagic';
import { baseName } from './featureUses';
import type { Character, Feature, Item } from './types';

export type RestKind = 'short' | 'long';
/** Times of day items recharge at, for when time passes without a rest. A long rest covers all three. */
export const DAY_TIMES = ['dawn', 'dusk', 'midnight'] as const;
export type DayTime = (typeof DAY_TIMES)[number];

/** Whether the character can take this rest now, and why not. */
export function canRest(c: Character, kind: RestKind): { ok: boolean; reason?: string } {
  if (c.hp.current === 0 && c.deathSaves.failures >= 3) return { ok: false, reason: 'A dead character can’t rest.' };
  if (kind === 'long' && c.hp.current < 1) return { ok: false, reason: 'You need at least 1 HP when a long rest starts. Heal or stabilize first.' };
  return { ok: true };
}

/** Hit dice left for one class entry. */
export const hitDiceLeft = (c: Character, i: number): number => Math.max(0, c.classes[i].level - c.classes[i].hitDiceUsed);

/** Spend one hit die of class i with the rolled face: heals roll + CON (never below 0); gained is what fit under max HP. */
export function spendHitDie(c: Character, i: number, face: number): { c: Character; heal: number; gained: number } {
  if (hitDiceLeft(c, i) <= 0) return { c, heal: 0, gained: 0 };
  const heal = Math.max(0, face + abilityMod(c, 'con'));
  const classes = c.classes.map((k, j) => (j === i ? { ...k, hitDiceUsed: k.hitDiceUsed + 1 } : k));
  const next = applyHealing({ ...c, classes }, heal);
  return { c: next, heal, gained: next.hp.current - c.hp.current };
}

const SHORT_TIMES = ['short rest', 'short or long rest'];
const LONG_TIMES = ['long rest', 'short or long rest', ...DAY_TIMES];

/** Items that regain a rolled number of charges at this rest or time of day (e.g. "1d6+1" at dawn) and have some used. */
export function diceChargeItems(c: Character, kind: RestKind | DayTime): Item[] {
  const times: string[] = kind === 'short' ? SHORT_TIMES : kind === 'long' ? LONG_TIMES : [kind];
  return c.items.filter((i) => i.charges && i.charges.used > 0 && i.charges.regain !== 'all' && times.includes(i.charges.when));
}

/** Give back rolled charges, up to the max. */
export function regainItem(c: Character, itemId: string, amount: number): Character {
  return {
    ...c,
    items: c.items.map((i) => (i.id === itemId && i.charges ? { ...i, charges: { ...i.charges, used: Math.max(0, i.charges.used - Math.max(0, amount)) } } : i)),
  };
}

export interface RestLine { label: string; detail: string }

/** What a limited feature's uses are called, one and many; the rest are plain "uses". */
const UNITS: Record<string, [string, string]> = {
  'Font of Magic': ['sorcery point', 'sorcery points'], Ki: ['ki point', 'ki points'], "Monk's Focus": ['focus point', 'focus points'],
  Rage: ['rage', 'rages'], 'Bardic Inspiration': ['die', 'dice'], 'Psionic Power': ['die', 'dice'],
};

/** "1 → 5 sorcery points": what a feature has left and will have after getting `back` uses. */
function usesBack(f: Feature, back: number): string {
  const left = f.usesMax - f.usesUsed;
  const now = left + back;
  const [one, many] = f.pool ? ['HP to heal with', 'HP to heal with'] : f.spellId ? ['free cast', 'free casts'] : UNITS[baseName(f.name)] ?? ['use', 'uses'];
  return `${left} → ${now} ${now === 1 ? one : many}`;
}

const chargesBack = (max: number, used: number): string => `${max - used} → ${max} charge${max === 1 ? '' : 's'}`;

/** Items that get all their charges back at this time of day. */
export const dayTimeLines = (c: Character, time: DayTime): RestLine[] =>
  c.items.filter((i) => i.charges && i.charges.used > 0 && i.charges.regain === 'all' && i.charges.when === time).map((i) => ({ label: i.name, detail: chargesBack(i.charges!.max, i.charges!.used) }));
/** How many items get charges back at this time of day. */
export const dayTimeCount = (c: Character, time: DayTime): number => dayTimeLines(c, time).length + diceChargeItems(c, time).length;
/** A time of day passes without a rest: only items change. Rolled amounts are given back with regainItem. */
export const passTime = (c: Character, time: DayTime): Character => ({ ...c, items: regainCharges(c.items, [time]) });

/** What comes back on a short rest (besides hit dice, which you spend). */
export function shortRestLines(c: Character): RestLine[] {
  const out: RestLine[] = [];
  const pact = c.spellcasting.pact;
  if (pact.max > 0 && pact.used > 0) out.push({ label: 'Pact slots', detail: `${pact.max - pact.used} → ${pact.max}` });
  for (const f of c.features) {
    const back = f.recharge === 'short' ? f.usesUsed : Math.min(f.usesUsed, f.shortRegain ?? 0);
    if (back > 0) out.push({ label: f.name, detail: usesBack(f, back) });
  }
  const back = shortRestPoints(c);
  if (back) { const p = sorceryPoints(c)!; out.push({ label: 'Sorcery points', detail: `${p.left} → ${p.left + back} (Sorcerous Restoration)` }); }
  for (const i of c.items) if (i.charges && i.charges.used > 0 && SHORT_TIMES.includes(i.charges.when)) out.push({ label: i.name, detail: i.charges.regain === 'all' ? chargesBack(i.charges.max, i.charges.used) : `+${i.charges.regain} charges (roll)` });
  const over = restSpells(c, false).ended;
  if (over.length) out.push({ label: 'Spells on you', detail: `${over.join(', ')} end${over.length === 1 ? 's' : ''}` });
  if (restEndsConcentration(c, false)) out.push({ label: 'Concentration', detail: `${c.spellcasting.concentration} ends` });
  return out;
}

const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];

/** Everything a long rest will change, worked out by doing it. */
export function longRestLines(c: Character): RestLine[] {
  const after = longRest(c);
  const out: RestLine[] = [];
  if (c.hp.current !== after.hp.current) out.push({ label: 'Hit points', detail: `${c.hp.current} → ${after.hp.current}` });
  if (c.hp.temp) out.push({ label: 'Temp HP', detail: `${c.hp.temp} → 0` });
  const total = c.classes.reduce((n, k) => n + k.level, 0);
  const left = (x: Character) => x.classes.reduce((n, k) => n + k.level - k.hitDiceUsed, 0);
  if (left(c) !== left(after)) out.push({ label: 'Hit dice', detail: `${left(c)} → ${left(after)} of ${total}${c.edition === '2024' ? ' (all)' : ' (half back)'}` });
  const slots = c.spellcasting.slots.map((s, i) => (s.used > 0 ? `${ORD[i]} ${s.max - s.used}→${s.max}` : '')).filter(Boolean);
  if (c.spellcasting.pact.used > 0) slots.push(`pact ${c.spellcasting.pact.max - c.spellcasting.pact.used}→${c.spellcasting.pact.max}`);
  if (slots.length) out.push({ label: 'Spell slots', detail: slots.join(' · ') });
  const made = (c.spellcasting.made ?? []).reduce((n, x) => n + x, 0);
  if (made) out.push({ label: 'Font of Magic slots', detail: `${made} made slot${made > 1 ? 's' : ''} vanish` });
  for (const f of c.features) if (f.usesUsed > 0) out.push({ label: f.name, detail: usesBack(f, f.usesUsed) });
  if (c.spellcasting.restoreUsed) out.push({ label: 'Sorcerous Restoration', detail: '0 → 1 use' });
  if (c.exhaustion > 0) out.push({ label: 'Exhaustion', detail: `${c.exhaustion} → ${after.exhaustion}` });
  if (c.deathSaves.successes || c.deathSaves.failures) out.push({ label: 'Death saves', detail: 'cleared' });
  c.items.forEach((i, n) => {
    if (i.charges && after.items[n].charges!.used < i.charges.used) out.push({ label: i.name, detail: chargesBack(i.charges.max, i.charges.used) });
  });
  const over = restSpells(c, true).ended;
  if (over.length) out.push({ label: 'Spells on you', detail: `${over.join(', ')} end${over.length === 1 ? 's' : ''}` });
  if (c.spellcasting.concentration) out.push({ label: 'Concentration', detail: `${c.spellcasting.concentration} ends` });
  const groups = (c.followers ?? []).filter((f) => f.group?.some((x) => (x.current > 0 && x.current < f.hp.max) || x.temp)).map((f) => `${groupName(f)} back to ${f.hp.max} HP each`);
  const allies = (c.followers ?? []).filter((f) => f.block && !f.group && (f.hp.current < f.hp.max || f.hp.temp)).map((f) => (f.hp.current < f.hp.max ? `${f.name} ${f.hp.current}→${f.hp.max} HP` : `${f.name} (temp HP ends)`));
  allies.push(...groups);
  if (allies.length) out.push({ label: 'Allies', detail: allies.join(' · ') });
  return out;
}

/** Short rest with the sorcerer extras: 2014 20th-level Sorcerous Restoration (+4), and 2024's if chosen. */
export function shortRestAll(c: Character, restore: boolean): Character {
  let next = shortRest(c);
  const back = shortRestPoints(c);
  if (back) next = setPoints(next, sorceryPoints(next)!.left + back);
  if (restore && restoreAmount(c)) next = sorcerousRestoration(next);
  return next;
}

export { longRest, shortRest };
