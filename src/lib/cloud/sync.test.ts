import { beforeEach, describe, expect, it } from 'vitest';
import type { Book } from '../bookFile';
import { newCharacter, normalizeCharacter } from '../character';
import type { Character } from '../types';
import { AuthError, Drive, DriveError, explain } from './drive';
import { createFakeDrive, type FakeDrive } from './fakeDrive';
import { deviceName, DriveSync, fingerprint, freshState, keyOf } from './sync';

let cloud: FakeDrive;
beforeEach(() => { cloud = createFakeDrive(); });

/** A phone or tablet with its own storage, signed in to the same Drive. */
function device(name: string, start: Character[] = [], startBooks: Book[] = []) {
  const d = {
    chars: start,
    books: startBooks,
    clips: new Map<string, Blob>(),
    saved: JSON.stringify(freshState()),
    sync: null as unknown as DriveSync,
    names: () => d.chars.map((c) => c.name).sort(),
    edit: (id: string, change: Partial<Character>) => { d.chars = d.chars.map((c) => (c.id === id ? { ...c, ...change, updatedAt: Date.now() } : c)); },
    remove: (id: string) => { d.chars = d.chars.filter((c) => c.id !== id); d.sync.deleted(keyOf('char', id)); },
    get: (id: string) => d.chars.find((c) => c.id === id)!,
  };
  d.sync = new DriveSync(new Drive(cloud.fetch, () => 'token'), {
    characters: () => d.chars,
    putCharacter: (c, was) => {
      if (d.chars.find((x) => x.id === c.id) !== was) return false;
      d.chars = was ? d.chars.map((x) => (x === was ? c : x)) : [...d.chars, c];
      return true;
    },
    removeCharacter: (id) => { d.chars = d.chars.filter((c) => c.id !== id); },
    books: () => d.books,
    putBook: async (b) => { d.books = [...d.books.filter((x) => x.id !== b.id), b]; },
    removeBook: async (id) => { d.books = d.books.filter((b) => b.id !== id); },
    tidy: normalizeCharacter,
    readClip: async (id) => d.clips.get(id) ?? null,
    saveClip: async (id, blob) => { d.clips.set(id, blob); return true; },
  }, freshState(), (s) => { d.saved = JSON.stringify(s); }, name);
  return d;
}
const hero = (name: string) => newCharacter('2024', name);
const book = (id: string): Book => ({ id, name: `Book ${id}`, rules: '2024', on: true, addedAt: 1, entries: {} } as Book);
const live = (kind: string) => [...cloud.files.values()].filter((f) => f.appProperties?.pkind === kind && !cloud.isTrashed(f.id));

/** Two devices that both have Lyra. */
async function pair() {
  const lyra = hero('Lyra');
  const phone = device('Phone', [lyra]);
  phone.sync.answer(true);
  await phone.sync.run();
  const tablet = device('Tablet');
  await tablet.sync.run();
  return { phone, tablet, id: lyra.id };
}

describe('first sign-in', () => {
  it('asks before copying what was here, and sends nothing until then', async () => {
    const phone = device('Phone', [hero('Lyra'), hero('Borin')], [book('b')]);
    const r = await phone.sync.run();
    expect(r.ask).toHaveLength(3);
    expect(cloud.files.size).toBe(0);
    phone.sync.answer(true);
    expect((await phone.sync.run()).ask).toEqual([]);
    expect(live('char')).toHaveLength(2);
    expect(live('book')).toHaveLength(1);
    expect(live('root')).toHaveLength(1);
    expect(phone.sync.waiting()).toEqual([]);
  });

  it('"Not now" keeps those here only, new characters still sync', async () => {
    const phone = device('Phone', [hero('Lyra')]);
    await phone.sync.run();
    phone.sync.answer(false);
    phone.chars = [...phone.chars, hero('Sable')];
    await phone.sync.run();
    expect(live('char').map((f) => f.name)).toEqual(['Sable.character.json']);
    expect(phone.sync.waiting()).toEqual([]);
    phone.sync.answer(true);
    await phone.sync.run();
    expect(live('char')).toHaveLength(2);
  });

  it('a device with nothing gets everything, with books and clips', async () => {
    const lyra = { ...hero('Lyra'), portrait: { main: 'x', effects: true, clips: { main: { id: 'clip-abc-def', video: true, crop: { x: 0, y: 0, w: 1, h: 1 } } } } } as Character;
    const phone = device('Phone', [lyra], [book('b')]);
    phone.clips.set('clip-abc-def', new Blob([new Uint8Array(5 * 1024 * 1024).fill(7)], { type: 'video/mp4' }));
    phone.sync.answer(true);
    await phone.sync.run();
    const tablet = device('Tablet');
    expect((await tablet.sync.run()).pulled).toBe(2);
    expect(tablet.names()).toEqual(['Lyra']);
    expect(tablet.books.map((b) => b.id)).toEqual(['b']);
    expect(tablet.clips.get('clip-abc-def')?.size).toBe(5 * 1024 * 1024);
    expect(fingerprint(tablet.chars[0])).toBe(fingerprint(phone.chars[0]));
  });
});

