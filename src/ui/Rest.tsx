import { useEffect, useState } from 'react';
import { addToLog, rollDice } from '../lib/dice';
import { restCantripSwap, swapCantrip } from '../lib/levelup';
import { restoreAmount } from '../lib/metamagic';
import { canRest, DAY_TIMES, dayTimeCount, dayTimeLines, passTime, shortRestAll, diceChargeItems, hitDiceLeft, longRestLines, regainItem, shortRestLines, spendHitDie, type DayTime, type RestKind } from '../lib/rest';
import { abilityMod, longRest, maxHp, signed } from '../lib/rules';
import { idRules, nameHere } from '../lib/editions';
import type { Character } from '../lib/types';
import { Swap } from './levelup/Swap';
import { scrimClose } from './outside';
import { useBack } from './back';

/** Line drawings on a 48 × 48 sheet, and what the button says. */
const DAY: Record<DayTime, { draw: string; name: string; passes: string }> = {
  dawn: { name: 'Dawn', passes: 'Dawn breaks', draw: 'M5 34h38M12 34a12 12 0 0 1 24 0M24 9v7M8 18l5 5M40 18l-5 5M15 40h18M24 27v-1M20.500 12.500L24 9l3.500 3.500' },
  dusk: { name: 'Dusk', passes: 'Dusk falls', draw: 'M5 34h38M12 34a12 12 0 0 1 24 0M24 8v8M20.500 12.500L24 16l3.500-3.500M9 21l4 3M39 21l-4 3M12 40h9M27 40h9' },
  midnight: { name: 'Midnight', passes: 'Midnight strikes', draw: 'M30 8A17 17 0 1 0 40 30 14 14 0 0 1 30 8zM36 9l1.300 3.200 3.200 1.300-3.200 1.300L36 18l-1.300-3.200-3.200-1.300 3.200-1.300zM43 20v4M41 22h4' },
};

/** Bottom sheet for short and long rests: spend hit dice with real rolls, preview a long rest, then finish.
 *  Time of day (Omer chose A, a third tab, from project files time-of-day/): dawn, dusk or midnight passes without a rest. */
