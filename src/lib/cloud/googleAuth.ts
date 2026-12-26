import { GOOGLE_CLIENT_ID, GOOGLE_ORIGINS } from '../../config';
import type { FetchFn } from './drive';
import type { FakeDrive } from './fakeDrive';

/**
 * Google sign-in with Google Identity Services (token model): the browser gets an access token that lasts about an hour,
 * limited to files this app made (`drive.file`). There is no server and so no way to renew it unseen: when it runs out
 * the user taps Reconnect (Google usually only flashes a pop-up).
 */

export interface GoogleUser { email: string; name: string }

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const SCOPES = `openid email profile ${DRIVE_SCOPE}`;
const USER = 'palimpsest.google.v1';
/** In localStorage, so closing and reopening the installed app within the hour needs no new sign-in. */
const TOKEN = 'palimpsest.googleToken.v1';

interface TokenResponse { access_token?: string; expires_in?: number | string; error?: string; error_description?: string }
interface Gis {
  accounts: { oauth2: {
    initTokenClient: (o: Record<string, unknown>) => { requestAccessToken: (o?: { prompt?: string; hint?: string }) => void };
    hasGrantedAllScopes: (r: TokenResponse, ...scopes: string[]) => boolean;
  } };
}

/** Dev builds only: `?fakeDrive` signs in as a test account with an in-memory Drive (for browser tests). */
const fakeMode = import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('fakeDrive');
let fake: Promise<FakeDrive> | null = null;
const fakeDrive = () => (fake ??= import('./fakeDrive').then(({ createFakeDrive }) => {
  const w = window as unknown as { __fakeDrive?: FakeDrive };
  return (w.__fakeDrive ??= createFakeDrive());
}));

/** Why sign-in can't work here, or null when it can. */
export function signInBlocked(): string | null {
  if (fakeMode) return null;
  let framed = true;
  try { framed = window.self !== window.top; } catch { /* another site's frame */ }
  if (framed) return 'Google sign-in works on the website, not in this preview.';
  if (!GOOGLE_CLIENT_ID) return 'Google sign-in isn’t set up on this site yet.';
  return GOOGLE_ORIGINS.includes(location.origin) ? null : 'Google sign-in doesn’t work at this address.';
}

const read = <T,>(key: string): T | null => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null; } catch { return null; } };
const write = (key: string, v: unknown) => { try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage may be blocked */ } };

/** The account last signed in on this browser (kept when the sign-in runs out; cleared by Sign out). */
export function savedUser(): GoogleUser | null {
  const u = read<GoogleUser>(USER);
  return u?.email ? u : null;
}

interface Saved { token: string; exp: number; email: string }
/** A token that is good for at least another minute, or null. */
export function currentToken(): string | null {
  const t = read<Saved>(TOKEN);
  return t && t.exp - 60_000 > Date.now() && t.email === savedUser()?.email ? t.token : null;
}
/** Google refused the token: don't use it again. */
export const dropToken = () => write(TOKEN, null);

let gis: Promise<Gis> | null = null;
function loadGis(): Promise<Gis> {
  const w = window as unknown as { google?: Gis };
  if (w.google?.accounts?.oauth2) return Promise.resolve(w.google);
  gis ??= new Promise<Gis>((done, fail) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => (w.google?.accounts?.oauth2 ? done(w.google) : fail(new Error('Google sign-in did not load.')));
    s.onerror = () => { gis = null; s.remove(); fail(new Error('Couldn’t reach Google. Check the internet connection.')); };
    document.head.appendChild(s);
  });
  return gis;
}
/** Load Google's script before the tap, or the browser may block the pop-up for coming too long after it. */
export function preloadSignIn(): void {
  if (!signInBlocked() && !fakeMode) loadGis().catch(() => {});
}

function keep(token: string, seconds: number, user: GoogleUser) {
  write(USER, user);
  write(TOKEN, { token, exp: Date.now() + seconds * 1000, email: user.email } satisfies Saved);
}

const POPUP: Record<string, string> = {
  popup_closed: 'Sign-in was cancelled.',
  popup_failed_to_open: 'The browser blocked Google’s window. Allow pop-ups for this site and try again.',
};

/** Sign in; call it from a tap. `hint` = reconnect that account without asking which one. */
export async function signIn(hint?: string): Promise<GoogleUser> {
  if (fakeMode) {
    await fakeDrive();
    const user = { email: 'hero@example.com', name: 'Test Hero' };
    keep(`fake-${Date.now()}`, 3600, user);
    return user;
  }
  const blocked = signInBlocked();
  if (blocked) throw new Error(blocked);
  const g = await loadGis();
  const r = await new Promise<TokenResponse>((done, fail) => {
    g.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: SCOPES,
      callback: done,
      error_callback: (e: { type?: string; message?: string }) => fail(new Error(POPUP[e.type ?? ''] ?? e.message ?? 'Google sign-in failed.')),
    }).requestAccessToken(hint ? { prompt: '', hint } : { prompt: 'select_account' });
  });
  if (r.error || !r.access_token) throw new Error(r.error === 'access_denied' ? 'Google didn’t allow this sign-in.' : r.error_description || r.error || 'Google sign-in failed.');
  if (!g.accounts.oauth2.hasGrantedAllScopes(r, DRIVE_SCOPE)) throw new Error('Palimpsest needs permission to keep its files in your Drive. Sign in again and tick that box.');
  const info = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${r.access_token}` } });
  const p = info.ok ? (await info.json()) as { email?: string; name?: string } : {};
  if (!p.email) throw new Error('Couldn’t read which Google account this is.');
  const user = { email: p.email, name: p.name || p.email };
  keep(r.access_token, Number(r.expires_in) || 3600, user);
  return user;
}

/** Forget the account here. The permission isn't revoked, because that would sign out the user's other devices too. */
export function signOut(): void {
  write(TOKEN, null);
  write(USER, null);
}

/** fetch for Drive calls: the real one, or the in-memory Drive in `?fakeDrive` dev mode. */
export const driveFetch: FetchFn = async (url, init) => (fakeMode ? (await fakeDrive()).fetch(url, init) : fetch(url, init));