describe('two devices', () => {
  it('a change travels, and nothing is sent when nothing changed', async () => {
    const { phone, tablet, id } = await pair();
    phone.edit(id, { name: 'Lyra the Bold' });
    await phone.sync.run();
    await tablet.sync.run();
    expect(tablet.names()).toEqual(['Lyra the Bold']);
    cloud.calls.length = 0;
    await phone.sync.run();
    await tablet.sync.run();
    expect(cloud.calls).toHaveLength(2);
  });

  it('opening a character is no change', async () => {
    const { phone, id } = await pair();
    phone.edit(id, { openedAt: 5 });
    expect(phone.sync.waiting()).toEqual([]);
  });

  for (const choice of ['here', 'there', 'both'] as const) {
    it(`changed on both: "${choice}" ends with the same characters everywhere`, async () => {
      const { phone, tablet, id } = await pair();
      phone.edit(id, { name: 'Phone Lyra' });
      tablet.edit(id, { name: 'Tablet Lyra' });
      await tablet.sync.run();
      const r = await phone.sync.run();
      expect(r.conflicts).toHaveLength(1);
      expect(r.conflicts[0].device).toBe('Tablet');
      expect(phone.names()).toEqual(['Phone Lyra']);
      await phone.sync.settle(r.conflicts[0], choice);
      expect((await phone.sync.run()).conflicts).toEqual([]);
      expect((await tablet.sync.run()).conflicts).toEqual([]);
      const want = { here: ['Phone Lyra'], there: ['Tablet Lyra'], both: ['Phone Lyra (phone)', 'Tablet Lyra'] }[choice];
      expect(phone.names()).toEqual(want);
      expect(tablet.names()).toEqual(want);
    });
  }

  it('the same change on both is no conflict', async () => {
    const { phone, tablet, id } = await pair();
    phone.edit(id, { name: 'Same' });
    tablet.edit(id, { name: 'Same' });
    await phone.sync.run();
    expect((await tablet.sync.run()).conflicts).toEqual([]);
    expect(tablet.sync.waiting()).toEqual([]);
  });

  it('never overwrites a file another device wrote during the run', async () => {
    const { phone, tablet, id } = await pair();
    phone.edit(id, { name: 'Phone Lyra' });
    tablet.edit(id, { name: 'Tablet Lyra' });
    // The tablet writes between the phone's list and the phone's own write.
    const real = cloud.fetch;
    let once = true;
    const drive = new Drive(async (url, init) => {
      const res = await real(url, init);
      if (once) { once = false; await tablet.sync.run(); }
      return res;
    }, () => 'token');
    (phone.sync as unknown as { drive: Drive }).drive = drive;
    await phone.sync.run();
    expect((await phone.sync.run()).conflicts).toHaveLength(1);
  });
});

describe('deleting', () => {
  it('deletes on the other device too', async () => {
    const { phone, tablet, id } = await pair();
    phone.remove(id);
    await phone.sync.run();
    await tablet.sync.run();
    expect(tablet.names()).toEqual([]);
    expect(live('char')).toEqual([]);
  });

  it('a change made elsewhere meanwhile wins over the delete', async () => {
    const { phone, tablet, id } = await pair();
    tablet.edit(id, { name: 'Still here' });
    await tablet.sync.run();
    phone.remove(id);
    await phone.sync.run();
    expect(phone.names()).toEqual(['Still here']);
  });

  it('an unsent change survives a delete on the other device', async () => {
    const { phone, tablet, id } = await pair();
    phone.remove(id);
    await phone.sync.run();
    tablet.edit(id, { name: 'Played on' });
    await tablet.sync.run();
    await phone.sync.run();
    expect(phone.names()).toEqual(['Played on']);
  });

  it('a file trashed or removed by hand in Drive never deletes a character', async () => {
    const { phone, tablet, id } = await pair();
    live('char')[0].trashed = true;
    await phone.sync.run();
    expect(phone.names()).toEqual(['Lyra']);
    expect(live('char')).toHaveLength(1);
    cloud.files.clear();
    await tablet.sync.run();
    expect(tablet.get(id).name).toBe('Lyra');
    expect(live('char')).toHaveLength(1);
  });

  it('a character missing here without being deleted comes back', async () => {
    const { phone } = await pair();
    phone.chars = [];
    await phone.sync.run();
    expect(phone.names()).toEqual(['Lyra']);
  });

  it('deletes both files when two devices each made one', async () => {
    const { phone, id } = await pair();
    const f = live('char')[0];
    cloud.files.set('double', { ...f, id: 'double', modifiedTime: '2020-01-01T00:00:00Z' });
    phone.remove(id);
    await phone.sync.run();
    await phone.sync.run();
    expect(phone.names()).toEqual([]);
  });
});

