import { describe, expect, it } from 'vitest';
import { matches } from './search';

describe('matches', () => {
  it('finds everything when nothing is typed', () => {
    expect(matches('', 'Fighter')).toBe(true);
    expect(matches('   ', 'Fighter')).toBe(true);
  });
  it('ignores capitals, accents and extra spaces', () => {
    expect(matches(' FIGH ', 'Fighter')).toBe(true);
    expect(matches('elan', 'Élan Guard')).toBe(true);
  });
  it('ignores hyphens and apostrophes', () => {
    expect(matches('net mender', 'Net-Mender')).toBe(true);
    expect(matches('net-mender', 'Net Mender')).toBe(true);
    expect(matches('sailors', 'Sailor’s Luck')).toBe(true);
    expect(matches("sailor's", 'Sailor’s Luck')).toBe(true);
  });
  it('needs every word, in any order and in any of the texts', () => {
    expect(matches('stealth criminal', 'Criminal', 'Sleight of Hand, Stealth')).toBe(true);
    expect(matches('stealth sage', 'Criminal', 'Sleight of Hand, Stealth')).toBe(false);
  });
  it('leaves missing texts out', () => {
    expect(matches('undefined', 'Bard', undefined, null)).toBe(false);
  });
});
