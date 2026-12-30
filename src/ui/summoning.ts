import { createContext, useContext } from 'react';
import type { Spell } from '../lib/types';

/** A casting that brings creatures, picked under Cast but not paid yet: the slot is spent when they are summoned. */
export interface SummonCast { spell: Spell; key: string; level: number; label: string; metas: string[]; lines: string[] }

/** Opens the summoning page for a casting. The Sheet provides it, so Cast works from every page. */
export const SummonContext = createContext<((cast: SummonCast) => void) | null>(null);
export const useSummoning = () => useContext(SummonContext);
