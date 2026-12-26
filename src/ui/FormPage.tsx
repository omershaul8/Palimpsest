import type { ReactNode } from 'react';
import { currentLook } from './appLook';

/**
 * A full-screen form (custom item, custom spell). Turning Pages: a page of the book, with the pointing hands at the foot;
 * Midnight: Back and the action as buttons. `ready` is false while the name is missing; the foot says so without growing.
 */
export function FormPage(props: { title: string; tag: ReactNode; label: string; back: string; action: string; ready: boolean; onClose: () => void; onSave: () => void; children: ReactNode }) {
  const pages = currentLook() === 'pages';
  const wants = !props.ready && <span role="status">needs a name</span>;
  return (
    <div className="overlay form-overlay">
      <div className="item-form" role="dialog" aria-modal="true" aria-label={props.label}>
        <header className="form-top">
          <button type="button" className="mini" onClick={props.onClose} aria-label="Back">‹</button>
          <h3 className="sheet-title">{props.title}</h3>
          {props.tag}
        </header>
        <div className="form-body">{props.children}</div>
        <footer className="wiz-foot">
          {pages ? (
            <div className="wiz-turn">
              <button type="button" className="hand" onClick={props.onClose}><i aria-hidden>☜</i>{props.back}</button>
              <span className="folio">{wants || <svg className="leaf" viewBox="0 0 24 14" aria-hidden><path d="M2 9C6 3 10 3 12 7s6 4 10 0" /><path className="fill" d="M12 7C12 2 16 1 19 1 18 5 16 7 12 7Z" /></svg>}</span>
              <button type="button" className="hand next" disabled={!props.ready} onClick={props.onSave}><i aria-hidden>☞</i>{props.action}</button>
            </div>
          ) : (
            <div className="row">
              <button type="button" className="ghost" onClick={props.onClose}>{props.back}</button>
              <span className="grow form-wants">{wants}</span>
              <button type="button" className="primary" disabled={!props.ready} onClick={props.onSave}>{props.action}</button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
