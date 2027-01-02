import { useEffect, useState, type ReactNode } from 'react';
import { idRules } from '../lib/editions';
import { EdTag } from './Editions';
import type { Character, Item } from '../lib/types';
import { canEquip, hitWith, itemTitle, masteryKnown, modText, onHitText, studied } from '../lib/items';
import { rollDice } from '../lib/dice';
import { ABILITIES } from '../lib/rules';
import { bookLine } from './library/BookTag';
import { Check, NumInput, Writing } from './fields';
import { ItemCasts, setUsed, Sparks } from './ItemCast';
import { scrimClose } from './outside';
import { strengthNeeded } from '../lib/speedFeatures';
import { containerInfo, holdsText } from '../lib/containers';
import { Inside, KeepIn, PutIn } from './Containers';
import { useBack } from './back';
import { ActButton } from './ActIcon';
import { Curl } from './Curl';
import { ItemArt } from './ItemArt';
import { ItemEffects } from './ItemEffects';
import { effectsOf } from '../lib/itemEffects';
import { itemIconOf } from '../lib/itemIcons';

/** Floating card with an item's rules details and the player's own settings for it. */
export function ItemCard(props: {
  c: Character;
  item: Item;
  onChange: (fn: (it: Item) => void) => void;
  onEquip: (equipped: boolean) => void;
  onDelete: () => void;
  onClose: () => void;
  onEdit: () => void;
  attunedFull: boolean;
  /** Read a manual or tome, or take that back. */
  onStudy: () => void;
  /** Something was moved in or out of a container. */
  onMove: (next: Character) => void;
  /** Something in this container was tapped. */
  onOpen: (id: string) => void;
}) {
  const { c, item, onChange, onClose } = props;
  const srd = idRules(c);
  const gear = item.srdId ? srd.gear.find((g) => g.id === item.srdId) : undefined;
  const armor = item.armor;
  const study = ABILITIES.find((a) => a.id === gear?.magic?.study);
  const read = !!study && !!studied(c, item);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [putting, setPutting] = useState(false);
  const box = containerInfo(c.edition, item);

  useBack(onClose);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (putting) setPutting(false); else onClose(); } };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose, putting]);

  if (putting) return <PutIn c={c} box={item} onClose={() => setPutting(false)} onDone={(next) => { props.onMove(next); setPutting(false); }} />;
  return (
    <div className="overlay" {...scrimClose(onClose)}>
      <div className="item-card" role="dialog" aria-modal="true" aria-label={item.name}>
        <Curl onClose={onClose} />
        <header className="row curl-head">
          {!box && <ItemArt icon={itemIconOf(item)} />}
          <h3 className="grow item-title">{itemTitle(item)}</h3>
          <EdTag edition={item.edition} />
        </header>
        <ItemFacts c={c} item={item} effects={<ItemEffects c={c} item={item} replace={props.onMove} />}>
          {item.charges && (
            <Sparks item={item} onChange={(n) => onChange((it) => { it.charges = setUsed(it, n); })} />
          )}
          {gear?.magic?.rollCharges && !item.charges && (
            <button type="button" className="ghost accent roll-charges" onClick={() => {
              const n = Math.max(0, rollDice(gear.magic!.rollCharges!).total);
              onChange((it) => { it.charges = { max: n, used: 0, regain: 'all', when: 'never' }; });
            }}>Roll its charges ({gear.magic.rollCharges.replace(/([+-])/, ' $1 ')})</button>
          )}
          <ItemCasts c={c} item={item} replace={props.onMove} onCast={(summons) => { if (summons) onClose(); }} />
          {study && (
            <div className="row wrap study">
              <button type="button" className={read ? 'ghost' : 'ghost accent'} onClick={props.onStudy}>{read ? 'Take it back' : `Study it: +2 ${study.name}`}</button>
              <small className="muted">{read ? `Studied. You keep the +2 ${study.name} even without the book.` : 'After 48 hours of study over 6 days.'}</small>
            </div>
          )}
          {/* Before the rules text, which is long for a Bag of Holding. */}
          {box && <Inside c={c} box={item} onMove={props.onMove} onOpen={props.onOpen} onPut={() => setPutting(true)} onAway={(v) => onChange((it) => { it.away = v || undefined; })} />}
        </ItemFacts>

        <div className="row wrap item-controls">
          <label className="small">Quantity <NumInput value={item.qty} min={0} width={48} label="Quantity" onChange={(v) => onChange((it) => { it.qty = v; })} /></label>
          {canEquip(item) && <Check label="Equipped" checked={item.equipped} onChange={props.onEquip} />}
          {(item.requiresAttunement || item.attuned) && <Check label="Attuned" checked={item.attuned} onChange={(v) => { if (!v || !props.attunedFull) onChange((it) => { it.attuned = v; }); }} />}
        </div>
        <KeepIn key={item.id} c={c} item={item} onMove={props.onMove} />
        {armor && c.locked && <p className="hint">Equipping this changes your AC.</p>}
        <label className="area"><span>Notes</span>
          <Writing rows={2} value={item.notes ?? ''} onChange={(e) => onChange((it) => { it.notes = e.target.value; })} />
        </label>
        <div className="row">
          {!confirmDelete && <><ActButton act="edit" label="Edit item" onClick={props.onEdit} /><span className="grow" /></>}
          {confirmDelete
            ? <><span className="small grow">Remove {item.name}?{box ? ' What is inside stays with you.' : ''}</span><button type="button" className="danger" onClick={props.onDelete}>Remove</button><button type="button" className="ghost" onClick={() => setConfirmDelete(false)}>Keep</button></>
            : <ActButton act="remove" label="Remove item" onClick={() => setConfirmDelete(true)} />}
        </div>
      </div>
    </div>
  );
}

