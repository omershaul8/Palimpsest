import { useState, type ReactNode } from 'react';
import { attunedIn, itemTitle, moveItem } from '../lib/items';
import { canKeep, clash, containerInfo, containersOf, fillOf, fillText, holderOf, isAway, itemsIn } from '../lib/containers';
import type { Character, Item } from '../lib/types';
import { Check, NumInput } from './fields';
import { Floating, scrimClose } from './outside';
import { useBack } from './back';
import { iconOf } from '../lib/containerIcons';
import { itemIconOf } from '../lib/itemIcons';
import { fitHp } from '../lib/rules';
import { ContainerArt } from './ContainerArt';
import { ItemArt } from './ItemArt';
import { Popover } from './Popover';
import { usePress } from './dice/Dice';

/** The container's drawing, filled as far as it is full. */
function BoxArt({ c, box }: { c: Character; box: Item }) {
  const f = fillOf(c, box);
  return <ContainerArt icon={iconOf(box)} level={f.max ? f.used / f.max : itemsIn(c, box).length ? undefined : 0} />;
}

/** Colours of a container: too full, left behind, or without a limit. */
const boxState = (c: Character, box: Item): string => { const f = fillOf(c, box); return `${f.full ? ' over' : ''}${isAway(c, box) ? ' away' : ''}${f.max ? '' : ' free'}`; };

/** "31" over "of 30 lb". */
function FillNumber({ c, box }: { c: Character; box: Item }) {
  const f = fillOf(c, box);
  return <span className="box-lb">{f.used}<small>{f.max ? ` of ${f.max}` : ''}{f.unit === 'lb' ? ' lb' : ''}</small></span>;
}

const full = (c: Character, box: Item): string | null => {
  const f = fillOf(c, box);
  return f.full ? `Too full by ${Math.round((f.used - f.max) * 100) / 100}${f.unit === 'lb' ? ' lb' : ''}` : null;
};

const clashText = ([a, b]: [string, string]) => `By the rules, putting ${a === b ? `one ${a} into another` : `the ${a} into the ${b}`} destroys both.`;

/**
 * The Bag's list: what the character has on them, then a heading for every container with its contents under it.
 * `row` draws one item. Without containers it is a plain list.
 */
export function Places(props: { c: Character; row: (it: Item) => ReactNode; onFold: (id: string) => void; onOpen: (id: string) => void; onPut: (id: string) => void; onMove: (next: Character) => void }) {
  const { c, row } = props;
  const isBox = (i: Item) => !!containerInfo(c.edition, i);
  const loose = itemsIn(c, null).filter((i) => !isBox(i));
  if (!containersOf(c).length) return <>{loose.map(row)}</>;

  const boxes = (list: Item[]) => list.filter(isBox).map((box) => {
    const inside = itemsIn(c, box), info = containerInfo(c.edition, box)!, over = full(c, box);
    // One line under the name: what is wrong, else a taste of what is in a closed container, else how much there is.
    const about = [box.away ? 'Left behind' : '', over ?? ''].filter(Boolean).join('. ')
      || (!inside.length ? 'Empty' : box.folded ? inside.map((i) => i.name).join(', ') : `${inside.length} ${inside.length === 1 ? 'thing' : 'things'}`);
    return (
      <div key={box.id} className={`box${boxState(c, box)}`}>
        <div className="box-line">
          <BoxArt c={c} box={box} />
          {/* The name is the item's own, so it opens its card like any other; the rest of the line (the button lies under it all) folds the container. */}
          <div className="box-words">
            <HoldItem c={c} item={box} className="box-name" onTap={() => props.onOpen(box.id)} onMove={props.onMove}>{itemTitle(box)}{box.qty !== 1 && <small> ×{box.qty}</small>}</HoldItem>
            <span className="box-about">{about}</span>
          </div>
          <button type="button" className="box-fold" aria-expanded={!box.folded} aria-label={`${box.folded ? 'Show' : 'Hide'} what is in ${box.name}`} onClick={() => props.onFold(box.id)}>
            <FillNumber c={c} box={box} />
            <svg className="box-arrow" viewBox="0 0 14 14" aria-hidden><path d="M2 4.5l5 5 5-5" /></svg>
          </button>
        </div>
        {!box.folded && (
          <>
            <p className="box-links">
              <button type="button" className="link" onClick={() => props.onPut(box.id)}>+ Put things in</button>
              {info.weightless && <span>weighs {box.qty * box.weight} lb, whatever is inside</span>}
            </p>
            {inside.length > 0 && <div className="box-in">{inside.filter((i) => !isBox(i)).map(row)}{boxes(inside)}</div>}
          </>
        )}
      </div>
    );
  });

  return (
    <>
      <div className="box-head on-me"><span className="box-name">On me</span><span className="box-fill">{Math.round(loose.reduce((n, i) => n + i.qty * i.weight, 0) * 100) / 100} lb</span></div>
      {loose.length ? loose.map(row) : <p className="hint">Nothing outside a container.</p>}
      {boxes(itemsIn(c, null))}
    </>
  );
}

