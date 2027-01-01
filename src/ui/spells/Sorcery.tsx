import { passTurn } from '../../lib/passTurn';
import { endRage } from '../../lib/rage';
import { actionSurge, spellBlocked, spellCost, surgeReady } from '../../lib/turn';
import { useState } from 'react';
import {
  addPoints, castDC, effectLevel, endInnate, freeOption, hasFont, hasInnate, INNATE_ADVANTAGE, innateCost, innateHelps, innateOn, metaLines, metaTarget, missingPoints, startInnate, transmutedType, transmuteTypes, castSlots, castSpell, costText, empowerDice, knownMetamagic, metaComboOk, metaCost, metaFits, metaLimit, metaTotal, pointsToSlot,
  seekCost, setPoints, slotGain, slotOptions, slotsLeft, sorceryPoints, spellDamage, spellDamageType, STACKS, charLevel, slotToPoints, spellSave, isSpellAttack, spellBeams,
} from '../../lib/metamagic';
import { recallDie, recallLine } from '../../lib/featEffects';
import { signed, spellAttack } from '../../lib/rules';
import { castEnds, letGo } from '../../lib/concentration';
import { SwitchAsk } from '../ConcEnd';
import { summonFor } from '../../lib/summons';
import { useSummoning } from '../summoning';
import type { Character, Spell } from '../../lib/types';
import { useDice } from '../dice/Dice';
import { Section } from '../fields';
import { Sheet } from '../Money';
import type { Replace } from '../types';

const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];

/** Spells page: sorcery points as crystals under the slots, Font of Magic swaps and the known Metamagic options (Omer chose A, project files metamagic/). */
export function SorcerySection({ c, replace }: { c: Character; replace: Replace }) {
  const pts = sorceryPoints(c);
  const known = knownMetamagic(c);
  const [swap, setSwap] = useState(false);
  const [openRule, setOpenRule] = useState<string | null>(null);
  const missing = missingPoints(c);
  const add = missing > 0 && <div className="row"><button type="button" className="add" onClick={() => replace(addPoints(c))}>{pts ? `Raise sorcery points to ${missing}` : `Add ${missing} sorcery points`}</button></div>;
  if (!pts) return missing || hasInnate(c) ? <Section title="Sorcery">{add}<InnateRow c={c} replace={replace} /></Section> : null;
  return (
    <Section title="Sorcery points" actions={<span className="muted small sp-count">{pts.left} of {pts.max}</span>}>
      <div className="row wrap sp-row">
        <Crystals left={pts.left} max={pts.max} onChange={(left) => replace(setPoints(c, left))} />
      </div>
      {add}
      <InnateRow c={c} replace={replace} />
      <div className="row sp-foot">{hasFont(c) && <button type="button" className="ghost accent" onClick={() => setSwap(true)}>⇄ Font of Magic</button>}<span className="muted small">All back on a long rest.</span></div>
      {known.length > 0 && (
        <>
          <h4 className="meta-h">Metamagic</h4>
          <ul className="plain meta-list">
            {known.map((o) => (
              <li key={o.name}>
                <button type="button" className="meta-row" aria-expanded={openRule === o.name} onClick={() => setOpenRule(openRule === o.name ? null : o.name)}>
                  <span className="grow">{o.name}</span><span className="meta-cost">{costText(o)}</span>
                </button>
                {openRule === o.name && <p className="rule-text">{o.desc}</p>}
              </li>
            ))}
          </ul>
          <p className="hint">Tap a name for its rule. Use them from a spell’s card when you cast it.</p>
        </>
      )}
      {swap && <FontSheet c={c} replace={replace} onClose={() => setSwap(false)} />}
    </Section>
  );
}

