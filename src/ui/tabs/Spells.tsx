import { useState } from 'react';
import { newId } from '../../lib/character';
import { addSpell, shortTime, srdSpell } from '../../lib/spells';
import { knownLand, landOptions, setLand } from '../../lib/levelup';
import { everyVersion, otherVersion, switchVersion } from '../../lib/editions';
import { EdTag } from '../Editions';
import { ActButton } from '../ActIcon';
import { AddSpellSheet } from '../spells/AddSpell';
import { SpellCard, SpellFacts } from '../spells/SpellCard';
import { asSpell, castingItems, chargesLeft, costWords, itemBlocked } from '../../lib/itemSpells';
import { InfoPop } from '../create/parts';
import { ItemCasts } from '../ItemCast';
import { SpellForm } from '../spells/SpellForm';
import { endRage } from '../../lib/rage';
import { spellBlocked } from '../../lib/turn';
import { CastBlock, SorcerySection } from '../spells/Sorcery';
import { Floating } from '../outside';
import { INNATE_ADVANTAGE, innateOn, madeSlots, seekCost } from '../../lib/metamagic';
import { RollButton, useDice } from '../dice/Dice';
import { creaturesEnd, endConcentration, letGo } from '../../lib/concentration';
import { SwitchAsk } from '../ConcEnd';
import { ABILITIES, signed, spellAttack, spellSaveDC } from '../../lib/rules';
import type { Ability, Spell } from '../../lib/types';
import { Check, NumInput, Pips, Section } from '../fields';
import type { TabProps } from '../types';

const LEVEL_NAME = ['Cantrips', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];

/** Spells your magic items cast, above your own (Omer's pick, project files charges/with-it.png). */
function FromItems({ c, replace }: Pick<TabProps, 'c' | 'replace'>) {
  const [castId, setCastId] = useState<string | null>(null);
  const [opened, setOpened] = useState<string[]>([]);
  const [reading, setReading] = useState<Spell | null>(null);
  const list = castingItems(c);
  if (!list.length) return null;
  return (
    <div className="from-items">
      <h4>From items</h4>
      {list.map(({ item, spells }) => {
        // A Staff of the Magi has nineteen: long lists stay closed until asked for.
        const long = spells.length > 6, open = !long || opened.includes(item.id);
        return (
          <div key={item.id} className="spell-group">
            <p className="spell-src">{item.name}{item.charges && spells.some((x) => x.cost) ? ` · ${chargesLeft(item)} of ${item.charges.max} ${item.charges.max === 1 ? 'charge' : 'charges'}` : ''}</p>
            {open && spells.map((x) => {
              const key = `${item.id}:${x.spell.id}`, s = asSpell(item, x);
              return (
                <div key={key}>
                  <div className="row spell">
                    <button type="button" className="item-name grow" onClick={() => setReading(s)}>{s.name}<small className="muted"> · {costWords(item, x)}</small></button>
                    {s.concentration && <span className="tag mark" title="Concentration">C</span>}
                    <button type="button" className={x.cost > chargesLeft(item) || itemBlocked(c, item, x) ? 'cast-word spent' : 'cast-word'} aria-label={`Cast ${s.name} from ${item.name}`} aria-expanded={castId === key} onClick={() => setCastId(castId === key ? null : key)}>✦ cast</button>
                  </div>
                  {castId === key && (
                    <Floating reveal className="cast-float" onClose={() => setCastId(null)} keep=".cast-word, .info-scrim">
                      <ItemCasts slip c={c} item={item} only={x.spell.id} replace={replace} onCast={() => setCastId(null)} />
                    </Floating>
                  )}
                </div>
              );
            })}
            {long && <button type="button" className="link" aria-expanded={open} onClick={() => setOpened(open ? opened.filter((i) => i !== item.id) : [...opened, item.id])}>{open ? 'Hide its spells' : `Show its ${spells.length} spells`}</button>}
          </div>
        );
      })}
      {reading && <InfoPop title={reading.name} onClose={() => setReading(null)}><SpellFacts c={c} spell={reading} /></InfoPop>}
    </div>
  );
}

