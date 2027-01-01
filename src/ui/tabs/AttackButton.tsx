import { passTurn } from '../../lib/passTurn';
import { useState } from 'react';
import { actionSurge, attackBlocked, surgeReady, type AttackCost } from '../../lib/turn';
import type { Attack, Character } from '../../lib/types';
import { RollButton } from '../dice/Dice';
import { Popover } from '../Popover';
import type { Replace } from '../types';

/** The to-hit button of an attack. Faded once the action or bonus action it needs is gone; a tap then says why, with the ways to go on. */
export function AttackButton(props: { c: Character; a: Attack; cost: AttackCost; label: string; onRoll: (cost: AttackCost) => void; replace: Replace; className?: string; children: React.ReactNode }) {
  const { c, a, cost, replace, className = 'tohit' } = props;
  const [el, setEl] = useState<HTMLElement | null>(null);
  const why = attackBlocked(c, cost, a);
  const surge = cost !== 'bonus' ? surgeReady(c) : null;
  const press = (e: React.MouseEvent<HTMLElement>) => { if (why) setEl(el ? null : e.currentTarget); else props.onRoll(cost); };
  const go = (act: () => void) => { setEl(null); act(); };
  return (
    <>
      {why
        ? <button type="button" className={`rollable ${className} spent`} aria-expanded={!!el} title={why} onClick={press}><span className="sr-only">{props.label}. {why} </span>{props.children}</button>
        : <RollButton className={className} label={props.label} onTap={() => props.onRoll(cost)}>{props.children}</RollButton>}
      {el && why && (
        <Popover anchor={el} onClose={() => setEl(null)}>
          <div className="spent-pop">
            <p>{why}</p>
            {surge && <button type="button" onClick={() => go(() => replace(actionSurge(c)))}>Use Action Surge</button>}
            {cost === 'action' && !c.turn.bonus && <button type="button" onClick={() => go(() => props.onRoll('bonus'))}>Attack with your bonus action</button>}
            <button type="button" onClick={() => go(() => replace(passTurn({ ...c })))}>New turn</button>
          </div>
        </Popover>
      )}
    </>
  );
}