/** One crystal per sorcery point, filled while you still have it (Omer picked C, project files sorcery-points/gems/). A tap spends down to it or gives it back. */
function Crystals({ left, max, onChange }: { left: number; max: number; onChange: (left: number) => void }) {
  return (
    <span className="crystals" role="group" aria-label="Sorcery points">
      {Array.from({ length: max }, (_, i) => (
        <button key={i} type="button" className={i < left ? 'crystal on' : 'crystal'} aria-label={`Sorcery point ${i + 1}, ${i < left ? 'left' : 'spent'}`} onClick={() => onChange(i < left ? i : i + 1)}>
          <svg viewBox="0 0 24 24" aria-hidden><path className="stone" d="M12 1.500L17 7V17L12 22.500 7 17V7z" /><path className="facet" d="M7 7L12 9.500 17 7M12 9.500V22.500" /></svg>
        </button>
      ))}
    </span>
  );
}

/** 2024 Innate Sorcery: start it (a use, or 2 points with Sorcery Incarnate) and end it. */
function InnateRow({ c, replace }: { c: Character; replace: Replace }) {
  if (!hasInnate(c)) return null;
  const cost = innateCost(c);
  const f = c.features.find((x) => /^Innate Sorcery\b/.test(x.name))!;
  if (innateOn(c)) return (
    <div className="row innate">
      <span className="grow"><b>Innate Sorcery is active</b><small className="muted"> · sorcerer spells: save DC +1, advantage on attacks{freeOption(c) ? ', one Metamagic option free this turn' : ''}</small></span>
      <button type="button" className="ghost" onClick={() => replace(endInnate(c))}>End</button>
    </div>
  );
  return (
    <div className="row innate">
      <span className="grow">Innate Sorcery{f.usesMax > 0 && <small className="muted"> · {f.usesMax - f.usesUsed} of {f.usesMax} left</small>}</span>
      <button type="button" className="ghost accent" disabled={!cost} onClick={() => replace(startInnate(c))}>Start{cost === 'points' ? ' · 2 pts' : ''}</button>
    </div>
  );
}

/** Font of Magic: spend a slot for points, or points for a slot. */
function FontSheet({ c, replace, onClose }: { c: Character; replace: Replace; onClose: () => void }) {
  const [mode, setMode] = useState<'make' | 'spend'>('make');
  const pts = sorceryPoints(c)!;
  const opts = slotOptions(c);
  const [level, setLevel] = useState<number>(() => opts.filter((o) => o.ok).pop()?.level ?? 1);
  const pick = opts.find((o) => o.level === level);
  const sc = c.spellcasting;
  const haveSlots = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((l) => slotsLeft(c, l) > 0);
  const pact = sc.pact.max > sc.pact.used;
  return (
    <Sheet title="Font of Magic" label="Font of Magic" onClose={onClose}>
      <p className="muted small">{pts.left} of {pts.max} sorcery points</p>
      <div className="seg" role="radiogroup" aria-label="Direction">
        <button type="button" role="radio" aria-checked={mode === 'spend'} className={mode === 'spend' ? 'on' : ''} onClick={() => setMode('spend')}>Slot → points</button>
        <button type="button" role="radio" aria-checked={mode === 'make'} className={mode === 'make' ? 'on' : ''} onClick={() => setMode('make')}>Points → slot</button>
      </div>
      {mode === 'make' ? (
        <>
          <p>Make a slot of level</p>
          <div className="row wrap chips">
            {opts.map((o) => (
              <button key={o.level} type="button" className={level === o.level ? 'chip on' : 'chip'} disabled={!o.ok} aria-pressed={level === o.level} onClick={() => setLevel(o.level)}>
                {ORD[o.level]} · {o.cost}
              </button>
            ))}
          </div>
          <p className="hint">{pick?.ok ? `Costs ${pick.cost} points, leaves ${pts.left - pick.cost}. The slot vanishes on a long rest.` : `Can’t make a ${ORD[level]}-level slot: ${pick?.why ?? 'not enough points'}.`}</p>
          <div className="row"><span className="grow" /><button type="button" className="primary" disabled={!pick?.ok} onClick={() => { replace(pointsToSlot(c, level)); onClose(); }}>Make a {ORD[level]}-level slot</button></div>
        </>
      ) : (
        <>
          <p>Spend a slot, gain points equal to its level{pts.left >= pts.max ? '. You’re already at your max.' : ` (up to your max of ${pts.max}).`}</p>
          {haveSlots.length === 0 && !pact && <p className="hint">No spell slots left to spend.</p>}
          <div className="row wrap chips">
            {haveSlots.map((l) => (
              <button key={l} type="button" className="chip" disabled={slotGain(c, l) === 0} onClick={() => { replace(slotToPoints(c, l)); onClose(); }}>{ORD[l]} → +{slotGain(c, l)}</button>
            ))}
            {pact && <button type="button" className="chip" disabled={slotGain(c, sc.pact.level) === 0} onClick={() => { replace(slotToPoints(c, 'pact')); onClose(); }}>Pact {ORD[sc.pact.level]} → +{slotGain(c, sc.pact.level)}</button>}
          </div>
        </>
      )}
    </Sheet>
  );
}

