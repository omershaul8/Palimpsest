import { useEffect, useState } from 'react';
import { newId } from '../../lib/character';
import { addFeat, customOf, newCustomFeat, removeFeat, saveCustomFeat, type CustomFeat } from '../../lib/addFeat';
import { featWorks } from '../../lib/featEffects';
import { featGives } from '../../lib/bookFeats';
import { featFrom, featLine, isFeat } from '../../lib/featLine';
import type { Character, Feature, Recharge } from '../../lib/types';
import { AddFeatSheet } from '../feats/AddFeat';
import { FeatForm, RECHARGE } from '../feats/FeatForm';
import { NumInput, Pips, Section, TextInput, Writing } from '../fields';
import { EdTag } from '../Editions';
import { ActButton } from '../ActIcon';
import { MissedChoices } from '../MissedChoices';
import type { TabProps } from '../types';
import { sometimes } from '../../lib/effects';
import { CharacterSection } from './Abilities';
import { Sometimes } from './Combat';

type Replace = TabProps['replace'];
/** The + Feat button's list and form. `form` is the feat being written, with its id when it is already on the sheet. */
interface Adding { list: boolean; form: { feat: CustomFeat; id?: string } | null }
const CLOSED: Adding = { list: false, form: null };

function Feats({ c, replace, state, set }: { c: Character; replace: Replace; state: Adding; set: (s: Adding) => void }) {
  const { list, form } = state;
  // The new feat stands at the end of its group, so bring it into view.
  const [fresh, setFresh] = useState('');
  useEffect(() => { if (fresh) document.getElementById(`feat-${fresh}`)?.scrollIntoView({ block: 'center' }); }, [fresh]);
  return (
    <>
      {list && (
        <AddFeatSheet c={c} onClose={() => set(CLOSED)} onCustom={() => set({ list: false, form: { feat: newCustomFeat() } })}
          onPick={(feat, picked) => { const id = newId(); replace(addFeat(c, feat, picked, id)); set(CLOSED); setFresh(id); }} />
      )}
      {form && (
        <FeatForm initial={form.feat} isNew={!form.id} byHand={!c.locked} onClose={() => set({ list: !form.id, form: null })}
          onSave={(x) => { const id = form.id ?? newId(); replace(saveCustomFeat(c, x, id)); set(CLOSED); setFresh(id); }} />
      )}
    </>
  );
}

/** What a feature changes on the sheet, in one line. */
function Gives({ f }: { f: Feature }) {
  const gives = [...Object.entries(f.raised ?? {}).map(([a, by]) => `+${by} ${a.toUpperCase()}`), ...featGives(f)];
  return gives.length > 0 ? <p className="hint feat-works">Gives {gives.join('; ')}{f.when ? ` (${f.when})` : ''}.</p> : null;
}

/** Under an added feat: buttons to edit it or take it off. `level`: also say when it was added, where the line above doesn't. */
function AddedFeat({ f, c, replace, level, onEdit }: { f: Feature; c: Character; replace: Replace; level?: boolean; onEdit: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="feat-added">
      {confirm ? (
        <div className="row small"><span className="grow">Remove this feat?</span>
          <button type="button" className="ghost" onClick={() => setConfirm(false)}>Keep</button>
          <button type="button" className="ghost danger" onClick={() => replace(removeFeat(c, f.id))}>Remove</button>
        </div>
      ) : (
        <div className="row small"><span className="muted grow">{level && `Added at level ${f.added!.level}`}</span>
          {f.added!.custom && <ActButton act="edit" label="Edit feat" onClick={onEdit} />}
          <ActButton act="remove" label="Remove feat" onClick={() => setConfirm(true)} />
        </div>
      )}
    </div>
  );
}

export function FeaturesTab({ c, edit, replace }: TabProps) {
  const [adding, setAdding] = useState(CLOSED);
  if (c.locked) return <><CharacterSection c={c} edit={edit} /><MissedChoices c={c} replace={replace} /><LockedFeatures c={c} edit={edit} replace={replace} /></>;
  // Feats added from the list are a group of their own; what is typed by hand stays among the features.
  const row = (f: Feature, i: number) => (
      <div key={f.id} id={`feat-${f.id}`} className="feature">
        <div className="row wrap">
          <TextInput className="grow" value={f.name} label="Feature name" onChange={(v) => edit((d) => { d.features[i].name = v; })} />
          <TextInput value={f.source} label="Source" placeholder="Source (class, feat…)" onChange={(v) => edit((d) => { d.features[i].source = v; })} />
          <EdTag edition={f.edition} />
          {!f.added && <button type="button" className="mini" aria-label="Remove feature" onClick={() => edit((d) => { d.features.splice(i, 1); })}>×</button>}
        </div>
        <div className="row wrap small">
          <label>Uses <NumInput value={f.usesMax} min={0} max={20} width={36} label="Uses" onChange={(v) => edit((d) => { d.features[i].usesMax = v; d.features[i].usesUsed = Math.min(d.features[i].usesUsed, v); })} /></label>
          {f.usesMax > 0 && (
            <>
              <Pips count={f.usesMax} filled={f.usesUsed} label="Use" onChange={(v) => edit((d) => { d.features[i].usesUsed = v; })} />
              <select value={f.recharge} aria-label="Recharge" onChange={(e) => edit((d) => { d.features[i].recharge = e.target.value as Recharge; })}>
                {(Object.keys(RECHARGE) as Recharge[]).map((r) => <option key={r} value={r}>{RECHARGE[r]}</option>)}
              </select>
            </>
          )}
        </div>
        <Writing rows={2} aria-label="Description" placeholder="Description" value={f.description} onChange={(e) => edit((d) => { d.features[i].description = e.target.value; })} />
        {featWorks(c, f) && <p className="hint">{featWorks(c, f)}</p>}
        <Gives f={f} />
        {f.added && <AddedFeat level f={f} c={c} replace={replace} onEdit={() => setAdding({ list: false, form: { feat: customOf(f), id: f.id } })} />}
      </div>
  );
  return (
    <>
    <CharacterSection c={c} edit={edit} />
    <Section title="Features and traits" actions={<button type="button" className="add" onClick={() => edit((d) => { d.features.push({ id: newId(), name: 'New feature', source: '', description: '', usesMax: 0, usesUsed: 0, recharge: 'long' }); })}>+ Feature</button>}>
      <FeatsHead onAdd={() => setAdding({ list: true, form: null })} />
      {!c.features.some((f) => f.added) && <p className="hint">No feats yet.</p>}
      {c.features.map((f, i) => f.added && row(f, i))}
      <h4 className="feat-source feat-rest">Features</h4>
      {!c.features.some((f) => !f.added) && <p className="hint">Add class, species and background features. Give limited ones a number of uses.</p>}
      {c.features.map((f, i) => !f.added && row(f, i))}
    </Section>
    <Feats c={c} replace={replace} state={adding} set={setAdding} />
    </>
  );
}

