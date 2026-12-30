import { createPortal } from 'react-dom';
import { acceptEnd, concQuestion, creaturesEnd, endReason, heldBy, isBroken, undoEnd } from '../lib/concentration';
import { turnsHostile } from '../lib/summons';
import type { Character } from '../lib/types';
import { useBack } from './back';
import { useDice } from './dice/Dice';
import { scrimClose, useEscape } from './outside';
import type { Replace } from './types';

/** Concentration ended, or its last creature is gone (Omer chose A, project files concentration-end/). It waits for an answer, and for the roll card to close. */
export function ConcEnd({ c, replace }: { c: Character; replace: Replace }) {
  const { busy } = useDice();
  const n = concQuestion(c);
  const show = !!n && !busy;
  // Back doesn't answer it.
  useBack(() => {}, show);
  if (!show) return null;
  const gone = n.why === 'gone';
  const text = gone ? '' : creaturesEnd(c, n.spell, isBroken(n.why));
  const held = heldBy(c, n.spell);
  const turned = isBroken(n.why) && held.some((f) => turnsHostile(c, f));
  const them = held.length > 1 || (held[0]?.group?.filter((x) => x.current > 0).length ?? 1) > 1;
  return createPortal(
    <div className="scrim info-scrim conc-scrim">
      <div className="info-pop conc-end" role="dialog" aria-modal="true" aria-label={gone ? n.detail : 'Concentration ended'} aria-describedby="conc-end-what">
        <span className="muted">{gone ? n.detail : text && turned ? 'Concentration broken' : 'Concentration ended'}</span>
        <h3>{n.spell}</h3>
        <p id="conc-end-what">{gone ? 'Stop concentrating on it?' : [turned && text ? '' : endReason(n), text].filter(Boolean).join(' ')}</p>
        <div className="row">
          <button type="button" className="primary" onClick={() => replace(acceptEnd(c, n))}>{gone ? 'Stop' : text && !turned ? `Let ${them ? 'them' : 'it'} go` : 'OK'}</button>
          <button type="button" className="ghost" onClick={() => replace(undoEnd(c, n))}>{gone ? 'Keep going' : 'Undo'}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Asked before C, Cast or Summon ends another concentration (Omer chose C, a pop-up, project files concentration-end/switch-options.png). Nothing is spent yet; tapping outside or Back is a no. */
export function SwitchAsk({ from, to, text, yes = 'Switch', no = 'Keep', onYes, onNo }: { from: string; to: string; text: string; yes?: string; no?: string; onYes: () => void; onNo: () => void }) {
  useBack(onNo);
  useEscape(onNo);
  return createPortal(
    <div className="scrim info-scrim conc-scrim" {...scrimClose(onNo)}>
      <div className="info-pop conc-end" role="dialog" aria-modal="true" aria-label={`Switch concentration to ${to}?`} aria-describedby="conc-switch-what">
        <span className="muted">Switch concentration?</span>
        <h3>{to}</h3>
        <p id="conc-switch-what">This ends {from === to ? 'the one you have now' : from}.{text && ` ${text}`}</p>
        <div className="row">
          <button type="button" className="primary" onClick={onYes}>{yes}</button>
          <button type="button" className="ghost" onClick={onNo}>{no}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
