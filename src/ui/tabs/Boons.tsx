import { useState } from 'react';
import { boonsOf, takeBoon, type Boon } from '../../lib/featEffects';
import type { Character } from '../../lib/types';
import { useDice } from '../dice/Dice';
import { Section } from '../fields';
import type { TabProps } from '../types';

/** Epic boons and what they allow, in the same lines as the reactions above them. */
export function Boons({ c, replace }: { c: Character; replace: TabProps['replace'] }) {
  const { roll } = useDice();
  const [reading, setReading] = useState<string | null>(null);
  const boons = boonsOf(c);
  if (!boons.length) return null;
  const go = (b: Boon) => {
    replace(takeBoon(c, b));
    if (b.act === 'fate') roll({ kind: 'damage', label: 'Boon of Fate', damage: '2d4', damageType: 'on or off the roll' });
  };
  return (
    <Section title="Epic boons">
      <div className="reactions">
        {boons.map((b) => (
          <div key={b.id} className={b.blocked ? 'react-item off' : 'react-item'}>
            <div className="psi-row">
              <button type="button" className="react-name grow" aria-expanded={reading === b.id} onClick={() => setReading(reading === b.id ? null : b.id)}><b>{b.name}</b><small>{b.hint}</small></button>
              {b.button && <button type="button" className="ghost react-go" aria-label={`${b.name}: ${b.button}`} disabled={b.blocked} onClick={() => go(b)}>{b.button}</button>}
            </div>
            {reading === b.id && <p className="react-text">{b.text}</p>}
          </div>
        ))}
      </div>
    </Section>
  );
}