/** On an item's card: which container it is kept in. A stack asks how many to move. */
export function KeepIn({ c, item, onMove }: { c: Character; item: Item; onMove: (next: Character) => void }) {
  const [to, setTo] = useState<{ box: string | null; n: number } | null>(null);
  const here = holderOf(c, item)?.id ?? null;
  const boxes = containersOf(c).filter((b) => canKeep(c, item, b));
  if (!boxes.length && !here) return null;
  const whole = item.qty < 2 || (!!containerInfo(c.edition, item) && itemsIn(c, item).length > 0);
  const target = to?.box ? c.items.find((i) => i.id === to.box) : undefined;
  const bad = target && clash(c, item, target);
  const move = (box: string | null, n: number) => { onMove(moveItem(c, item.id, box, n)); setTo(null); };
  const pick = (box: string | null) => {
    if (box === here) return setTo(null);
    const b = c.items.find((i) => i.id === box);
    if (whole && !(b && clash(c, item, b))) move(box, item.qty); else setTo({ box, n: item.qty });
  };
  const chip = (id: string | null, name: string) => (
    <button key={id ?? 'me'} type="button" className={(to ? to.box : here) === id ? 'chip on' : 'chip'} aria-pressed={(to ? to.box : here) === id} onClick={() => pick(id)}>{name}</button>
  );
  const at = to ? null : c.items.find((i) => i.id === here);
  return (
    <div className="keep-in" role="group" aria-label="Keep in">
      <span className="small muted">Keep in</span>
      <div className="row wrap filter-chips">{chip(null, 'On me')}{boxes.map((b) => chip(b.id, itemTitle(b)))}</div>
      {at && <small className={fillOf(c, at).full ? 'warn' : 'muted'}>{at.name}: {fillText(fillOf(c, at))}{full(c, at) ? `. ${full(c, at)}` : ''}</small>}
      {bad && <p className="warn">{clashText(bad)}</p>}
      {to && (
        <div className="row wrap keep-go">
          {!whole && <label className="small">How many <NumInput value={to.n} min={1} max={item.qty} width={48} label="How many to move" onChange={(n) => setTo({ ...to, n: Math.floor(n) })} /> of {item.qty}</label>}
          <button type="button" className="ghost" onClick={() => setTo(null)}>Cancel</button>
          <button type="button" className={bad ? 'danger' : 'primary'} onClick={() => move(to.box, to.n)}>{bad ? 'Move anyway' : 'Move'}</button>
        </div>
      )}
    </div>
  );
}

/** Take a thing out of its container: all of it, or as many of a stack as the player says. */
function TakeOut({ c, item, box, onTake }: { c: Character; item: Item; box: Item; onTake: (n: number) => void }) {
  const [n, setN] = useState(1);
  // A container with things in it moves as a whole.
  const some = item.qty > 1 && !(containerInfo(c.edition, item) && itemsIn(c, item).length);
  const count = some ? Math.min(item.qty, Math.max(1, Math.floor(n))) : item.qty;
  return (
    <div className="take-out" role="group" aria-label={`Take ${item.name} out of ${box.name}`}>
      {some && (
        <>
          <span className="take-count">
            <button type="button" className="mini" aria-label="One less" disabled={count <= 1} onClick={() => setN(count - 1)}>−</button>
            <NumInput value={count} min={1} max={item.qty} label={`How many of ${item.qty}`} onChange={setN} />
            <button type="button" className="mini" aria-label="One more" disabled={count >= item.qty} onClick={() => setN(count + 1)}>+</button>
          </span>
          <button type="button" className="link" disabled={count >= item.qty} onClick={() => setN(item.qty)}>All</button>
        </>
      )}
      <button type="button" className="primary" onClick={() => onTake(count)}>Take out{some ? ` ${count}` : ''}</button>
    </div>
  );
}