/** How many casts a slot choice has left ("2 left"), for the chips. */
export function slotCount(c: Character, key: string): string {
  if (key === 'ritual' || key === 'arcanum' || key === 'free') return '';
  const n = key === 'pact' ? c.spellcasting.pact.max - c.spellcasting.pact.used : slotsLeft(c, Number(key));
  return String(n);
}

/**
 * Cast a spell (Omer chose A + B from project files cast/): pick the slot (or ritual), sorcerers also tick Metamagic,
 * Cast spends both, starts concentration and rolls the spell attack or damage. `compact` is the slip under a spell row.
 */
export function CastBlock({ c, spell: s, replace, onCast, compact }: { c: Character; spell: Spell; replace: Replace; onCast: () => void; compact?: boolean }) {
  const pts = sorceryPoints(c);
  // Seeking Spell is used on the attack roll itself (the roll card offers it), not when casting.
  const known = pts ? knownMetamagic(c).filter((o) => o.name !== 'Seeking Spell') : [];
  const seeking = !!pts && known.length < knownMetamagic(c).length;
  const meta = !!pts && known.length > 0;
  const { roll } = useDice();
  // A spell that brings creatures opens the summoning page; the slot is spent there, once they are summoned.
  const summoning = useSummoning();
  const brings = !!summoning && !!summonFor(c, s);
  const slots = castSlots(c, s);
  const [slotKey, setSlotKey] = useState<string>(() => slots[0]?.key ?? '');
  const [picked, setPicked] = useState<string[]>([]);
  const [targets, setTargets] = useState<Record<string, string>>({});
  const [toType, setToType] = useState('');
  const innate = innateHelps(c, s);
  const slot = slots.find((x) => x.key === slotKey) ?? slots[0];
  const level = s.level === 0 ? 0 : slot?.level ?? s.level;
  const limit = metaLimit(c, innateOn(c));
  const effect = effectLevel(c, level, picked);
  const cost = meta ? metaTotal(c, s, level, picked) : 0;
  const canPay = !pts || cost <= pts.left;
  const needSlot = s.level > 0 && !slot;
  const dmg = brings ? '' : spellDamage(s, effect, charLevel(c));
  const transmuted = picked.includes('Transmuted Spell');
  const types = transmuteTypes(s).to;
  const dmgType = transmuted ? transmutedType(s, toType) : spellDamageType(s);
  const needType = transmuted && !toType;
  const lines = metaLines(c, s, level, picked, targets, transmuted ? toType : '');
  const save = brings ? '' : spellSave(s);
  const attack = !brings && isSpellAttack(s);
  const beams = spellBeams(s, charLevel(c));
  const spent = spellBlocked(c, s, picked, s.level > 0 ? slot?.key ?? null : null);
  const surge = spent && c.edition === '2014' && spellCost(s, picked) === 'action' ? surgeReady(c) : null;
  const spentLine = spent && (
    <div className="row wrap spent-line">
      <span className="grow">{spent}</span>
      {surge && <button type="button" className="ghost" onClick={() => replace(actionSurge(c))}>Action Surge</button>}
      {c.rage ? <button type="button" className="ghost" onClick={() => replace(endRage(c))}>End rage</button> : <button type="button" className="ghost" onClick={() => replace(passTurn({ ...c }))}>New turn</button>}
    </div>
  );
  const toggle = (name: string) => {
    const next = picked.includes(name) ? picked.filter((n) => n !== name) : [...picked, name];
    // Picking a second normal option replaces the first when only one is allowed.
    if (!metaComboOk(next, limit)) { const normal = picked.filter((n) => !STACKS.includes(n)); setPicked([...next.filter((n) => n !== normal[0])]); return; }
    setPicked(next);
  };
  /** Another concentration spell would end: asked before anything is spent (a summoning asks on its own page). */
  const [asking, setAsking] = useState(false);
  const ends = brings ? null : castEnds(c, s);
  const cast = (sure = false) => {
    if (brings) { onCast(); summoning({ spell: s, key: slot.key, level, label: slot.label, metas: picked, lines }); return; }
    if (ends && !sure) { setAsking(true); return; }
    const key = s.level > 0 ? slot.key : null;
    const die = recallDie(c, key, level);
    const said = die === null ? lines : [...lines, recallLine(die, level)];
    const next = castSpell(ends ? letGo(c, ends.spell, true) : c, s, key, picked, said, die);
    if (!next) return;
    replace(next);
    const tag = picked.length ? ` (${picked.map((n) => n.replace(/ Spell$/, '')).join(', ')})` : '';
    const empower = picked.includes('Empowered Spell') ? empowerDice(c) : undefined;
    // Attack spells roll to hit first (with Seeking ready), then damage.
    if (attack) {
      roll({ kind: 'attack', spell: true, label: `${s.name}${tag}${beams > 1 ? ` · ${beams} beams` : ''}`, bonus: spellAttack(c, s.ability) ?? 0, damage: dmg || undefined, damageType: dmgType, empower, seeking: seeking && seekCost(next) !== null, notes: said, advantage: innate ? INNATE_ADVANTAGE : undefined });
    } else if (dmg) roll({ kind: 'damage', spell: true, label: `${s.name}${tag}`, damage: dmg, damageType: dmgType, empower, notes: said });
    onCast();
  };
  const facts = [
    save ? `${compact ? save.slice(0, 3).toUpperCase() : save} ${castDC(c, s) === null ? 'save (pick an ability under Cast with for the DC)' : `save DC ${castDC(c, s)}${innate ? ' (Innate Sorcery)' : ''}`}` : '',
    attack ? `${signed(spellAttack(c, s.ability) ?? 0)} to hit${innate ? ' with advantage' : ''}` : '',
    dmg ? `${dmg}${dmgType ? ` ${dmgType}` : ''}${beams > 1 ? ' each' : ''}` : '',
    beams > 1 ? `${beams} beams: Roll again for each` : '',
  ].filter(Boolean).join(' · ');
  const unfit = known.map((o) => ({ o, why: metaFits(o, s, c.edition) }));
  const button = (
    <>
      {asking && ends && <SwitchAsk from={ends.spell} to={s.name} text={ends.text} yes="Cast" no="Don’t cast" onYes={() => cast(true)} onNo={() => setAsking(false)} />}
      <button type="button" className="primary" disabled={!canPay || needSlot || needType || !!spent} onClick={() => cast()}>
        Cast{s.level > 0 && slot ? ` · ${slot.label}` : ''}{cost ? ` + ${cost} pt${cost > 1 ? 's' : ''}` : ''}
      </button>
    </>
  );
  // Who a picked option acts on (typing a name is optional), and the new type for Transmuted Spell.
  const extras = (
    <>
      {transmuted && (
        <div className="row wrap chips" role="group" aria-label="New damage type">
          <span className="muted">Becomes</span>
          {types.map((t) => <button key={t} type="button" className={toType === t ? 'chip on' : 'chip'} aria-pressed={toType === t} onClick={() => setToType(t)}>{t}</button>)}
        </div>
      )}
      {picked.filter((n) => metaTarget(c, n)).map((n) => (
        <label key={n} className="field"><span>{n.replace(/ Spell$/, '')}: {metaTarget(c, n)}</span>
          <input className="text" value={targets[n] ?? ''} placeholder="Name (optional)" onChange={(e) => setTargets({ ...targets, [n]: e.target.value })} />
        </label>
      ))}
      {freeOption(c) && picked.length > 0 && <p className="hint">Arcane Apotheosis: {picked.length > 1 ? 'the dearest option is' : 'this option is'} free this turn.</p>}
    </>
  );
  const slotRow = s.level > 0 && (
    <div className="row wrap chips">
      <span className="muted">Slot</span>
      {slots.length === 0 && <span className="muted small">none left</span>}
      {slots.map((x) => {
        const n = slotCount(c, x.key);
        return <button key={x.key} type="button" className={slot?.key === x.key ? 'chip on' : 'chip'} aria-pressed={slot?.key === x.key} onClick={() => setSlotKey(x.key)}>{x.label}{n && ` · ${n}${compact ? '' : ' left'}`}</button>;
      })}
    </div>
  );
  if (compact) {
    const off = unfit.filter((u) => u.why);
    return (
      <div className="cast-block cast-slip">
        <p className="cast-slip-h"><b>{s.name}</b>{meta && <small className="muted"> · {pts!.left} point{pts!.left === 1 ? '' : 's'}</small>}</p>
        {slotRow}
        {meta && (
          <div className="row wrap chips">
            <span className="muted">✦</span>
            {unfit.map(({ o, why }) => (
              <button key={o.name} type="button" disabled={!!why} className={why ? 'chip meta-off' : picked.includes(o.name) ? 'chip on' : 'chip'} aria-pressed={picked.includes(o.name)} onClick={() => toggle(o.name)}>
                {o.name.replace(/ Spell$/, '')}{!why && ` ${metaCost(o, c.edition === '2014' ? level : s.level)}`}
              </button>
            ))}
          </div>
        )}
        {meta && extras}
        {(facts || off.length > 0) && <p className="hint">{[facts, ...off.map((u) => `${u.o.name.replace(/ Spell$/, '')}: ${u.why}`)].filter(Boolean).join(' · ')}</p>}
        {!canPay && <p className="hint">Needs {cost} points, you have {pts!.left}.</p>}
        {spentLine}
        <div className="row"><span className="grow" />{button}</div>
      </div>
    );
  }
  return (
    <div className="cast-block">
      <h4 className="meta-h">Cast</h4>
      {facts && <p className="hint">{facts}{s.level > 0 && /slot level above/i.test(s.higher ?? '') ? ' (more with a higher slot)' : ''}</p>}
      {meta && (
        <>
          <h4 className="meta-h">✦ Metamagic <small className="muted">· {pts!.left} point{pts!.left === 1 ? '' : 's'}</small></h4>
          <ul className="plain meta-list">
            {unfit.map(({ o, why }) => {
              const on = picked.includes(o.name);
              return (
                <li key={o.name}>
                  <label className={why ? 'meta-tick off' : 'meta-tick'}>
                    <input type="checkbox" checked={on} disabled={!!why} onChange={() => toggle(o.name)} />
                    <span className="grow">{o.name}{why && <small className="muted"> ({why})</small>}</span>
                    <span className="meta-cost">{why ? '—' : metaCost(o, c.edition === '2014' ? level : s.level)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <p className="hint">{limit > 1 ? 'Up to two options on this spell (Sorcery Incarnate); ' : 'One option per spell; '}Empowered can join another.{seeking ? ' Seeking Spell is offered on the spell attack roll.' : ''}</p>
          {extras}
        </>
      )}
      {slotRow}
      {spentLine}
      <div className="row">
        <span className="grow muted small">{!canPay ? `Needs ${cost} points, you have ${pts!.left}.` : dmg ? `Rolls ${dmg}${picked.includes('Empowered Spell') ? `, reroll up to ${empowerDice(c)} dice` : ''}` : attack ? 'Rolls the spell attack' : brings ? 'Next, choose what appears' : s.level > 0 && slot && slot.key !== 'ritual' ? (slot.key !== 'free' ? 'Spends the slot' : slot.label === 'At will' ? 'Costs no slot' : 'Spends the free casting') : ''}</span>
        {button}
      </div>
    </div>
  );
}
