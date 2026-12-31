// The Abilities page of a created character while its quill is on: every score, circle and proficiency can be changed.
import { useEffect, useState } from 'react';
import { MAX_SCORE, MIN_SCORE, ruleScore, saveChanged, setSave, setScore, setSkill, setTraining, skillChanged, trainingAdded, trainingGone, trainingOptions, type Training } from '../../lib/byHand';
import { ABILITIES, abilityScore, modifier, saveBonus, signed, SKILLS, skillBonus } from '../../lib/rules';
import { matches } from '../../lib/search';
import type { Ability, Character, ProfLevel } from '../../lib/types';
import { DRAWN } from '../ActIcon';
import { ListSearch } from '../create/parts';
import { Sheet } from '../Money';
import type { Replace } from '../types';

const PROF_MARK = ['○', '●', '◉'];
const PROF_NAME = ['not proficient', 'proficient', 'expertise'];
export const KINDS: readonly (readonly [Training, string, string])[] = [['armor', 'Armor', 'armor'], ['weapon', 'Weapons', 'weapon'], ['tool', 'Tools', 'tool'], ['language', 'Languages', 'language']];

/** The small quill that marks what the player changed. */
export function ByHandMark() {
  return <svg className="byhand" viewBox="0 0 48 48" role="img" aria-label="Changed by you"><path className="wash" d={DRAWN.edit.wash} /><path d={DRAWN.edit.ink} /></svg>;
}