/** An item's name on the Bag page. A tap opens its page; holding it (or a right click) offers to take it out of its container. */
export function HoldItem({ c, item, className, onTap, onMove, children }: { c: Character; item: Item; className: string; onTap: () => void; onMove: (next: Character) => void; children: ReactNode }) {
  const [at, setAt] = useState<HTMLElement | null>(null);
  const box = holderOf(c, item);
  const press = usePress(onTap, box ? setAt : undefined);
  useBack(() => setAt(null), !!at);
  return (
    <>
      <button type="button" className={`${className}${box ? ' holdable' : ''}${at ? ' held' : ''}`} {...press}>{children}</button>
      {at && box && (
        <Popover anchor={at} onClose={() => setAt(null)}>
          <TakeOut c={c} item={item} box={box} onTake={(n) => { setAt(null); onMove(moveItem(c, item.id, box.inside ?? null, n)); }} />
        </Popover>
      )}
    </>
  );
}

/** A narrow column: words as long as "Calligrapher" may break with a hyphen. */
const hyphens = (name: string) => name.replace(/\p{L}{11,}/gu, (w) => { const at = Math.round(w.length * 0.62); return `${w.slice(0, at)}\u00ad${w.slice(at)}`; });

/** One thing in a container: its drawing, name and how many. */
function Thing({ c, item, held, onTap, onHold }: { c: Character; item: Item; held: boolean; onTap: () => void; onHold: () => void }) {
  const press = usePress(onTap, onHold);
  const isBox = !!containerInfo(c.edition, item);
  return (
    <button type="button" className={`thing holdable${held ? ' held' : ''}${isBox ? boxState(c, item) : ''}`} {...press}>
      {isBox ? <BoxArt c={c} box={item} /> : <ItemArt icon={itemIconOf(item)} />}
      <span className="thing-name">{hyphens(itemTitle(item))}</span>
      {item.qty !== 1 && <span className="thing-qty">×{item.qty}</span>}
    </button>
  );
}

/** On a container's card: what is in it, as drawings, and whether it is with the character. */
export function Inside({ c, box, onMove, onOpen, onPut, onAway }: { c: Character; box: Item; onMove: (next: Character) => void; onOpen: (id: string) => void; onPut: () => void; onAway: (away: boolean) => void }) {
  const [heldId, setHeldId] = useState<string | null>(null);
  /** What was just taken out, and the bag before and after, for Undo. */
  const [took, setTook] = useState<{ what: string; before: Character; after: string } | null>(null);
  const inside = itemsIn(c, box), over = full(c, box);
  const bound = isAway(c, box) ? attunedIn(c, box) : [];
  const held = inside.find((i) => i.id === heldId);
  const take = (item: Item, n: number) => {
    const next = moveItem(c, item.id, box.inside ?? null, n);
    setHeldId(null);
    setTook({ what: `${itemTitle(item)}${n > 1 ? ` ×${n}` : ''}`, before: c, after: JSON.stringify(next.items) });
    onMove(next);
  };
  // Only while the bag is still as it was right after.
  const undo = took && !held && JSON.stringify(c.items) === took.after ? took : null;
  return (
    <div className={`inside-box${boxState(c, box)}`}>
      <div className="box-line">
        <BoxArt c={c} box={box} />
        <div className="box-words"><span className="box-name">Inside</span><span className="box-about">{over ?? (inside.length ? `${inside.length} ${inside.length === 1 ? 'thing' : 'things'}` : 'Empty')}</span></div>
        <FillNumber c={c} box={box} />
      </div>
      <div className="things">
        {inside.map((i) => <Thing key={i.id} c={c} item={i} held={i === held} onTap={() => { if (held) setHeldId(null); else onOpen(i.id); }} onHold={() => setHeldId(i.id)} />)}
        <button type="button" className="thing put" aria-label="Put things in" onClick={onPut}>
          <svg className="item-art" viewBox="0 0 24 24" aria-hidden><rect x="4" y="4" width="16" height="16" rx="4" strokeDasharray="3 2.5" /><path d="M12 8v8M8 12h8" /></svg>
          <span className="thing-name">Put in</span>
        </button>
      </div>
      {held && (
        <Floating key={held.id} reveal className="take-slip" keep=".thing" onClose={() => setHeldId(null)}>
          <b>{itemTitle(held)}{held.qty > 1 && <span className="muted"> ×{held.qty}</span>}</b>
          <TakeOut c={c} item={held} box={box} onTake={(n) => take(held, n)} />
        </Floating>
      )}
      {undo && (
        <div className="take-slip done" role="status">
          <span className="grow">You took out {undo.what}</span>
          <button type="button" className="link" onClick={() => { setTook(null); onMove(fitHp({ ...c, items: undo.before.items, attacks: undo.before.attacks })); }}>Undo</button>
        </div>
      )}
      {inside.length > 0 && !held && !undo && <small className="muted">Tap a thing to open it. Hold it to take it out.</small>}
      <span className="row filter-chips" role="group" aria-label="Where it is">
        <button type="button" className={box.away ? 'chip' : 'chip on'} aria-pressed={!box.away} onClick={() => onAway(false)}>With me</button>
        <button type="button" className={box.away ? 'chip on' : 'chip'} aria-pressed={!!box.away} onClick={() => onAway(true)}>Left behind</button>
      </span>
      {box.away && <p className="hint">You left this behind, so it and everything in it add no weight.</p>}
      {bound.length > 0 && <p className="hint">You’re still attuned to {bound.map((i) => i.name).join(', ')}. That ends once you’ve been more than 100 feet away for 24 hours. Untick Attuned on the item’s card then.</p>}
    </div>
  );
}

