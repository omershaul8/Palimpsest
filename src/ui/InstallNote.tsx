import { useEffect, useState } from 'react';
import { InfoPop } from './create/parts';
import { useInstall } from './install';

const HIDDEN = 'palimpsest.installNote.v1';
const readHidden = (): boolean => { try { return localStorage.getItem(HIDDEN) === 'yes'; } catch { return false; } };
const remember = () => { try { localStorage.setItem(HIDDEN, 'yes'); } catch { /* shown again next time */ } };
const onIPhone = /iP(hone|ad|od)/.test(navigator.userAgent);
const onPhone = window.matchMedia('(pointer: coarse)').matches;

/** How to install where the browser can't be asked for it. */
export function InstallSteps() {
  return onIPhone
    ? <p className="hint">In Safari, tap the Share button and choose “Add to Home Screen”. The app starts empty there, so bring your characters over with a backup.</p>
    : <p className="hint">Open your browser’s menu and choose “Add to Home screen” or “Install app”.</p>;
}

/** The note at the foot of the characters page. Gone once installed or closed with ×; Settings always keeps the same button. */
export function InstallNote() {
  const [install, ask] = useInstall();
  const [hidden, setHidden] = useState(readHidden);
  const [steps, setSteps] = useState(false);
  // Installed: don't ask again when the website is opened in the browser later.
  useEffect(() => { if (install === 'done') remember(); }, [install]);
  // A computer's browser without an install question mostly can't install at all.
  if (hidden || install === 'no' || install === 'done' || (install === 'by-hand' && !onPhone)) return null;
  const hide = () => { setHidden(true); remember(); };
  return (
    <>
      <aside className="install-note" aria-label="Install Palimpsest">
        <img src="./icons/icon-192.png" alt="" width={52} height={52} />
        <div><b>Palimpsest as an app</b><small>Its own icon, opens like any other app</small></div>
        <button type="button" className="install-go" onClick={() => (install === 'ask' ? ask() : setSteps(true))}>Install</button>
        <button type="button" className="install-x" aria-label="Hide this note" onClick={hide}>×</button>
      </aside>
      {steps && <InfoPop title="Install Palimpsest" onClose={() => setSteps(false)}><InstallSteps /></InfoPop>}
    </>
  );
}
