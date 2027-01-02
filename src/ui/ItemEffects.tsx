import { allBlocked, effectBlocked, effectLine, effectsOf, turnEffect } from '../lib/itemEffects';
import type { Character, Item } from '../lib/types';

/** On an item's card: the effects with a switch, a tick box each, with what turning it on costs (Omer; project files item-form/round3-effects.png). */
export function ItemEffects({ c, item, replace }: { c: Character; item: Item; replace: (next: Character) => void }) {
  const list = effectsOf(item);
  if (!list.length) return null;
  const no = allBlocked(item).replace(/ first$/, '');
  return (
    <div className="fx-list" role="group" aria-label="Effects to turn on">
      <span className="small muted">{no ? `${no} to turn ${list.length > 1 ? 'these' : 'this'} on:` : 'Tick to turn on:'}</span>
      {list.map((e) => {
        const shut = !e.on && !!effectBlocked(item, e);
        return (
          <label key={`${e.at}${e.i}`} className={`fx-row${e.on ? ' on' : ''}${shut ? ' no' : ''}`}>
            <span className="grow"><b>{e.text}</b>{e.about && <span className="fx-about">{e.about}</span>}<small>{effectLine(item, e)}</small></span>
            <span className="check"><input type="checkbox" checked={e.on} disabled={shut} onChange={(x) => replace(turnEffect(c, item.id, e.at, e.i, x.target.checked))} /></span>
          </label>
        );
      })}
    </div>
  );
}
