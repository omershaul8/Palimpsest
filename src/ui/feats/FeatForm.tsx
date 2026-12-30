import { Writing } from '../fields';
import { useEffect, useState } from 'react';
import type { CustomFeat } from '../../lib/addFeat';
import { ABILITIES } from '../../lib/rules';
import type { Ability, Recharge, UsesRule } from '../../lib/types';
import { useBack } from '../back';
import { FormPage } from '../FormPage';
import { Field, ModRows } from '../ItemForm';

export const RECHARGE: Record<Recharge, string> = { short: 'Short rest', long: 'Long rest', dawn: 'Dawn' };
const COUNTS = Array.from({ length: 20 }, (_, i) => i + 1);
const readMax = (v: string): UsesRule['max'] => (/^\d+$/.test(v) ? Number(v) : v as 'proficiency' | Ability);

/** Full page for a feat of the player's own: name, text, uses and bonuses. */
export function FeatForm(props: { initial: CustomFeat; isNew: boolean; byHand: boolean; onSave: (f: CustomFeat) => void; onClose: () => void }) {
  const { onClose, isNew } = props;
  const [f, setF] = useState(props.initial);
  const set = (patch: Partial<CustomFeat>) => setF((x) => ({ ...x, ...patch }));
  useBack(onClose);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <FormPage title={isNew ? 'New feat' : 'Edit feat'} label={isNew ? 'New feat' : `Edit ${props.initial.name}`} tag={<span className="tag purple">Custom</span>}
      back={isNew ? 'All feats' : 'Cancel'} action={isNew ? 'Add feat' : 'Save'} ready={!!f.name.trim()} onClose={onClose} onSave={() => props.onSave(f)}>
      <Field label="Name"><input className="text" value={f.name} placeholder="Feat name" onChange={(e) => set({ name: e.target.value })} /></Field>
      <label className="area"><span>What it does</span>
        <Writing rows={3} placeholder="In your words or from the book" value={f.description} onChange={(e) => set({ description: e.target.value })} />
      </label>
      <div className="form-sec">
        <h4>Uses</h4>
        <div className="grid2">
          <Field label="How often">
            <select value={f.uses ? String(f.uses.max) : ''} onChange={(e) => set({ uses: e.target.value ? { max: readMax(e.target.value), recharge: f.uses?.recharge ?? 'long' } : null })}>
              <option value="">No limit</option>
              <optgroup label="By your character">
                <option value="proficiency">Proficiency</option>
                {ABILITIES.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </optgroup>
              <optgroup label="A number">{COUNTS.map((n) => <option key={n} value={n}>{n}</option>)}</optgroup>
            </select>
          </Field>
          <Field label="Back after">
            <select disabled={!f.uses} value={f.uses?.recharge ?? 'long'} onChange={(e) => set({ uses: { ...f.uses!, recharge: e.target.value as Recharge } })}>
              {(Object.keys(RECHARGE) as Recharge[]).map((r) => <option key={r} value={r}>{RECHARGE[r]}</option>)}
            </select>
          </Field>
        </div>
        {f.uses && typeof f.uses.max === 'string' && <p className="hint">{f.uses.max === 'proficiency' ? 'As many as your proficiency bonus.' : `As many as your ${ABILITIES.find((a) => a.id === f.uses!.max)?.name} modifier, at least 1.`}</p>}
      </div>
      <div className="form-sec">
        <h4>Bonuses to your character</h4>
        <p className="hint">These always count, unless you write down when they apply.{props.byHand ? ' On this sheet AC, speed and max HP stay as you typed them.' : ''}</p>
        <ModRows modifiers={f.modifiers} onChange={(modifiers) => set({ modifiers })} />
      </div>
    </FormPage>
  );
}
