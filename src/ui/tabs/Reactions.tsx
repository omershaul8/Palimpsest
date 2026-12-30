import { useState } from 'react';
import { noReactions, reactionsOf, spendReaction, type Reaction } from '../../lib/reactions';
import { attackDamage, attackToHit } from '../../lib/rules';
import type { Character } from '../../lib/types';
import { useDice } from '../dice/Dice';
import { Section } from '../fields';
import { Floating } from '../outside';
import { CastBlock } from '../spells/Sorcery';
import type { TabProps } from '../types';

/** What the character can do as a reaction (Omer chose A from project files reactions/): a line for each, faded once the reaction is used. */
export function Reactions({ c, replace }: { c: Character; replace: TabProps['replace'] }) {
  const { roll } = useDice();
  const [casting, setCasting] = useState<string | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const spent = c.turn.reaction;
  const stop = noReactions(c);
  const go = (r: Reaction) => {
    if (r.spell) { setCasting(casting === r.id ? null : r.id); return; }
    replace(spendReaction(c, r));
    if (r.attack) {
      const a = r.attack;
      roll({ kind: 'attack', label: `${a.name} (reaction)`, bonus: attackToHit(c, a.id), ability: a.ability, damage: attackDamage(c, a.id), damageType: a.damageType, attackId: a.id, reaction: true });
    } else if (r.unarmed) roll({ kind: 'attack', label: 'Unarmed Strike (reaction)', ...r.unarmed, damageType: 'bludgeoning', reaction: true });
    else if (r.psi) roll({ kind: 'damage', label: r.name, damage: r.psi.dice, psi: { pool: r.psi.pool, power: r.psi.power, bonus: false } });
    else if (r.roll) roll({ kind: 'damage', label: r.name, damage: r.roll.dice, damageType: r.roll.type });
  };
  return (
    <Section title="Reactions" actions={<span className="muted small react-left">{stop ?? (spent ? 'used, back on your turn' : '1 ready')}</span>}>
      <div className="reactions">
        {reactionsOf(c).map((r) => {
          const used = spent && c.turn.reacted === r.id;
          const off = spent || !!stop || !!r.blocked;
          // The open rule says it all, so the short line makes way for it.
          const open = reading === r.id && !!r.text;
          const line = open ? [r.left, r.blocked].filter(Boolean).join(' · ') : `${r.hint}${r.blocked ? ` (${r.blocked})` : ''}`;
          const words = <><b>{r.name}</b>{line && <small>{line}</small>}</>;
          return (
            <div key={r.id} className={used ? 'react-item used' : off ? 'react-item off' : 'react-item'}>
              <div className="psi-row">
                {r.text ? <button type="button" className="react-name grow" aria-expanded={open} onClick={() => setReading(reading === r.id ? null : r.id)}>{words}</button> : <div className="grow">{words}</div>}
                <button type="button" className="ghost react-go" aria-label={`${r.name}: ${used ? 'used' : r.button}`} disabled={off} onClick={() => go(r)}>{used ? '✓ Used' : r.button}</button>
              </div>
              {open && <p className="react-text">{r.text}</p>}
              {casting === r.id && r.spell && !off && (
                <Floating reveal className="cast-float" onClose={() => setCasting(null)} keep=".react-go, .conc-scrim">
                  <CastBlock compact c={c} spell={r.spell} replace={replace} onCast={() => setCasting(null)} />
                </Floating>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}
