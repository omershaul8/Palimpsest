import { useEffect, useRef, useState } from 'react';
import { HOME, HOME_NAME, isOldAddress, nothingHere, thingsHere } from '../lib/moved';
import { libraryBooks } from '../lib/library';
import type { Character } from '../lib/types';
import { downloadBackup } from './backupFile';
import { status } from './cloud/CloudBits';
import type { Cloud } from './cloud/useCloud';
import { InfoPop } from './create/parts';
import { runsAsApp } from './install';

export const onOldAddress = isOldAddress(location.hostname) && window.self === window.top;

/** At the old address with nothing kept in this browser: go straight to the new one. True when leaving. */
export function goHome(libraryRead: boolean): boolean {
  if (!onOldAddress || !navigator.onLine) return false;
  try {
    if (!nothingHere(localStorage.getItem('palimpsest.characters.v1'), localStorage.getItem('palimpsest.draft.v1'), libraryRead ? libraryBooks().length : null)) return false;
  } catch { return false; }
  location.replace(HOME);
  return true;
}

/** "Palimpsest has moved": opens with the old address while something is kept here, and helps to take it along. */
export function Moved({ cloud, characters, draft, onClose }: { cloud: Cloud; characters: Character[]; draft: boolean; onClose: () => void }) {
  const [asked, setAsked] = useState(false);
  const [file, setFile] = useState<'' | 'saved' | 'failed'>('');
  // Google's script has to be there before the tap.
  const { preload } = cloud;
  useEffect(() => preload(), [preload]);

  // "Save to Google Drive" already answers the question that follows the first sign-in.
  const answered = useRef(false);
  useEffect(() => {
    if (!cloud.ask.length) { answered.current = false; return; }
    if (asked && !answered.current) { answered.current = true; cloud.answer(true); }
  }, [asked, cloud]);

  const save = () => {
    setAsked(true);
    if (!cloud.user || cloud.state === 'reconnect') { void cloud.signIn(); return; }
    cloud.setLater([]);
    cloud.answer(true);
  };
  const things = thingsHere(characters.length, libraryBooks().length);
  const one = characters.length + libraryBooks().length === 1;
  const safe = cloud.state === 'saved' && !cloud.ask.length && !cloud.conflicts.length && !cloud.onlyHere;
  const busy = asked && !!cloud.user && (cloud.state === 'saving' || cloud.state === 'waiting');
  const said = !cloud.user ? cloud.message : safe || (asked && !cloud.ask.length) ? cloud.message || status(cloud).text : '';
  const go = () => { location.href = HOME; };

  return (
    <InfoPop title="Palimpsest has moved" onClose={onClose}>
      <div className="moved">
        <p>Its new address is <b>{HOME_NAME}</b>, and new versions come out there.</p>
        {things && (
          <>
            <p>You have {things} in this browser. {one ? 'It doesn’t move by itself' : 'They don’t move by themselves'}:</p>
            <ol>
              <li>Save {one ? 'it' : 'them'} to your Google Drive, or as a backup file.</li>
              <li>Open the new address and sign in, or load the file in Settings.</li>
              {runsAsApp() && <li>Install the app again from there, then remove this one.</li>}
            </ol>
          </>
        )}
        {draft && <p>The character you’re still creating can’t be moved. Finish it here first, or start it again there.</p>}
        {said && <p className={safe ? 'moved-ok' : 'hint'} role="status">{said}</p>}
        {file && <p className={file === 'saved' ? 'moved-ok' : 'hint'} role="status">{file === 'saved' ? '✓ The backup file is in your downloads.' : 'The backup file couldn’t be saved. Try Settings › Backup.'}</p>}
        <div className="moved-go">
          {things && !safe && !cloud.blocked && <button type="button" className="primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save to Google Drive'}</button>}
          {safe && <button type="button" className="primary" onClick={go}>Open the new address</button>}
          {things && <button type="button" onClick={() => void downloadBackup(characters).then(() => setFile('saved'), () => setFile('failed'))}>Save a backup file</button>}
          {!safe && <button type="button" onClick={go}>Open the new address</button>}
        </div>
      </div>
    </InfoPop>
  );
}
