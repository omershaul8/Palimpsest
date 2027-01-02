// Effects of an item that the player turns on and off, each with its own tick box and cost (Omer, project files item-form/round3-effects.png).
// Bonuses keep `on` themselves; extra damage with the "Switch" setting does too (`lit` on the item is from before v1.247).
import { modText, onHitText } from './items';
import { fitHp } from './rules';
import type { Character, Item, OnHit } from './types';

export interface ItemEffect { at: 'modifiers' | 'onHit'; i: number; text: string; about?: string; cost: number; on: boolean }

export const hitIsOn = (it: Item, o: OnHit): boolean => !!o.lasting && (o.on ?? !!it.lit);

export const effectsOf = (it: Item): ItemEffect[] => [
  ...(it.modifiers ?? []).flatMap((m, i) => (m.switch ? [{ at: 'modifiers' as const, i, text: modText(m), about: m.about?.trim(), cost: it.charges ? m.charges ?? 0 : 0, on: !!m.on }] : [])),
  ...(it.onHit ?? []).flatMap((o, i) => (o.lasting ? [{ at: 'onHit' as const, i, text: `${onHitText({ ...o, charges: undefined })} on a hit`, about: o.about?.trim(), cost: it.charges ? o.charges ?? 0 : 0, on: hitIsOn(it, o) }] : [])),
];

const count = (n: number) => `${n} charge${n === 1 ? '' : 's'}`;

/** Why it can't be turned on now, or nothing. Turning off always works. */
export function effectBlocked(it: Item, e: ItemEffect): string {
  // A weapon's own extra damage never asked for the equipped tick.
  if (!it.equipped && !(e.at === 'onHit' && it.weapon)) return 'Equip it first';
  if (it.requiresAttunement && !it.attuned) return 'Attune to it first';
  const left = it.charges ? it.charges.max - it.charges.used : 0;
  return e.cost > left ? `Needs ${count(e.cost)}, ${left} left` : '';
}

/** What holds every switch on the item back, or nothing: then it is said once, above them, and each line keeps its cost. */
export function allBlocked(it: Item): string {
  const reasons = new Set(effectsOf(it).map((e) => effectBlocked(it, { ...e, cost: 0 })));
  return reasons.size === 1 ? [...reasons][0] : '';
}

/** The small line under an effect. */
export function effectLine(it: Item, e: ItemEffect): string {
  const no = effectBlocked(it, { ...e, cost: e.on ? 0 : e.cost });
  if (e.on) return no ? 'On, but it doesn’t count now' : 'On';
  const said = no && no === allBlocked(it);
  return (!said && no) || (e.cost ? `Costs ${count(e.cost)}` : it.charges ? 'Costs nothing' : 'Off');
}

/** Turn an effect on, which takes its charges, or off, which gives none back. */
export function turnEffect(c: Character, itemId: string, at: ItemEffect['at'], i: number, on: boolean): Character {
  const it = c.items.find((x) => x.id === itemId);
  const e = it && effectsOf(it).find((x) => x.at === at && x.i === i);
  if (!it || !e || e.on === on || (on && effectBlocked(it, e))) return c;
  const next: Item = { ...it, [at]: (it[at] as object[]).map((x, k) => (k === i ? { ...x, on } : x)) };
  if (on && e.cost) next.charges = { ...it.charges!, used: it.charges!.used + e.cost };
  return fitHp({ ...c, items: c.items.map((x) => (x === it ? next : x)) });
}
