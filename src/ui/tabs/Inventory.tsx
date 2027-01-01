import { useState } from 'react';
import { newId } from '../../lib/character';
import { everyVersion, idRules } from '../../lib/editions';
import { EdTag } from '../Editions';
import { ActButton } from '../ActIcon';
import { attunedCount, carriedWeight, carryingCapacity, fitHp, maxAttuned } from '../../lib/rules';
import { addItem, addSrdItem, canEquip, itemTitle, removeItem, syncItemAttack, toggleStudy, updateItem } from '../../lib/items';
import { takeUp } from '../../lib/hands';
import { AddItemSheet } from '../AddItem';
import { ExchangeSheet, PaySheet } from '../Money';
import { gpText, valueCp } from '../../lib/coins';
import { ItemForm } from '../ItemForm';
import { ItemCard } from '../ItemCard';
import { HoldItem, Places, PutIn } from '../Containers';
import { Check, NumInput, Section } from '../fields';
import { canCast, chargesLeft, itemSpells } from '../../lib/itemSpells';
import { ItemCasts } from '../ItemCast';
import { Floating } from '../outside';
import type { TabProps } from '../types';
import type { Character, Item } from '../../lib/types';

/** Only one suit of armor and one shield can be worn at a time. */
export function setEquipped(d: Character, index: number, v: boolean) {
  const it = d.items[index];
  const kind = it.armor && (it.armor.category === 'Shield' ? 'shield' : 'armor');
  if (v && kind) d.items.forEach((x) => { if (x.armor && (x.armor.category === 'Shield' ? 'shield' : 'armor') === kind) x.equipped = false; });
  it.equipped = v;
  // Putting something on takes it out of its container.
  if (v) delete it.inside;
  // Once the player has chosen what each hand holds (Combat), the ticks and the hands stay the same.
  const hands = v ? takeUp(d, it.id) : null;
  if (hands) { d.items = hands.items; d.hands = hands.hands; }
  d.hp = fitHp(d).hp;
}

