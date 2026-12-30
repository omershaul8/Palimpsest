import { useEffect, useMemo, useState } from 'react';
import { classIds, findSpells, hasSpell, LEVEL_LABEL, shortTime, spellLine, srdSpell } from '../../lib/spells';
import { everyVersion, otherVersion } from '../../lib/editions';
import type { SrdSpell } from '../../lib/srd';
import type { Character } from '../../lib/types';
import { EdTag, listNote, rowsOf, VersionTabs, versionsOf } from '../Editions';
import { BookWords, SourceFilter } from '../library/BookTag';
import { scrimClose } from '../outside';
import { SpellFacts } from './SpellCard';
import { useBack } from '../back';
import { Curl } from '../Curl';

/** Bottom sheet: search the rules spells, tap one to read its page and add it from there, or start a custom spell. */
export function AddSpellSheet(props: { c: Character; onPick: (srdId: string) => void; onCustom?: () => void; onClose: () => void; /** Picking for a magic item: the ids of the spells it has already. */ item?: string[] }) {
  const { c, onClose, item } = props;
  const srd = everyVersion(c), other = c.edition === '2024' ? '2014' : '2024';
  const mine = classIds(c);
  const className = c.classes.map((k) => k.name.trim()).filter(Boolean).join(' / ');
  const [q, setQ] = useState('');
  const [level, setLevel] = useState<number | null>(null);
  const [mineOnly, setMineOnly] = useState(!item && mine.some((k) => srd.spells.some((s) => s.classes.includes(k))));
  const [book, setBook] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  /** The spell whose page is open. */
  const [viewing, setViewing] = useState<SrdSpell | null>(null);
  const shown = useMemo(() => rowsOf(findSpells(srd, c, { q, level, mineOnly, book }), srd.spells), [srd, c, q, level, mineOnly, book]);

  useBack(() => { if (viewing) setViewing(null); else onClose(); });
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (viewing) setViewing(null); else onClose(); } };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose, viewing]);

  return (<>
    <div className="scrim" {...scrimClose(onClose)}>
      <div className="pad add-sheet" role="dialog" aria-modal="true" aria-label="Add spell">
        <Curl onClose={onClose} />
        <div className="grab" />
        <div className="row curl-head"><h3 className="grow sheet-title">Add spell</h3></div>
        <input className="search" type="search" placeholder="Search spells" aria-label="Search spells" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="row wrap filter-chips level-chips">
          <button type="button" className={level === null ? 'chip on' : 'chip'} onClick={() => setLevel(null)}>All</button>
          {LEVEL_LABEL.map((l, i) => (
            <button key={l} type="button" className={`chip${i ? ' num' : ''}${level === i ? ' on' : ''}`} aria-label={i ? `Level ${i}` : undefined} onClick={() => setLevel(i)}>{i === 0 ? 'Cantrip' : i}</button>
          ))}
        </div>
        {className && (
          <button type="button" role="switch" aria-checked={mineOnly} className="toggle-row" onClick={() => setMineOnly(!mineOnly)}>
            <span className={mineOnly ? 'toggle on' : 'toggle'} /><span>Only {className} spells</span>
          </button>
        )}
        <SourceFilter edition={c.edition} both={c.bothEditions} value={book} onChange={setBook} />
        <ul className="catalog">
          {shown.length === 0 && <li className="hint">{item ? 'Nothing matches.' : 'Nothing matches. Make it a custom spell below.'}</li>}
          {shown.map(({ x: s, also }) => {
            const known = item ? item.includes(s.id) : hasSpell(c, s.id) || !!otherVersion(c, s);
            return (
              <li key={s.id}>
                <button type="button" className={known ? 'cat-row known' : 'cat-row'} aria-haspopup="dialog" onClick={() => setViewing(s)}>
                  <span className="grow"><span className="cat-name">{s.name}</span><small>{spellLine(s, c.edition)} · {shortTime(s.castingTime)} · {s.range}<BookWords book={s.book} /></small></span>
                  <EdTag edition={s.edition} also={also && other} />
                  {s.concentration && <span className="tag mark" title="Concentration">C</span>}
                  {s.ritual && <span className="tag mark" title="Ritual">R</span>}
                  {known && <span className="tag teal">{item ? 'Added' : 'Known'}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="hint">{added ? `Added ${added}.` : `Tap one to read it and add it${item ? ' to the item' : ''} (${listNote(c.edition, c.bothEditions)}).`}</p>
        {props.onCustom && <button type="button" className="add wide" onClick={props.onCustom}>+ Custom spell (not in the rules)</button>}
      </div>
    </div>
    {viewing && (
      <SpellPage c={c} item={item} versions={versionsOf(viewing, srd.spells)} start={viewing} onClose={() => setViewing(null)} onAdd={(s) => { props.onPick(s.id); setAdded(s.edition ? `${s.name} (${s.edition})` : s.name); setViewing(null); }} />
    )}
  </>);
}

/** A rules spell's page before it's on the sheet: its full text and Add. */
function SpellPage(props: { c: Character; item?: string[]; versions: SrdSpell[]; start: SrdSpell; onAdd: (s: SrdSpell) => void; onClose: () => void }) {
  const { c, item } = props;
  const [spell, setSpell] = useState(props.start);
  const known = item ? item.includes(spell.id) : c.spells.some((s) => s.srdId === spell.id);
  // One version of a spell at a time: the other one takes its place.
  const swap = !item && !known && !!otherVersion(c, spell);
  const version = `the ${spell.edition ?? c.edition} version`;
  return (
    <div className="overlay over-sheet" {...scrimClose(props.onClose)}>
      <div className="item-card" role="dialog" aria-modal="true" aria-label={spell.name}>
        <Curl onClose={props.onClose} />
        <header className="row curl-head">
          <h3 className="grow item-title">{spell.name}</h3>
        </header>
        <VersionTabs own={c.edition} versions={props.versions} value={spell} onPick={setSpell} />
        {spell.edition && props.versions.length < 2 && <p className="hint">From the {spell.edition} rules.</p>}
        <SpellFacts c={c} spell={{ ...srdSpell(spell), id: 'preview' }} />
        <div className="row item-add">
          <span className="grow" />
          <button type="button" className="primary" disabled={known} onClick={() => props.onAdd(spell)}>{known ? (item ? 'Already added' : 'Already known') : swap ? `Switch to ${version}` : spell.edition ? `Add ${version}` : 'Add spell'}</button>
        </div>
      </div>
    </div>
  );
}
