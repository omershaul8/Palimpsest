import { newTurn, setTurn } from '../../lib/turn';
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

/** What is left of the turn (Omer chose B from project files this-turn/): a circled drawing each, struck through with a quill once used. */
export function TurnMarks({ c, edit }: Pick<TabProps, 'c' | 'edit'>) {
  const flip = (key: keyof typeof DRAWN) => edit((d) => {
    const used = !d.turn[key];
    if (key === 'action' || key === 'bonus') d.turn = setTurn(d.turn, key, used);
    else d.turn[key] = used;
    if (key === 'reaction') delete d.turn.reacted;
  });
  return (
    <Section title="This turn" actions={<button type="button" className="ghost" onClick={() => edit((d) => { d.turn = newTurn(); })}>New turn</button>}>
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
    </Section>
  );
}
