import { createContext, useContext } from 'react';
import type { ItemSpell } from '../lib/itemSpells';
import type { Spell } from '../lib/types';

/** A casting that brings creatures, picked under Cast but not paid yet: the slot is spent when they are summoned. */
export interface SummonCast { spell: Spell; key: string; level: number; label: string; metas: string[]; lines: string[];
  /** Cast from a magic item: which one, and what it takes. */
  item?: { id: string; x: ItemSpell; cost: number } }

/** Opens the summoning page for a casting. The Sheet provides it, so Cast works from every page. */
export const SummonContext = createContext<((cast: SummonCast) => void) | null>(null);
export const useSummoning = () => useContext(SummonContext);
