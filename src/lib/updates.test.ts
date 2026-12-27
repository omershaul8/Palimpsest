import { describe, expect, it } from 'vitest';
import { isNewer, scriptOf } from './updates';

describe('updates', () => {
  it('compares versions as numbers, not as words', () => {
    expect(isNewer('1.164', '1.163')).toBe(true);
    expect(isNewer('1.1000', '1.999')).toBe(true);
    expect(isNewer('2.0', '1.999')).toBe(true);
    expect(isNewer('1.163', '1.163')).toBe(false);
    expect(isNewer('1.99', '1.163')).toBe(false);
  });
  it('ignores anything else', () => {
    for (const x of [undefined, null, 164, '', 'new', '<!doctype html>']) expect(isNewer(x, '1.1')).toBe(false);
  });
  it("finds the app's script in the page", () => {
    expect(scriptOf('<script type="module" crossorigin src="./assets/index-Dk3_x-9a.js"></script>')).toBe('index-Dk3_x-9a.js');
    expect(scriptOf('<p>Not found</p>')).toBeNull();
  });
});
