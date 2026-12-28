import { describe, expect, it } from 'vitest';
import { CHANGES } from '../data/changes';
import { isNewer } from './updates';
import { changesBetween, newsFor } from './whatsNew';

const all = ['1.205', '1.203', '1.202', '1.200', '1.99'].map((version) => ({ version, lines: [version] }));
const names = (list: { version: string }[] | undefined) => list?.map((c) => c.version);

describe('what’s new', () => {
  it('lists every version in between, with the latest and without the one before', () => {
    expect(names(changesBetween(all, '1.200', '1.205'))).toEqual(['1.205', '1.203', '1.202']);
    expect(names(changesBetween(all, '1.201', '1.203'))).toEqual(['1.203', '1.202']);
  });
  it('says nothing when there is nothing new', () => {
    expect(newsFor(all, '1.205', true, '1.205')).toBeNull();
    expect(newsFor(all, '1.203', true, '1.204')).toBeNull();
    expect(newsFor(all, '1.205', true, '1.203')).toBeNull();
  });
  it('says nothing to someone new, and starts at 1.200 for those who come from before it kept track', () => {
    expect(newsFor(all, null, false, '1.205')).toBeNull();
    const n = newsFor(all, null, true, '1.202');
    expect(n?.from).toBeNull();
    expect(names(n?.changes)).toEqual(['1.202', '1.200']);
  });
  it('has its list in order, newest first, with words in every entry', () => {
    CHANGES.forEach((c, i) => {
      if (i) expect(isNewer(CHANGES[i - 1].version, c.version)).toBe(true);
      expect(c.lines.length).toBeGreaterThan(0);
      expect(c.lines.every((l) => l.trim())).toBe(true);
    });
  });
});
