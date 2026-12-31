import { useState } from 'react';
import { firstPicks, isMany, isSelf, listed, offered, onYou, ownMods, picksOf, putOn, sameSpell, takeOff } from '../lib/onYou';
import { effectText } from '../lib/onYouText';
import { concQuestion } from '../lib/concentration';
import { CONDITIONS, fitHp } from '../lib/rules';
import { matches } from '../lib/search';
import type { Character, Edition, ItemModifier, Spell } from '../lib/types';
import { ActButton } from './ActIcon';
import { ListSearch, SearchNote } from './create/parts';
import { useDice } from './dice/Dice';
import { ModRows } from './ItemForm';
import { Sheet } from './Money';
import type { Edit, Replace } from './types';

/** Choices a spell needs, such as the skill for Guidance. */
function Picks({ c, name, edition, value, onChange }: { c: Character; name: string; edition?: Edition; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="ony-picks">
      {picksOf(c, name, edition).map((p, i) => (
        <label key={p.label}><span>{p.label}</span>
          <select value={value[i] ?? ''} onChange={(e) => onChange(value.map((v, k) => (k === i ? e.target.value : v)))}>
            {p.options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
      ))}
    </div>
  );
}

/** "On you now" (Omer chose C, project files active-spells/): the spells that are on the character, and the conditions. */
export function OnYouWindow({ c, edit, replace, onClose }: { c: Character; edit: Edit; replace: Replace; onClose: () => void }) {
  const [adding, setAdding] = useState(false);
  const now = onYou(c);
  if (adding) return <AddOnYou c={c} replace={replace} onClose={() => setAdding(false)} />;
  return (
    <Sheet title="On you now" label="Spells and conditions on you" onClose={onClose}>
      <div className="sources on-you">
        <div className="row ony-head"><h4 className="grow">Spells</h4><ActButton act="add" label="Add a spell that is on you" onClick={() => setAdding(true)} /></div>
        {now.length === 0 && <p className="hint">No spells on you. Add one such as Bless, even if someone else cast it, and your rolls will count it.</p>}
        {now.map((o) => (
          <div key={o.name} className="ony-line">
            <span><b>{o.name}</b><small>{effectText(c, o.name, o.pick, o.edition)}</small></span>
            <ActButton act="close" label={`${o.name} ended`} onClick={() => replace(fitHp(takeOff(c, o.name)))} />
          </div>
        ))}
        <h4>Conditions</h4>
        <div className="status picker">
          {CONDITIONS.map((k) => {
            const on = c.conditions.includes(k);
            return <button key={k} type="button" className={on ? 'chip cond' : 'chip'} aria-pressed={on} onClick={() => edit((d) => { d.conditions = on ? d.conditions.filter((x) => x !== k) : [...d.conditions, k]; })}>{k}</button>;
          })}
        </div>
      </div>
    </Sheet>
  );
}

function AddOnYou({ c, replace, onClose }: { c: Character; replace: Replace; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<{ name: string; pick: string[] } | null>(null);
  const on = new Set(onYou(c).map((o) => o.name));
  const list = offered(c).filter((e) => !on.has(e.name) && matches(q, e.name));
  const mine = (n: string) => c.spells.some((s) => sameSpell(s.name, n));
  const groups = [
    { title: 'Spells you know', of: list.filter((e) => !e.foe && mine(e.name)) },
    { title: 'From someone else', of: list.filter((e) => !e.foe && !mine(e.name)) },
    { title: 'From an enemy', of: list.filter((e) => e.foe) },
  ].filter((g) => g.of.length);
  const put = (name: string, pick: string[]) => { replace(putOn(c, { name, ...(pick.length ? { pick } : {}) })); onClose(); };
  return (
    <Sheet title="Which spell is on you?" label="Add a spell that is on you" onClose={onClose}>
      <div className="sources on-you">
        <ListSearch what="spells" value={q} onChange={setQ} />
        <SearchNote what="spells" q={q} found={list.length} />
        {groups.map((g) => (
          <section key={g.title}>
            <h4>{g.title}</h4>
            {g.of.map((e) => {
              const need = picksOf(c, e.name);
              const none = need.some((p) => !p.options.length);
              const isOpen = open?.name === e.name;
              return (
                <div key={e.name} className="ony-item">
                  <button type="button" className="ony-add" disabled={none} aria-expanded={need.length ? isOpen : undefined}
                    onClick={() => (need.length ? setOpen(isOpen ? null : { name: e.name, pick: firstPicks(c, e.name, 0) }) : put(e.name, []))}>
                    <b>{e.name}</b><small>{none ? 'You have no nonmagical weapon to use it on' : effectText(c, e.name, isOpen ? open.pick : [])}</small>
                    {!none && <Mark opens={need.length > 0} />}
                  </button>
                  {isOpen && <div className="ony-open" ref={showAll}><Picks c={c} name={e.name} value={open.pick} onChange={(pick) => setOpen({ ...open, pick })} />
                    <button type="button" className="primary" onClick={() => put(e.name, open.pick)}>Add {e.name}</button></div>}
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </Sheet>
  );
}

/** At the end of a line: a plus puts the spell on you at once, an arrow asks something first. */
const Mark = ({ opens }: { opens: boolean }) => (
  <svg className="ony-mark" viewBox="0 0 24 24" aria-hidden="true"><path d={opens ? 'M6 9.500c2 2 4 4 6 5.600 2-1.700 4-3.600 6-5.600' : 'M12 5.200c.2 4.600.1 9 0 13.600M5.200 12.100c4.500-.2 9-.2 13.600-.1'} /></svg>
);

/** What opens at the foot of the list must not stay out of view. */
const showAll = (d: HTMLElement | null) => { d?.scrollIntoView?.({ block: 'nearest' }); };

/** After you cast a spell that can be on you: is it? Waits for the roll card and the concentration pop-up. */
export function AskOnYou({ c, replace }: { c: Character; replace: Replace }) {
  const { busy } = useDice();
  const o = c.askOnYou;
  if (!o || busy || concQuestion(c)) return null;
  return <Ask key={`${o.name}${o.level}`} c={c} replace={replace} />;
}
function Ask({ c, replace }: { c: Character; replace: Replace }) {
  const { level, ...o } = c.askOnYou!;
  const [pick, setPick] = useState(() => firstPicks(c, o.name, level, o.edition));
  const no = () => replace({ ...c, askOnYou: undefined });
  const yes = () => replace({ ...putOn(c, { ...o, ...(pick.length ? { pick } : {}) }), askOnYou: undefined });
  const self = isSelf(o, c), many = isMany(o, c);
  const ready = picksOf(c, o.name, o.edition).every((p) => p.options.length);
  return (
    <Sheet title={o.name} label={`Is ${o.name} on you?`} onClose={no}>
      <div className="sources on-you">
        {!self && <p className="ony-ask">Is {o.name} on you{many ? ' too' : ''}?</p>}
        <p className="hint">{effectText(c, o.name, pick, o.edition)}.</p>
        {ready ? <Picks c={c} name={o.name} edition={o.edition} value={pick} onChange={setPick} /> : <p className="hint">You have no nonmagical weapon to use it on.</p>}
        <div className="row ony-foot">
          {!self && <button type="button" className="grow" onClick={no}>{many ? 'Only on others' : 'On someone else'}</button>}
          <button type="button" className="primary grow" disabled={!ready} onClick={yes}>{self ? 'Done' : 'Yes, on me'}</button>
        </div>
      </div>
    </Sheet>
  );
}

/** "While it's on you" on a spell's card (Omer chose C, project files spell-bonuses/): what it adds, with a quill to set it. The free rules' own spells are read-only. */
export function WhileOnYou({ c, spell, onEdit }: { c: Character; spell: Spell; onEdit: () => void }) {
  const known = !ownMods(c, spell.name) && !!spell.srdId && listed(spell.name, spell.edition ?? c.edition);
  return (
    <div className="while-on">
      <span><b>While it’s on you</b><small>{effectText(c, spell.name, firstPicks(c, spell.name, spell.level, spell.edition), spell.edition) || 'Doesn’t change your numbers'}</small></span>
      {!known && <ActButton act="edit" label="Edit what it does while it’s on you" onClick={onEdit} />}
    </div>
  );
}
const NONE: ItemModifier[] = [];
export function WhileOnYouSheet({ spell, onSave, onClose }: { spell: Spell; onSave: (mods: ItemModifier[]) => void; onClose: () => void }) {
  const [mods, setMods] = useState<ItemModifier[]>(spell.mods ?? NONE);
  return (
    <Sheet title={spell.name} label={`What ${spell.name} does while it’s on you`} keep={mods !== (spell.mods ?? NONE)} onClose={onClose}>
      <div className="sources on-you">
        <h4>While it’s on you</h4>
        <p className="hint">These count while the spell is on you, even if someone else cast it.</p>
        <div className="item-form mods-form"><ModRows modifiers={mods} onChange={setMods} /></div>
        <div className="row ony-foot"><button type="button" className="primary grow" onClick={() => onSave(mods)}>Save</button></div>
      </div>
    </Sheet>
  );
}
