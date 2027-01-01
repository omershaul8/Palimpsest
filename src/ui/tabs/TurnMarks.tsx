import { useState } from 'react';
import { passTurn } from '../../lib/passTurn';
import { canReckless } from '../../lib/reckless';
import { setTurn } from '../../lib/turn';
import { Section } from '../fields';
import type { TabProps } from '../types';

/** Line drawings on a 48 × 48 sheet. */
const DRAWN = {
  action: 'M38 6l-1 8-19 19-4-4L33 10zM34 12L17 30M9 25l13 13M15 32l-7 7M9.4 41a2.4 2.4 0 1 1-4.8 0a2.4 2.4 0 1 1 4.8 0z',
  bonus: 'M28 5L11 27h11l-4 16 19-24H25z',
  reaction: 'M24 5c5 4 10 5 16 5 0 15-3 26-16 33C11 36 8 25 8 10c6 0 11-1 16-5zM24 11v26M14 21h20',
  movement: 'M15 6h13l-1 17c1 4 5 5 10 7 4 2 5 5 5 9H13c-1-6 2-11 2-17zM13 39v3h7l1-3M15 12h12M21 26l5-2M23 30l5-3',
};

const MARKS = [['action', 'Action'], ['bonus', 'Bonus'], ['reaction', 'Reaction'], ['movement', 'Movement']] as const;

const GLASS = 'M11 5h26M11 43h26M15 5v5c0 7 7 9 7 14s-7 7-7 14v5M33 5v5c0 7-7 9-7 14s7 7 7 14v5';
const SAND = { full: 'M17.4 11h13.2C28 18 25 21 24 23c-1-2-4-5-6.6-12z', run: 'M16 41c1-9 5-9.5 8-9.5s7 .5 8 9.5z' };

/** New turn, drawn like the four marks (Omer chose G from project files new-turn/): a long ring under them, a small circle by the attacks.
 *  Red ink (gold in Midnight) with the sand run out once the action or bonus action is used; a tap turns the hourglass over. */
export function NewTurn({ c, edit, shape }: Pick<TabProps, 'c' | 'edit'> & { shape: 'long' | 'side' }) {
  const [turns, setTurns] = useState(0);
  const due = !!(c.turn.action || c.turn.bonus);
  const name = <span className="turn-name">New turn</span>;
  return (
    <button type="button" className={`turn-mark new-turn ${shape}${due ? ' due' : ''}`} onClick={() => { edit((d) => { passTurn(d); }); setTurns(turns + 1); }}>
      <span className="orb">
        <svg key={turns} className={`drawn${turns ? ' flip' : ''}`} viewBox="0 0 48 48" aria-hidden="true"><path className="sand" d={due ? SAND.run : SAND.full} /><path d={GLASS} /></svg>
        {shape === 'long' && name}
      </span>
      {shape === 'side' && name}
    </button>
  );
}

const AXES = 'M10 42L35 11M38 42L13 11M28 7c6-2 12 1 14 8-5 0-9 2-11 5zM20 7C14 5 8 8 6 15c5 0 9 2 11 5z';

/** Reckless Attack (Omer chose B2 from project files rage/barbarian/): a long ring above the attacks that fills with red until the next turn. */
export function RecklessButton({ c, edit }: Pick<TabProps, 'c' | 'edit'>) {
  if (!canReckless(c)) return null;
  const on = !!c.turn.reckless;
  return (
    <>
      <button type="button" className={`turn-mark new-turn long reckless${on ? ' on' : ''}`} aria-pressed={on} onClick={() => edit((d) => { d.turn = { ...d.turn, reckless: !on || undefined }; })}>
        <span className="orb"><svg className="drawn" viewBox="0 0 48 48" aria-hidden="true"><path d={AXES} /></svg><span className="turn-name">{on ? 'Reckless until your next turn' : 'Attack recklessly'}</span></span>
      </button>
      {on ? <p className="hint reckless-hint">{c.edition === '2014' ? 'Melee attacks with Strength' : 'Strength attacks'} have advantage, and so do attacks against you.</p>
        : c.turn.struck && <p className="hint reckless-hint">By the rules you choose this with the first attack of your turn.</p>}
    </>
  );
}

/** What is left of the turn (Omer chose B from project files this-turn/): a circled drawing each, struck through with a quill once used. */
export function TurnMarks({ c, edit }: Pick<TabProps, 'c' | 'edit'>) {
  const flip = (key: keyof typeof DRAWN) => edit((d) => {
    const used = !d.turn[key];
    if (key === 'action' || key === 'bonus') d.turn = setTurn(d.turn, key, used);
    else d.turn[key] = used;
    if (key === 'reaction') delete d.turn.reacted;
  });
  return (
    <Section title="This turn">
      <div className="turn-marks">
        {MARKS.map(([key, name]) => (
          <button key={key} type="button" className="turn-mark" aria-pressed={!!c.turn[key]} aria-label={`${key === 'bonus' ? 'Bonus action' : name} used`} onClick={() => flip(key)}>
            <span className="orb">
              <svg className="drawn" viewBox="0 0 48 48" aria-hidden="true"><path d={DRAWN[key]} /></svg>
              <svg className="strike" viewBox="0 0 64 64" aria-hidden="true"><path d="M8 55C22 40 40 24 57 8c-13 17-30 33-47 49z" /></svg>
            </span>
            <span className="turn-name">{name}</span>
          </button>
        ))}
      </div>
      <NewTurn c={c} edit={edit} shape="long" />
    </Section>
  );
}
