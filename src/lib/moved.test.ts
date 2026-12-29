import { describe, expect, it } from 'vitest';
import { GOOGLE_ORIGINS } from '../config';
import { HOME, HOME_NAME, isOldAddress, nothingHere, thingsHere } from './moved';

describe('the old address', () => {
  it('is only the GitHub page, never the new site, the preview or a local run', () => {
    expect(isOldAddress('omershaul8.github.io')).toBe(true);
    for (const h of [HOME_NAME, 'palimpsest-tome.firebaseapp.com', 'localhost', 'claude.ai', '']) expect(isOldAddress(h)).toBe(false);
    expect(new URL(HOME).host).toBe(HOME_NAME);
    expect(GOOGLE_ORIGINS).toContain(new URL(HOME).origin);
  });
  it('sends on only when nothing can be left behind', () => {
    expect(nothingHere(null, null, 0)).toBe(true);
    expect(nothingHere('[]', null, 0)).toBe(true);
    expect(nothingHere('[{"id":"a"}]', null, 0)).toBe(false);
    expect(nothingHere('[{"id":', null, 0)).toBe(false);
    expect(nothingHere(null, '{"draft":{}}', 0)).toBe(false);
    expect(nothingHere(null, null, 2)).toBe(false);
    expect(nothingHere(null, null, null)).toBe(false);
  });
  it('counts in words', () => {
    expect(thingsHere(3, 0)).toBe('3 characters');
    expect(thingsHere(1, 2)).toBe('1 character and 2 books');
    expect(thingsHere(0, 0)).toBe('');
  });
});
