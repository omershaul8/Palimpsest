import { useEffect, useState } from 'react';
import { installGuide, type StepIcon } from '../lib/installSteps';
import { InfoPop } from './create/parts';
import { useInstall } from './install';

const HIDDEN = 'palimpsest.installNote.v1';
const readHidden = (): boolean => { try { return localStorage.getItem(HIDDEN) === 'yes'; } catch { return false; } };
const remember = () => { try { localStorage.setItem(HIDDEN, 'yes'); } catch { /* shown again next time */ } };
const guide = installGuide(navigator.userAgent, navigator.maxTouchPoints);
const onPhone = window.matchMedia('(pointer: coarse)').matches;

/** Drawn like the buttons to look for. */
const DRAWN: Record<StepIcon, string> = {
  page: 'M4 7h16M4 12h16M4 17h11', // Safari's page menu: the last line is shorter
  lines: 'M4 7h16M4 12h16M4 17h16',
  dots: 'M12 5h.01M12 12h.01M12 19h.01',
  share: 'M12 3v12M8 6.500l4-3.500 4 3.500M8 10H5v11h14V10h-3',
  more: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 10.500l4 4 4-4',
  plus: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM12 8v8M8 12h8',
  install: 'M12 4v10M8 10.500l4 4 4-4M5 20h14',
  home: 'M4 11l8-7 8 7M6 9.500V20h12V9.500',
  open: 'M10 5H5v14h14v-5M14 4h6v6M20 4l-9 9',
  done: 'M4 12.500l5 5L20 6.500',
};
const named = (text: string) => text.split('*').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));

/** The steps for this browser, for when it can't be asked to install (always on an iPhone). */
export function InstallSteps({ heading }: { heading?: boolean }) {
  return (
    <div className="install-steps">
      {heading && <h4>{guide.title}</h4>}
      <ol>
        {guide.steps.map((s) => (
          <li key={s.text}>
            <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={s.icon === 'dots' ? 3.5 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={DRAWN[s.icon]} /></svg>
            <span>{named(s.text)}{s.hint && <small>{named(s.hint)}</small>}</span>
          </li>
        ))}
      </ol>
      {guide.startsEmpty && (
        <p className="hint">
          The installed app starts empty. Your characters are still in {guide.startsEmpty}. Move them soon with Google Drive or a backup
          {/* Safari clears a site's data after 7 days of browsing without a tap on it (MDN, storage eviction). */}
          {guide.startsEmpty === 'Safari' ? ', because Safari can delete them after a week without a visit.' : '.'}
        </p>
      )}
    </div>
  );
}

/** The note at the foot of the characters page. Gone once installed or closed with ×; Settings always keeps the same button. */
export function InstallNote() {
  const [install, ask] = useInstall();
  const [hidden, setHidden] = useState(readHidden);
  const [steps, setSteps] = useState(false);
  // Installed: don't ask again when the website is opened in the browser later.
  useEffect(() => { if (install === 'done') remember(); }, [install]);
  if (hidden || install === 'no' || install === 'done' || (install === 'by-hand' && guide.elsewhere && !onPhone)) return null;
  const hide = () => { setHidden(true); remember(); };
  const go = async () => { if (install !== 'ask' || !(await ask())) setSteps(true); };
  return (
    <>
      <aside className="install-note" aria-label="Install Palimpsest">
        <img src="./icons/icon-192.png" alt="" width={52} height={52} />
        <div><b>Install Palimpsest</b><small>Add it to your {onPhone ? 'Home Screen' : 'computer'} and open it like any other app.</small></div>
        <button type="button" className="install-go" onClick={() => void go()}>Install</button>
        <button type="button" className="install-x" aria-label="Hide this note" onClick={hide}>×</button>
      </aside>
      {steps && <InfoPop title={guide.title} onClose={() => setSteps(false)}><InstallSteps /></InfoPop>}
    </>
  );
}
