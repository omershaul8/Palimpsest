import { describe, expect, it } from 'vitest';
import { ANY_FILE, needsFilesButton, withKind } from './picked';

describe('picked files', () => {
  it('shows the files button on Android only', () => {
    expect(needsFilesButton('Mozilla/5.0 (Linux; Android 16; SM-S942B) AppleWebKit/537.36 Chrome/143 Mobile')).toBe(true);
    expect(needsFilesButton('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Safari/604.1')).toBe(false);
    expect(needsFilesButton('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143')).toBe(false);
  });
  it('works out a missing kind from the name', () => {
    expect(withKind(new File(['x'], 'Hero.MP4', { type: '' })).type).toBe('video/mp4');
    expect(withKind(new File(['x'], 'hero.big.jpeg', { type: ANY_FILE })).type).toBe('image/jpeg');
  });
  it('leaves other files alone', () => {
    const known = new File(['x'], 'a.png', { type: 'image/webp' });
    expect(withKind(known)).toBe(known);
    const odd = new File(['x'], 'notes', { type: '' });
    expect(withKind(odd)).toBe(odd);
  });
});
