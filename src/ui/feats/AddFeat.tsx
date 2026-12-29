import { useEffect, useMemo, useState } from 'react';
import { addIssues, canAddFeat, featAsk, findFeats, FEAT_KINDS, allFeats, isInitiate, newPicked, ownsFeat, type Picked } from '../../lib/addFeat';
import { featLacks, featNeeds } from '../../lib/prereq';
import { totalLevel } from '../../lib/rules';
import type { SrdLevelFeat } from '../../lib/srd';
import type { Character } from '../../lib/types';
import { useBack } from '../back';
import { FeatAsk, RaisePick } from '../create/FeatAsk';
import { Toggle } from '../ItemForm';
import { InitiatePick } from '../levelup/OriginFeatPick';
import { EdTag, listNote, rowsOf, VersionTabs, versionsOf } from '../Editions';
import { bookLine, BookTag, SourceFilter } from '../library/BookTag';
import { scrimClose } from '../outside';

/** Rows drawn at once; more come while scrolling. */
const PAGE = 60;

/** Bottom sheet: search the feats of the rules and the books, tap one to read it and add it, or write your own. */
export function AddFeatSheet(props: { c: Character; onPick: (feat: SrdLevelFeat, picked: Picked) => void; onCustom: () => void; onClose: () => void }) {
  const { c, onClose } = props;
  const [q, setQ] = useState('');
  const [type, setType] = useState<string | null>(null);
  const [book, setBook] = useState<string | null>(null);
  const [fits, setFits] = useState(false);
  const [rows, setRows] = useState(PAGE);
  const [viewing, setViewing] = useState<SrdLevelFeat | null>(null);
  const kinds = useMemo(() => { const have = new Set(allFeats(c).map((f) => f.type)); return Object.keys(FEAT_KINDS).filter((k) => have.has(k)); }, [c]);
  const shown = useMemo(() => {
    const found = findFeats(c, { q, type, book, fits }), rows = new Map(found.map((r) => [r.feat, r]));
    return rowsOf(found.map((r) => r.feat), allFeats(c)).map(({ x, also }) => ({ ...rows.get(x)!, also }));
  }, [c, q, type, book, fits]);
  useEffect(() => setRows(PAGE), [q, type, book, fits]);

  useBack(() => { if (viewing) setViewing(null); else onClose(); });
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (viewing) setViewing(null); else onClose(); } };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose, viewing]);

  return (<>
    <div className="scrim" {...scrimClose(onClose)}>
      <div className="pad add-sheet" role="dialog" aria-modal="true" aria-label="Add feat">
        <div className="grab" />
        <div className="row"><h3 className="grow sheet-title">Add feat</h3><button type="button" className="mini" onClick={onClose} aria-label="Close">×</button></div>
        <input className="search" type="search" placeholder="Search feats" aria-label="Search feats" value={q} onChange={(e) => setQ(e.target.value)} />
        {kinds.length > 1 && (
          <div className="row wrap filter-chips">
            <button type="button" className={type === null ? 'chip on' : 'chip'} aria-pressed={type === null} onClick={() => setType(null)}>All</button>
            {kinds.map((k) => <button key={k} type="button" className={type === k ? 'chip on' : 'chip'} aria-pressed={type === k} onClick={() => setType(k)}>{FEAT_KINDS[k]}</button>)}
          </div>
        )}
        <Toggle checked={fits} label="Only feats I qualify for" onChange={setFits} />
        <SourceFilter edition={c.edition} both={c.bothEditions} value={book} onChange={setBook} />
        <ul className="catalog" onScroll={(e) => { const l = e.currentTarget; if (rows < shown.length && l.scrollTop + l.clientHeight > l.scrollHeight - 600) setRows(rows + PAGE); }}>
          {shown.length === 0 && <li className="hint">Nothing matches. Make it a custom feat below.</li>}
          {shown.slice(0, rows).map(({ feat, lacks, owned, also }) => (
            <li key={feat.id}>
              <button type="button" className={owned ? 'cat-row known' : 'cat-row'} aria-haspopup="dialog" onClick={() => setViewing(feat)}>
                <span className="grow"><span className="cat-name">{feat.name}</span><small>{[kinds.length > 1 && FEAT_KINDS[feat.type], lacks.length > 0 && `needs ${lacks.join(', ')}`].filter(Boolean).join(' · ') || 'Feat'}</small></span>
                <BookTag book={feat.book} />
                <EdTag edition={feat.edition} also={also && (c.edition === '2024' ? '2014' : '2024')} />
                {owned && <span className="tag teal">Has it</span>}
              </button>
            </li>
          ))}
        </ul>
        <p className="hint">Tap one to read it and add it ({listNote(c.edition, c.bothEditions)}).</p>
        <button type="button" className="add wide" onClick={props.onCustom}>+ Custom feat (not in the rules)</button>
      </div>
    </div>
    {viewing && <FeatPage c={c} versions={versionsOf(viewing, allFeats(c))} start={viewing} onClose={() => setViewing(null)} onAdd={props.onPick} />}
  </>);
}