/** Tick everything that should go into a container, from anywhere in the bag. */
export function PutIn({ c, box, onDone, onClose }: { c: Character; box: Item; onDone: (next: Character) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<Record<string, number>>({});
  useBack(onClose);
  const list = c.items.filter((i) => canKeep(c, i, box) && holderOf(c, i)?.id !== box.id);
  // One after the other, so stacks join and a container takes its contents along.
  const next = list.reduce((acc, i) => (picked[i.id] ? moveItem(acc, i.id, box.id, picked[i.id]) : acc), c);
  const n = Object.keys(picked).length;
  const bad = list.filter((i) => picked[i.id]).map((i) => clash(c, i, box)).find(Boolean);
  const f = fillOf(next, box);
  return (
    <div className="overlay over-sheet" {...scrimClose(onClose)}>
      <div className="item-card put-in" role="dialog" aria-modal="true" aria-label={`Put things in ${box.name}`}>
        <header className="row">
          <h3 className="grow item-title">Into the {itemTitle(box)}</h3>
          <button type="button" className="mini" onClick={onClose} aria-label="Close">×</button>
        </header>
        <div className="put-list">
          {list.length === 0 && <p className="hint">There is nothing else in your bag.</p>}
          {list.map((i) => (
            <div key={i.id} className="row put-row">
              <Check label={itemTitle(i)} checked={!!picked[i.id]} onChange={(v) => setPicked((p) => { const { [i.id]: _, ...rest } = p; return v ? { ...rest, [i.id]: Math.max(1, i.qty) } : rest; })} />
              <small className="muted grow">{i.equipped ? 'equipped' : holderOf(c, i)?.name ?? 'on me'}</small>
              {i.qty > 1 && (picked[i.id] && !(containerInfo(c.edition, i) && itemsIn(c, i).length)
                ? <label className="small"><NumInput value={picked[i.id]} min={1} max={i.qty} width={44} label={`How many of ${i.name}`} onChange={(v) => setPicked((p) => ({ ...p, [i.id]: Math.floor(v) }))} /> of {i.qty}</label>
                : <span className="muted small">×{i.qty}</span>)}
            </div>
          ))}
        </div>
        {bad && <p className="warn box-note">{clashText(bad)}</p>}
        <div className={`row item-add${boxState(next, box)}`}>
          <BoxArt c={next} box={box} />
          <span className={f.full ? 'warn grow' : 'muted grow'}>{fillText(f)}{f.full && <small> · too full</small>}</span>
          <button type="button" className={bad ? 'danger' : 'primary'} disabled={!n} onClick={() => onDone(next)}>{!n ? 'Tick some' : bad ? 'Move anyway' : `Put ${n} in`}</button>
        </div>
      </div>
    </div>
  );
}
