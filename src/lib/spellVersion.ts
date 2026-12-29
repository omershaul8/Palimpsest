// Which rules spell a spell on the sheet is, in either edition's version. Kept apart from editions.ts so rules.ts can load it.
import type { Character, Spell } from './types';

/** Is this spell on the sheet the one with this id, in either version? */
export const spellIs = (s: Pick<Spell, 'srdId' | 'ownId'>, id: string | undefined): boolean => !!id && (s.srdId === id || s.ownId === id);
/** The rules ids of the sheet's spells; a spell of the other edition also counts as this edition's version of it. */
export const spellIds = (c: Pick<Character, 'spells'>): string[] => c.spells.flatMap((s) => [s.srdId, s.ownId]).filter((x): x is string => !!x);

