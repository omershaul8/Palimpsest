import { useEffect, useRef, useState } from 'react';
import { named } from '../../lib/rageCore';
import { speedBreakdown } from '../../lib/rules';
import { canFrenzy, endRage, godsForm, rageBlocked, rageBonus, rageFeature, rageHelps, rageLasts, rageResists, ragesLeft, regainRages, restorePresence, startRage } from '../../lib/rage';
import type { Feature } from '../../lib/types';
import { battleCry, healPool, healWithDice } from '../../lib/zealot';
import { Die } from '../dice/Dice';
import { Check, Section } from '../fields';
import { Flame } from '../Flame';
import type { TabProps } from '../types';

/** Rages left as flames; tap one to correct the number. */
function Flames({ f, left, edit }: { f: Feature; left: number; edit: TabProps['edit'] }) {
  return (
    <span className="rage-pips" role="group" aria-label="Rages">
      {Array.from({ length: f.usesMax }, (_, i) => (
        <button key={i} type="button" className={i < left ? 'on' : ''} aria-label={`Rage ${i + 1}, ${i < left ? 'left' : 'spent'}`}
          onClick={() => edit((d) => { const x = d.features.find((y) => y.id === f.id); if (x) x.usesUsed = f.usesMax - (i < left ? i : i + 1); })}><Flame /></button>
      ))}
    </span>
  );
}

/** 2024 Zealot: d12s to heal with (mockups in project files rage/zealot/). Tap a die to correct the number. */
function HealDice({ c, edit, replace }: TabProps) {
  const [n, setN] = useState(1);
  const [said, setSaid] = useState('');
  const pool = healPool(c);
  if (!pool) return null;
  const { f, left, max, blocked } = pool;
  const use = Math.max(1, Math.min(n, left));
  const heal = () => { const r = healWithDice(c, use); if (r) { replace(r.sheet); setSaid(`Healed ${r.total}${r.faces.length > 1 ? ` (${r.faces.join(' + ')})` : ''}.`); } };
  return (
    <div className="heal-dice">
      <div className="psi-row"><div className="grow"><b>Warrior of the Gods</b><small>bonus action: roll dice and heal that much ·{' '}<span className="nowrap">{left} of {max} left</span></small></div></div>
      <div className="psi-dice" role="group" aria-label="Healing dice, d12">
        {Array.from({ length: max }, (_, i) => {
          const spent = i >= left;
          return (
            <button key={i} type="button" className={spent ? 'psi-die spent' : 'psi-die'} aria-pressed={!spent} aria-label={spent ? `Die ${i + 1}, spent. Tap to get it back` : `Die ${i + 1}. Tap to spend it`}
              onClick={() => edit((d) => { const x = d.features.find((y) => y.id === f.id); if (x) x.usesUsed = Math.max(0, Math.min(x.usesMax, x.usesUsed + (spent ? -1 : 1))); })}>
              <Die sides={12} value={12} size={42} tone={spent ? 'dim' : 'teal'} />
              {spent && <svg className="psi-x" viewBox="0 0 40 40" aria-hidden><path d="M6 7 C15 17 25 26 35 35 M34 6 C26 16 15 27 5 34" /></svg>}
            </button>
          );
        })}
      </div>
      <div className="row heal-row">
        <button type="button" className="ghost" aria-label="Fewer dice" disabled={use <= 1} onClick={() => setN(use - 1)}>−</button>
        <b aria-live="polite">{use}</b>
        <button type="button" className="ghost" aria-label="More dice" disabled={use >= left} onClick={() => setN(use + 1)}>+</button>
        <button type="button" className="ghost accent grow" disabled={!!blocked} onClick={heal}>Heal {use}d12</button>
      </div>
      {(said || blocked) && <p className="hint" aria-live="polite">{[said, blocked && `${blocked.charAt(0).toUpperCase()}${blocked.slice(1)}.`].filter(Boolean).join(' ')}</p>}
    </div>
  );
}

/** The Zealot's own powers below the attacks (Omer chose C from project files rage/zealot/shorter-box/). */
export function ZealotPowers({ c, edit, replace }: TabProps) {
  const cry = battleCry(c), cryBack = restorePresence(c, 'zealous presence');
  if (!cry && !healPool(c)) return null;
  return (
    <Section title="Path of the Zealot" className="zealot-box">
      <HealDice c={c} edit={edit} replace={replace} />
      {cry && (
        <div className="psi-row">
          <div className="grow"><b>Zealous Presence</b><small>{cry.used ? (cryBack ? 'used; spend a rage to use it again' : 'used; back after a long rest') : `${cry.cost === 'bonus' ? 'bonus action' : 'action'}: ${c.edition === '2014' && cry.cost === 'action' ? 'allies' : 'up to ten others'} within 60 ft have advantage on attacks and saves until your next turn${cry.blocked ? ` (${cry.blocked})` : ''}`}</small></div>
          {cry.used ? cryBack && <button type="button" className="ghost" onClick={() => replace(cryBack)}>Spend a rage</button>
            : <button type="button" className="ghost" disabled={!!cry.blocked} onClick={() => replace(cry.cry)}>Use</button>}
        </div>
      )}
    </Section>
  );
}

