import { useState } from 'react';
import { ABILITIES } from '../../lib/rules';
import { bonusGroups, highestBase, scoreTable, setBase, sourceGroups, spellRows, type SourceGroup } from '../../lib/scores';
import type { Character } from '../../lib/types';
import { NumInput } from '../fields';
import { Sheet } from '../Money';

const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** "Where it comes from" (Omer's pick C, project files ability-sources/): base scores and what raised them, then saves and skills by source. */
export function SourcesWindow({ c, replace, onClose }: { c: Character; replace: (c: Character) => void; onClose: () => void }) {
  const [filling, setFilling] = useState(false);
  const spells = spellRows(c);
  return (
    <Sheet title="Where it comes from" label="Where the numbers come from" keep={filling} onClose={onClose}>
      <div className="sources">
        <h4>Ability scores</h4>
        {filling ? <BaseForm c={c} onDone={(n) => { if (n) replace(n); setFilling(false); }} /> : <Scores c={c} onFill={() => setFilling(true)} />}
        {!filling && <>
          <h4>Saving throws</h4>
          <Groups list={sourceGroups(c, 'save')} more={bonusGroups(c, 'save')} />
          <h4>Skills</h4>
          <Groups list={sourceGroups(c, 'skill')} more={bonusGroups(c, 'skill')} />
          {spells.length > 0 && <><h4>Spells</h4><Groups list={[]} more={spells} /></>}
        </>}
      </div>
    </Sheet>
  );
}

function Scores({ c, onFill }: { c: Character; onFill: () => void }) {
  const t = scoreTable(c);
  const parts = t.columns.flatMap((x) => x.parts);
  const start = c.edition === '2014' ? 'race' : 'background';
  return (
    <>
      <table className={`score-table${t.columns.length > 2 ? ' many' : ''}${t.columns.length > 5 ? ' tight' : ''}`}>
        <thead><tr><th scope="col"><span className="sr-only">Ability</span></th><th scope="col">Base</th>{t.columns.map((x) => <th key={x.title} scope="col">{x.title}</th>)}<th scope="col">Score</th></tr></thead>
        <tbody>
          {ABILITIES.map((a) => (
            <tr key={a.id}>
              <th scope="row"><span className="long">{a.name}</span><span className="short" aria-hidden="true">{a.id.toUpperCase()}</span></th>
              <td>{t.base ? t.base[a.id] : '?'}</td>
              {t.columns.map((x) => <td key={x.title}>{x.by[a.id] ? signed(x.by[a.id]!) : <span className="none" aria-label="nothing">·</span>}</td>)}
              <td className="sum">{t.total[a.id]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {parts.length > 0 && <dl className="source-list score-parts">{parts.map((x, i) => <div key={i}><dt>{x.source}</dt><dd>{x.text}</dd></div>)}</dl>}
      {t.base && t.columns.some((x) => x.title === 'Other') && <p className="hint">Other is what your {start} and levels added. The app can’t tell them apart for this character.</p>}
      {!t.base && (
        <div className="base-ask">
          <p className="hint">This character was made before the app kept base scores.</p>
          <button type="button" onClick={onFill}>Fill them in</button>
        </div>
      )}
      {t.base && c.scoreFrom?.typed && <button type="button" className="link" onClick={onFill}>Change the base scores</button>}
    </>
  );
}

function BaseForm({ c, onDone }: { c: Character; onDone: (n: Character | null) => void }) {
  const top = highestBase(c);
  const [base, setBaseTo] = useState(c.scoreFrom?.base ?? top);
  const start = c.edition === '2014' ? 'race' : 'background';
  return (
    <>
      <p className="hint">Type the scores you started with, before your {start} and levels raised them. Your current scores won’t change.</p>
      <div className="base-form">
        {ABILITIES.map((a) => (
          <label key={a.id}>
            <span>{a.name}</span>
            <NumInput value={Math.min(base[a.id], top[a.id])} min={1} max={top[a.id]} width={56} label={`Base ${a.name}`} onChange={(v) => setBaseTo((b) => ({ ...b, [a.id]: v }))} />
            <small>now {c.abilities[a.id]}</small>
          </label>
        ))}
      </div>
      <div className="row base-foot"><button type="button" onClick={() => onDone(null)}>Cancel</button><button type="button" className="primary" onClick={() => onDone(setBase(c, base))}>Save</button></div>
    </>
  );
}

function Groups({ list, more }: { list: SourceGroup[]; more: { source: string; lines: string[] }[] }) {
  if (!list.length && !more.length) return <p className="hint">No proficiencies yet.</p>;
  return (
    <dl className="source-list">
      {list.map((g) => (
        <div key={g.source}>
          <dt>{g.source}</dt>
          <dd>{g.proficient.join(', ')}{g.expertise.length > 0 && <span>Expertise in {g.expertise.join(', ')}</span>}</dd>
        </div>
      ))}
      {more.map((g) => <div key={`+${g.source}`}><dt>{g.source}</dt><dd>{g.lines.map((x) => <span key={x}>{x}</span>)}</dd></div>)}
    </dl>
  );
}
