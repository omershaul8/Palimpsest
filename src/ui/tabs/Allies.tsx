import { passTurn } from '../../lib/passTurn';
import { endRage } from '../../lib/rage';
import { castItem, chargeWord, itemBlocked } from '../../lib/itemSpells';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  asSpirit, avatarFor, blockInit, creatures, blockMod, blockSave, blockSkill, damageFollower, emptyBlock, findMonsters,
  fromMonster, healFollower, KIND_NAMES, monsterTypes, newFollower, newHireling, setFollowerTemp, setSteedLanguage, SPIRITS, spiritTypes, spokenLanguages, steedLanguage,
  type Monster, type SummonSpell,
} from '../../lib/followers';
import { castEnds, joinsCasting, letGo } from '../../lib/concentration';
import { SwitchAsk } from '../ConcEnd';
import { canKeep, changeGroup, groupName, memberOf, optionCreatures, plural, slotMatters, standing, summonGroup, summonHint, summonFor, summonList, sheetSpell, summonOptions } from '../../lib/summons';
import { castSlots, castSpell } from '../../lib/metamagic';
import { recallDie, recallLine } from '../../lib/featEffects';
import { actionSurge, spellBlocked, spellCost, surgeReady } from '../../lib/turn';
import { slotCount } from '../spells/Sorcery';
import type { SummonCast } from '../summoning';
import { matches } from '../../lib/search';
import { pressKey, type PadKey } from '../../lib/hpPad';
import { ABILITIES, CONDITIONS, signed, SKILLS } from '../../lib/rules';
import { FOLLOWER_KINDS, type BlockAction, type BlockEntry, type Character, type Edition, type Follower, type FollowerKind, type StatBlock } from '../../lib/types';
import { RollButton, useDice } from '../dice/Dice';
import { Area, NumInput, TextInput } from '../fields';
import { Icon } from '../icons';
import { Cropper, PickFromFiles, PickImage } from '../Portrait';
import type { Replace, TabProps } from '../types';
import { creature } from '../../lib/freeRules';
import { EdTag, listNote, rowsOf, VersionTabs, versionsOf } from '../Editions';
import { EntryText } from '../library/FreeRules';
import { BookWords, SourceFilter } from '../library/BookTag';
import { scrimClose } from '../outside';
import { useBack } from '../back';
import { Curl } from '../Curl';
import { ActButton } from '../ActIcon';

type FEdit = (fn: (f: Follower) => void) => void;

function Avatar({ f, className = 'ally-av' }: { f: Follower; className?: string }) {
  return f.photo
    ? <span className={`${className} photo`} aria-hidden><img src={f.photo} alt="" /></span>
    : <span className={className} aria-hidden>{avatarFor(f)}</span>;
}

const Bar = ({ at }: { at: number }) => <span className={at <= 0.25 ? 'char-hp low' : 'char-hp'}><i style={{ width: `${Math.max(0, Math.min(1, at)) * 100}%` }} /></span>;
const hpFrac = (f: Follower) => (f.hp.max > 0 ? Math.max(0, Math.min(1, f.hp.current / f.hp.max)) : 0);

function subline(f: Follower): string {
  if (!f.block) return [KIND_NAMES[f.kind], f.role, f.pay].filter(Boolean).join(' · ');
  const base = f.srdId || f.spell ? f.block.name : '';
  const spell = f.spell ? `${f.spell.name}${f.spell.level ? ` (${ordinal(f.spell.level)})` : ''}` : KIND_NAMES[f.kind].toLowerCase();
  const fly = /fly (\d+)/.exec(f.block.speed);
  return [base !== f.name ? base : '', spell, `AC ${f.block.ac}`, fly ? `fly ${fly[1]} ft` : ''].filter(Boolean).join(' · ');
}

const ordinal = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

export function AlliesTab({ c, edit, replace }: TabProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [hpFor, setHpFor] = useState<{ id: string; who?: number | 'all' } | null>(null);
  const list = c.followers ?? [];
  const editF = (id: string): FEdit => (fn) => edit((d) => { const f = d.followers?.find((x) => x.id === id); if (f) fn(f); });
  const hpF = list.find((f) => f.id === hpFor?.id);

  return (
    <>
      <section className="card">
        <div className="card-head">
          <h3>Allies</h3>
          <button type="button" className="chip add" onClick={() => setAdding(true)}>+ Follower</button>
        </div>
        {list.length === 0 && <EmptyAllies onAdd={() => setAdding(true)} />}
        <ul className="plain allies">
          {list.map((f) => openId === f.id
            ? <li key={f.id}><FollowerCard f={f} edition={f.edition ?? c.edition} languages={spokenLanguages(c)} editF={editF(f.id)} onClose={() => setOpenId(null)} onHp={(who) => setHpFor({ id: f.id, who })}
                onRemove={() => { edit((d) => { d.followers = (d.followers ?? []).filter((x) => x.id !== f.id); }); setOpenId(null); }} /></li>
            : (
              <li key={f.id}>
                <button type="button" className="ally-row" onClick={() => setOpenId(f.id)}>
                  <Avatar f={f} />
                  <span className="grow ally-info">
                    <span className="row"><b className="grow ally-name">{groupName(f)}</b><EdTag edition={f.edition} />{f.spell?.concentration && <span className="tag purple">concentration</span>}{f.spell?.turned && <span className="tag turned">turned on you</span>}</span>
                    <small>{subline(f)}</small>
                    {f.group ? <span className="group-hp" style={{ ['--n' as string]: Math.min(12, f.group.length) }}>{f.group.map((x, i) => <Bar key={i} at={x.current / f.hp.max} />)}</span>
                      : f.block && <span className={hpFrac(f) <= 0.25 ? 'char-hp low' : 'char-hp'}><i style={{ width: `${hpFrac(f) * 100}%` }} /></span>}
                  </span>
                  {f.group ? <span className="ally-hp"><b>{standing(f)}</b><small>of {f.group.length}</small></span> : f.block && <span className="ally-hp"><b>{f.hp.current}</b><small>of {f.hp.max}{f.hp.temp ? ` +${f.hp.temp}` : ''}</small></span>}
                </button>
              </li>
            ))}
        </ul>
      </section>
      {adding && <AddFollowerSheet c={c} replace={replace} onClose={() => setAdding(false)} onAdded={(id) => { setOpenId(id); setAdding(false); }} />}
      {hpF && <FollowerHp f={hpF} who={hpFor?.who} editF={editF(hpF.id)} onClose={() => setHpFor(null)} />}
    </>
  );
}

