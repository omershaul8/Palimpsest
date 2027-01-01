import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { matches } from '../../lib/search';
import { bookName } from '../../lib/library';
import { byBook } from '../library/BookTag';
import { useBack } from '../back';
import { Curl } from '../Curl';

/** Search box over a list on a wizard step. Enter puts the keyboard away. */
export function ListSearch({ what, value, onChange }: { what: string; value: string; onChange: (q: string) => void }) {
  return (
    <input className="search" type="search" enterKeyHint="search" autoComplete="off" placeholder={`Search ${what}`} aria-label={`Search ${what}`} value={value}
      onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
  );
}

/** Under the search box: when nothing is found, and what is chosen while the search hides it. */
export function SearchNote({ what, q, found, hidden }: { what: string; q: string; found: number; hidden?: string }) {
  return (
    <div role="status" className="search-note">
      {found === 0 && <p className="hint">No {what} found{q.trim() ? ` for “${q.trim()}”` : ''}.</p>}
      {hidden && <p className="hint">Chosen now: <b>{hidden}</b></p>}
    </div>
  );
}

/** Pick one card from a list; the chosen card shows its details underneath. */
export function CardChoice<T extends { id: string; name: string; book?: string }>(props: {
  items: T[];
  selected: string | null;
  onSelect: (id: string) => void;
  sub?: (item: T) => React.ReactNode;
  /** Adds a search box: `what` names the things in the list, `also` is more text to search besides the name and the book. */
  search?: { what: string; also?: (item: T) => string; /** What is inside a card that the search found, to show on it. */ inside?: (item: T) => string[] };
}) {
  const { items, search } = props;
  const [q, setQ] = useState('');
  const foundIn = (x: T) => (q.trim() && search?.inside && !matches(q, x.name) ? search.inside(x).filter((n) => matches(q, n)) : []);
  const shown = search ? items.filter((x) => matches(q, x.name, x.book && bookName(x.book), search.also?.(x)) || foundIn(x).length > 0) : items;
  const chosen = items.find((x) => x.id === props.selected);
  const groups = byBook(shown, (x) => x.book);
  const grid = (list: T[]) => (
    <div className="choice-grid">
      {list.map((it) => (
        <button key={it.id} type="button" className={props.selected === it.id ? 'choice on' : 'choice'} onClick={() => props.onSelect(it.id)} aria-pressed={props.selected === it.id}>
          <b>{it.name}</b>
          {foundIn(it).length > 0 ? <small>{foundIn(it).slice(0, 2).join(', ')}{foundIn(it).length > 2 ? ` and ${foundIn(it).length - 2} more` : ''}</small> : props.sub && <small>{props.sub(it)}</small>}
        </button>
      ))}
    </div>
  );
  // With books on the shelf, the cards stand under the name of their book.
  const byName = byBook(items, (x) => x.book).length > 1;
  return (
    <>
      {search && items.length > 1 && <ListSearch what={search.what} value={q} onChange={setQ} />}
      {byName ? groups.map((g) => <div key={g.book} className="by-book"><h4>{g.name}</h4>{grid(g.items)}</div>) : shown.length > 0 && grid(shown)}
      {search && <SearchNote what={search.what} q={q} found={shown.length} hidden={chosen && !shown.includes(chosen) ? chosen.name : undefined} />}
    </>
  );
}