const count = (f: Feature): string => { const left = ragesLeft(f); return left === null ? 'no limit' : `${left} of ${f.usesMax} left`; };

/** The barbarian's Rage on top of Combat (Omer chose A from project files rage/): a red band while it lasts. */
export function Rage({ c, edit, replace }: TabProps) {
  const f = rageFeature(c);
  // New turn is further down the page too: bring the question into view.
  const ask = useRef<HTMLDivElement>(null);
  const fading = !!c.rage?.fading;
  useEffect(() => { if (fading) ask.current?.scrollIntoView?.({ block: 'center' }); }, [fading]);
  const [form, setForm] = useState(false);
  // Starting and ending swap the button that was pressed for another one: the keyboard goes along to it.
  const go = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);
  const raging = !!c.rage;
  useEffect(() => { if (moved.current) go.current?.focus({ preventScroll: true }); moved.current = false; }, [raging]);
  const swap = (next: typeof c) => { moved.current = true; replace(next); };
  if (!f) return null;
  const left = ragesLeft(f);
  const pips = left === null ? null : <Flames f={f} left={left} edit={edit} />;
  const again = regainRages(c);
  const regain = again && (
    <div className="psi-row">
      <div className="grow"><b>Persistent Rage</b><small>once per long rest, when you roll initiative: get all your rages back</small></div>
      <button type="button" className="ghost" onClick={() => replace(again)}>Regain</button>
    </div>
  );
  const scare = restorePresence(c);
  const presence = scare && (
    <div className="psi-row">
      <div className="grow"><b>Intimidating Presence</b><small>used; spend a rage to use it again</small></div>
      <button type="button" className="ghost" onClick={() => replace(scare)}>Spend a rage</button>
    </div>
  );
  if (c.rage) return (
    <section className="card rage-box" aria-label="Rage">
      <div className="rage-band" role="status">
        <div className="row">
          <Flame /><b className="grow">Raging</b>
          <button ref={go} type="button" className="ghost" aria-label="End the rage" onClick={() => swap(endRage(c))}>End</button>
        </div>
        <p>{rageHelps(c)
          ? `+${rageBonus(c)} damage with Strength · advantage on STR checks and saves · half damage from ${rageResists(c)}`
          : 'Heavy armor takes away everything a rage gives you. Take it off in the Bag.'}</p>
        {c.rage.fresh && named(c, 'instinctive pounce') && <p>Instinctive Pounce: move up to {Math.floor(speedBreakdown(c).total / 2)} ft now.</p>}
        {c.rage.gods && <p>Divine warrior for 1 minute: fly {speedBreakdown(c).total} ft and hover. Your reaction to save someone is under Reactions.</p>}
        {fading && (
          <div className="rage-ask" ref={ask}>
            <p>{c.edition === '2014' ? 'You haven’t attacked or taken damage since your last turn, so the rage would end.' : 'You haven’t attacked since your last turn. The rage ends unless you forced a save or used a bonus action to keep it.'}</p>
            <div className="row">
              <button type="button" className="grow" onClick={() => edit((d) => { if (d.rage) delete d.rage.fading; })}>Keep raging</button>
              <button type="button" className="grow" onClick={() => swap(endRage(c))}>End the rage</button>
            </div>
          </div>
        )}
      </div>
      {canFrenzy(c) && <Check label="Frenzy: a bonus action attack each turn, 1 exhaustion at the end" checked={!!c.rage.frenzy} onChange={(v) => edit((d) => { d.rage = { ...d.rage, frenzy: v || undefined }; })} />}
      <div className="rage-left">{pips}<p className="hint">{[count(f), rageLasts(c)].filter(Boolean).join(' · ')}</p></div>
      {regain}
      {presence}
    </section>
  );
  const why = rageBlocked(c);
  const conc = c.spellcasting.concentration;
  return (
    <section className="card rage-box" aria-label="Rage">
      <div className="row">
        <div className="grow"><h3>Rage</h3>{pips}</div>
        <button type="button" ref={go} className="rage-go" disabled={!!why} onClick={() => { swap(startRage(c, form)); setForm(false); }}>Enter rage</button>
      </div>
      <p className="hint">{[why ?? 'bonus action', `+${rageBonus(c)} damage`, left === 0 ? '' : count(f)].filter(Boolean).join(' · ')}{conc && !why && `. Ends your concentration on ${conc}.`}</p>
      {godsForm(c) && !why && (
        <>
          <Check label="Rage of the Gods: take the form of a divine warrior" checked={form} onChange={setForm} />
          <p className="hint">fly {speedBreakdown(c).total} ft and hover · half damage from necrotic, psychic and radiant too · once per long rest</p>
        </>
      )}
      {regain}
      {presence}
    </section>
  );
}
