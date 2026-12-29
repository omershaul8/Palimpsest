import { useState } from 'react';
import { extraAttack, held, holdMain, holdOff, mainChoices, noExtraWhy, offChoices, pairKind } from '../../lib/hands';
import { itemTitle } from '../../lib/items';
import { fitHp, signed } from '../../lib/rules';
import type { Character, Item } from '../../lib/types';
import { offHandRoll, RollButton, useDice } from '../dice/Dice';
import { extraCost } from '../../lib/turn';
import { AttackButton } from './AttackButton';
import { Floating } from '../outside';
import type { Replace } from '../types';

/** What each hand holds, and the extra attack two Light weapons give. Only shown when the bag has two weapons that go together. */
export function Hands({ c, replace }: { c: Character; replace: Replace }) {
  const { roll } = useDice();
  const [open, setOpen] = useState<'main' | 'off' | null>(null);
  const now = held(c);
  const x = extraAttack(c);
  const why = noExtraWhy(c);
  const pick = (next: Character) => { replace(fitHp(next)); setOpen(null); };
  const slot = (hand: 'main' | 'off', label: string, name: string) => (
    <button type="button" className={`hand-slot${open === hand ? ' open' : ''}`} aria-haspopup="menu" aria-expanded={open === hand} onClick={() => setOpen(open === hand ? null : hand)}>
      <small>{label}</small><b>{name}</b><i aria-hidden>▾</i>
    </button>
  );
  const line = (i: Item) => (i.armor ? `+${i.armor.base + (i.magicBonus ?? 0)} AC` : now.main && !now.both ? (pairKind(c, now.main, i) ? 'gives the extra attack' : 'no extra attack') : 'one hand');
  const row = (key: string, name: string, note: string, on: boolean, act: () => void) => (
    <button key={key} type="button" role="menuitemradio" aria-checked={on} className={on ? 'on' : ''} onClick={act}><b>{name}</b><small>{note}</small></button>
  );
  return (
    <div className="hands">
      {slot('main', 'Main hand', now.main ? itemTitle(now.main) : 'Empty')}
      {slot('off', 'Off hand', now.both ? 'Both hands' : now.shield ? itemTitle(now.shield) : now.off ? itemTitle(now.off) : 'Empty')}
      {open && (
        <Floating className={`hand-menu ${open}`} role="menu" aria-label={open === 'main' ? 'Main hand' : 'Off hand'} onClose={() => setOpen(null)} keep=".hand-slot" reveal>
          {open === 'main'
            ? mainChoices(c).map((i) => row(i.id, itemTitle(i), i.weapon!.properties.includes('Two-Handed') ? `takes both hands${now.shield ? ', puts the shield away' : ''}` : i.id === now.off?.id && i.qty < 2 ? 'changes hands' : 'one hand', i.id === now.main?.id, () => pick(holdMain(c, i.id))))
            : <>
              {offChoices(c).map((i) => row(i.id, itemTitle(i), `${line(i)}${!i.armor && now.shield ? ', puts the shield away' : ''}`, i.id === (now.shield ?? now.off)?.id, () => pick(holdOff(c, i.id))))}
              {row('none', 'Empty', now.shield ? 'puts the shield away' : 'a free hand', !now.both && !now.shield && !now.off, () => pick(now.both ? c : holdOff(c, null)))}
            </>}
        </Floating>
      )}
      {x && (
        <div className="extra-attack">
          <div className="attack-top">
            <span className="grow">Extra attack</span>
            <AttackButton c={c} a={x.attack} cost={extraCost(x)} label={`Roll ${x.attack.name} off-hand attack`} replace={replace} onRoll={() => roll(offHandRoll(x))}>{signed(x.toHit)}</AttackButton>
            <RollButton className="dmg" label={`Roll ${x.attack.name} off-hand damage`} onTap={() => roll({ ...offHandRoll(x), kind: 'damage', label: `${x.attack.name} (off hand) damage` })}>{x.damage} {x.attack.damageType}</RollButton>
          </div>
          <p>
            {x.nick ? `Part of the same Attack action (${x.nickBy}).` : 'Costs your bonus action.'}
            {x.mod > 0 && (x.style ? ` Your fighting style keeps the +${x.mod} damage.` : ` The +${x.mod} isn’t added to the damage.`)}
            {x.swap && ' Change hands to use Nick and save the bonus action.'}
          </p>
        </div>
      )}
      {why && <p className="extra-attack">{why}</p>}
    </div>
  );
}
