import { describe, expect, it } from 'vitest';
import { installGuide } from './installSteps';

const phone = (rest: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest} Mobile/15E148 Safari/604.1`;
const droid = (rest: string, extra = '') => `Mozilla/5.0 (Linux; Android 16; SM-S942B${extra}) AppleWebKit/537.36 (KHTML, like Gecko) ${rest} Mobile Safari/537.36`;
const mac = (rest: string) => `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest}`;

describe('install steps', () => {
  it('tells the browsers apart', () => {
    const title = (agent: string, touch = 0) => installGuide(agent, touch).title;
    expect(title(phone('Version/27.0'))).toBe('iPhone · Safari');
    expect(title(phone('CriOS/143.0'))).toBe('iPhone · Chrome');
    expect(title(phone('FxiOS/145.0'))).toBe('iPhone · Firefox');
    expect(title(phone('EdgiOS/143.0'))).toBe('iPhone · Edge');
    expect(title(droid('SamsungBrowser/29.0 Chrome/136.0'))).toBe('Samsung Internet');
    expect(title(droid('Chrome/143.0'))).toBe('Android · Chrome');
    expect(title(droid('Chrome/143.0') + ' EdgA/143.0')).toBe('On Android');
    expect(title('Mozilla/5.0 (Android 16; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0')).toBe('Android · Firefox');
    expect(title('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36')).toBe('Chrome');
    expect(title('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36 Edg/143.0')).toBe('Edge');
    expect(title(mac('Version/27.0 Safari/605.1.15'))).toBe('Mac · Safari');
    expect(title(mac('Version/27.0 Safari/605.1.15'), 5)).toBe('iPad · Safari');
  });
  it('starts with the three lines in the new Safari, and with Share in older ones', () => {
    expect(installGuide(phone('Version/27.0')).steps[0].icon).toBe('page');
    expect(installGuide(phone('Version/26.1')).steps[0].icon).toBe('share');
    expect(installGuide(phone('Version/18.5')).steps[0].hint).toBeUndefined();
  });
  it('sends pages inside other apps, and Firefox on a computer, to a browser that can', () => {
    expect(installGuide(phone('Instagram 400.0')).elsewhere).toBe(true);
    expect(installGuide(droid('Version/4.0 Chrome/143.0', '; wv')).elsewhere).toBe(true);
    expect(installGuide('Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0').elsewhere).toBe(true);
    expect(installGuide(droid('Chrome/143.0')).elsewhere).toBeUndefined();
  });
  it('says where the characters stay, on Apple devices only', () => {
    expect(installGuide(phone('Version/27.0')).startsEmpty).toBe('Safari');
    expect(installGuide(phone('CriOS/143.0')).startsEmpty).toBe('Chrome');
    expect(installGuide(phone('EdgiOS/143.0')).startsEmpty).toBe('Edge');
    expect(installGuide(droid('Chrome/143.0')).startsEmpty).toBeUndefined();
  });
});
