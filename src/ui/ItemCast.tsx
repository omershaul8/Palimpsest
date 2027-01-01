import { passTurn } from '../lib/passTurn';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { castEnds, concQuestion, letGo } from '../lib/concentration';
import { addToLog } from '../lib/dice';
import { removeItem, useCharges } from '../lib/items';
import {
  asSpell, castings, castItem, chargesLeft, chargeWord, costWords, itemAttackBonus, itemBlocked, itemDamage, itemSpellLine, itemSpells, itemText, itemUnready, lastChargeRule, lastEnd, plainItem, rollLastCharge,
  type ItemSpell, type LastResult,
} from '../lib/itemSpells';
import { isSpellAttack, spellBeams, spellDamageType, charLevel } from '../lib/metamagic';
import { fitHp } from '../lib/rules';
import { LEVEL_LABEL } from '../lib/spells';
import { summonFor } from '../lib/summons';
import { actionSurge, spellCost, surgeReady } from '../lib/turn';
import type { Character, Item } from '../lib/types';
import { useBack } from './back';
import { SwitchAsk } from './ConcEnd';
import { InfoPop } from './create/parts';
import { useDice } from './dice/Dice';
import { SpellFacts } from './spells/SpellCard';
import { useSummoning } from './summoning';
import type { Replace } from './types';

/** An item's charges as gold sparks: a tap spends one or gives it back. More than twenty are a number with − and +. */
export function Sparks({ item, onChange }: { item: Item; onChange: (used: number) => void }) {
  const ch = item.charges!, left = chargesLeft(item);
  return (
    <div className="charges">
      <div className="row charges-line">
        <b className="grow">{left} of {ch.max} {ch.max === 1 ? 'charge' : 'charges'} left</b>
        {ch.max > 20 && (
          <span className="stepper-mini">
            <button type="button" aria-label="Spend a charge" disabled={left === 0} onClick={() => onChange(ch.used + 1)}>−</button>
            <b>{left}</b>
            <button type="button" aria-label="Give a charge back" disabled={ch.used === 0} onClick={() => onChange(ch.used - 1)}>+</button>
          </span>
        )}
      </div>
      {ch.max <= 20 && (
        <span className="sparks" role="group" aria-label="Charges">
          {Array.from({ length: ch.max }, (_, i) => (
            <button key={i} type="button" className={i < left ? 'spark on' : 'spark'} aria-label={`Charge ${i + 1}, ${i < left ? 'left' : 'spent'}`} onClick={() => onChange(ch.max - (i < left ? i : i + 1))}>
              <svg viewBox="0 0 24 24" aria-hidden><path className="star" d="M12 2.500C12.900 8.600 15.300 11.100 21.500 12 15.300 12.900 12.900 15.400 12 21.500 11.100 15.400 8.700 12.900 2.500 12 8.700 11.100 11.100 8.600 12 2.500z" /><path className="gone" d="M4 20.500L20 3.500" /></svg>
            </button>
          ))}
        </span>
      )}
      {ch.when !== 'never' && <small className="muted">Regains {ch.regain === 'all' ? 'all' : ch.regain} at {ch.when}</small>}
    </div>
  );
}

/**
 * The spells an item casts, each with its own Cast button (Omer chose A on the item's card and C, the slip, on the Bag page;
 * project files charges/). `slip`: the slip under a line on the Bag or Spells page; `only`: just this spell.
 */
export function ItemCasts({ c, item, replace, onCast, slip, only }: { c: Character; item: Item; replace: Replace; /** Something was cast; true = its creatures are picked next. */ onCast: (summons: boolean) => void; slip?: boolean; only?: string }) {
  const list = itemSpells(c, item).filter((x) => !only || x.spell.id === only);
  if (!list.length) return null;
  const unready = itemUnready(c, item);
  const stopped = unready ? undefined : list.find((x) => itemBlocked(c, item, x));
  const surge = stopped && c.edition === '2014' && spellCost(asSpell(item, stopped)) === 'action' ? surgeReady(c) : null;
  return (
    <div className={slip ? 'cast-block cast-slip item-casts' : 'item-casts'}>
      {slip
        ? <p className="cast-slip-h">{item.charges && list.some((x) => x.cost) ? <b>{chargesLeft(item)} of {item.charges.max} {item.charges.max === 1 ? 'charge' : 'charges'} left</b> : <b>{item.name}</b>}</p>
        : <p className="label-caps">Cast from it</p>}
      {unready && <p className="hint">{unready}</p>}
      {stopped && (
        <div className="row wrap spent-line">
          <span className="grow">{itemBlocked(c, item, stopped)}</span>
          {surge && <button type="button" className="ghost" onClick={() => replace(actionSurge(c))}>Action Surge</button>}
          <button type="button" className="ghost" onClick={() => replace(passTurn({ ...c }))}>New turn</button>
        </div>
      )}
      {list.map((x) => <CastRow key={x.spell.id} c={c} item={item} x={x} replace={replace} onCast={onCast} />)}
    </div>
  );
}