/** Effects as chips; one that the player described is a line with its words under it. */
function Facts({ list }: { list: { text: string; about?: string }[] }) {
  const plain = list.filter((x) => !x.about?.trim());
  return (
    <>
      {plain.length > 0 && <span className="row wrap filter-chips">{plain.map((x, i) => <span key={i} className="chip">{x.text}</span>)}</span>}
      {list.filter((x) => x.about?.trim()).map((x, i) => <div key={i} className="fx-row no-tap"><span className="grow"><b>{x.text}</b><span className="fx-about">{x.about!.trim()}</span></span></div>)}
    </>
  );
}

/** What the rules say about an item: its line, numbers, bonuses and text. Used on the item's card and before adding it. */
export function ItemFacts(props: { c: Character; item: Item; /** The effects with a switch, when they can be turned on here; without it they are only listed. */ effects?: ReactNode; /** Shown before the rules text. */ children?: ReactNode }) {
  const { c, item } = props;
  const srd = idRules(c);
  const gear = item.srdId ? srd.gear.find((g) => g.id === item.srdId) : undefined;
  const weapon = item.weapon ?? (item.srdId ? srd.weapons.find((w) => w.id === item.srdId) : undefined);
  const armor = item.armor;
  const [rule, setRule] = useState<string | null>(null);
  const holds = containerInfo(c.edition, item);
  const always = (item.modifiers ?? []).filter((m) => !m.switch), onHit = (item.onHit ?? []).filter((o) => !o.lasting);
  const switched = props.effects ? [] : effectsOf(item);
  const ruleText = (name: string) => srd.weaponProperties[name] ?? srd.masteryRules[name.split(' ')[0]] ?? '';

  return (
    <>
      <p className="item-meta">
        {[holds && gear && gear.name !== item.name ? gear.name : '', gear ? `${holds ? 'Container' : gear.category}${gear.magic?.bases && item.baseId ? ` (${srd.gear.find((g) => g.id === item.baseId)?.name.toLowerCase() ?? item.baseId})` : ''}` : (item.kind ? `Custom ${item.kind}` : 'Custom item'), item.rarity && item.rarity !== 'mundane' ? item.rarity : '',
          item.requiresAttunement ? `needs attunement${item.attunementNote ? ` ${item.attunementNote}` : ''}` : '',
          gear?.cost || (item.cost ? `${item.cost.amount} ${item.cost.unit}` : ''), item.weight === 0 && gear?.magic ? '' : `${item.weight} lb${item.qty > 1 ? ` each (${Math.round(item.weight * item.qty * 100) / 100} lb total)` : ''}`].filter(Boolean).join(' · ')}
      </p>

      {weapon && (
        <dl className="facts">
          <dt>Damage</dt><dd>{weapon.damage} {weapon.damageType.toLowerCase()}{'versatile' in weapon && weapon.versatile ? ` (${weapon.versatile} two-handed)` : ''}{item.magicBonus ? `, +${item.magicBonus} to hit and damage` : ''}</dd>
          <dt>Range</dt><dd>{weapon.range}</dd>
          {weapon.properties.length > 0 && (
            <><dt>Properties</dt><dd className="chips-wrap">{weapon.properties.map((p) => (
              <button key={p} type="button" className={rule === p ? 'chip on' : 'chip'} onClick={() => setRule(rule === p ? null : p)}>{p}</button>
            ))}</dd></>
          )}
          {c.edition === '2024' && weapon.mastery && (
            <><dt>Mastery</dt><dd><button type="button" className={rule === weapon.mastery ? 'chip on' : 'chip'} onClick={() => setRule(rule === weapon.mastery ? null : weapon.mastery)}>{weapon.mastery}</button>
              {!masteryKnown(c, item) && <small className="muted"> (not one of your masteries)</small>}</dd></>
          )}
        </dl>
      )}
      {rule && <div className="detail"><b>{rule}.</b> {ruleText(rule) || 'No rules text.'}</div>}

      {armor && (
        <dl className="facts">
          <dt>{armor.category === 'Shield' ? 'AC bonus' : 'Armor class'}</dt>
          <dd>{armor.category === 'Shield' ? `+${armor.base}` : `${armor.base}${armor.dex ? (armor.maxDex === null ? ' + DEX' : ` + DEX (max ${armor.maxDex})`) : ''}`}{item.magicBonus ? `, +${item.magicBonus} magic` : ''}</dd>
          {(() => { const a = srd.armor.find((x) => x.id === item.srdId); const strMin = armor.category === 'Shield' ? armor.strMin ?? 0 : strengthNeeded(item); const stealth = armor.stealthDis ?? a?.stealthDis; return (<>
            {strMin > 0 && <><dt>Strength</dt><dd>Needs {strMin}</dd></>}
            {stealth && <><dt>Stealth</dt><dd>Disadvantage</dd></>}
          </>); })()}
        </dl>
      )}

      {/* On its card the list inside already says how much of it is used. */}
      {holds && (!props.children || holds.weightless || !(holds.holds || holds.pieces)) && <dl className="facts"><dt>Space</dt><dd>{holdsText(holds)}</dd></dl>}

      {always.length ? (
        <div className="mods"><span className="small muted">While equipped{item.requiresAttunement ? ' and attuned' : ''}:</span>
          <Facts list={always.map((m) => ({ text: modText(m), about: m.about }))} /></div>
      ) : null}
      {onHit.length ? (
        <div className="mods"><span className="small muted">On a hit{item.kind === 'weapon' || item.kind === 'ammunition' || onHit.some((o) => o.hits) ? '' : ' with any weapon'}:</span>
          <Facts list={onHit.map((o) => ({ text: `${onHitText(o)}${item.kind !== 'ammunition' && onHit.some((x) => x.hits) ? hitWith(o, !!item.weapon) : ''}`, about: o.about }))} /></div>
      ) : null}
      {switched.length ? (
        <div className="mods"><span className="small muted">You can turn on:</span>
          <Facts list={switched.map((e) => ({ text: `${e.text}${e.cost ? ` for ${e.cost} charge${e.cost === 1 ? '' : 's'}` : ''}`, about: e.about }))} /></div>
      ) : null}
      {props.effects}
      {props.children}
      {gear?.desc && <p className="rule-text">{gear.desc}</p>}
      {item.description && item.description !== gear?.desc && <p className="rule-text">{item.description}</p>}

      {gear?.book && <p className="hint">From {bookLine(gear)}</p>}
    </>
  );
}