describe('trouble', () => {
  it('offline: nothing is lost and it is sent later', async () => {
    const { phone, tablet, id } = await pair();
    phone.edit(id, { name: 'Offline Lyra' });
    cloud.failNext = 1;
    await expect(phone.sync.run()).rejects.toThrow();
    expect(phone.sync.waiting()).toEqual([keyOf('char', id)]);
    await phone.sync.run();
    await tablet.sync.run();
    expect(tablet.names()).toEqual(['Offline Lyra']);
  });

  it('a sign-in that ran out says so', async () => {
    const { phone } = await pair();
    cloud.expired = true;
    await expect(phone.sync.run()).rejects.toBeInstanceOf(AuthError);
  });

  it('a damaged file leaves the other characters alone', async () => {
    const { phone, tablet } = await pair();
    phone.chars = [...phone.chars, hero('Borin')];
    await phone.sync.run();
    const f = live('char').find((x) => x.name.startsWith('Borin'))!;
    cloud.files.get(f.id)!.content = new Blob(['{oops']);
    phone.edit(phone.chars[0].id, { name: 'Lyra II' });
    await phone.sync.run();
    const r = await tablet.sync.run();
    expect(r.problem).toContain('Borin');
    expect(tablet.names()).toEqual(['Lyra II']);
  });

  it('an update of the app that tidies sheets is no change', async () => {
    const { phone } = await pair();
    const stored = JSON.parse(JSON.stringify(phone.chars));
    phone.chars = phone.chars.map((c) => ({ ...c, brandNewField: 1 } as unknown as Character));
    phone.sync.opened(stored);
    expect(phone.sync.waiting()).toEqual([]);
  });

  it('remembers where it was after a restart', async () => {
    const { phone } = await pair();
    phone.sync.state = JSON.parse(phone.saved);
    cloud.calls.length = 0;
    await phone.sync.run();
    expect(cloud.calls).toEqual(['GET /drive/v3/files']);
  });
});

it('names devices', () => {
  expect(deviceName('Mozilla/5.0 (Linux; Android 16; SM-S942B) AppleWebKit Mobile Safari')).toBe('Phone');
  expect(deviceName('Mozilla/5.0 (Linux; Android 16; SM-X710) AppleWebKit Safari')).toBe('Tablet');
  expect(deviceName('Mozilla/5.0 (Macintosh; Intel Mac OS X)', true)).toBe('iPad');
  expect(deviceName('Mozilla/5.0 (Windows NT 10.0)')).toBe('Computer');
});

describe('what Google answered', () => {
  const answer = async (status: number, body: string) => {
    const e = await new Drive(async () => new Response(body, { status }), () => 'token').find('x').catch((x) => x);
    return e as DriveError;
  };
  const google = (reason: string, message: string) => JSON.stringify({ error: { code: 403, message, errors: [{ reason, message }] } });

  it('says why in plain words', async () => {
    expect(explain(await answer(403, google('storageQuotaExceeded', 'x')))).toBe('Your Google Drive is full.');
    expect(explain(await answer(403, google('accessNotConfigured', 'Google Drive API has not been used in project 123 before or it is disabled.')))).toContain('(Google project 123)');
    expect(explain(await answer(403, google('insufficientPermissions', 'x')))).toContain('isn’t allowed');
    expect(explain(await answer(403, google('odd', 'Something odd. See https://a.b/c')))).toBe('Google Drive says: Something odd. See (403, odd)');
    expect(explain(await answer(404, 'nope'))).toBe('Google Drive says: nope (404)');
  });

  it('too many requests is not an error, it is tried again', async () => {
    expect((await answer(403, google('userRateLimitExceeded', 'x'))).passing).toBe(true);
    expect((await answer(403, google('storageQuotaExceeded', 'x'))).passing).toBe(false);
  });
});
