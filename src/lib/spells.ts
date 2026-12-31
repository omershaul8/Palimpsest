import { newId } from './character';
import { spellListsOf, withSubclassMagic, type Srd, type SrdSpell } from './srd';
import type { Character, Spell } from './types';

export const SCHOOLS = ['Abjuration', 'Conjuration', 'Divination', 'Enchantment', 'Evocation', 'Illusion', 'Necromancy', 'Transmutation'] as const;
export const LEVEL_LABEL = ['Cantrip', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];

/** A character spell filled in from a rules spell. */
export function srdSpell(s: SrdSpell): Omit<Spell, 'id'> {
  return {
    srdId: s.id, name: s.name, level: s.level, concentration: s.concentration, ritual: s.ritual, prepared: true,
    school: s.school, castingTime: s.castingTime, range: s.range, components: s.components, material: s.material || undefined,
    duration: s.duration, description: s.desc, higher: s.higher || undefined, ...(s.edition ? { edition: s.edition } : {}), ...(s.ownId ? { ownId: s.ownId } : {}),
  };
}

/** Class ids of the character's classes, matched by name ("Fighter" → "fighter"). */
export const classIds = (c: Character): string[] =>
  c.classes.map((k) => (k.classId?.includes(':') ? k.classId : k.name.trim().toLowerCase().replace(/\s+/g, '-'))).filter(Boolean);

export interface SpellFilter { q: string; level: number | null; mineOnly: boolean; book?: string | null }

/** Rules spells for the picker: search by name, level, and the character's classes. */
export function findSpells(srd: Srd, c: Character, f: SpellFilter): SrdSpell[] {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  // A class or subclass can learn from another class's list.
  const own = c.classes.flatMap((k) => srd.classes.filter((x) => x.id === k.classId).map((x) => withSubclassMagic(x, x.subclasses.find((s) => s.id === k.subclassId) ?? null)));
  const mine = [...classIds(c), ...own.flatMap(spellListsOf)];
  // A 2014 patron's expanded list counts as warlock spells.
  const extra = new Set([...(c.features ?? []).flatMap((f) => f.spellList ?? []), ...srd.classes.filter((k) => mine.includes(k.id)).flatMap((k) => k.subclasses)
    .filter((s) => s.expandedList && c.classes.some((k) => k.subclassId === s.id || k.subclass === s.name)).flatMap((s) => s.spells.map((x) => x.id))]);
  return srd.spells
    .filter((s) => (f.book === undefined || f.book === null || (s.book ?? '') === f.book) && (f.level === null || s.level === f.level)
      && (!f.mineOnly || !mine.length || s.classes.some((k) => mine.includes(k)) || extra.has(s.id))
      && words.every((w) => s.name.toLowerCase().includes(w)))
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

/** Adding a spell the character already has does nothing. */
export function addSpell(c: Character, spell: Omit<Spell, 'id'> & { id?: string }): Character {
  if (spell.srdId && c.spells.some((s) => s.srdId === spell.srdId || s.ownId === spell.srdId || (spell.ownId && s.srdId === spell.ownId))) return c;
  return { ...c, spells: [...c.spells, { ...spell, id: spell.id ?? newId() }] };
}

export const hasSpell = (c: Character, srdId: string): boolean => c.spells.some((s) => s.srdId === srdId || s.ownId === srdId);

/** "Evocation cantrip", "3rd-level Evocation" (2014) or "Level 3 Evocation" (2024). */
export function spellLine(s: Pick<Spell, 'level' | 'school' | 'edition'>, own: Character['edition']): string {
  const edition = s.edition ?? own;
  const school = s.school ?? '';
  if (s.level === 0) return `${school} cantrip`.trim();
  return edition === '2024' ? `Level ${s.level} ${school}`.trim() : `${LEVEL_LABEL[s.level]}-level ${school.toLowerCase()}`.trim();
}

/** Spells cast as a reaction ("1 reaction" in 2014, "Reaction, which you take when…" in 2024). */
export const isReactionSpell = (s: { castingTime?: string }): boolean => /^\s*(1 )?reaction\b/i.test(s.castingTime ?? '');

/** The casting time for a list row: "Reaction, which you take when…" is just "Reaction" there; the card has the rest. */
export const shortTime = (time = ''): string => time.replace(/^((?:1 )?reaction),.*$/is, '$1');
