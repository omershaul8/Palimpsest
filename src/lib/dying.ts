// Death saves at 0 hit points: rolling them, becoming Stable after three successes, and what damage does then.
// The same in the 2014 and 2024 rules. Pure logic, no React.
import { activeItems, itemBonusParts, type Part } from './rules';
import { beyondDeath } from './rageCore';
import type { Character, DeathSaves } from './types';

export const NO_SAVES: DeathSaves = { successes: 0, failures: 0 };

type Down = Pick<Character, 'hp' | 'deathSaves'> & Partial<Pick<Character, 'rage' | 'features'>>;
/** Three failures, but a Zealot's rage goes on: death comes when it ends. */
export const isDoomed = (c: Down): boolean => c.hp.current <= 0 && c.deathSaves.failures >= 3 && beyondDeath(c);
/** Dead after three failures. */
export const isDead = (c: Down): boolean => c.hp.current <= 0 && c.deathSaves.failures >= 3 && !beyondDeath(c);
/** At 0 hit points and no longer dying. Three ticked successes on an older sheet count too. */
export const isStable = (c: Pick<Character, 'hp' | 'deathSaves'>): boolean =>
  c.hp.current <= 0 && c.deathSaves.failures < 3 && (!!c.deathSaves.stable || c.deathSaves.successes >= 3);

/** Three successes make you Stable, and becoming Stable clears both counts. */
export function countSaves(successes: number, failures: number): DeathSaves {
  if (failures >= 3) return { successes: Math.min(3, successes), failures: 3 };
  return successes >= 3 ? { ...NO_SAVES, stable: true } : { successes, failures };
}

/** Damage while at 0 hit points: a failed save (so no longer Stable), or death if it is as much as your hit point maximum. */
export function hurtWhileDown(s: DeathSaves, damage: number, max: number): DeathSaves {
  if (damage <= 0) return s;
  const now = s.stable || s.successes >= 3 ? NO_SAVES : s;
  return countSaves(now.successes, damage >= max ? 3 : now.failures + 1);
}

/** A death save has no ability modifier, only what items and feats add to saves. */
export const deathParts = (c: Character): Part[] => [...itemBonusParts(c, 'saves'), ...itemBonusParts(c, 'death')];

/** What changes the die itself: the Champion's Defy Death (advantage, 18 to 20 count as a 20) and the 2024 Periapt of Wound Closure (9 or lower is a 10). */
export function deathRules(c: Character): { advantage?: string; from20: number; low10?: string } {
  const defy = c.features.find((f) => /advantage on death saving throws/i.test(f.description) && /18.20 on a death saving throw/i.test(f.description));
  const low = activeItems(c).find((i) => /death saving throw, you can change a roll of 9 or lower to a 10/i.test(i.description ?? ''));
  return { from20: defy ? 18 : 20, ...(defy ? { advantage: `${defy.name}: advantage on death saves` } : {}), ...(low ? { low10: low.name } : {}) };
}

export interface DeathResult { saves: DeathSaves; hp: number; text: string; good: boolean }

/** What one death save does. `kept` is the die that counts, `total` includes bonuses. */
export function deathSave(c: Character, before: DeathSaves, kept: number, total: number): DeathResult {
  const rules = deathRules(c);
  if (kept >= rules.from20) return { saves: NO_SAVES, hp: 1, good: true, text: `${kept < 20 ? `${kept} counts as a 20 (${rules.advantage!.split(':')[0]}). ` : ''}You regain 1 hit point${beyondDeath(c) ? '' : ' and wake up'}.` };
  const raised = rules.low10 && kept <= 9;
  const ok = !raised && kept === 1 ? false : (raised ? total - kept + 10 : total) >= 10;
  const saves = countSaves(before.successes + (ok ? 1 : 0), before.failures + (ok ? 0 : kept === 1 ? 2 : 1));
  const why = raised ? `${rules.low10}: the ${kept} counts as a 10. ` : '';
  if (saves.stable) return { saves, hp: 0, good: true, text: `${why}Third success: you are Stable.` };
  if (saves.failures >= 3) return { saves, hp: 0, good: false, text: `${kept === 1 ? 'A 1 counts as two failures. ' : ''}Third failure: ${beyondDeath(c) ? 'you die when your rage ends at 0 hit points' : 'you die'}.` };
  return { saves, hp: 0, good: ok, text: ok ? `${why}Success, ${saves.successes} of 3.` : kept === 1 ? `Two failures, ${saves.failures} of 3.` : `Failure, ${saves.failures} of 3.` };
}
