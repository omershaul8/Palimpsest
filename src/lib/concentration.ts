import type { Character, ConcEnded, Follower, Spell } from './types';
import { endedSummons } from './followers';
import { STOPS } from './reactions';
import { plural, standing, turnsHostile } from './summons';

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** The creatures a concentration spell keeps here. */
export const heldBy = (c: Character, spell: string): Follower[] => (c.followers ?? []).filter((f) => f.spell?.concentration && same(f.spell.name, spell));
const living = (f: Follower): number => (f.group ? standing(f) : f.block && f.hp.current <= 0 ? 0 : 1);
const alive = (c: Character, spell: string): number => heldBy(c, spell).reduce((n, f) => n + living(f), 0);
/** What broke it, against a spell you let go of or that ran out: the 2014 Conjure Elemental and Conjure Fey tell them apart. */
export const isBroken = (why?: ConcEnded['why']): boolean => why === 'save' || why === 'hp' || why === 'condition' || why === 'cast' || why === 'rage';

/** Ends the concentration on a draft of the character and notes why, for the pop-up. */
export function endConcentration(d: Character, why: ConcEnded['why'], spell = d.spellcasting.concentration, detail?: string): void {
  if (!spell) return;
  d.spellcasting.concentration = '';
  d.concEnded = { spell, why, ...(detail ? { detail } : {}) };
}

const ownName = (f: Follower) => f.name !== f.block?.name;
const lower = (f: Follower) => (ownName(f) ? f.name : f.name.toLowerCase());
/** "The 8 wolves vanish.", or what else happens to the spell's creatures. Empty without living ones. */
export function creaturesEnd(c: Character, spell: string, broken: boolean, whose: 'The' | 'Your' = 'The'): string {
  const list = heldBy(c, spell).filter((f) => living(f) > 0);
  if (!list.length) return '';
  const names = list.map((f) => {
    const n = living(f);
    if (n > 1) return ownName(f) ? `${f.name} (${n})` : `${whose.toLowerCase()} ${n} ${plural(f.name).toLowerCase()}`;
    return ownName(f) ? f.name : `${whose.toLowerCase()} ${lower(f)}`;
  });
  const who = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  const start = who[0].toUpperCase() + who.slice(1);
  const one = list.length === 1 && living(list[0]) === 1;
  if (broken && list.every((f) => turnsHostile(c, f))) return one ? `${start} stays and turns on you. It vanishes an hour after you summoned it.` : `${start} stay and turn on you. They vanish an hour after you summoned them.`;
  if (same(spell, 'Animate Objects')) return one ? `${start} turns back into an ordinary object.` : `${start} turn back into ordinary objects.`;
  if (same(spell, 'Giant Insect') && list.every((f) => (f.edition ?? c.edition) === '2014')) return one ? `${start} shrinks back to normal size.` : `${start} shrink back to normal size.`;
  return `${start} ${one ? 'vanishes' : 'vanish'}.`;
}

/** The spell's creatures leave; the ones that turn on you stay, marked. */
export function letGo(c: Character, spell: string, broken: boolean): Character {
  const held = new Set(heldBy(c, spell).map((f) => f.id));
  if (!held.size) return c;
  return {
    ...c, followers: c.followers!.flatMap((f) => (!held.has(f.id) ? [f]
      : broken && turnsHostile(c, f) && living(f) > 0 ? [{ ...f, spell: { ...f.spell!, concentration: false, turned: true } }] : [])),
  };
}

/** Casting this ends another concentration: which spell, and what happens to its creatures. Null when nothing is lost. */
export function castEnds(c: Character, s: Pick<Spell, 'name' | 'concentration'>): { spell: string; text: string } | null {
  const spell = c.spellcasting.concentration;
  if (!s.concentration || !spell) return null;
  const text = creaturesEnd(c, spell, true, 'Your');
  return same(spell, s.name) && !text ? null : { spell, text };
}

