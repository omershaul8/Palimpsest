import { useEffect, useState } from 'react';
import type { Book } from '../../lib/bookFile';
import type { Conflict } from '../../lib/cloud/sync';
import { bookEntries, libraryBooks } from '../../lib/library';
import type { Character } from '../../lib/types';
import { InfoPop } from '../create/parts';
import { Floating } from '../outside';
import { thisDevice, type Cloud } from './useCloud';

const here = /^iP/.test(thisDevice) ? thisDevice : thisDevice.toLowerCase();
const NUMBERS = ['none', 'one', 'both', 'all three', 'all four', 'all five', 'all six', 'all seven', 'all eight', 'all nine'];
const and = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

function ago(at: number | null): string {
  const m = Math.floor((Date.now() - (at ?? 0)) / 60_000);
  return !at ? '' : m < 1 ? ' · just now' : m < 60 ? ` · ${m} min ago` : ` · at ${new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

/** What to show for the state of things: a mark for the seal and a sentence. */
export function status(cloud: Cloud): { mark: '' | 'ok' | 'warn'; text: string } {
  const { state, waiting: n, conflicts } = cloud;
  const left = n ? `${n} change${n === 1 ? ' waits' : 's wait'} on this ${here}.` : '';
  if (state === 'off') return { mark: '', text: '' };
  if (state === 'reconnect') return { mark: 'warn', text: `${left ? `${left} ` : ''}Tap Reconnect to go on saving to your Drive.` };
  if (state === 'error') return { mark: 'warn', text: `${cloud.message} ${left}`.trim() };
  if (conflicts.length) return { mark: 'warn', text: `Changed on two devices: ${and(conflicts.map((c) => c.here.name))}.` };
  if (cloud.ask.length) return { mark: 'warn', text: `${cloud.ask.length} only on this ${here}. Copy to your Drive?` };
  if (state === 'offline') return { mark: '', text: `Can’t reach Google Drive right now. ${left || `Everything is saved on this ${here}.`}` };
  if (state === 'saving') return { mark: '', text: 'Checking your Drive…' };
  if (n) return { mark: '', text: left };
  return { mark: 'ok', text: `✓ Everything is in your Drive${ago(cloud.savedAt)}` };
}

const GLogo = () => (
  <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden>
    <path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" />
    <path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" />
    <path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z" />
    <path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" />
  </svg>
);

function SignIn({ cloud }: { cloud: Cloud }) {
  // Google's script has to be there before the tap.
  useEffect(() => cloud.preload(), []);
  if (cloud.blocked) return <p className="hint">{cloud.blocked}</p>;
  return (
    <>
      <button type="button" className="google-btn" onClick={cloud.signIn}><GLogo />Sign in with Google</button>
      {cloud.message && <p className="warn">{cloud.message}</p>}
    </>
  );
}

function Actions({ cloud, onAsk }: { cloud: Cloud; onAsk?: () => void }) {
  useEffect(() => { if (cloud.state === 'reconnect') cloud.preload(); }, [cloud.state]);
  const again = cloud.state === 'reconnect';
  const question = !again && (cloud.ask.length > 0 || cloud.conflicts.length > 0);
  return (
    <>
      {again && cloud.blocked && <p className="hint">{cloud.blocked}</p>}
      {again && cloud.message && <p className="warn">{cloud.message}</p>}
      <div className="row wrap">
        {again
          ? <button type="button" disabled={!!cloud.blocked} onClick={cloud.signIn}>Reconnect</button>
          : question ? <button type="button" onClick={() => { cloud.setLater([]); onAsk?.(); }}>Choose</button>
          : <button type="button" disabled={cloud.state === 'saving'} onClick={cloud.saveNow}>{cloud.state === 'offline' || cloud.state === 'error' ? 'Try again' : 'Save now'}</button>}
        <button type="button" className="ghost" onClick={cloud.signOut}>Sign out</button>
      </div>
    </>
  );
}

/** The wax seal in the corner of the characters page: who is signed in, and whether everything is in Drive. */
export function CloudSeal({ cloud }: { cloud: Cloud }) {
  const [open, setOpen] = useState(false);
  const { mark, text } = status(cloud);
  // A question opens over the slip, which would otherwise take its first tap as "outside".
  const questions = cloud.ask.length + cloud.conflicts.length;
  useEffect(() => { if (questions) setOpen(false); }, [questions]);
  return (
    <>
      <button type="button" className={`cloud-seal${cloud.user ? '' : ' off'}`} aria-expanded={open} aria-label={cloud.user ? `Google Drive: ${text}` : 'Google Drive: sign in'} onClick={() => setOpen(!open)}>
        {cloud.user ? [...cloud.user.name.trim()][0]?.toUpperCase() : (
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.500-7 8-7s8 3 8 7" /></svg>
        )}
        {mark && <i className={mark} aria-hidden>{mark === 'ok' ? '✓' : '!'}</i>}
      </button>
      {open && (
        <Floating className="cloud-slip" role="dialog" aria-label="Your Google Drive" keep=".cloud-seal" onClose={() => setOpen(false)}>
          <h3>{cloud.user ? cloud.user.name : 'Your Google Drive'}</h3>
          {cloud.user ? <><p>{text}</p><Actions cloud={cloud} onAsk={() => setOpen(false)} /></> : <><p>Keep your heroes there and open them on any device.</p><SignIn cloud={cloud} /></>}
        </Floating>
      )}
    </>
  );
}

/** Settings › Google Drive. */
export function CloudCard({ cloud }: { cloud: Cloud }) {
  return (
    <section className="card cloud-card">
      <h3>Google Drive</h3>
      {!cloud.user ? (
        <>
          <p>Keep your characters, books and portraits in a Palimpsest folder in your own Google Drive, and open them on any device.</p>
          <SignIn cloud={cloud} />
          <p className="hint">Without it, everything stays in this browser.</p>
        </>
      ) : (
        <>
          <p>Signed in as <b>{cloud.user.name}</b><br /><small className="muted">{cloud.user.email}</small></p>
          <p>{status(cloud).text}</p>
          <Actions cloud={cloud} />
          {cloud.onlyHere > 0 && <p>{cloud.onlyHere} kept only on this {here}. <button type="button" className="link" onClick={() => cloud.answer(true)}>Copy to Drive</button></p>}
          <p className="hint">Signing out keeps your characters on this {here}. Deleting a character while signed in also deletes it from your Drive and your other devices; Drive’s trash keeps it for 30 days.</p>
        </>
      )}
    </section>
  );
}

function when(at: number | undefined): string {
  if (!at) return '';
  const d = new Date(at);
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? `changed today, ${time}` : `changed ${d.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${time}`;
}

const isBook = (x: Character | Book): x is Book => 'entries' in x;
function Version({ x, title, on, pick }: { x: Character | Book; title: string; on: boolean; pick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} className={on ? 'cloud-version on' : 'cloud-version'} onClick={pick}>
      <b>{title}</b>
      <span>{isBook(x) ? `${bookEntries(x).reduce((n, k) => n + k.list.length, 0)} entries` : `Level ${x.classes.reduce((n, k) => n + k.level, 0)} · ${x.hp.current} of ${x.hp.max} HP`}</span>
      {!isBook(x) && <small>{when(x.updatedAt)}</small>}
    </button>
  );
}

function TwoVersions({ c, cloud, onClose }: { c: Conflict; cloud: Cloud; onClose: () => void }) {
  const newer = !isBook(c.here) && !isBook(c.there) && c.there.updatedAt > c.here.updatedAt ? 'there' : 'here';
  const [pick, setPick] = useState<'here' | 'there'>(newer);
  const other = /^iP/.test(c.device) ? c.device : c.device.toLowerCase();
  return (
    <InfoPop title={`Two versions of ${c.here.name}`} onClose={onClose}>
      <p>{c.here.name} was changed on two devices. Which one do you want to go on with?</p>
      <div className="cloud-versions" role="radiogroup" aria-label="Version">
        <Version x={c.here} title={`This ${here}`} on={pick === 'here'} pick={() => setPick('here')} />
        <Version x={c.there} title={c.device === thisDevice ? `Your other ${other}` : `Your ${other}`} on={pick === 'there'} pick={() => setPick('there')} />
      </div>
      <div className="row wrap">
        <button type="button" className="primary" onClick={() => cloud.settle(c, pick)}>Use this one</button>
        {!isBook(c.here) && <button type="button" className="ghost" onClick={() => cloud.settle(c, 'both')}>Keep both</button>}
      </div>
    </InfoPop>
  );
}

/** The questions only the user can answer: copy what was here before signing in, and which of two versions to keep. */
export function CloudQuestions({ cloud, characters }: { cloud: Cloud; characters: Character[] }) {
  const { later, setLater } = cloud;
  if (!cloud.user) return null;
  const names = cloud.ask.flatMap((k) => characters.find((c) => `char:${c.id}` === k)?.name ?? []);
  const books = cloud.ask.flatMap((k) => libraryBooks().find((b) => `book:${b.id}` === k)?.name ?? []);
  const n = names.length + books.length;
  if (n && !later.includes('ask')) {
    const close = () => setLater([...later, 'ask']);
    return (
      <InfoPop title={`Copy ${n === 1 ? (names.length ? 'this hero' : 'this book') : names.length ? 'these heroes' : 'these books'} to your Drive?`} onClose={close}>
        <p>Only on this {here}: {and([...names, ...(books.length > 3 ? [`${books.length} books`] : books.map((b) => `the book ${b}`))])}.</p>
        <div className="row wrap">
          <button type="button" className="primary" onClick={() => cloud.answer(true)}>Copy {n === 1 ? 'it' : NUMBERS[n] ?? `all ${n}`}</button>
          <button type="button" className="ghost" onClick={() => cloud.answer(false)}>Not now</button>
        </div>
      </InfoPop>
    );
  }
  const c = cloud.conflicts.find((x) => !later.includes(x.key));
  return c ? <TwoVersions key={c.key} c={c} cloud={cloud} onClose={() => setLater([...later, c.key])} /> : null;
}