/** A feat's page before it's on the sheet: its text, what it asks for, and Add. */
function FeatPage({ c, versions, start, onAdd, onClose }: { c: Character; versions: SrdLevelFeat[]; start: SrdLevelFeat; onAdd: (f: SrdLevelFeat, p: Picked) => void; onClose: () => void }) {
  const [feat, setFeat] = useState(start);
  const [p, setP] = useState<Picked>(newPicked);
  const can = canAddFeat(c, feat);
  const lacks = featLacks(c, feat);
  const needs = featNeeds(feat);
  const issues = can ? addIssues(c, feat, p) : [];
  const ask = featAsk(feat);
  const setAnswers = (answers: Picked['answers']) => setP({ ...p, answers });
  const kind = (feat.edition ?? c.edition) === '2024' ? `${FEAT_KINDS[feat.type] ?? ''} feat`.trim() : 'Feat';
  return (
    <div className="overlay over-sheet" {...scrimClose(onClose)}>
      <div className="item-card feat-page" role="dialog" aria-modal="true" aria-label={feat.name}>
        <header className="row">
          <h3 className="grow item-title">{feat.name}</h3>
          <button type="button" className="mini" onClick={onClose} aria-label="Close">×</button>
        </header>
        <VersionTabs own={c.edition} versions={versions} value={feat} onPick={(f) => { setFeat(f); setP(newPicked()); }} />
        <p className="muted feat-kind">{[kind, versions.length < 2 && feat.edition && `${feat.edition} rules`, needs.length > 0 && `needs ${needs.join(', ')}`, bookLine(feat)].filter(Boolean).join(' · ')}</p>
        {can && lacks.length > 0 && <p className="hint feat-lacks"><b>Not met: {lacks.join(', ')}{lacks.some((x) => x.startsWith('level')) ? ` (you’re level ${totalLevel(c)})` : ''}.</b> You can still add it if your DM allows it.</p>}
        <p className="rule-text">{feat.desc}</p>
        {can && (isInitiate(c, feat)
          ? <InitiatePick c={c} pick={p.initiate} onChange={(initiate) => setP({ ...p, initiate })} />
          : <>
            <RaisePick c={c} ask={ask} answers={p.answers} scores={c.abilities} onChange={setAnswers} />
            <FeatAsk c={c} ask={ask} answers={p.answers} scores={c.abilities} onChange={setAnswers} />
          </>)}
        <div className="row item-add">
          <span className="grow hint" role="status">{issues[0]}</span>
          <button type="button" className="primary" disabled={!can || issues.length > 0} onClick={() => onAdd(feat, p)}>{!can ? 'Already have it' : ownsFeat(c, feat) ? 'Add again' : feat.edition ? `Add the ${feat.edition} version` : 'Add feat'}</button>
        </div>
      </div>
    </div>
  );
}
