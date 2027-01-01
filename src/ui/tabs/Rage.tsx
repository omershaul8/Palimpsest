import { useEffect, useRef } from 'react';
import { named } from '../../lib/rageCore';
import { speedBreakdown } from '../../lib/rules';
import { canFrenzy, endRage, rageBlocked, rageBonus, rageFeature, rageHelps, rageLasts, rageResists, ragesLeft, regainRages, restorePresence, startRage } from '../../lib/rage';
import type { Feature } from '../../lib/types';
import { Check } from '../fields';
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

const count = (f: Feature): string => { const left = ragesLeft(f); return left === null ? 'no limit' : `${left} of ${f.usesMax} left`; };

/** The barbarian's Rage on top of Combat (Omer chose A from project files rage/): a red band while it lasts. */
export function Rage({ c, edit, replace }: TabProps) {
  const f = rageFeature(c);
  // New turn is further down the page too: bring the question into view.
  const ask = useRef<HTMLDivElement>(null);
  const fading = !!c.rage?.fading;
  useEffect(() => { if (fading) ask.current?.scrollIntoView?.({ block: 'center' }); }, [fading]);
  if (!f) return null;
  const left = ragesLeft(f);
  const pips = left === null ? null : <Flames f={f} left={left} edit={edit} />;
  const again = regainRages(c);
  const regain = again && (
    <div className="psi-row">
      <div className="grow"><b>Persistent Rage</b><small>when you roll initiative, once per long rest: all rages back</small></div>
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
          <button type="button" className="ghost" aria-label="End the rage" onClick={() => replace(endRage(c))}>End</button>
        </div>
        <p>{rageHelps(c)
          ? `+${rageBonus(c)} damage with Strength · advantage on STR checks and saves · half damage from ${rageResists(c)}`
          : 'Heavy armor takes away everything a rage gives you. Take it off in the Bag.'}</p>
        {c.rage.fresh && named(c, 'instinctive pounce') && <p>Instinctive Pounce: move up to {Math.floor(speedBreakdown(c).total / 2)} ft now.</p>}
        {fading && (
          <div className="rage-ask" ref={ask}>
            <p>{c.edition === '2014' ? 'No attack and no damage since your last turn, so the rage would end.' : 'No attack since your last turn. The rage ends, unless you forced a save or used a bonus action to keep it.'}</p>
            <div className="row">
              <button type="button" className="grow" onClick={() => edit((d) => { if (d.rage) delete d.rage.fading; })}>Keep raging</button>
              <button type="button" className="grow" onClick={() => replace(endRage(c))}>End the rage</button>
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
        <button type="button" className="rage-go" disabled={!!why} onClick={() => replace(startRage(c))}>Enter rage</button>
      </div>
      <p className="hint">{[why ?? 'bonus action', `+${rageBonus(c)} damage`, left === 0 ? '' : count(f)].filter(Boolean).join(' · ')}{conc && !why && `. Ends your concentration on ${conc}.`}</p>
      {regain}
      {presence}
    </section>
  );
}
