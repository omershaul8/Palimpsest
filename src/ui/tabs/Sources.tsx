import { useState } from 'react';
import { ABILITIES } from '../../lib/rules';
import { highestBase, scoreTable, setBase, sourceGroups, type SourceGroup } from '../../lib/scores';
import type { Character } from '../../lib/types';
import { NumInput } from '../fields';
import { Sheet } from '../Money';

const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** "Where it comes from" (Omer's pick C, project files ability-sources/): base scores and what raised them, then saves and skills by source. */
export function SourcesWindow({ c, replace, onClose }: { c: Character; replace: (c: Character) => void; onClose: () => void }) {
  const [filling, setFilling] = useState(false);
  return (
    <Sheet title="Where it comes from" label="Where the numbers come from" onClose={onClose}>
      <div className="sources">
        <h4>Ability scores</h4>
        {filling ? <BaseForm c={c} onDone={(n) => { if (n) replace(n); setFilling(false); }} /> : <Scores c={c} onFill={() => setFilling(true)} />}
        {!filling && <>
          <h4>Saving throws</h4>
          <Groups list={sourceGroups(c, 'save')} />
          <h4>Skills</h4>
          <Groups list={sourceGroups(c, 'skill')} />
        </>}
      </div>
    </Sheet>
  );
}

function Scores({ c, onFill }: { c: Character; onFill: () => void }) {
  const t = scoreTable(c);
  const notes = t.columns.filter((x) => x.parts.length);
  const start = c.edition === '2014' ? 'race' : 'background';
  return (
    <>
      <table className={t.columns.length > 2 ? 'score-table many' : 'score-table'}>
        <thead><tr><th scope="col"><span className="sr-only">Ability</span></th><th scope="col">Base</th>{t.columns.map((x) => <th key={x.title} scope="col">{x.title}</th>)}<th scope="col">Score</th></tr></thead>
        <tbody>
          {ABILITIES.map((a) => (
            <tr key={a.id}>
              <th scope="row"><span className="long">{a.name}</span><span className="short" aria-hidden="true">{a.id.toUpperCase()}</span></th>
              <td>{t.base ? t.base[a.id] : '?'}</td>
              {t.columns.map((x) => <td key={x.title}>{x.by[a.id] ? signed(x.by[a.id]!) : <span className="none" aria-label="nothing">·</span>}</td>)}
              <td className="sum">{c.abilities[a.id]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {notes.map((x) => <p key={x.title} className="hint">{x.title}: {x.parts.join(', ')}.</p>)}
      {t.items.length > 0 && <p className="hint">With your items on: {t.items.map((x) => `${ABILITIES.find((a) => a.id === x.ability)!.name} ${x.score}`).join(', ')}.</p>}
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
      <p className="hint">Type the scores you started with, before your {start} and levels raised them. Your scores don’t change.</p>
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

function Groups({ list }: { list: SourceGroup[] }) {
  if (!list.length) return <p className="hint">No proficiencies yet.</p>;
  return (
    <dl className="source-list">
      {list.map((g) => (
        <div key={g.source}>
          <dt>{g.source}</dt>
          <dd>{g.proficient.join(', ')}{g.expertise.length > 0 && <span>Expertise in {g.expertise.join(', ')}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