export function InventoryTab({ c, edit, replace }: TabProps) {
  /** The item whose card is open, last; before it the containers it was opened from, where closing it leads back to. */
  const [opened, setOpened] = useState<string[]>([]);
  const openId = opened[opened.length - 1];
  const setOpenId = (id: string) => setOpened([id]);
  const closeCard = () => setOpened((o) => o.slice(0, -1));
  const [adding, setAdding] = useState(false);
  const [money, setMoney] = useState<'pay' | 'receive' | 'exchange' | null>(null);
  /** The item in the full form: a new custom item, or one being changed. */
  const [form, setForm] = useState<{ item: Item; isNew: boolean } | null>(null);
  /** The item whose spells are open under its line. */
  const [castId, setCastId] = useState<string | null>(null);
  /** The container that is being filled. */
  const [putId, setPutId] = useState<string | null>(null);
  const putBox = c.items.find((i) => i.id === putId);
  const weight = carriedWeight(c);
  const cap = carryingCapacity(c);
  const attuned = attunedCount(c);
  const slots = maxAttuned(c);
  const openIndex = c.items.findIndex((i) => i.id === openId);
  return (
    <>
      <Section title="Coins" actions={
        <span className="row money-actions">
          <button type="button" className="danger small-btn" onClick={() => setMoney('pay')}>− Pay</button>
          <button type="button" className="add small-btn" onClick={() => setMoney('receive')}>+ Get</button>
          <button type="button" className="ghost small-btn" onClick={() => setMoney('exchange')} aria-label="Exchange coins">⇄</button>
        </span>
      }>
        <div className="row wrap coins">
          {(['cp', 'sp', 'ep', 'gp', 'pp'] as const).map((k) => (
            <label key={k} className={`stat coin-tile ${k}${digits(c.coins[k])}`}><span>{k}</span><NumInput value={c.coins[k]} min={0} label={k} onChange={(v) => edit((d) => { d.coins[k] = v; })} /></label>
          ))}
        </div>
        <p className="hint">Worth <b className="gold-total">{gpText(valueCp(c.coins))}</b> in total</p>
      </Section>
      {(money === 'pay' || money === 'receive') && (
        <PaySheet purse={c.coins} start={money} onClose={() => setMoney(null)} onDone={(coins) => { edit((d) => { d.coins = coins; }); setMoney(null); }} />
      )}
      {money === 'exchange' && (
        <ExchangeSheet purse={c.coins} onClose={() => setMoney(null)} onDone={(coins) => { edit((d) => { d.coins = coins; }); setMoney(null); }} />
      )}
      <Section title="Items" actions={<ActButton act="add" label="Add an item" onClick={() => setAdding(true)} />}>
        <div className={`att-slots${attuned > slots ? ' over' : ''}`} aria-label={`Attuned to ${attuned} of ${slots} items`}>
          <span>Bound to <b>{attuned}</b> of <b>{slots}</b> relics</span>
          <span className="att-boxes" aria-hidden>{Array.from({ length: Math.max(slots, attuned) }, (_, k) => <i key={k} className={k < attuned ? 'on' : ''}>{k < attuned ? '✦' : ''}</i>)}</span>
          <span className="att-left">— {bondsLeft(slots - attuned)}</span>
        </div>
        <p className={weight > cap ? 'warn' : 'hint'}>Carrying {weight} / {cap} lb · Tap an item for its card.{c.items.some((i) => i.inside) ? ' Hold one in a container to take it out.' : ''}</p>
        {c.items.length === 0 && <p className="hint">No items yet.</p>}
        <Places c={c} onFold={(id) => edit((d) => { const x = d.items.find((i) => i.id === id)!; x.folded = !x.folded || undefined; })} onOpen={setOpenId} onPut={setPutId} onMove={replace} row={(it) => (
          <div key={it.id}>
          <div className={crowded(it) || itemSpells(c, it).length ? 'row item crowded' : 'row item'}>
            <HoldItem c={c} item={it} className="item-name grow" onTap={() => setOpenId(it.id)} onMove={replace}>
              {itemTitle(it)}{it.qty !== 1 && <span className="muted"> ×{it.qty}</span>}
            </HoldItem>
            <span className="item-tags">
            <EdTag edition={it.edition} />
            {it.charges && <span className="tag charge-tag" aria-label={`${chargesLeft(it)} of ${it.charges.max} charges left`}>{chargesLeft(it)} of {it.charges.max} <span aria-hidden>✦</span></span>}
            {it.rarity && it.rarity !== 'mundane' && <span className={`tag rarity-${it.rarity.replace(' ', '-')}`}>{it.rarity}</span>}
            {it.armor && <span className="tag">{it.armor.category === 'Shield' ? `+${it.armor.base} AC` : `AC ${it.armor.base}`}</span>}
            {it.attuned && <span className="att-mark">attuned</span>}
            </span>
            <span className="item-end">
            {itemSpells(c, it).length > 0 && <button type="button" className={canCast(c, it) ? 'cast-word' : 'cast-word spent'} aria-label={`Cast from ${it.name}`} aria-expanded={castId === it.id} onClick={() => setCastId(castId === it.id ? null : it.id)}>✦ cast</button>}
            {canEquip(it) ? <Check label="Equipped" hideLabel checked={it.equipped} onChange={(v) => edit((d) => setEquipped(d, d.items.findIndex((x) => x.id === it.id), v))} /> : <span className="equip-gap" aria-hidden />}
            </span>
          </div>
          {castId === it.id && (
            <Floating reveal className="cast-float" onClose={() => setCastId(null)} keep=".cast-word, .info-scrim">
              <ItemCasts slip c={c} item={it} replace={replace} onCast={() => setCastId(null)} />
            </Floating>
          )}
          </div>
        )} />
        <p className="hint">Tick the box of a weapon, armor or worn item to equip it.</p>
      </Section>
      {openIndex >= 0 && (
        <ItemCard
          key={openId}
          c={c}
          item={c.items[openIndex]}
          attunedFull={attuned >= slots}
          onChange={(fn) => edit((d) => { fn(d.items[openIndex]); d.attacks = syncItemAttack(d, d.items[openIndex].id).attacks; d.hp = fitHp(d).hp; })}
          onStudy={() => { const it = c.items[openIndex], g = idRules(c).gear.find((x) => x.id === it.srdId); if (g?.magic?.study) replace(toggleStudy(c, it, g.magic.study, g.desc)); }}
          onEquip={(v) => edit((d) => setEquipped(d, openIndex, v))}
          onDelete={() => { replace(fitHp(removeItem(c, c.items[openIndex].id))); closeCard(); }}
          onMove={replace}
          onOpen={(id) => setOpened((o) => [...o, id])}
          onClose={closeCard}
          onEdit={() => setForm({ item: c.items[openIndex], isNew: false })}
        />
      )}
      {putBox && <PutIn c={c} box={putBox} onClose={() => setPutId(null)} onDone={(next) => { replace(next); setPutId(null); }} />}
      {adding && (
        <AddItemSheet
          c={c}
          onPick={(srdId, pick, qty) => replace(addSrdItem(c, everyVersion(c), srdId, qty, pick))}
          onCustom={() => { setAdding(false); setForm({ item: { id: newId(), name: '', qty: 1, weight: 0, equipped: false, attuned: false, kind: 'gear', rarity: 'mundane' }, isNew: true }); }}
          onClose={() => setAdding(false)}
        />
      )}
      {form && (
        <ItemForm
          c={c}
          initial={form.item}
          isNew={form.isNew}
          onClose={() => { if (form.isNew) setAdding(true); setForm(null); }}
          onSave={(it) => {
            replace(form.isNew ? addItem(c, it) : updateItem(c, it));
            setForm(null);
            if (form.isNew) setOpenId(it.id);
          }}
        />
      )}
    </>
  );
}

/** Big sums get smaller figures so every digit shows. */
const digits = (n: number) => (n > 999999 ? ' d7' : n > 9999 ? ' d5' : '');

/** Three or more marks go on a line under the name, so the name isn't squeezed into a narrow column. */
const crowded = (it: Item) => [it.edition, it.charges, it.rarity && it.rarity !== 'mundane', it.armor, it.attuned].filter(Boolean).length > 2;

/** "one bond left" and so on, for the attunement line. */
function bondsLeft(n: number): string {
  if (n < 0) return 'too many bonds!';
  return `${['no', 'one', 'two', 'three'][n] ?? n} bond${n === 1 ? '' : 's'} left`;
}