/** More creatures for the casting you already concentrate on, without a slot: only while it has room for them. Objects of different sizes share one casting. */
export function joinsCasting(c: Character, spell: string, count: number, most: number): boolean {
  if (!same(c.spellcasting.concentration, spell)) return false;
  return same(spell, 'Animate Objects') || heldBy(c, spell).reduce((n, f) => n + (f.group?.length ?? 1), 0) + count <= most;
}

/** Why it ended, in a sentence. */
export function endReason(n: ConcEnded | undefined): string {
  switch (n?.why) {
    case 'save': return 'You failed the save.';
    case 'hp': return 'You dropped to 0 HP.';
    case 'condition': return `You’re ${n.detail?.toLowerCase()}.`;
    case 'rest': return n.detail === 'long' ? 'It doesn’t last through a long rest.' : 'It ran out during your rest.';
    case 'rage': return 'You can’t concentrate while raging.';
    case 'stop': return 'You stopped concentrating.';
    default: return '';
  }
}

/**
 * Looks at every change of the sheet: a condition that leaves you incapacitated ends concentration, and the pop-up gets its note
 * (`concEnded`) or loses it again when the spell is back.
 */
export function watchConcentration(before: Character, after: Character): Character {
  const held = before.spellcasting.concentration;
  let c = after;
  const change = (fn: (d: Character) => void) => { c = { ...c, spellcasting: { ...c.spellcasting } }; fn(c); };
  const stop = c.spellcasting.concentration && c.conditions.find((k) => STOPS.includes(k) && !before.conditions.includes(k));
  if (stop) change((d) => endConcentration(d, 'condition', undefined, stop));
  const now = c.spellcasting.concentration;
  if (held && !now && !c.concEnded) change((d) => { d.concEnded = { spell: held, why: before.hp.current > 0 && c.hp.current <= 0 ? 'hp' : 'stop' }; });
  // The last creature of the spell died or was removed while you still concentrate on it.
  if (held && now === held && !c.concEnded && alive(before, held) > 0 && alive(c, held) === 0) {
    const was = heldBy(before, held);
    const last = was.find((f) => living(f) > 0)!;
    const many = was.length > 1 || (last.group?.length ?? 1) > 1;
    const detail = ownName(last) && !many ? `${last.name} is gone` : `Your ${many ? 'last ' : ''}${lower(last)} is gone`;
    change((d) => { d.concEnded = { spell: held, why: 'gone', detail }; });
  }
  const n = c.concEnded;
  if (n) {
    const over = n.why === 'gone' ? !now || !same(now, n.spell) || alive(c, n.spell) > 0
      : same(now, n.spell)
        // You know already: the roll card or the Rage box said so, or you stopped it yourself. Only the creatures are worth a question.
        || ((n.why === 'save' || n.why === 'stop' || n.why === 'rage') && alive(c, n.spell) === 0);
    if (over) { change((d) => { delete d.concEnded; }); if (n.why !== 'gone' && !same(now, n.spell)) c = letGo(c, n.spell, false); }
  }
  return c;
}

/** What the pop-up asks now, if anything. Creatures of a spell that ended without a note (older characters) are asked about too. */
export function concQuestion(c: Character): ConcEnded | null {
  if (c.concEnded) return c.concEnded;
  const left = endedSummons(c)[0];
  return left ? { spell: left.spell!.name, why: 'other' } : null;
}
/** Accept it: the creatures go (or turn on you), and "gone" stops the concentration. */
export function acceptEnd(c: Character, n: ConcEnded): Character {
  const { concEnded: _asked, ...rest } = letGo(c, n.spell, isBroken(n.why));
  return n.why === 'gone' ? { ...rest, spellcasting: { ...rest.spellcasting, concentration: '' } } : rest;
}
/** Undo it: concentrating again, with the creatures. For "gone": keep concentrating. */
export function undoEnd(c: Character, n: ConcEnded): Character {
  const { concEnded: _asked, ...rest } = c;
  return { ...rest, spellcasting: { ...rest.spellcasting, concentration: n.spell } };
}
