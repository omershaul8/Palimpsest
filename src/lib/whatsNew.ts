import { isNewer } from './updates';

export interface Change { version: string; lines: string[] }

/** The last version that didn't keep track of what the player had seen. */
export const BEFORE_NEWS = '1.199';

/** The changes after version `from`, up to and including `to`. */
export const changesBetween = (all: Change[], from: string, to: string): Change[] =>
  all.filter((c) => isNewer(c.version, from) && !isNewer(c.version, to));

export interface News { from: string | null; changes: Change[] }

/**
 * What to tell when the app opens, or null. `seen` = the version whose news was last seen. Without one, someone who already has characters
 * comes from a version that didn't keep track yet (`from` is then null: which one isn't known), and anyone else is new here.
 */
export function newsFor(all: Change[], seen: string | null, hasCharacters: boolean, now: string): News | null {
  if (!seen && !hasCharacters) return null;
  const changes = changesBetween(all, seen ?? BEFORE_NEWS, now);
  return changes.length ? { from: seen, changes } : null;
}