/** Pick up to `count` options shown as chips. */
export function ChipPick(props: {
  label: string;
  count: number;
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  name?: (o: string) => string;
  hint?: string;
  /** Options that can't be picked now: they stay in the list, crossed out, and `note` under it says why. */
  out?: string[];
  note?: string;
  detail?: (o: string) => React.ReactNode;
  /** The Library book an option comes from; options then stand under their book's name. */
  book?: (o: string) => string | undefined;
  /** What a search box over a long list looks for, such as "origin feats". */
  search?: string;
  /** The words in a search box that several lists share (`usePickSearch`), instead of a box of its own. */
  find?: string;
  /** A heading per option instead, such as Skills and Tools; the options come in that order. */
  heading?: (o: string) => string;
}) {
  const { count, options, selected, onChange } = props;
  const out = props.out ?? [];
  const room = Math.min(count, options.length - out.length);
  const valid = selected.filter((s) => options.includes(s) && !out.includes(s));
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (o: string) => {
    if (valid.includes(o)) onChange(valid.filter((x) => x !== o));
    else if (count === 1) onChange([o]);
    else if (valid.length < count) onChange([...valid, o]);
  };
  const [own, setQ] = useState('');
  const shared = props.find !== undefined;
  const q = props.find ?? own;
  const searching = !!props.search && (shared || options.length > 8);
  const nameOf = (o: string) => (props.name ? props.name(o) : o);
  const shown = searching ? options.filter((o) => { const b = props.book?.(o); return matches(q, nameOf(o), b && bookName(b)); }) : options;
  const hidden = valid.filter((o) => !shown.includes(o));
  // Once everything is picked the rest fades. With one pick a faded option can still be tapped, to change your mind.
  const full = valid.length >= count;
  const headed = (h: (o: string) => string) => [...new Set(shown.map(h))].map((name) => ({ book: name, name, items: shown.filter((o) => h(o) === name) }));
  return (
    <div className="pick">
      <div className="pick-head">
        <b>{props.label}</b>
        <span className={valid.length === room ? 'count done' : 'count'}>{valid.length} / {room}</span>
      </div>
      {props.hint && <p className="hint">{props.hint}</p>}
      {searching && !shared && <ListSearch what={`${options.length} ${props.search}`} value={q} onChange={setQ} />}
      {searching && <SearchNote what={props.search!} q={q} found={options.length ? shown.length : 1} hidden={hidden.length ? hidden.map(nameOf).join(', ') : undefined} />}
      {(props.heading ? headed(props.heading) : byBook(shown, (o) => props.book?.(o))).map((g, _i, all) => (
      <div key={g.book} className="chips-wrap">
        {(all.length > 1 || (!!q.trim() && !!props.book)) && <h4 className="chips-book">{g.name}</h4>}
        {g.items.map((o) => {
          const on = valid.includes(o);
          if (out.includes(o)) return <span key={o} className="chip-wrap"><button type="button" className="chip out" disabled>{props.name ? props.name(o) : o}</button></span>;
          return (
            <span key={o} className="chip-wrap">
              <button type="button" className={on ? 'chip on' : full ? 'chip rest' : 'chip'} disabled={!on && full && count !== 1} onClick={() => toggle(o)} aria-pressed={on}>
                {props.name ? props.name(o) : o}
              </button>
              {props.detail && <button type="button" className="info" aria-label={`About ${props.name ? props.name(o) : o}`} onClick={() => setOpen(open === o ? null : o)}>i</button>}
            </span>
          );
        })}
      </div>
      ))}
      {props.note && <p className="hint">{props.note}</p>}
      {open && props.detail && <InfoPop title={props.name ? props.name(open) : open} onClose={() => setOpen(null)}>{props.detail(open)}</InfoPop>}
    </div>
  );
}

/** One search box for all the pick lists on a step: the box for the top, and the words to give each list as `find`. */
export function usePickSearch(what: string, options: number): { box: React.ReactNode; find: string | undefined } {
  const [q, setQ] = useState('');
  if (options <= 8) return { box: null, find: undefined };
  return { box: <ListSearch what={what} value={q} onChange={setQ} />, find: q };
}

/** A feature or trait with its rules text folded away. */
export function Rule(props: { name: string; desc: string }) {
  if (!props.desc) return <li><b>{props.name}</b></li>;
  return (
    <li>
      <details>
        <summary><b>{props.name}</b></summary>
        <p className="rule-text">{props.desc}</p>
      </details>
    </li>
  );
}

/** A centred pop-up card over a dimmed page. Tapping outside (or Escape, or ×) closes it without touching what's under it. */
export function InfoPop({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useBack(onClose);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);
  const outside = (e: React.SyntheticEvent) => { if (e.target === e.currentTarget) { e.preventDefault(); e.stopPropagation(); onClose(); } };
  return createPortal(
    <div className="scrim info-scrim" onClick={outside}>
      <div className="info-pop" role="dialog" aria-modal="true" aria-label={title}>
        <Curl onClose={onClose} />
        <div className="row curl-head"><h3 className="grow">{title}</h3></div>
        <div className="info-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
