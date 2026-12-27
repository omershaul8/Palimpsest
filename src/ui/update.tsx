import { useEffect, useRef, useState } from 'react';
import { isNewer, scriptOf } from '../lib/updates';
import { APP_VERSION } from '../version';

const EVERY = 15 * 60_000;
const SOON = 60_000;

/** Only the website has a version.json beside it; the one-page preview is always the newest. */
const onSite = (): boolean => import.meta.env.PROD && window.self === window.top && !!document.querySelector('link[rel="manifest"]');

/**
 * The script of the page that is on the site now, past every saved copy. "?look" keeps it out of the service worker (public/sw.js): saved there
 * before its script is, the new page couldn't open without a connection.
 */
async function newestPage(): Promise<string | null> {
  const res = await fetch(`./?look=${Date.now()}`, { cache: 'no-store' });
  return res.ok ? scriptOf(await res.text()) : null;
}
const running = (): string | null => scriptOf([...document.scripts].map((s) => s.src).join(' '));

/** The version number waiting on the site, or null. Looks when the app opens or comes back to the front, and now and then while it's open. */
function useNewVersion(): string | null {
  const [found, setFound] = useState<string | null>(null);
  useEffect(() => {
    if (!onSite()) return;
    let last = 0, busy = false, live = true;
    const look = async () => {
      if (busy || document.visibilityState !== 'visible' || Date.now() - last < SOON) return;
      busy = true;
      last = Date.now();
      try {
        const res = await fetch(`./version.json?${last}`, { cache: 'no-store' });
        const there: unknown = res.ok ? (await res.json())?.version : null;
        // The site hands out its files one by one: offer the update only once the new page is there too.
        if (isNewer(there, APP_VERSION)) {
          const page = await newestPage();
          if (live && page && page !== running()) setFound(there);
        }
      } catch { /* offline: look again later */ } finally { busy = false; }
    };
    void look();
    const t = setInterval(() => void look(), EVERY);
    const back = () => void look();
    document.addEventListener('visibilitychange', back);
    window.addEventListener('online', back);
    return () => { live = false; clearInterval(t); document.removeEventListener('visibilitychange', back); window.removeEventListener('online', back); };
  }, []);
  return found;
}

/** "Update to v1.N", on the characters page and in Settings. Everything is saved as it changes, so the page can simply load again. */
export function UpdateButton({ shown }: { shown: boolean }) {
  const version = useNewVersion();
  const [state, setState] = useState<'ready' | 'busy' | 'failed'>('ready');
  const going = useRef(false);
  if (!version || !shown) return null;
  const update = async () => {
    if (going.current) return;
    going.current = true;
    setState('busy');
    try {
      if (!(await newestPage())) throw new Error('page');
      location.reload();
    } catch {
      going.current = false;
      setState('failed');
    }
  };
  return (
    <button type="button" className="update-btn" onClick={() => void update()} aria-live="polite">
      {state === 'busy' ? 'Updating…' : state === 'failed' ? 'No connection · try again' : <>New version · <b>Update to v{version}</b></>}
    </button>
  );
}
