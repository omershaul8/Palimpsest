// A new turn begins: the actions come back, and a rage that nothing kept going is about to end. Pure logic, no React.
import { named } from './rageCore';
import { newTurn } from './turn';
import type { Character } from './types';

/** Changes the sheet it is given, and returns it. Every "New turn" button goes through here. */
export function passTurn(d: Character): Character {
  const { struck, attacks, strikes, nick, hurt } = d.turn;
  if (d.rage && !d.rage.saving) {
    const attacked = !!(struck || attacks || strikes || nick);
    // 2014: an attack or damage keeps it. 2024: it lasts to the end of your next turn, and damage doesn't count.
    const kept = attacked || !!named(d, 'persistent rage') || (d.edition === '2014' ? !!hurt : !!d.rage.fresh);
    const { fresh: _fresh, ...rage } = d.rage;
    d.rage = kept ? rage : { ...rage, fading: true };
  }
  d.turn = newTurn();
  return d;
}