export function SpellsTab({ c, edit, replace }: TabProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<{ spell: Spell; isNew: boolean } | null>(null);
  const open = c.spells.find((s) => s.id === openId);
  /** A concentration spell waiting for "switch?" confirmation. */
  const [castId, setCastId] = useState<string | null>(null);
  const [switchTo, setSwitchTo] = useState<string | null>(null);
  const conc = c.spellcasting.concentration;
  const concentrate = (name: string) => {
    if (c.rage) return;
    if (conc && conc !== name) { setSwitchTo(name); return; }
    edit((d) => { d.spellcasting.concentration = name; });
  };
  const { roll } = useDice();
  // Innate Sorcery helps sorcerer spells only, so the page's own numbers change just for a sorcerer without other classes.
  const innate = innateOn(c) && c.classes.length === 1;
  const baseDc = spellSaveDC(c);
  const dc = baseDc === null ? null : baseDc + (innate ? 1 : 0);
  const atk = spellAttack(c);
  const sc = c.spellcasting;
  const locked = !!c.locked;
  const hasSlots = sc.slots.some((x) => x.max > 0) || sc.pact.max > 0 || (sc.made ?? []).some((n) => n > 0);
  // Seeking Spell (2024) offers a d20 reroll on spell attacks while you have a point.
  const seeking = seekCost(c) !== null;
  const hasCasting = !!sc.ability || hasSlots;
  const lands = landOptions(c);
  const levels = [...new Set(c.spells.map((s) => s.level))].sort((a, b) => a - b);
  // Spells cast with another ability (2024 lineage spells): each gets its own block (Omer chose B, ui-redesign/fantasy/spell-ability/).
  const otherAbilities = [...new Set(c.spells.map((s) => s.ability).filter((a): a is Ability => !!a && a !== sc.ability))];
  const abName = (a: Ability) => ABILITIES.find((x) => x.id === a)?.name ?? a;
  const classLabel = c.classes.map((k) => k.name).filter(Boolean).join(' / ') || 'Class';
  // Where each spell comes from; older characters have no source saved, so guess from the ability.
  const castAbility = (s: Spell) => s.ability ?? (sc.ability || null);
  const sourceOf = (s: Spell) => s.source ?? (s.ability && s.ability !== sc.ability ? (c.species || 'Species') : (c.locked ? classLabel : 'Spells'));
  const otherLabel = (a: Ability) => `${[...new Set(c.spells.filter((s) => s.ability === a).map(sourceOf))].join(' / ')} spells`;
  const groupKey = (s: Spell) => `${sourceOf(s)}|${castAbility(s) ?? ''}`;
  const groupLabel = (s: Spell) => { const a = castAbility(s); return a ? `${sourceOf(s)} · ${abName(a)}` : sourceOf(s); };
  // Spells sit under their source only when there is more than one (Omer chose B, ui-redesign/fantasy/spell-ability/source/).
  const bySource = new Set(c.spells.map(groupKey)).size > 1;
  return (
    <>
      {conc && (
        <div className="conc-banner conc-now" role="status">
          <span className="conc-dot" aria-hidden>◉</span>
          <div className="grow"><span className="muted small">Concentrating on</span><b>{conc}</b></div>
          <button type="button" className="danger" onClick={() => edit((d) => endConcentration(d, 'stop'))}>Stop</button>
        </div>
      )}
      {switchTo && conc && (
        <SwitchAsk from={conc} to={switchTo} text={creaturesEnd(c, conc, true, 'Your')} onNo={() => setSwitchTo(null)}
          onYes={() => { const next = letGo(c, conc, true); replace({ ...next, spellcasting: { ...next.spellcasting, concentration: switchTo } }); setSwitchTo(null); }} />
      )}
      {c.rage && c.spells.length > 0 && (
        <div className="conc-banner" role="status">
          <div className="grow">You can’t cast or concentrate while raging.</div>
          <button type="button" className="ghost" onClick={() => replace(endRage(c))}>End rage</button>
        </div>
      )}
      {sc.metaNote && (
        <div className="conc-banner meta-note" role="status">
          <span className="conc-dot" aria-hidden>✦</span>
          <div className="grow"><span className="muted small">{sc.metaNote.spell}</span>{sc.metaNote.lines.map((l) => <span key={l}>{l}</span>)}</div>
          <button type="button" className="ghost" onClick={() => edit((d) => { d.spellcasting.metaNote = null; })}>Clear</button>
        </div>
      )}
      {locked && !hasCasting && (
        <Section title="Spellcasting">
          <p className="hint">{c.name || 'This character'} has no spellcasting from class or feats. Spells from items or other sources can still be added below.</p>
        </Section>
      )}
      {(!locked || hasCasting) && (
      <Section title="Spellcasting">
        {otherAbilities.length > 0 && <p className="cast-src">{classLabel} spells</p>}
        <div className="row wrap">
          {locked ? (
            <div className="field"><span>Ability</span><b className="locked-val">{ABILITIES.find((a) => a.id === sc.ability)?.name ?? '–'}</b></div>
          ) : (
            <label className="field"><span>Ability</span>
              <select value={sc.ability} onChange={(e) => edit((d) => { d.spellcasting.ability = e.target.value as Ability | ''; })}>
                <option value="">None</option>
                {ABILITIES.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
          )}
          <div className="stat"><span>Save DC</span><b>{dc ?? '–'}</b></div>
          {atk === null
            ? <div className="stat"><span>Attack</span><b>–</b></div>
            : <RollButton className="stat" label="Roll spell attack" onTap={() => roll({ kind: 'attack', spell: true, label: 'Spell attack', bonus: atk, seeking, advantage: innate ? INNATE_ADVANTAGE : undefined })}><span>Attack</span><b>{signed(atk)}</b></RollButton>}
        </div>
        {otherAbilities.map((a) => {
          const atk2 = spellAttack(c, a) ?? 0;
          return (
            <div key={a}>
              <p className="cast-src">{otherLabel(a)}</p>
              <div className="row wrap">
                <div className="field"><span>Ability</span><b className="locked-val">{abName(a)}</b></div>
                <div className="stat"><span>Save DC</span><b>{spellSaveDC(c, a)}</b></div>
                <RollButton className="stat" label={`Roll spell attack with ${abName(a)}`} onTap={() => roll({ kind: 'attack', spell: true, label: `Spell attack (${abName(a)})`, bonus: atk2 })}><span>Attack</span><b>{signed(atk2)}</b></RollButton>
              </div>
            </div>
          );
        })}
      </Section>
      )}

      {(!locked || hasSlots) && (
      <Section title="Spell slots">
        <p className="hint">{locked ? 'Set by your class and level. Tap a pip to mark a slot used.' : 'Set how many slots you have; tap a pip to mark it used.'}</p>
        <ul className="plain slots">
          {sc.slots.map((s, i) => (locked && s.max + madeSlots(c, i + 1) === 0) ? null : (
            <li key={i} className="row">
              <span className="lvl">{LEVEL_NAME[i + 1]}</span>
              {locked
                ? <b className="slot-max" aria-label={`${LEVEL_NAME[i + 1]} level slots`}>{s.max}</b>
                : <NumInput value={s.max} min={0} max={9} width={36} label={`${LEVEL_NAME[i + 1]} level slots`} onChange={(v) => edit((d) => { d.spellcasting.slots[i] = { max: v, used: Math.min(d.spellcasting.slots[i].used, v) }; })} />}
              <Pips count={s.max + madeSlots(c, i + 1)} made={madeSlots(c, i + 1)} filled={s.used} label={`${LEVEL_NAME[i + 1]} slot`} onChange={(v) => edit((d) => { d.spellcasting.slots[i].used = v; })} />
              {madeSlots(c, i + 1) > 0 && <small className="muted made-note">+{madeSlots(c, i + 1)} made</small>}
            </li>
          ))}
          {(!locked || sc.pact.max > 0) && (
          <li className="row">
            <span className="lvl">Pact</span>
            {locked ? (
              <><b className="slot-max" aria-label="Pact slots">{sc.pact.max}</b><small>level</small><b className="slot-max" aria-label="Pact slot level">{sc.pact.level}</b></>
            ) : (
              <>
                <NumInput value={sc.pact.max} min={0} max={4} width={36} label="Pact slots" onChange={(v) => edit((d) => { d.spellcasting.pact.max = v; d.spellcasting.pact.used = Math.min(d.spellcasting.pact.used, v); })} />
                <small>level</small>
                <NumInput value={sc.pact.level} min={1} max={5} width={36} label="Pact slot level" onChange={(v) => edit((d) => { d.spellcasting.pact.level = v; })} />
              </>
            )}
            <Pips count={sc.pact.max} filled={sc.pact.used} label="Pact slot" onChange={(v) => edit((d) => { d.spellcasting.pact.used = v; })} />
          </li>
          )}
        </ul>
        {(!locked || sc.pact.max > 0) && <p className="hint">Pact slots (Warlock) come back on a short rest.</p>}
      </Section>
      )}

      <SorcerySection c={c} replace={replace} />

      {lands && (
        <Section title="Circle land">
          <div className="row wrap chips" role="group" aria-label="Circle land">
            {lands.map((l) => <button key={l} type="button" className={l === knownLand(c) ? 'chip on' : 'chip'} aria-pressed={l === knownLand(c)} onClick={() => replace(setLand(c, l))}>{l}</button>)}
          </div>
          <p className="hint">Choose a land after each long rest. Its circle spells are always prepared.</p>
        </Section>
      )}

      <Section title="Spells" actions={<ActButton act="add" label="Add a spell" onClick={() => setAdding(true)} />}>
        <FromItems c={c} replace={replace} />
        {c.spells.length === 0 && <p className="hint">No spells yet.</p>}
        {levels.map((lvl) => (
          <div key={lvl}>
            <h4>{lvl === 0 ? 'Cantrips' : `${LEVEL_NAME[lvl]} level`}</h4>
            {(() => {
              const rows = c.spells.map((s, i) => ({ s, i })).filter(({ s }) => s.level === lvl);
              const keys = [...new Set(rows.map(({ s }) => groupKey(s)))];
              return keys.map((k) => (
                <div key={k} className="spell-group">
                  {bySource && <p className="spell-src">{groupLabel(rows.find(({ s }) => groupKey(s) === k)!.s)}</p>}
                  {rows.filter(({ s }) => groupKey(s) === k).map(({ s, i }) => (
              <div key={s.id}>
              <div className="row spell">
                {lvl > 0 && <Check label="Prepared" hideLabel checked={s.prepared} onChange={(v) => edit((d) => { d.spells[i].prepared = v; })} />}
                <button type="button" className="item-name grow" onClick={() => setOpenId(s.id)}>
                  {s.name}{s.castingTime && <small className="muted"> · {shortTime(s.castingTime)}</small>}
                </button>
                <EdTag edition={s.edition} />
                {s.concentration && (
                  <button type="button" className={conc === s.name ? 'tag mark conc-tag on' : 'tag mark conc-tag'} aria-pressed={conc === s.name} disabled={!!c.rage}
                    title={conc === s.name ? 'Concentrating' : 'Concentrate on this spell'} onClick={() => concentrate(s.name)}>C</button>
                )}
                {s.ritual && <span className="tag mark" title="Ritual">R</span>}
                <button type="button" className={spellBlocked(c, s) && !s.ritual ? 'cast-word spent' : 'cast-word'} aria-expanded={castId === s.id} onClick={() => setCastId(castId === s.id ? null : s.id)}>✦ cast</button>
              </div>
              {castId === s.id && (
                <Floating reveal className="cast-float" onClose={() => setCastId(null)} keep=".cast-word, .conc-scrim">
                  <CastBlock compact c={c} spell={s} replace={replace} onCast={() => setCastId(null)} />
                </Floating>
              )}
              </div>
                  ))}
                </div>
              ));
            })()}
          </div>
        ))}
        <p className="hint">Tap a spell for its card. The checkbox marks it prepared. Tap C to concentrate on a spell, or ✦ cast to cast it. R marks a ritual.</p>
      </Section>
      {open && (
        <SpellCard
          c={c}
          spell={open}
          replace={replace}
          onChange={(fn) => edit((d) => { const x = d.spells.find((y) => y.id === open.id); if (x) fn(x); })}
          onConcentrate={() => { if (conc === open.name) edit((d) => endConcentration(d, 'stop')); else { concentrate(open.name); if (conc) setOpenId(null); } }}
          onEdit={() => setForm({ spell: open, isNew: false })}
          onDelete={() => { edit((d) => { d.spells = d.spells.filter((y) => y.id !== open.id); }); setOpenId(null); }}
          onClose={() => setOpenId(null)}
        />
      )}
      {adding && (
        <AddSpellSheet
          c={c}
          onPick={(srdId) => {
            const sp = everyVersion(c).spells.find((x) => x.id === srdId), old = sp && otherVersion(c, sp);
            if (sp) replace(old ? switchVersion(c, old.id, sp) : addSpell(c, { ...srdSpell(sp), source: 'Added' }));
          }}
          onCustom={() => { setAdding(false); setForm({ spell: { id: newId(), name: '', level: 0, concentration: false, ritual: false, prepared: true, components: 'V, S' }, isNew: true }); }}
          onClose={() => setAdding(false)}
        />
      )}
      {form && (
        <SpellForm
          c={c}
          initial={{ ...form.spell, source: form.spell.source ?? (form.isNew ? 'Added' : undefined) }}
          isNew={form.isNew}
          onClose={() => { if (form.isNew) setAdding(true); setForm(null); }}
          onSave={(sp) => {
            if (form.isNew) replace(addSpell(c, sp));
            else edit((d) => { d.spells = d.spells.map((y) => (y.id === sp.id ? sp : y)); });
            setForm(null);
            setOpenId(sp.id);
          }}
        />
      )}
    </>
  );
}