function CastRow({ c, item, x, replace, onCast }: { c: Character; item: Item; x: ItemSpell; replace: Replace; onCast: (summons: boolean) => void }) {
  const { roll } = useDice();
  const summoning = useSummoning();
  const ways = castings(x), left = chargesLeft(item);
  const [cost, setCost] = useState(x.cost);
  const [asking, setAsking] = useState(false);
  const [reading, setReading] = useState(false);
  // After casting there may be too few charges for what was picked.
  const way = ways.find((w) => w.cost === cost && w.cost <= left) ?? ways[0];
  const s = asSpell(item, x);
  const blocked = itemBlocked(c, item, x), short = way.cost > left;
  const brings = !!summoning && !!summonFor(c, s);
  const ends = brings ? null : castEnds(c, s);
  const cast = (sure = false) => {
    if (brings) {
      onCast(true);
      summoning({ spell: s, key: `item:${item.id}`, level: way.level, label: way.cost ? chargeWord(way.cost) : item.name, metas: [], lines: [], item: { id: item.id, x, cost: way.cost } });
      return;
    }
    if (ends && !sure) { setAsking(true); return; }
    setAsking(false);
    const next = castItem(ends ? letGo(c, ends.spell, true) : c, item.id, x, way.cost);
    if (!next) return;
    replace(next);
    const damage = itemDamage(c, s, way.level), damageType = spellDamageType(s), beams = spellBeams(s, charLevel(c));
    if (isSpellAttack(s)) roll({ kind: 'attack', spell: true, label: `${s.name} (${item.name})${beams > 1 ? ` · ${beams} beams` : ''}`, bonus: itemAttackBonus(c, x, s), damage: damage || undefined, damageType });
    else if (damage) roll({ kind: 'damage', spell: true, label: `${s.name} (${item.name})`, damage, damageType });
    onCast(false);
  };
  return (
    <div className="item-cast">
      <div className="row">
        <button type="button" className="item-name grow" aria-label={`${s.name}: read the spell`} onClick={() => setReading(true)}>
          {s.name}<small className="muted">{itemSpellLine(c, item, x, way.level) || costWords(item, x)}</small>
        </button>
        <button type="button" className="primary" aria-label={`Cast ${s.name}${way.cost ? `, ${chargeWord(way.cost)}` : ''}`} disabled={!!blocked || short} onClick={() => cast()}>Cast{way.cost ? ` · ${way.cost}` : ''}</button>
      </div>
      {short && !blocked && <p className="hint">{left === 0 ? 'No charges left.' : `Needs ${chargeWord(way.cost)}, ${left} left.`}</p>}
      {ways.length > 1 && (
        <div className="row wrap chips" role="group" aria-label="Spell level">
          <span className="muted small">Level</span>
          {ways.map((w) => <button key={w.cost} type="button" className={w === way ? 'chip on' : 'chip'} aria-pressed={w === way} disabled={w.cost > left} onClick={() => setCost(w.cost)}>{LEVEL_LABEL[w.level]} · {w.cost}</button>)}
        </div>
      )}
      {asking && ends && <SwitchAsk from={ends.spell} to={s.name} text={ends.text} yes="Cast" no="Don’t cast" onYes={() => cast(true)} onNo={() => setAsking(false)} />}
      {reading && <InfoPop title={s.name} onClose={() => setReading(false)}><SpellFacts c={c} spell={s} /></InfoPop>}
    </div>
  );
}

/** "That was the last charge": the d20 most wands and staffs ask for, or what becomes of the item. Waits for the roll card and the concentration pop-up. */
export function LastCharge({ c, replace }: { c: Character; replace: Replace }) {
  const { busy } = useDice();
  const [result, setResult] = useState<{ id: string; r: LastResult } | null>(null);
  const item = c.items.find((i) => i.id === c.lastCharge);
  const rule = item && lastChargeRule(itemText(c, item));
  const show = !!item && !!rule && !busy && !concQuestion(c);
  const done = () => { setResult(null); replace({ ...c, lastCharge: undefined }); };
  useBack(done, show);
  if (!show) return null;
  const r = result?.id === item.id ? result.r : null;
  const end = r ? r.end : lastEnd(rule);
  const asks = rule.roll && !r;
  const roll = () => {
    const got = rollLastCharge(c, item);
    setResult({ id: item.id, r: got });
    // The answer is still open, also when charges came back.
    replace({ ...got.next, lastCharge: item.id, rollLog: addToLog(c.rollLog, { label: `${item.name}: last charge`, total: got.face, detail: got.text }) });
  };
  const remove = () => { setResult(null); replace({ ...fitHp(removeItem(c, item.id)), lastCharge: undefined }); };
  return createPortal(
    <div className="scrim info-scrim conc-scrim">
      <div className="info-pop conc-end" role="dialog" aria-modal="true" aria-label={`${item.name}: last charge`} aria-describedby="last-charge-what">
        <span className="muted">{r ? `You rolled ${r.face}` : 'That was the last charge'}</span>
        <h3>{item.name}</h3>
        <p id="last-charge-what" aria-live="polite">{r ? r.text : asks ? `Roll a d20. ${rule.text}` : rule.text}</p>
        <div className="row">
          {asks && <><button type="button" className="primary" onClick={roll}>Roll the d20</button><button type="button" className="ghost" onClick={done}>Not now</button></>}
          {!asks && end === 'gone' && <><button type="button" className="primary" onClick={remove}>Remove it</button><button type="button" className="ghost" onClick={done}>Keep it</button></>}
          {!asks && end === 'plain' && <><button type="button" className="primary" onClick={() => { setResult(null); replace(plainItem(c, item.id)); }}>Take its magic away</button><button type="button" className="ghost" onClick={remove}>Remove it</button></>}
          {!asks && !end && <button type="button" className="primary" onClick={done}>OK</button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Charges set by hand on the card. */
export const setUsed = (it: Item, used: number): Item['charges'] => useCharges(it, used - it.charges!.used).charges;