// ---------- the full card ----------

function FollowerCard({ f, edition, languages, editF, onClose, onHp, onRemove }: { f: Follower; edition: Edition; languages: string[]; editF: FEdit; onClose: () => void; onHp: (who?: number | 'all') => void; onRemove: () => void }) {
  const { roll } = useDice();
  const [confirm, setConfirm] = useState(false);
  const [editing, setEditing] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const b = f.block;
  const who = { conditions: f.conditions };
  const label = (s: string) => `${f.name}: ${s}`;

  if (photoFile) {
    return <div className="card ally-card"><b className="ally-name">Picture for {f.name}</b><Cropper file={photoFile} onCancel={() => setPhotoFile(null)} onDone={(url) => { editF((x) => { x.photo = url; }); setPhotoFile(null); }} /></div>;
  }
  if (editing && b) return <CustomForm initial={f} onCancel={() => setEditing(false)} onSave={(next) => { editF((x) => { x.name = next.name; x.kind = next.kind; x.block = next.block; x.hp.max = next.hp.max; x.hp.current = Math.min(x.hp.current, next.hp.max); }); setEditing(false); }} />;

  return (
    <div className="card ally-card">
      <div className="row">
        <span className="ally-pick">
          <PickImage className="ally-av-btn" label={f.photo ? `Change ${f.name}'s picture` : `Add a picture for ${f.name}`} onPick={setPhotoFile}><Avatar f={f} /></PickImage>
          <span className="ally-cam" aria-hidden><Icon name="camera" size={12} /></span>
        </span>
        <div className="grow ally-info">
          <b className="ally-name">{groupName(f)}</b>
          <small>{b ? [b.name !== f.name ? b.name : '', `${b.size} ${b.type}`, KIND_NAMES[f.kind].toLowerCase() + (f.spell ? ` (${f.spell.name}${f.spell.level ? `, ${ordinal(f.spell.level)}` : ''})` : '')].filter(Boolean).join(' · ') : subline(f)}</small>
        </div>
        {f.spell?.turned && <span className="tag turned">turned on you</span>}
        <EdTag edition={f.edition} />
        <ActButton act="close" label="Close" onClick={onClose} />
      </div>
      <PickFromFiles text="Picture from Drive or files…" what={`Choose ${f.name}'s picture`} onPick={setPhotoFile} />

      {b && (
        <>
          <div className="ally-stats">
            <div className="stat"><b>{b.ac}</b><span>AC{b.acNote ? '*' : ''}</span></div>
            {f.group ? <div className="stat"><b>{standing(f)}/{f.group.length}</b><span>Standing</span></div> : <button type="button" className="stat" onClick={() => onHp()} aria-label="Change hit points"><b>{f.hp.current}/{f.hp.max}{f.hp.temp ? <small className="temp"> +{f.hp.temp}</small> : null}</b><span>HP · tap</span></button>}
            <RollButton className="stat" label={label('Initiative')} onTap={() => roll({ kind: 'initiative', label: label('Initiative'), bonus: blockInit(b), ability: 'dex', who })}><b>{signed(blockInit(b))}</b><span>Init</span></RollButton>
          </div>
          {f.group && (
            <>
              <p className="muted small group-tip">Tap one to change its hit points</p>
              <div className="group-grid">
                {f.group.map((x, i) => (
                  <button key={i} type="button" className={x.current > 0 ? '' : 'gone'} aria-label={`${f.name} ${i + 1}: ${x.current} of ${f.hp.max} hit points. Change`} onClick={() => onHp(i)}>
                    <small>No. {i + 1}</small><b>{x.current}<small>/{f.hp.max}{x.temp ? ` +${x.temp}` : ''}</small></b><Bar at={x.current / f.hp.max} />
                  </button>
                ))}
              </div>
              {confirm ? <RemoveAsk word="Dismiss" name={`all ${f.group.length}`} onRemove={onRemove} onCancel={() => setConfirm(false)} /> : (
                <div className="row group-all">
                  <button type="button" className="grow" disabled={!standing(f)} onClick={() => onHp('all')}>Damage all</button>
                  <button type="button" className="grow" onClick={() => setConfirm(true)}>Dismiss all</button>
                </div>
              )}
            </>
          )}
          {spiritTypes(edition, f).length > 0 && (
            <div className="row wrap chips" role="group" aria-label="Creature type">
              <span className="muted small">Creature type</span>
              {spiritTypes(edition, f).map((t) => { const on = b.type === t.toLowerCase(); return <button key={t} type="button" className={on ? 'chip on' : 'chip'} aria-pressed={on} onClick={() => editF((x) => { Object.assign(x, asSpirit(edition, x, t)); })}>{t}</button>; })}
            </div>
          )}
          {steedLanguage(f) !== null && (
            <div className="row wrap chips" role="group" aria-label="Language it understands">
              <span className="muted small">Understands</span>
              {languages.map((l) => { const on = steedLanguage(f) === l; return <button key={l} type="button" className={on ? 'chip on' : 'chip'} aria-pressed={on} onClick={() => editF((x) => { Object.assign(x, setSteedLanguage(x, on ? '' : l)); })}>{l}</button>; })}
              {!languages.length && <span className="small">one language you speak (add yours under Other proficiencies)</span>}
            </div>
          )}
          <p className="small"><span className="muted">Speed</span> {b.speed}</p>
          <div className="ally-abilities">
            {ABILITIES.map((a) => (
              <RollButton key={a.id} className="ally-ab" label={label(`${a.name} check`)} onTap={() => roll({ kind: 'check', label: label(`${a.name} check`), bonus: blockMod(b, a.id), ability: a.id, who })}>
                <span>{a.id.toUpperCase()}</span><b>{signed(blockMod(b, a.id))}</b><small>{b.scores[ABILITIES.indexOf(a)]}</small>
              </RollButton>
            ))}
          </div>
          <div className="row wrap chips">
            <span className="muted small">Saves</span>
            {ABILITIES.map((a) => (
              <RollButton key={a.id} className={b.saves?.[a.id] !== undefined ? 'chip on' : 'chip'} label={label(`${a.name} save`)} onTap={() => roll({ kind: 'save', label: label(`${a.name} save`), bonus: blockSave(b, a.id), ability: a.id, who })}>
                {a.id.toUpperCase()} {signed(blockSave(b, a.id))}
              </RollButton>
            ))}
          </div>
          {b.skills && Object.keys(b.skills).length > 0 && (
            <div className="row wrap chips">
              <span className="muted small">Skills</span>
              {Object.keys(b.skills).map((id) => {
                const s = SKILLS.find((k) => k.id === id);
                const name = s?.name ?? id;
                return <RollButton key={id} className="chip on" label={label(name)} onTap={() => roll({ kind: 'check', label: label(name), bonus: blockSkill(b, id), ability: s?.ability, who })}>{name} {signed(blockSkill(b, id))}</RollButton>;
              })}
            </div>
          )}
          <dl className="ally-facts">
            {b.acNote && <><dt>Armor</dt><dd>{b.acNote}</dd></>}
            {b.vul && <><dt>Vulnerable</dt><dd>{b.vul}</dd></>}
            {b.res && <><dt>Resistant</dt><dd>{b.res}</dd></>}
            {b.imm && <><dt>Immune</dt><dd>{b.imm}</dd></>}
            {b.condImm && <><dt>Condition immune</dt><dd>{b.condImm}</dd></>}
            {b.senses && <><dt>Senses</dt><dd>{b.senses}</dd></>}
            {b.languages && <><dt>Languages</dt><dd>{b.languages}</dd></>}
            <dt>CR</dt><dd>{b.cr}{b.pb ? ` · proficiency +${b.pb}` : ''}</dd>
          </dl>

          <Actions title="Actions" list={b.actions} f={f} open />
          {b.bonus && b.bonus.length > 0 && <Actions title="Bonus actions" list={b.bonus} f={f} open />}
          {b.reactions && b.reactions.length > 0 && <Actions title="Reactions" list={b.reactions} f={f} />}
          {b.traits.length > 0 && <Actions title="Traits" list={b.traits} f={f} />}
          {b.legendary && b.legendary.length > 0 && <Actions title="Legendary actions" list={b.legendary} f={f} />}
        </>
      )}

      {!b && (
        <div className="row wrap">
          <TextInput label="Job" value={f.role ?? ''} onChange={(v) => editF((x) => { x.role = v; })} placeholder="Guard, porter…" />
          <TextInput label="Pay" value={f.pay ?? ''} onChange={(v) => editF((x) => { x.pay = v; })} placeholder="2 sp/day" />
        </div>
      )}

      <div className="row wrap chips">
        <span className="muted small">Conditions{f.group ? ' of all of them' : ''}</span>
        {f.conditions.map((k) => <button key={k} type="button" className="chip cond" onClick={() => editF((x) => { x.conditions = x.conditions.filter((y) => y !== k); })} aria-label={`Remove ${k}`}>{k} ×</button>)}
        <select className="chip-select" value="" aria-label="Add condition" onChange={(e) => { const v = e.target.value; if (v) editF((x) => { x.conditions = [...x.conditions, v]; }); }}>
          <option value="">+ Condition</option>
          {CONDITIONS.filter((k) => !f.conditions.includes(k)).map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
      </div>

      <div className="row wrap">
        <TextInput label="Name" value={f.name} onChange={(v) => editF((x) => { x.name = v; })} />
        <label className="field"><span>Role</span>
          <select value={f.kind} onChange={(e) => editF((x) => { x.kind = e.target.value as FollowerKind; })}>
            {FOLLOWER_KINDS.map((k) => <option key={k} value={k}>{KIND_NAMES[k]}</option>)}
          </select>
        </label>
      </div>
      <Area label="Notes" rows={2} value={f.notes} onChange={(v) => editF((x) => { x.notes = v; })} />

      <div className="row">
        {b && !f.srdId && !f.spell && <button type="button" className="ghost" onClick={() => setEditing(true)}>Edit stats</button>}
        {f.photo && <button type="button" className="ghost" onClick={() => editF((x) => { delete x.photo; })}>Remove picture</button>}
        <span className="grow" />
        {f.group ? null : confirm ? <RemoveAsk name={f.name} onRemove={onRemove} onCancel={() => setConfirm(false)} /> : <ActButton act="remove" label={`Remove ${f.name}`} onClick={() => setConfirm(true)} />}
      </div>
    </div>
  );
}

/** The question can open behind the floating d20, so bring it above. */
const intoView = (el: HTMLElement | null) => el?.scrollIntoView?.({ block: 'nearest' });

const RemoveAsk = ({ name, word = 'Remove', onRemove, onCancel }: { name: string; word?: string; onRemove: () => void; onCancel: () => void }) => (
  <div className="row remove-ask" ref={intoView}>
    <span className="muted small">{word} {name}?</span>
    <button type="button" className="danger" onClick={onRemove}>{word}</button>
    <button type="button" className="ghost" onClick={onCancel}>Cancel</button>
  </div>
);

/** A list of stat block entries; attacks roll to hit (and damage), damage and healing roll dice. */
function Actions({ title, list, f, open }: { title: string; list: (BlockEntry | BlockAction)[]; f: Follower; open?: boolean }) {
  const { roll } = useDice();
  const who = { conditions: f.conditions };
  return (
    <details className="ally-block" open={open}>
      <summary>{title}</summary>
      <ul className="plain">
        {list.map((a, i) => {
          const x = a as BlockAction;
          const label = `${f.name}: ${x.n}`;
          return (
            <li key={i} className="ally-action">
              <div className="row">
                <b className="grow">{x.n}</b>
                {x.atk !== undefined && (
                  <RollButton className="atk-hit" label={`Roll ${label}`} onTap={() => roll({ kind: 'attack', label, bonus: x.atk, damage: x.dmg, damageType: x.type, who })}>{signed(x.atk)}</RollButton>
                )}
                {x.dc !== undefined && <span className="tag gold">DC {x.dc}</span>}
                {x.dmg && (
                  <RollButton className="atk-dmg" label={`Roll ${label} ${x.type === 'healing' ? 'healing' : 'damage'}`} onTap={() => roll({ kind: 'damage', label: x.type === 'healing' ? `${label} healing` : label, damage: x.dmg, damageType: x.type })}>{x.dmg} {x.type}</RollButton>
                )}
              </div>
              <p className="small muted">{x.d}</p>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

// ---------- hit points pad ----------

const KEYS: { key: PadKey; label: string }[] = [
  ...'123456789'.split('').map((k) => ({ key: k as PadKey, label: k })),
  { key: '0', label: '0' }, { key: 'back', label: '⌫' },
];

/** Hit points of a follower; in a group, of one creature (`who` is its place) or of all that still stand. */
function FollowerHp({ f: whole, who, editF, onClose }: { f: Follower; who?: number | 'all'; editF: FEdit; onClose: () => void }) {
  const one = whole.group && typeof who === 'number' && who < whole.group.length ? who : null;
  const f = one !== null ? memberOf(whole, one) : whole;
  const all = !!whole.group && one === null;
  const [amount, setAmount] = useState('');
  const n = Number(amount);
  const ready = amount !== '' && n > 0;
  const apply = (fn: (x: Follower) => Follower) => { editF((x) => { Object.assign(x, x.group ? changeGroup(x, one ?? 'all', fn) : fn(x)); }); setAmount(''); };
  useBack(onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) setAmount((a) => pressKey(a, e.key as PadKey));
      else if (e.key === 'Backspace') setAmount((a) => pressKey(a, 'back'));
      else if (e.key === 'Escape') onClose();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="scrim hp-scrim" onClick={onClose}>
      <div className="pad hp-pad" role="dialog" aria-label={`${f.name} hit points`} onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <p className="pad-now">{all ? `${groupName(f)}: the same for each one standing` : `${f.name}: ${f.hp.current} / ${f.hp.max} HP · Temp ${f.hp.temp}`}</p>
        <div className={amount ? 'pad-amt' : 'pad-amt empty'} aria-live="polite">{amount || '0'}</div>
        <div className="keys">
          {KEYS.map(({ key, label }) => <button key={key} type="button" className={key === 'back' ? 'key wide' : 'key'} onClick={() => setAmount((a) => pressKey(a, key))} aria-label={key === 'back' ? 'Delete digit' : label}>{label}</button>)}
        </div>
        <div className="pad-go hp-go">
          <button type="button" className="hurt" disabled={!ready} onClick={() => apply((x) => damageFollower(x, n))}>Damage</button>
          <button type="button" className="heal" disabled={!ready} onClick={() => apply((x) => healFollower(x, n))}>Heal</button>
          <button type="button" className="temp" disabled={!ready} onClick={() => apply((x) => setFollowerTemp(x, n))} title="Gain this many temporary HP">Temp</button>
        </div>
        {!all && f.hp.current === 0 && <p className="hint center-text">{f.name} is at 0 HP. Summons and familiars disappear; others are dying or knocked out.</p>}
        <div className="pad-fine">
          {!whole.group && <><label>Current <NumInput value={f.hp.current} min={0} max={f.hp.max} label="Current HP" onChange={(v) => editF((x) => { x.hp.current = v; })} /></label>
          <label>Max <NumInput value={f.hp.max} min={1} label="Max HP" onChange={(v) => editF((x) => { x.hp.max = v; x.hp.current = Math.min(x.hp.current, v); })} /></label></>}
          <button type="button" className="ghost" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

// ---------- adding ----------

type Mode = 'spell' | 'creature' | 'custom' | 'hireling';
const CR_STEPS = [0, 0.125, 0.25, 0.5, 1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30];
const crLabel = (n: number) => (n === 0.125 ? '1/8' : n === 0.25 ? '1/4' : n === 0.5 ? '1/2' : String(n));

/** The sheet with a new follower. A concentration summon starts concentrating on it (ending any other concentration). */
const withFollower = (c: Character, f: Follower): Character => ({
  ...c, followers: [...(c.followers ?? []), f], ...(f.spell?.concentration ? { spellcasting: { ...c.spellcasting, concentration: f.spell.name } } : {}),
});

/** After Cast on a summoning spell: choose what appears. Closing it spends nothing. */
export function SummonSheet({ c, replace, cast, onClose, onDone }: { c: Character; replace: Replace; cast: SummonCast; onClose: () => void; onDone: () => void }) {
  const s = summonFor(c, cast.spell);
  useBack(onClose);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);
  if (!s) return null;
  return (
    <div className="scrim" {...scrimClose(onClose)}>
      <div className="pad add-sheet" role="dialog" aria-modal="true" aria-label={`Summon: ${s.name}`}>
        <Curl onClose={onClose} />
        <div className="grab" />
        <div className="row curl-head"><h3 className="grow sheet-title">{s.name}</h3></div>
        <FromSpell c={c} spells={[s]} cast={cast} replace={replace} onAdd={(f, paid = c) => { replace(withFollower(paid, f)); onDone(); }} onKept={onDone} />
      </div>
    </div>
  );
}

function AddFollowerSheet({ c, replace, onClose, onAdded }: { c: Character; replace: Replace; onClose: () => void; onAdded: (id: string) => void }) {
  const spells = summonList(c);
  const [mode, setMode] = useState<Mode>(spells.length ? 'spell' : 'creature');
  const add = (f: Follower, paid = c) => { replace(withFollower(paid, f)); onAdded(f.id); };

  useBack(onClose);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);

  return (
    <div className="scrim" {...scrimClose(onClose)}>
      <div className="pad add-sheet" role="dialog" aria-modal="true" aria-label="Add follower">
        <Curl onClose={onClose} />
        <div className="grab" />
        <div className="row curl-head"><h3 className="grow sheet-title">Add follower</h3></div>
        <div className="seg" role="tablist">
          {([['spell', 'From a spell'], ['creature', 'Creature'], ['custom', 'Custom'], ['hireling', 'Hireling']] as const).map(([k, name]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{name}</button>
          ))}
        </div>
        {mode === 'spell' && <FromSpell c={c} spells={spells} replace={replace} onAdd={add} onKept={onClose} />}
        {mode === 'creature' && <FromCreature c={c} onAdd={add} />}
        {mode === 'custom' && <div className="add-scroll"><CustomForm onCancel={onClose} onSave={add} /></div>}
        {mode === 'hireling' && <HirelingForm onAdd={add} />}
      </div>
    </div>
  );
}

const NO_SLOT = 'none';

/** Summon with a spell. The slot (and the action, if the spell takes one) is spent by the Summon button and nothing before it. */
function FromSpell({ c, spells, cast, replace, onAdd, onKept }: { c: Character; spells: SummonSpell[]; cast?: SummonCast; replace: Replace; onAdd: (f: Follower, paid?: Character) => void; onKept: () => void }) {
  const known = (s: SummonSpell) => !!sheetSpell(c, s);
  const name = (s: SummonSpell) => `${s.name}${s.edition ? ` (${s.edition})` : ''}`;
  const mine = cast ? spells : spells.filter(known);
  /** Picking from every summoning spell, not only the character's own. */
  const [any, setAny] = useState(false);
  const [id, setId] = useState((mine[0] ?? spells[0])?.id);
  const s = spells.find((x) => x.id === id)!;
  const [slotKey, setSlotKey] = useState<string | null>(null);
  const [bare, setBare] = useState(s?.level ?? 1);
  const [pick, setPick] = useState(0);
  const [form, setForm] = useState('');
  const [n, setN] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [spirit, setSpirit] = useState(SPIRITS[1]);
  const [asking, setAsking] = useState(false);
  if (!s) return <p className="hint">No summoning spells in the {c.edition} SRD.</p>;
  const edition = s.edition ?? c.edition;
  const mineSpell = cast?.spell ?? sheetSpell(c, s);
  const slots = mineSpell ? castSlots(c, mineSpell) : [];
  const slot = cast ?? (slotKey === NO_SLOT ? undefined : slots.find((x) => x.key === slotKey) ?? slots[0]);
  const level = slot?.level ?? bare;
  const metas = cast?.metas ?? [];
  /** Cast from a magic item: its charges pay. */
  const from = cast?.item, fromItem = from && c.items.find((i) => i.id === from.id);
  const blocked = from ? (fromItem ? itemBlocked(c, fromItem, from.x) : 'The item is gone.') : slot && spellBlocked(c, mineSpell!, metas, slot.key);
  const surge = blocked && c.edition === '2014' && spellCost(mineSpell!, metas) === 'action' ? surgeReady(c) : null;
  const takes = slot && spellCost(mineSpell!, metas, slot.key);
  const noSlot = !slot || slot.key === 'ritual' || slot.label === 'At will';
  const costs = [
    from ? (from.cost ? `${chargeWord(from.cost)} of your ${fromItem?.name ?? 'item'}` : '') : noSlot ? '' : /^\d$/.test(slot.key) ? `the ${slot.label}-level slot` : slot.key === 'pact' ? 'the pact slot' : 'the free casting',
    takes ? `your ${takes === 'bonus' ? 'bonus action' : takes}` : '',
  ].filter(Boolean).join(' and ');
  const uses = !mineSpell ? 'Uses no slot.' : !slot ? 'Use “No slot” when a scroll or a magic item casts the spell, or when the creatures are already with you.' : costs ? `Summoning uses ${costs}.` : 'Uses no slot.';
  const pay = (): Character | null => {
    const start = ends ? letGo(c, ends.spell, true) : c;
    if (!slot) return start;
    if (cast?.item) return castItem(start, cast.item.id, cast.item.x, cast.item.cost);
    const die = recallDie(c, slot.key, level), lines = cast?.lines ?? [];
    return castSpell(start, mineSpell!, slot.key, metas, die === null ? lines : [...lines, recallLine(die, level)], die);
  };
  const keep = slot ? canKeep(c, s) : [];
  const options = summonOptions(c, s, level);
  const o = options[Math.min(pick, options.length - 1)];
  const all = optionCreatures(edition, o);
  const found = q.trim() ? all.filter((m) => matches(q, m.name)) : all;
  // With a single creature to choose from, it is chosen.
  const chosen = all.find((m) => m.id === form) ?? (all.length === 1 ? all[0] : undefined);
  const count = Math.min(n ?? o.n, o.n);
  /** Another concentration would end. Without a slot, more creatures of the same casting just join while it has room. */
  const ends = !slot && joinsCasting(c, s.name, count, o.n) ? null : castEnds(c, s);
  const what = o.block?.name ?? (s.id.endsWith('phantom-steed') ? 'Phantom Steed' : chosen?.name);
  const summon = () => { const paid = pay(); if (paid) onAdd(summonGroup(c, s, level, o, chosen?.id ?? '', count, spirit)!, paid); };
  const start = (next: SummonSpell) => { setAsking(false); setId(next.id); setSlotKey(null); setBare(next.level); setPick(0); setForm(''); setN(null); setQ(''); };
  const another = () => { setAny(true); start(spells.find((x) => !known(x)) ?? spells[0]); };
  if (mine.length === 0 && !any) {
    return (
      <div className="add-scroll summon">
        <p className="hint">Your character has no summoning spells yet. You can add one on the Spells page, or show them all if you’re using a scroll or a magic item.</p>
        <button type="button" onClick={another}>Show all summoning spells</button>
      </div>
    );
  }
  const picks = !cast && mine.length > 0 && (
    <div className="row wrap filter-chips summon-what" role="group" aria-label="Your spells">
      <span className="muted small what">Your spells</span>
      {mine.map((x) => { const on = !any && x.id === s.id; return <button key={x.id} type="button" className={on ? 'chip on' : 'chip'} aria-pressed={on} onClick={() => { setAny(false); start(x); }}>{name(x)}</button>; })}
      {mine.length < spells.length && <button type="button" className={any ? 'chip on' : 'chip'} aria-pressed={any} onClick={() => { if (!any) another(); }}>Another spell</button>}
    </div>
  );
  return (
    <>
      <div className="add-scroll summon">
        {picks}
        {!cast && any && (
          <div className="row summon-spell">
            <label className="field grow"><span>Any summoning spell</span>
              <select value={id} onChange={(e) => start(spells.find((x) => x.id === e.target.value)!)}>
                {spells.map((x) => <option key={x.id} value={x.id}>{name(x)}</option>)}
              </select>
            </label>
          </div>
        )}
        {!cast && mineSpell && (
          <div className="row wrap filter-chips summon-what" role="group" aria-label="Cast with">
            <span className="muted small what">Cast with{slots.length ? '' : ' (no slots left)'}</span>
            {slots.map((x) => { const left = slotCount(c, x.key); return <button key={x.key} type="button" className={x === slot ? 'chip on' : 'chip'} aria-pressed={x === slot} onClick={() => { setSlotKey(x.key); setN(null); }}>{x.label}{left && ` · ${left} left`}</button>; })}
            <button type="button" className={slot ? 'chip' : 'chip on'} aria-pressed={!slot} onClick={() => { setSlotKey(NO_SLOT); setN(null); }}>No slot</button>
          </div>
        )}
        {!slot && slotMatters(s) && (
          <div className="row">
            <span className="grow muted small">Cast at level</span>
            <span className="stepper-mini"><button type="button" aria-label="Lower level" onClick={() => { setBare(Math.max(s.level, bare - 1)); setN(null); }}>−</button><b>{bare}</b><button type="button" aria-label="Higher level" onClick={() => { setBare(Math.min(9, bare + 1)); setN(null); }}>+</button></span>
          </div>
        )}
        <p className="hint">{[uses, s.concentration && 'Needs concentration.', summonHint(s), !mineSpell && 'It isn’t on your spell list.'].filter(Boolean).join(' ')}</p>
        {keep.length > 0 && !blocked && <button type="button" className="ghost summon-keep" onClick={() => { const paid = pay(); if (paid) { replace(paid); onKept(); } }}>Cast again to keep: {keep.map(groupName).join(', ')}</button>}
        {options.length > 1 && (
          <div className="row wrap filter-chips summon-what" role="group" aria-label="What appears">
            <span className="muted small what">{s.scaling === 'dragon' ? 'Breath damage' : 'What appears'}</span>
            {options.map((x, i) => <button key={x.id} type="button" className={x === o ? 'chip on' : 'chip'} aria-pressed={x === o} onClick={() => { setPick(i); setN(null); }}>{x.label}</button>)}
          </div>
        )}
        {o.n > 1 && (
          <div className="row">
            <span className="grow muted small">How many (up to {o.n})</span>
            <span className="stepper-mini"><button type="button" aria-label="Fewer" onClick={() => setN(Math.max(1, count - 1))}>−</button><b>{count}</b><button type="button" aria-label="More" onClick={() => setN(Math.min(o.n, count + 1))}>+</button></span>
          </div>
        )}
        {s.types && (
          <div className="row wrap chips" role="group" aria-label="Creature type">
            <span className="muted small">It’s a spirit in animal form:</span>
            {s.types.map((t) => <button key={t} type="button" className={spirit === t ? 'chip on' : 'chip'} aria-pressed={spirit === t} onClick={() => setSpirit(t)}>{t}</button>)}
          </div>
        )}
        {all.length > 12 && <input className="search" type="search" placeholder="Search creatures" aria-label="Search creatures" value={q} onChange={(e) => setQ(e.target.value)} />}
        {o.block && <p className="small summon-block"><b>{o.block.name}</b><span className="muted"> · {o.block.size} {o.block.type} · AC {o.block.ac} · {o.block.hp} HP · {o.block.speed}</span></p>}
        {all.length > 0 && (
          <ul className="catalog" role="radiogroup" aria-label="Creature">
            {found.length === 0 && <li className="hint">Nothing matches.</li>}
            {found.map((m) => (
              <li key={m.id}>
                <button type="button" role="radio" aria-checked={m === chosen} className={m === chosen ? 'cat-row on' : 'cat-row'} onClick={() => setForm(m.id)}>
                  <span className="ally-av sm" aria-hidden>{avatarFor({ srdId: m.id, block: m })}</span>
                  <span className="grow"><span className="cat-name">{m.name}</span><small>{m.size}{s.types ? '' : ` ${m.type}`} · AC {m.ac} · {m.hp} HP · {m.speed}<BookWords book={m.book} /></small></span>
                  {(o.types || o.forms!.length > 1) && <span className="tag gold">CR {m.cr}</span>}
                  <span className="summon-dot" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {blocked && (
        <div className="row wrap spent-line">
          <span className="grow">{blocked}</span>
          {surge && <button type="button" className="ghost" onClick={() => replace(actionSurge(c))}>Action Surge</button>}
          {c.rage ? <button type="button" className="ghost" onClick={() => replace(endRage(c))}>End rage</button> : <button type="button" className="ghost" onClick={() => replace(passTurn({ ...c }))}>New turn</button>}
        </div>
      )}
      {asking && ends && !blocked && what && <SwitchAsk from={ends.spell} to={s.name} text={ends.text} yes="Summon" no="Don’t summon" onYes={summon} onNo={() => setAsking(false)} />}
      <button type="button" className="primary summon-go" disabled={!what || !!blocked} onClick={() => { if (ends) setAsking(true); else summon(); }}>
        {!what ? 'Choose a creature' : count > 1 ? `Summon ${count} ${plural(what).toLowerCase()}` : `Summon ${/^[aeiou]/i.test(what) ? 'an' : 'a'} ${what.toLowerCase()}`}{what && slot ? ` · ${slot.label}${/^\d$/.test(slot.key) ? ' slot' : ''}` : ''}
      </button>
    </>
  );
}

function FromCreature({ c, onAdd }: { c: Character; onAdd: (f: Follower) => void }) {
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [maxCr, setMaxCr] = useState<number | ''>('');
  const [kind, setKind] = useState<FollowerKind>('companion');
  const [book, setBook] = useState<string | null>(null);
  const both = c.bothEditions, all = creatures(c.edition, both);
  const types = useMemo(() => monsterTypes(c.edition, both), [c.edition, both]);
  const shown = rowsOf<Monster>(findMonsters(c.edition, { q, type: type || undefined, maxCr: maxCr === '' ? undefined : maxCr, book }, both), all);
  /** A creature with a version in each edition: its page, to pick one. */
  const [viewing, setViewing] = useState<Monster | null>(null);
  const pick = (m: Monster) => { if (both && versionsOf(m, all).length > 1) setViewing(m); else onAdd(fromMonster(m, kind)); };
  return (
    <>
      <input className="search" type="search" placeholder="Search creatures" aria-label="Search creatures" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="row creature-filters">
        <select className="grow" aria-label="Creature type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Any type</option>
          {types.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
        </select>
        <select className="grow" aria-label="Highest challenge rating" value={maxCr} onChange={(e) => setMaxCr(e.target.value === '' ? '' : Number(e.target.value))}>
          <option value="">Any CR</option>
          {CR_STEPS.map((n) => <option key={n} value={n}>CR {crLabel(n)} or less</option>)}
        </select>
        <select className="grow" aria-label="Add as" value={kind} onChange={(e) => setKind(e.target.value as FollowerKind)}>
          {FOLLOWER_KINDS.filter((k) => k !== 'hireling').map((k) => <option key={k} value={k}>As {KIND_NAMES[k].toLowerCase()}</option>)}
        </select>
      </div>
      <SourceFilter edition={c.edition} both={c.bothEditions} value={book} onChange={setBook} />
      <ul className="catalog">
        {shown.length === 0 && <li className="hint">Nothing matches. Try the Custom tab.</li>}
        {shown.slice(0, 200).map(({ x: m, also }) => (
          <li key={`${m.edition ?? ''}${m.id}`}>
            <button type="button" className="cat-row" onClick={() => pick(m)}>
              <span className="ally-av sm" aria-hidden>{avatarFor({ srdId: m.id, block: m })}</span>
              <span className="grow"><span className="cat-name">{m.name}</span><small>{m.size} {m.type} · AC {m.ac} · {m.hp} HP<BookWords book={m.book} /></small></span>
              <EdTag edition={m.edition} also={also && (c.edition === '2024' ? '2014' : '2024')} />
              <span className="tag gold">CR {m.cr}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="hint">{shown.length} {shown.length === 1 ? 'creature' : 'creatures'} ({listNote(c.edition, both)}){shown.length > 200 ? '. The first 200 are shown, so search to find the rest' : ''}. Tap one to add it.</p>
      {viewing && <CreaturePage own={c.edition} versions={versionsOf(viewing, all)} start={viewing} onClose={() => setViewing(null)} onAdd={(m) => onAdd(fromMonster(m, kind))} />}
    </>
  );
}

/** A creature that both editions have: read each version, then add one. */
function CreaturePage({ own, versions, start, onAdd, onClose }: { own: Edition; versions: Monster[]; start: Monster; onAdd: (m: Monster) => void; onClose: () => void }) {
  const [m, setM] = useState(start);
  useBack(onClose);
  return createPortal(
    <div className="overlay over-sheet" {...scrimClose(onClose)}>
      <div className="item-card" role="dialog" aria-modal="true" aria-label={m.name}>
        <Curl onClose={onClose} />
        <header className="row curl-head">
          <h3 className="grow item-title">{m.name}</h3>
        </header>
        <VersionTabs own={own} versions={versions} value={m} onPick={setM} />
        <EntryText e={creature(m)} />
        <div className="row item-add">
          <span className="grow" />
          <button type="button" className="primary" onClick={() => onAdd(m)}>{m.edition ? `Add the ${m.edition} version` : 'Add follower'}</button>
        </div>
      </div>
    </div>, document.body);
}

const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'];
const TYPES = ['aberration', 'beast', 'celestial', 'construct', 'dragon', 'elemental', 'fey', 'fiend', 'giant', 'humanoid', 'monstrosity', 'ooze', 'plant', 'undead'];

interface AttackRow { n: string; atk: number; dmg: string; type: string }
const PARTS = { traits: 'Trait', actions: 'Action', bonus: 'Bonus action', reactions: 'Reaction' } as const;
type Part = keyof typeof PARTS;
const NEW_ATTACK: AttackRow = { n: '', atk: 2, dmg: '1d6', type: 'bludgeoning' };
interface OtherRow extends BlockAction { part: Part }

/** Hand-made stat block: the basics, any number of attacks, and traits and other actions as text. */
function CustomForm({ initial, onSave, onCancel }: { initial?: Follower; onSave: (f: Follower) => void; onCancel: () => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [kind, setKind] = useState<FollowerKind>(initial?.kind ?? 'companion');
  const [b, setB] = useState<StatBlock>(() => structuredClone(initial?.block ?? emptyBlock()));
  const [attacks, setAttacks] = useState<AttackRow[]>(() => {
    const have = b.actions.filter((a) => a.atk !== undefined).map((a) => ({ n: a.n, atk: a.atk!, dmg: a.dmg ?? '', type: a.type ?? '' }));
    return have.length || initial ? have : [NEW_ATTACK];
  });
  const [others, setOthers] = useState<OtherRow[]>(() => (Object.keys(PARTS) as Part[]).flatMap((part) => (b[part] ?? []).filter((a) => (a as BlockAction).atk === undefined).map((a) => ({ ...a, part }))));
  const setAttack = (i: number, p: Partial<AttackRow>) => setAttacks((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const setOther = (i: number, p: Partial<OtherRow>) => setOthers((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const set = (p: Partial<StatBlock>) => setB((x) => ({ ...x, ...p }));
  const save = () => {
    const rows = (part: Part) => others.filter((o) => o.part === part && o.n.trim()).map(({ part: _p, ...o }) => ({ ...o, n: o.n.trim() }));
    const hits = attacks.filter((a) => a.n.trim()).map((a) => ({ n: a.n.trim(), d: `Attack: ${signed(a.atk)} to hit. Hit: ${a.dmg} ${a.type} damage.`, atk: a.atk, dmg: a.dmg, type: a.type }));
    const block: StatBlock = { ...b, name: name.trim() || 'Creature', actions: [...hits, ...rows('actions')], bonus: rows('bonus'), reactions: rows('reactions'), traits: rows('traits'), pb: b.pb || 2 };
    onSave(initial ? { ...initial, name: name.trim() || block.name, kind, block, hp: { ...initial.hp, max: block.hp } } : newFollower(block, kind, { name: name.trim() || block.name }));
  };
  return (
    <div className="ally-form">
      <div className="row wrap">
        <label className="field grow"><span>Name</span><TextInput label="Name" value={name} onChange={setName} placeholder="Shadow, the wolf" /></label>
        <label className="field"><span>Role</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as FollowerKind)}>
            {FOLLOWER_KINDS.filter((k) => k !== 'hireling').map((k) => <option key={k} value={k}>{KIND_NAMES[k]}</option>)}
          </select>
        </label>
      </div>
      <div className="row wrap ally-size">
        <label className="field"><span>Size</span><select value={b.size} onChange={(e) => set({ size: e.target.value })}>{SIZES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="field"><span>Type</span><select value={b.type} onChange={(e) => set({ type: e.target.value })}>{TYPES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="field"><span>AC</span><NumInput value={b.ac} min={1} max={30} label="AC" onChange={(v) => set({ ac: v })} /></label>
        <label className="field"><span>HP</span><NumInput value={b.hp} min={1} max={999} label="HP" onChange={(v) => set({ hp: v })} /></label>
      </div>
      <label className="field"><span>Speed</span><TextInput label="Speed" value={b.speed} onChange={(v) => set({ speed: v })} placeholder="30 ft., fly 60 ft." /></label>
      <div className="ally-abilities">
        {ABILITIES.map((a, i) => (
          <label key={a.id} className="ally-ab"><span>{a.id.toUpperCase()}</span>
            <NumInput value={b.scores[i]} min={1} max={30} width={44} label={a.name} onChange={(v) => setB((x) => { const scores = [...x.scores]; scores[i] = v; return { ...x, scores }; })} />
          </label>
        ))}
      </div>
      <p className="muted small">Attacks</p>
      {attacks.map((a, i) => (
        <div key={i} className="row wrap ally-part">
          <label className="field grow"><span>Attack</span><TextInput label={`Attack ${i + 1}`} value={a.n} onChange={(v) => setAttack(i, { n: v })} placeholder="Bite" /></label>
          <label className="field"><span>To hit</span><NumInput value={a.atk} min={-5} max={20} label={`To hit ${i + 1}`} onChange={(v) => setAttack(i, { atk: v })} /></label>
          <label className="field"><span>Damage</span><TextInput label="Damage" value={a.dmg} onChange={(v) => setAttack(i, { dmg: v })} placeholder="1d6+2" /></label>
          <label className="field"><span>Damage type</span><TextInput label="Damage type" value={a.type} onChange={(v) => setAttack(i, { type: v })} placeholder="piercing" /></label>
          <button type="button" className="mini" aria-label={`Remove attack ${i + 1}`} onClick={() => setAttacks((l) => l.filter((_x, k) => k !== i))}>×</button>
        </div>
      ))}
      <div className="row"><button type="button" className="add" onClick={() => setAttacks((l) => [...l, NEW_ATTACK])}>+ Attack</button></div>
      <p className="muted small">Traits and other actions</p>
      {others.map((o, i) => (
        <div key={i} className="ally-part">
          <div className="row wrap">
            <TextInput label="Name" value={o.n} onChange={(v) => setOther(i, { n: v })} placeholder="Keen Smell" />
            <label className="field"><span>Kind</span><select value={o.part} onChange={(e) => setOther(i, { part: e.target.value as Part })}>{(Object.keys(PARTS) as Part[]).map((p) => <option key={p} value={p}>{PARTS[p]}</option>)}</select></label>
            <button type="button" className="mini" aria-label={`Remove ${o.n || 'entry'}`} onClick={() => setOthers((l) => l.filter((_x, k) => k !== i))}>×</button>
          </div>
          <Area label="What it does" rows={2} value={o.d} onChange={(v) => setOther(i, { d: v })} />
        </div>
      ))}
      <div className="row"><button type="button" className="add" onClick={() => setOthers((l) => [...l, { n: '', d: '', part: 'traits' }])}>+ Trait or action</button></div>
      <label className="field"><span>Senses</span><TextInput label="Senses" value={b.senses} onChange={(v) => set({ senses: v })} placeholder="darkvision 60 ft." /></label>
      <div className="row">
        <span className="grow" />
        <button type="button" className="ghost" onClick={onCancel}>Cancel</button>
        <button type="button" className="primary" onClick={save}>{initial ? 'Save' : 'Add'}</button>
      </div>
    </div>
  );
}

function HirelingForm({ onAdd }: { onAdd: (f: Follower) => void }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [pay, setPay] = useState('');
  return (
    <div className="ally-form">
      <p className="hint">A hireling has a name, a job and pay, but no stat block. If you need stats, add a creature instead (Guard, Scout, Commoner…).</p>
      <label className="field"><span>Name</span><TextInput label="Name" value={name} onChange={setName} placeholder="Bram" /></label>
      <label className="field"><span>Job</span><TextInput label="Job" value={role} onChange={setRole} placeholder="Torchbearer, guard, porter…" /></label>
      <label className="field"><span>Pay</span><TextInput label="Pay" value={pay} onChange={setPay} placeholder="2 sp/day" /></label>
      <button type="button" className="primary" onClick={() => onAdd(newHireling(name.trim(), role.trim(), pay.trim()))}>Add hireling</button>
    </div>
  );
}

/** A trail of inked paw prints and a clear way to add the first follower. */
function EmptyAllies({ onAdd }: { onAdd: () => void }) {
  const paw = (x: number, y: number, r: number) => (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <ellipse cx="0" cy="6" rx="7" ry="6" />
      <circle cx="-8" cy="-4" r="2.8" /><circle cx="-3" cy="-9" r="2.8" /><circle cx="3" cy="-9" r="2.8" /><circle cx="8" cy="-4" r="2.8" />
    </g>
  );
  return (
    <div className="allies-empty">
      <svg className="paws" viewBox="0 0 220 90" aria-hidden>{paw(24, 70, 70)}{paw(70, 46, 60)}{paw(118, 62, 75)}{paw(164, 34, 60)}{paw(204, 50, 75)}</svg>
      <p className="allies-empty-title">No companions yet</p>
      <p className="hint center-text">Familiars, steeds, summoned spirits, beasts and hirelings who travel with you.</p>
      <button type="button" className="primary allies-empty-add" onClick={onAdd}>+ Add a follower</button>
      <p className="hint center-text small">Add one from a spell, pick any SRD creature, or make your own.</p>
    </div>
  );
}