/** The Feats heading inside Features and traits, with the button that adds one. */
const FeatsHead = ({ onAdd }: { onAdd: () => void }) => <div className="feat-source feat-head"><h4>Feats</h4><ActButton act="add" label="Add a feat" onClick={onAdd} /></div>;

/** Features in groups by where they come from (class, species, background…), in their first-seen order. */
export function groupBySource<T extends { source: string }>(list: T[]): { source: string; items: { f: T; i: number }[] }[] {
  const groups: { source: string; items: { f: T; i: number }[] }[] = [];
  list.forEach((f, i) => {
    const key = f.source.trim() || 'Other';
    let g = groups.find((x) => x.source === key);
    if (!g) groups.push((g = { source: key, items: [] }));
    g.items.push({ f, i });
  });
  return groups;
}

/** Created characters: features come from the rules, so only their uses can be marked. Tap a name to read it. */
function LockedFeatures({ c, edit, replace }: Pick<TabProps, 'c' | 'edit' | 'replace'>) {
  const [adding, setAdding] = useState(CLOSED);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const conditional = new Set(sometimes(c).map((f) => f.id));
  const toggle = (id: string) => setOpen((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const row = ({ f, i }: { f: Feature; i: number }, feat = false, tag = true) => {
    const shown = open.has(f.id);
    return (
      <div key={f.id} id={`feat-${f.id}`} className={shown ? 'feature open' : 'feature'}>
        {f.description || f.added
          ? <button type="button" className="feat-name" aria-expanded={shown} onClick={() => toggle(f.id)}><b>{f.name}</b>{tag && <EdTag edition={f.edition} />}<span className="feat-caret" aria-hidden>{shown ? '▾' : '▸'}</span></button>
          : <b className="feat-name">{f.name}</b>}
        {feat && <span className="feat-from">{featFrom(f)}</span>}
        {feat && !shown && featLine(c, f) && <p className="feat-line">{featLine(c, f)}</p>}
        {f.unlimited && <div className="row small"><span className="muted">Unlimited uses</span></div>}
        {f.usesMax > 0 && (
          <div className="row small">
            {f.pool
              ? <NumInput value={f.usesMax - f.usesUsed} min={0} max={f.usesMax} width={44} label={`${f.name}: points left`} onChange={(v) => edit((d) => { d.features[i].usesUsed = f.usesMax - v; })} />
              : <Pips count={f.usesMax} filled={f.usesUsed} label="Use" onChange={(v) => edit((d) => { d.features[i].usesUsed = v; })} />}
            <span className="muted">{f.pool ? `of ${f.usesMax} left` : `${f.usesMax - f.usesUsed} left`} · {f.shortRegain ? `Long rest, +${f.shortRegain} on a short rest` : RECHARGE[f.recharge]}</span>
          </div>
        )}
        {conditional.has(f.id) && <div className="row small"><Sometimes f={f} edit={edit} /></div>}
        {shown && f.description && <p className="rule-text">{f.description}</p>}
        {shown && featWorks(c, f) && <p className="hint feat-works">{featWorks(c, f)}</p>}
        {shown && <Gives f={f} />}
        {shown && f.added && <AddedFeat f={f} c={c} replace={replace} onEdit={() => setAdding({ list: false, form: { feat: customOf(f), id: f.id } })} />}
      </div>
    );
  };
  const all = groupBySource(c.features);
  const feats = all.flatMap((g) => g.items).filter(({ f }) => isFeat(f)).sort((x, y) => x.i - y.i);
  const rest = all.map((g) => ({ ...g, items: g.items.filter(({ f }) => !isFeat(f)) })).filter((g) => g.items.length);
  return (
    <>
    <Section title="Features and traits">
      <p className="hint">Set by your class, species, background and feats. Tap a name to read it, or a use to mark it spent. Rests bring uses back.</p>
      <div className="feat-group">
        <FeatsHead onAdd={() => setAdding({ list: true, form: null })} />
        {!feats.length && <p className="hint">No feats yet.</p>}
        {feats.map((x) => row(x, true))}
      </div>
      {rest.map(({ source, items }) => (
        <div key={source} className="feat-group">
          <h4 className="feat-source">{source}{items.every(({ f }) => f.edition) && <EdTag edition={items[0].f.edition} />}</h4>
          {items.map((x) => row(x, false, !items.every(({ f }) => f.edition)))}
        </div>
      ))}
    </Section>
    <Feats c={c} replace={replace} state={adding} set={setAdding} />
    </>
  );
}