/** A score is only taken over once it is typed in full, so that "1" on the way to "15" changes nothing. */
function ScoreInput({ value, label, onDone }: { value: number; label: string; onDone: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const take = () => { const n = parseInt(text, 10); if (Number.isFinite(n)) onDone(n); setText(String(Number.isFinite(n) ? Math.min(MAX_SCORE, Math.max(MIN_SCORE, n)) : value)); };
  return <input className="num" inputMode="numeric" enterKeyHint="done" maxLength={2} aria-label={label} value={text} onChange={(e) => setText(e.target.value.replace(/\D/g, ''))} onFocus={(e) => e.target.select()} onBlur={take} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
}

export function EditScores({ c, replace }: { c: Character; replace: Replace }) {
  const worn = ABILITIES.filter((a) => abilityScore(c, a.id) !== c.abilities[a.id]);
  return (<>
    <div className="abilities">
      {ABILITIES.map((a) => {
        const v = c.abilities[a.id], rule = ruleScore(c, a.id);
        return (
          <div key={a.id} className="ability ed" data-ab={a.id}>
            <span className="ab-name">{a.id.toUpperCase()}</span>
            <b className="ab-mod">{signed(modifier(v))}</b>
            <div className="ed-row">
              <button type="button" aria-label={`Lower ${a.name}`} disabled={v <= MIN_SCORE} onClick={() => replace(setScore(c, a.id, v - 1))}>−</button>
              <ScoreInput value={v} label={a.name} onDone={(n) => replace(setScore(c, a.id, n))} />
              <button type="button" aria-label={`Raise ${a.name}`} disabled={v >= MAX_SCORE} onClick={() => replace(setScore(c, a.id, v + 1))}>+</button>
            </div>
            {v !== rule && <><ByHandMark /><button type="button" className="link ed-back" aria-label={`Put ${a.name} back to ${rule}`} onClick={() => replace(setScore(c, a.id, rule))}>back to {rule}</button></>}
          </div>
        );
      })}
    </div>
    {worn.length > 0 && <p className="hint">With items, features and spells: {worn.map((a) => `${a.id.toUpperCase()} ${abilityScore(c, a.id)}`).join(', ')}.</p>}
  </>);
}

function Row(props: { mark: number; name: string; note?: string; bonus: number; changed: boolean; onTap: () => void }) {
  return (
    <li>
      <button type="button" className="prof-row ed" aria-label={`${props.name}: ${PROF_NAME[props.mark]}${props.changed ? ', changed by you' : ''}`} onClick={props.onTap}>
        <span className="prof ringed">{PROF_MARK[props.mark]}</span><b>{signed(props.bonus)}</b> <span className="ed-name">{props.name}{props.changed && <>{'\u00a0'}<ByHandMark /></>}</span> {props.note && <small>({props.note})</small>}
      </button>
    </li>
  );
}

export const EditSaves = ({ c, replace }: { c: Character; replace: Replace }) => (
  <ul className="checks">
    {ABILITIES.map((a) => {
      const on = c.saveProfs.includes(a.id as Ability);
      return <Row key={a.id} mark={on ? 1 : 0} name={a.name} bonus={saveBonus(c, a.id)} changed={saveChanged(c, a.id)} onTap={() => replace(setSave(c, a.id, !on))} />;
    })}
  </ul>
);

export const EditSkills = ({ c, replace }: { c: Character; replace: Replace }) => (
  <ul className="checks skills">
    {SKILLS.map((s) => {
      const p = (c.skills[s.id] ?? 0) as ProfLevel;
      return <Row key={s.id} mark={p} name={s.name} note={s.ability.toUpperCase()} bonus={skillBonus(c, s.id)} changed={skillChanged(c, s.id)} onTap={() => replace(setSkill(c, s.id, ((p + 1) % 3) as ProfLevel))} />;
    })}
  </ul>
);

export function EditTraining({ c, replace }: { c: Character; replace: Replace }) {
  const [adding, setAdding] = useState<Training | null>(null);
  const sources = c.profSources ?? {};
  return (
    <div className="other-profs ed">
      {KINDS.map(([kind, label, one]) => {
        const name = (k: string) => k.slice(kind.length + 1);
        return (
          <div key={kind} className="row wrap">
            <span className="small muted kind">{label}</span>
            {Object.keys(sources).filter((k) => k.startsWith(`${kind}:`)).map((k) => (
              <button key={k} type="button" className="chip" aria-label={`Take off ${name(k)}`} onClick={() => replace(setTraining(c, kind, name(k), false))}>
                {name(k)}{sources[`expertise:${name(k)}`] ? ' ◉' : ''}{trainingAdded(c, k) && <>{'\u00a0'}<ByHandMark /></>}<span className="x" aria-hidden="true">×</span>
              </button>
            ))}
            {trainingGone(c, kind).map((k) => (
              <button key={k} type="button" className="chip off" aria-label={`Put ${name(k)} back`} onClick={() => replace(setTraining(c, kind, name(k), true))}><s>{name(k)}</s>{'\u00a0'}<ByHandMark /></button>
            ))}
            <button type="button" className="chip add" aria-label={`Add ${one === 'armor' ? 'armor' : `a ${one}`}`} onClick={() => setAdding(kind)}>+ Add</button>
          </div>
        );
      })}
      {adding && <AddTraining c={c} kind={adding} onAdd={(x) => { replace(setTraining(c, adding, x, true)); setAdding(null); }} onClose={() => setAdding(null)} />}
    </div>
  );
}

function AddTraining(props: { c: Character; kind: Training; onAdd: (name: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [, label, one] = KINDS.find(([k]) => k === props.kind)!;
  const all = trainingOptions(props.c, props.kind);
  const found = all.filter((x) => matches(q, x));
  const typed = q.trim();
  const known = [...all, ...Object.keys(props.c.profSources ?? {}).filter((k) => k.startsWith(`${props.kind}:`)).map((k) => k.slice(props.kind.length + 1))].some((x) => x.toLowerCase() === typed.toLowerCase());
  const title = one === 'armor' ? 'Add armor' : `Add a ${one}`;
  return (
    <Sheet title={title} label={title} onClose={props.onClose}>
      <ListSearch what={label.toLowerCase()} value={q} onChange={setQ} />
      <div className="chips-wrap train-list">
        {found.map((x) => <button key={x} type="button" className="chip" onClick={() => props.onAdd(x)}>{x}</button>)}
        {typed && !known && <button type="button" className="chip add" onClick={() => props.onAdd(typed)}>+ Add “{typed}”</button>}
      </div>
      <p className="hint">Not in the list? Type its name in the search box.</p>
    </Sheet>
  );
}