export function RestSheet({ c, replace, onClose }: { c: Character; replace: (next: Character) => void; onClose: () => void }) {
  const [kind, setKind] = useState<RestKind | 'time'>('short');
  const [day, setDay] = useState<DayTime>(() => DAY_TIMES.find((t) => dayTimeCount(c, t) > 0) ?? 'dawn');
  const when = kind === 'time' ? day : kind;
  /** Hit dice rolled in this sheet, newest first, with the sheet before each roll for Undo. */
  const [rolls, setRolls] = useState<{ cls: string; face: number; heal: number; gained: number; before: Character }[]>([]);
  /** Rolled charges per item id, applied when the rest finishes or the time passes. */
  const [charges, setCharges] = useState<Record<string, number>>({});
  /** 2024 Sorcerous Restoration: use it on this short rest. */
  const [restore, setRestore] = useState(false);
  /** 2024 wizard: one cantrip replaced by this long rest. */
  const [cantrip, setCantrip] = useState<{ from: string; to: string } | null>(null);
  const cantrips = kind === 'long' ? restCantripSwap(c) : null;
  const spell = (id: string) => idRules(c).spells.find((s) => s.id === id);
  const restoreN = restoreAmount(c);
  const con = abilityMod(c, 'con');
  const can = kind === 'time' ? { ok: true } : canRest(c, kind);
  const healed = rolls.reduce((n, r) => n + r.gained, 0);

  useBack(onClose);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);

  const rollHitDie = (i: number) => {
    const k = c.classes[i];
    const face = rollDice(`1d${k.hitDie}`).total;
    const res = spendHitDie(c, i, face);
    const label = `Hit die (${k.name || 'class'})`;
    replace({ ...res.c, rollLog: addToLog(c.rollLog, { label, total: res.heal, detail: `d${k.hitDie}: ${face} ${con < 0 ? '−' : '+'} ${Math.abs(con)} CON` }) });
    setRolls((r) => [{ cls: k.name, face, heal: res.heal, gained: res.gained, before: c }, ...r]);
  };
  const undo = () => {
    const [last, ...rest] = rolls;
    if (!last) return;
    replace({ ...last.before, rollLog: c.rollLog });
    setRolls(rest);
  };
  /** Charges rolled in the sheet, and those the player left: finishing the rest rolls them, so none are lost. */
  const giveCharges = (from: Character): Character => diceChargeItems(c, when).reduce((next, i) => {
    const n = charges[i.id] ?? Math.max(0, rollDice(i.charges!.regain).total);
    return { ...regainItem(next, i.id, n), rollLog: addToLog(next.rollLog, { label: `${i.name}: charges`, total: n, detail: i.charges!.regain }) };
  }, from);
  const rollCharges = (id: string, expr: string) => setCharges((x) => ({ ...x, [id]: Math.max(0, rollDice(expr).total) }));
  const finish = () => {
    if (kind === 'time') { replace(giveCharges(passTime(c, day))); onClose(); return; }
    if (kind === 'short') {
      replace(giveCharges(shortRestAll(c, restore)));
    } else {
      let next = giveCharges(longRest(c));
      if (cantrips && cantrip?.to) next = swapCantrip(next, cantrip);
      replace(next);
    }
    onClose();
  };

  const short = shortRestLines(c);
  const long = longRestLines(c);
  const dice = diceChargeItems(c, when);
  const back = dayTimeLines(c, day);
  const turnTo = (k: typeof kind) => { setKind(k); setCharges({}); };

  return (
    <div className="scrim" {...scrimClose(onClose)}>
      <div className="pad rest-sheet" role="dialog" aria-modal="true" aria-label="Rest">
        <div className="grab" />
        <div className="seg" role="tablist">
          <button type="button" role="tab" aria-selected={kind === 'short'} className={kind === 'short' ? 'on' : ''} aria-label="Short rest" onClick={() => turnTo('short')}>☾ Short</button>
          <button type="button" role="tab" aria-selected={kind === 'long'} className={kind === 'long' ? 'on' : ''} aria-label="Long rest" onClick={() => turnTo('long')}>☀ Long</button>
          <button type="button" role="tab" aria-selected={kind === 'time'} className={kind === 'time' ? 'on' : ''} onClick={() => turnTo('time')}>Time of day</button>
        </div>

        {kind === 'short' && (
          <>
            <div className="row">
              <div className="grow"><b className="rest-h">Spend hit dice</b><div className="muted small">Each die heals its roll {signed(con)} CON. HP {c.hp.current} / {maxHp(c)}</div></div>
              {healed > 0 && <div className="rest-gain"><b>+{healed}</b><small>healed</small></div>}
            </div>
            <ul className="plain">
              {c.classes.map((k, i) => {
                const left = hitDiceLeft(c, i);
                return (
                  <li key={i} className="hd-row">
                    <span className="hd-die">d{k.hitDie}</span>
                    <div className="grow">
                      <b>{k.name || 'Class'}</b>
                      <div className="hd-pips" role="img" aria-label={`${left} of ${k.level} left`}>{Array.from({ length: k.level }, (_, j) => <i key={j} className={j < left ? 'on' : ''} />)}</div>
                    </div>
                    <span className="muted small">{left} left</span>
                    <button type="button" className="primary small-btn" disabled={left === 0 || !can.ok || c.hp.current >= maxHp(c)} onClick={() => rollHitDie(i)}>Roll 1</button>
                  </li>
                );
              })}
            </ul>
            {rolls[0] && <p className="muted small">Rolled {rolls[0].face} {signed(con)} = {rolls[0].heal} HP{rolls[0].gained < rolls[0].heal ? ` (${rolls[0].gained} fit under your max)` : ''} · <button type="button" className="link" onClick={undo}>Undo</button></p>}
            {c.hp.current >= maxHp(c) && rolls.length === 0 && <p className="hint">You’re at full HP, so there’s no need to spend hit dice.</p>}
            {restoreN > 0 && (
              <div className="row rest-restore">
                <div className="grow"><b>Sorcerous Restoration</b><div className="muted small">Regain {restoreN} sorcery point{restoreN > 1 ? 's' : ''}. Once per long rest.</div></div>
                <button type="button" className={restore ? 'chip on' : 'chip'} aria-pressed={restore} onClick={() => setRestore((v) => !v)}>{restore ? '✓ Use it' : 'Use it'}</button>
              </div>
            )}
            <p className="label-caps">Also comes back</p>
            {short.length ? <ul className="rest-lines">{short.map((l, i) => <li key={i}><b>{l.label}</b><span>{l.detail}</span></li>)}</ul>
              : <p className="hint">Nothing else recharges on a short rest right now.</p>}
          </>
        )}

        {kind === 'long' && (
          <>
            <p className="label-caps">After 8 hours ({c.edition} rules)</p>
            {long.length ? <ul className="rest-lines">{long.map((l, i) => <li key={i}><b>{l.label}</b><span>{l.detail}</span></li>)}</ul>
              : <p className="hint">Nothing to recover: you’re already fully rested.</p>}
          </>
        )}

        {kind === 'time' && (
          <>
            <p className="hint">For when time passes without a rest. A long rest covers all three.</p>
            <div className="day-marks" role="radiogroup" aria-label="Time of day">
              {DAY_TIMES.map((t) => {
                const n = dayTimeCount(c, t);
                return (
                  <button key={t} type="button" role="radio" aria-checked={day === t} className="turn-mark" onClick={() => { setDay(t); setCharges({}); }}>
                    <span className="orb"><svg className="drawn" viewBox="0 0 48 48" aria-hidden="true"><path d={DAY[t].draw} /></svg></span>
                    <span className="turn-name">{DAY[t].name}</span>
                    <small>{n === 0 ? 'nothing' : n === 1 ? '1 item' : `${n} items`}</small>
                  </button>
                );
              })}
            </div>
            {back.length > 0 && <><p className="label-caps">Comes back at {day}</p><ul className="rest-lines">{back.map((l, i) => <li key={i}><b>{l.label}</b><span>{l.detail}</span></li>)}</ul></>}
            {back.length + dice.length === 0 && <p className="hint">{c.items.some((i) => i.charges?.when === day) ? `Items that recharge at ${day} have all their charges.` : `None of your items recharge at ${day}.`}</p>}
          </>
        )}

        {cantrips && can.ok && (
          <Swap title="Swap a wizard cantrip (optional)" from={cantrips.from.map((s) => [s.id, s.name])} to={cantrips.to.map((id) => [id, nameHere(spell(id)!)])} value={cantrip}
            onChange={setCantrip} about={(id) => spell(id)?.desc ?? ''} hint="After a long rest a wizard can replace one cantrip." />
        )}

        {dice.length > 0 && (
          <>
            <p className="label-caps">Charges to roll</p>
            <ul className="rest-lines">
              {dice.map((i) => (
                <li key={i.id}>
                  <b>{i.name}</b>
                  {charges[i.id] !== undefined
                    ? <span>{i.charges!.max - i.charges!.used} → {Math.min(i.charges!.max, i.charges!.max - i.charges!.used + charges[i.id])} charges</span>
                    : <button type="button" className="small-btn" onClick={() => rollCharges(i.id, i.charges!.regain)}>Roll {i.charges!.regain}</button>}
                </li>
              ))}
            </ul>
            {can.ok && dice.some((i) => charges[i.id] === undefined) && <p className="hint">{kind === 'time' ? `“${DAY[day].passes}”` : 'Finishing the rest'} rolls what you haven’t rolled.</p>}
          </>
        )}

        {!can.ok && 'reason' in can && <div className="rest-warn" role="alert">{can.reason}</div>}
        <div className="row">
          <button type="button" className="grow" onClick={onClose}>{kind === 'short' && rolls.length ? 'Close' : 'Cancel'}</button>
          {kind === 'time' && <button type="button" className="primary grow2" disabled={back.length + dice.length === 0} onClick={finish}>{DAY[day].passes}</button>}
          {kind !== 'time' && can.ok && <button type="button" className={kind === 'long' ? 'primary grow2 gold-btn' : 'primary grow2'} onClick={finish}>Finish {kind} rest</button>}
        </div>
      </div>
    </div>
  );
}
