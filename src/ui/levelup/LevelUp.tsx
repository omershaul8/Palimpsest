import { Icon } from '../icons';
import { Fragment, useMemo, useRef, useState } from 'react';
import {
  applyLevelUp, averageHp, chosenClass, classOptions, cleanLevelDraft, epicBoonDue, expertiseCount, expertiseOptions, featOptions, featTaken,
  hpGain, invocationCount, invocationSwapOptions, lessonsPicked, lessonsSheet, lessonsTaken, spellSwapOptions, arcanumSwapOptions, cantripSwapOptions, initiateSwapOptions, invocationAsks, levelChoiceOptions, sheetAt, metaSwapOptions, levelInvocationOptions, masteryGain, masteryOptions, LEVEL_STEP_NAME, levelAskers, levelChanges, levelChoices, optionTaken, levelSpellGroups, levelStepIssues, levelSteps, multiclassProfs,
  multiclassSkills, newClassFeatures, newClassLevel, newLevelDraft, newSubclassFeatures, scoresAfter, spellGroupOptions, subclassChoices, subclassFits,
  subclassSpells, optionGrants, newSpeciesSpells, type LevelDraft, type LevelStep,
} from '../../lib/levelup';
import { ABILITIES, modifier, signed, SKILLS, totalLevel } from '../../lib/rules';
import { LEVEL_LABEL } from '../../lib/spells';
import { idRules, nameHere } from '../../lib/editions';
import { SRD_CREDIT, type SrdClass, type SrdSubclass } from '../../lib/srd';
import type { Ability, Character } from '../../lib/types';
import { noAnswers } from '../../lib/featPicks';
import { FeatAsk, NeedTicks, RaisePick } from '../create/FeatAsk';
import { Toggle } from '../ItemForm';
import { Swap } from './Swap';
import { matches } from '../../lib/search';
import { bookName } from '../../lib/library';
import { ChipPick, ListSearch, Rule, SearchNote, usePickSearch } from '../create/parts';
import { useStepInView } from '../create/useStepInView';
import { WizFoot } from '../create/WizFoot';
import { EdTag } from '../Editions';
import { bookLine, BookTag } from '../library/BookTag';
import { findInvocation, invocationText } from '../../lib/invocations';
import type { FeatAnswers } from '../../lib/featPicks';
import { newFeatPick } from '../../lib/originFeat';
import { OriginFeatPick } from './OriginFeatPick';
import { useBack } from '../back';

interface StepProps { c: Character; d: LevelDraft; set: (d: LevelDraft) => void }

/** Step-by-step level up for a character made with the creator. */
export function LevelUp({ c, onCancel, onDone }: { c: Character; onCancel: () => void; onDone: (next: Character) => void }) {
  const [d, setD] = useState<LevelDraft>(() => cleanLevelDraft(c, newLevelDraft(c)));
  const [step, setStep] = useState<LevelStep>('class');
  const list = levelSteps(c, d);
  const current = list.includes(step) ? step : list[0];
  const index = list.indexOf(current);
  const issues = levelStepIssues(c, d, current);
  const reachable = (i: number) => list.slice(0, i).every((s) => levelStepIssues(c, d, s).length === 0);
  const set = (next: LevelDraft) => setD(cleanLevelDraft(c, next));
  const go = (s: LevelStep) => setStep(s);
  const cls = chosenClass(c, d);
  const level = newClassLevel(c, d);
  const props = { c, d, set };
  useBack(() => { if (index > 0) go(list[index - 1]); else onCancel(); });
  const stepper = useStepInView(current);

  return (
    <div className="page wizard levelup">
      <div className="wiz-head">
        <div className="row">
          <button type="button" className="ghost" onClick={onCancel}>‹ Sheet</button>
          <h2 className="grow lv-title">Level up <small className="muted">{c.name}</small> <small className="muted lv-step">{totalLevel(c)} → {totalLevel(c) + 1}</small></h2>
        </div>
        <div className="lv-bars" aria-hidden>{list.map((s, i) => <i key={s} className={i < index ? 'd' : i === index ? 'n' : ''} />)}</div>
        <ol className="stepper" ref={stepper}>
          {list.map((s, i) => (
            <li key={s}>
              <button type="button" className={`${s === current ? 'on' : ''} ${i < index ? 'done' : ''}`} disabled={!reachable(i)} onClick={() => go(s)}>
                <span className="n">{i < index ? '✓' : i + 1}</span> {LEVEL_STEP_NAME[s]}
              </button>
            </li>
          ))}
        </ol>
      </div>

      {/* The key starts every step at its top. */}
      <div className="wiz-body" key={current}>
        <h2 className="step-title">{current === 'class' ? 'Which class gains the level?' : current === 'review' ? `Review ${cls?.name ?? ''} ${level}` : current === 'features' ? 'Subclass & features' : current === 'asi' ? (epicBoonDue(c, d) ? 'Epic Boon or feat' : 'Ability Score Improvement') : LEVEL_STEP_NAME[current]}</h2>
        {current === 'class' && <ClassStep {...props} />}
        {current === 'hp' && <HpStep {...props} />}
        {current === 'features' && <FeaturesStep {...props} />}
        {current === 'asi' && <AsiStep {...props} />}
        {current === 'spells' && <SpellsStep {...props} />}
        {current === 'review' && <Review {...props} />}
      </div>

      <WizFoot issues={issues} index={index} count={list.length} last={current === 'review'}
        back={index > 0 ? { name: LEVEL_STEP_NAME[list[index - 1]], onClick: () => go(list[index - 1]) } : { name: 'Cancel', onClick: onCancel }}
        next={current === 'review' ? { name: 'Level up!', onClick: () => onDone(applyLevelUp(c, d)) } : { name: LEVEL_STEP_NAME[list[index + 1]], onClick: () => go(list[index + 1]) }} />
    </div>
  );
}

function ClassStep({ c, d, set }: StepProps) {
  const opts = classOptions(c);
  const [q, setQ] = useState('');
  const found = opts.filter((o) => matches(q, o.cls.name, o.cls.book && bookName(o.cls.book)));
  const mine = found.filter((o) => o.current);
  const others = found.filter((o) => !o.current);
  const chosen = opts.find((o) => o.cls.id === d.classId);
  const card = (o: (typeof opts)[number]) => {
    const row = o.cls.levels[o.level - 1];
    const gets = o.current
      ? [row?.asi && 'Ability Score Improvement', row?.epicBoon && 'Epic Boon', o.level === o.cls.subclassLevel && 'subclass', ...(row?.features ?? []).map((f) => f.name), row && o.cls.spellcasting && (row.cantrips > (o.cls.levels[o.level - 2]?.cantrips ?? 0) || row.slots.join() !== o.cls.levels[o.level - 2]?.slots.join()) && 'new spells'].filter(Boolean)
      : o.cls.multiclass.profs.length ? [`Gets: ${o.cls.multiclass.profs.join(', ').replace(/Tool: /g, '')}`] : [];
    return (
      <button key={o.cls.id} type="button" className={`lv-card ${d.classId === o.cls.id ? 'on' : ''} ${o.ok ? '' : 'off'}`} disabled={!o.ok}
        aria-pressed={d.classId === o.cls.id} onClick={() => set({ ...newLevelDraft(c), classId: o.cls.id, hp: d.hp })}>
        <span className="row">
          <b className="grow">{o.cls.name} {o.current ? `${o.level - 1} → ${o.level}` : 1}</b>
          <BookTag book={o.cls.book} />
          <span className="tag teal">d{o.cls.hitDie}</span>
          {!o.current && <span className={o.ok ? 'tag' : 'tag bad'}>{o.need}</span>}
        </span>
        {gets.length > 0 && <small>{gets.join(' · ')}</small>}
      </button>
    );
  };
  return (
    <div className="step">
      <ListSearch what="classes" value={q} onChange={setQ} />
      {mine.map(card)}
      {others.length > 0 && <p className="hint">{mine.length > 0 ? 'Or start' : 'Start'} a new class (multiclass). You need the scores listed, and those of your current class.</p>}
      {others.map(card)}
      <SearchNote what="classes" q={q} found={found.length} hidden={chosen && !found.includes(chosen) ? chosen.cls.name : undefined} />
    </div>
  );
}

function HpStep({ c, d, set }: StepProps) {
  const cls = chosenClass(c, d);
  if (!cls) return null;
  const g = hpGain(c, d);
  const roll = () => set({ ...d, hp: { mode: 'roll', roll: 1 + Math.floor(Math.random() * cls.hitDie) } });
  return (
    <div className="step">
      <div className="seg" role="group" aria-label="Hit points">
        <button type="button" className={d.hp.mode === 'average' ? 'on' : ''} onClick={() => set({ ...d, hp: { mode: 'average', roll: null } })}>Take average ({averageHp(cls.hitDie)})</button>
        <button type="button" className={d.hp.mode === 'roll' ? 'on' : ''} onClick={() => set({ ...d, hp: { mode: 'roll', roll: null } })}>Roll d{cls.hitDie}</button>
      </div>
      <section className="card center">
        <small className="muted">Hit die</small>
        {d.hp.mode === 'average'
          ? <b className="lv-big">{averageHp(cls.hitDie)}</b>
          : (
            <div className="row center">
              <input className="lv-roll" type="number" inputMode="numeric" min={1} max={cls.hitDie} value={d.hp.roll ?? ''} placeholder="?" aria-label={`Your d${cls.hitDie} roll`}
                onChange={(e) => set({ ...d, hp: { mode: 'roll', roll: e.target.value === '' ? null : Number(e.target.value) } })} />
              <button type="button" className="with-icon" onClick={roll}><Icon name="die" size={18} /> Roll for me</button>
            </div>
          )}
        <small className="muted">{signed(g.con)} CON modifier{g.bonus ? ` · ${signed(g.bonus)} other bonuses` : ''}</small>
      </section>
      <section className="card lv-total">
        <span className="grow">Max HP</span>
        <b>{c.hp.max} → <span className="plus">{c.hp.max + (d.hp.mode === 'roll' && !d.hp.roll ? 0 : g.total)}</span></b>
      </section>
      {d.hp.mode === 'roll' && <p className="hint">Type what you rolled on your d{cls.hitDie}, or tap Roll for me. You always gain at least 1.</p>}
    </div>
  );
}

const skillName = (id: string) => SKILLS.find((s) => s.id === id)?.name ?? id;

/** One list: this edition's subclasses, then the older ones. After a pick only the chosen one stays, with how it fits. */
function SubclassPick({ c, cls, subs, picked, onPick }: { c: Character; cls: SrdClass; subs: SrdSubclass[]; picked: string | null; onPick: (id: string) => void }) {
  const [q, setQ] = useState('');
  const chosen = subs.find((s) => s.id === picked);
  const [listed, setListed] = useState(!chosen);
  const top = useRef<HTMLDivElement>(null);
  const folded = !!chosen && !listed && subs.length > 1;
  const pick = (id: string) => { onPick(id); setListed(false); setQ(''); requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'nearest' })); };
  const shown = subs.filter((s) => matches(q, s.name, s.book && bookName(s.book), s.edition));
  const card = (s: SrdSubclass) => {
    const on = s.id === picked;
    return (
      <button key={s.id} type="button" className={on ? 'lv-card sub-card on' : 'lv-card sub-card'} aria-pressed={on} onClick={() => pick(s.id)}>
        <span className="row"><b className="grow">{s.name}</b><EdTag edition={s.edition} /></span>
        <small className={folded ? undefined : 'clamp'}><span className="book-words">{s.book ? bookName(s.book) : 'Free rules'}</span>{s.desc && ` · ${s.desc.replace(/--/g, ', ')}`}</small>
      </button>
    );
  };
  if (folded) return (
    <div ref={top} className="sub-list">
      {card(chosen)}
      <button type="button" className="small-btn sub-again" onClick={() => setListed(true)}>Pick another</button>
      {chosen.edition && (
        <div className="sub-fits">
          <b>How it fits the 2024 {cls.name.toLowerCase()}</b>
          <ul>{subclassFits(cls, chosen).map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      )}
    </div>
  );
  const older = shown.filter((s) => s.edition);
  return (
    <div ref={top} className="sub-list">
      {subs.length > 6 && <ListSearch what={`${subs.length} subclasses`} value={q} onChange={setQ} />}
      <SearchNote what="subclasses" q={q} found={shown.length} hidden={chosen && !shown.includes(chosen) ? chosen.name : undefined} />
      {shown.filter((s) => !s.edition).map(card)}
      {older.length > 0 && <h3 className="sub-older">From the {older[0].edition} rules</h3>}
      {older.map(card)}
      <p className="hint">{c.edition === '2024' && !c.bothEditions ? 'To pick from the 2014 subclasses too, turn on “Also use the 2014 rules” on the Features page. ' : ''}More subclasses come from books you import under Settings › Library.</p>
    </div>
  );
}

function FeaturesStep({ c, d, set }: StepProps) {
  const cls = chosenClass(c, d)!;
  const level = newClassLevel(c, d);
  const subs = subclassChoices(c, d);
  const features = newClassFeatures(c, d);
  const subFeatures = newSubclassFeatures(c, d);
  const choices = levelChoices(c, d);
  const ex = expertiseCount(c, d);
  const inv = invocationCount(c, d);
  const mg = masteryGain(c, d);
  const ms = multiclassSkills(c, d);
  const profs = multiclassProfs(c, d);
  const granted = [...new Set([...subclassSpells(c, d), ...optionGrants(c, d)])];
  const sw = metaSwapOptions(c, d);
  const isw = invocationSwapOptions(c, d);
  const species = newSpeciesSpells(c, d);
  const srd = idRules(c);
  return (
    <div className="step">
      {subs.length > 0 && (
        <>
          <SubclassPick c={c} cls={cls} subs={subs} picked={d.subclassId} onPick={(id) => set({ ...d, subclassId: id })} />
        </>
      )}
      {(features.length > 0 || subFeatures.length > 0 || profs.length > 0 || granted.length > 0 || species.length > 0) && (
        <section className="card">
          <h3>You gain</h3>
          <ul className="plain rules">
            {features.map((f) => <Rule key={f.name} name={f.name} desc={f.desc} />)}
            {subFeatures.map((f) => <Rule key={f.name} name={`${f.name} (${(subs.find((s) => s.id === d.subclassId) ?? { name: c.classes.find((k) => k.classId === cls.id)?.subclass ?? '' }).name} ${f.level})`} desc={f.desc} />)}
            {profs.length > 0 && <li><b>Proficiencies:</b> {profs.join(', ').replace(/Tool: /g, '')}</li>}
            {granted.length > 0 && <li><b>Always-prepared spells:</b> {granted.map((id) => srd.spells.find((s) => s.id === id)?.name ?? id).join(', ')}</li>}
            {species.length > 0 && <li><b>{c.species} spells:</b> {species.map((id) => srd.spells.find((s) => s.id === id)?.name ?? id).join(', ')} (once per long rest without a slot)</li>}
          </ul>
        </section>
      )}
      {(choices.length > 0 || ex > 0 || inv > 0 || mg > 0 || ms || sw || isw) && (
        <section className="card">
          <h3>Choices</h3>
          {ms && <ChipPick label={`${cls.name} skill`} count={ms.choose} options={ms.from} name={skillName} selected={d.skills} onChange={(v) => set({ ...d, skills: v })} />}
          {choices.map((ch) => ch.kind === 'text'
            ? <TextPicks key={ch.id} label={ch.label} count={ch.count} values={d.choices[ch.id] ?? []} onChange={(v) => set({ ...d, choices: { ...d.choices, [ch.id]: v } })} />
            : <ChipPick key={ch.id} label={ch.label} count={ch.count} options={levelChoiceOptions(c, d, ch)} selected={d.choices[ch.id] ?? []}
                onChange={(v) => set({ ...d, choices: { ...d.choices, [ch.id]: v } })} detail={ch.options?.some((x) => x.desc) ? (o) => <p className="rule-text">{ch.options?.find((x) => x.name === o)?.desc}</p> : undefined} />)}
          {levelAskers(c, d).map(({ key, ask }) => {
            const p = { ask, answers: d.asked?.[key], onChange: (a: FeatAnswers) => set({ ...d, asked: { ...d.asked, [key]: a } }) };
            return <Fragment key={key}><RaisePick {...p} c={sheetAt(c, d)} scores={c.abilities} /><FeatAsk {...p} c={sheetAt(c, d)} scores={c.abilities} taken={optionTaken(c, d, key)} /></Fragment>;
          })}
          {ex > 0 && <ChipPick label="Expertise" count={ex} options={expertiseOptions(c, d)} name={skillName} selected={d.expertise} onChange={(v) => set({ ...d, expertise: v })} hint="Double your proficiency bonus for these skills." />}
          {inv > 0 && <ChipPick label="Eldritch Invocations" count={inv} options={levelInvocationOptions(c, d).map((x) => x.name)} selected={d.invocations} book={(o) => findInvocation(c.edition, o)?.book}
            onChange={(v) => set({ ...d, invocations: v })} hint="Only invocations you qualify for are listed. Tap i for the rules."
            detail={(o) => { const x = findInvocation(c.edition, o); return x && <p className="rule-text">{invocationText(x)}</p>; }} />}
          {mg > 0 && <ChipPick label="Weapon Mastery" count={mg} options={masteryOptions(c, d).map((w) => w.id)} selected={d.masteries ?? []}
            name={(id) => { const w = srd.weapons.find((x) => x.id === id); return w ? `${w.name} (${w.mastery})` : id; }}
            onChange={(v) => set({ ...d, masteries: v })} hint="Use the mastery property of one more kind of weapon." />}
          {isw && (
            <Swap title="Swap an invocation (optional)" from={isw.from.map((f) => [f.id, f.name])} to={isw.to.map((x) => [x.name, x.name])} value={d.invSwap}
              onChange={(v) => set({ ...d, invSwap: v })} hint="Whenever you gain a Warlock level you can replace one invocation with another you qualify for."
              about={(n) => { const x = findInvocation(c.edition, n); return x ? invocationText(x) : ''; }} />
          )}
          <NeedTicks asks={[...new Set(invocationAsks(c, d).map((x) => x.text))]} confirmed={d.confirmed} onChange={(confirmed) => set({ ...d, confirmed })} />
          {lessonsPicked(d) && <OriginFeatPick c={lessonsSheet(c, d)} pick={d.lessons ?? newFeatPick()} taken={lessonsTaken(c, d)} onChange={(p) => set({ ...d, lessons: p })} />}
          {sw && (
            <Swap title="Swap a Metamagic option (optional)" from={sw.from.map((n) => [n, n])} to={sw.to.map((n) => [n, n])} value={d.metaSwap}
              onChange={(v) => set({ ...d, metaSwap: v })} hint="Whenever you gain a Sorcerer level you can replace one Metamagic option with one you don’t know." />
          )}
        </section>
      )}
      {level === 1 && <p className="hint">Multiclassing: you get this class’s level 1 features, but not its saving throws or full starting proficiencies.</p>}
    </div>
  );
}

function TextPicks(props: { label: string; count: number; values: string[]; onChange: (v: string[]) => void; hint?: string }) {
  const vals = Array.from({ length: props.count }, (_, i) => props.values[i] ?? '');
  return (
    <div className="pick">
      <div className="pick-head"><b>{props.label}</b><span className="count">{vals.filter((v) => v.trim()).length} / {props.count}</span></div>
      {props.hint && <p className="hint">{props.hint}</p>}
      {vals.map((v, i) => (
        <input key={i} className="field" value={v} placeholder={`${props.label} ${i + 1}`} aria-label={`${props.label} ${i + 1}`}
          onChange={(e) => props.onChange(vals.map((x, j) => (j === i ? e.target.value : x)))} />
      ))}
    </div>
  );
}

/** Cards drawn at once: with many books there can be hundreds of feats. */
const FEATS_SHOWN = 40;

/** The feats to pick from, with a search. After a pick only the chosen one stays, so its own choices are right under it. */
function FeatList({ feats, picked, onPick }: { feats: ReturnType<typeof featOptions>; picked: string | null; onPick: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [fits, setFits] = useState(false);
  const [count, setCount] = useState(FEATS_SHOWN);
  const chosen = feats.find((f) => f.feat.id === picked);
  const [listed, setListed] = useState(!chosen);
  const top = useRef<HTMLDivElement>(null);
  const pick = (id: string) => { onPick(id); setListed(false); setQ(''); setCount(FEATS_SHOWN); requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'nearest' })); };
  const card = ({ feat, ok, need }: (typeof feats)[number]) => {
    const on = feat.id === picked;
    return (
      <button key={feat.id} type="button" className={`lv-card sub-card ${on ? 'on' : ''} ${ok ? '' : 'off'}`} disabled={!ok} aria-pressed={on} onClick={() => pick(feat.id)}>
        <span className="row"><b className="grow">{feat.name}</b><EdTag edition={feat.edition} />{feat.type === 'epic-boon' && <span className="tag gold">Epic Boon</span>}{!ok && <span className="tag bad">needs {need}</span>}</span>
        <small className="clamp"><span className="book-words">{feat.book ? bookName(feat.book) : 'Free rules'}</span> · {feat.desc.replace(/^You gain the following benefits[.:]\s*/, '')}</small>
      </button>
    );
  };
  if (chosen && !listed && feats.length > 1) return (
    <div ref={top} className="sub-list">
      {card(chosen)}
      <button type="button" className="small-btn sub-again" onClick={() => setListed(true)}>Pick another</button>
    </div>
  );
  const found = feats.filter((f) => (!fits || f.ok) && matches(q, f.feat.name, f.feat.book && bookName(f.feat.book), f.feat.edition));
  return (
    <div ref={top} className="sub-list">
      {feats.length > 6 && <ListSearch what={`${feats.length} feats`} value={q} onChange={(v) => { setQ(v); setCount(FEATS_SHOWN); }} />}
      {feats.length > 6 && feats.some((f) => !f.ok) && <Toggle checked={fits} label="Only feats I qualify for" onChange={setFits} />}
      <SearchNote what="feats" q={q} found={found.length} hidden={chosen && !found.includes(chosen) ? chosen.feat.name : undefined} />
      {found.slice(0, count).map(card)}
      {found.length > count && <button type="button" className="small-btn sub-again" onClick={() => setCount(count + FEATS_SHOWN)}>Show more ({found.length - count} left)</button>}
      <p className="hint">More feats come from books you import under Settings › Library.</p>
    </div>
  );
}

function AsiStep({ c, d, set }: StepProps) {
  const { mode, abilities } = d.asi;
  const after = scoresAfter(c, d);
  const feats = featOptions(c, d);
  const chosen = feats.find((f) => f.feat.id === d.asi.featId);
  const setAsi = (a: Partial<LevelDraft['asi']>) => set({ ...d, asi: { ...d.asi, ...a } });
  const tap = (a: Ability) => {
    if (mode === 'two') setAsi({ abilities: [a] });
    else if (abilities.includes(a)) setAsi({ abilities: abilities.filter((x) => x !== a) });
    else setAsi({ abilities: [...abilities, a].slice(-2) });
  };
  const caster = c.spellcasting.ability;
  return (
    <div className="step">
      <div className="seg" role="group" aria-label="Improvement">
        {(['two', 'split', 'feat'] as const).map((m) => (
          <button key={m} type="button" className={mode === m ? 'on' : ''} onClick={() => setAsi({ mode: m, abilities: [] })}>
            {m === 'two' ? '+2 to one' : m === 'split' ? '+1 to two' : epicBoonDue(c, d) ? 'Boon or feat' : 'Feat'}
          </button>
        ))}
      </div>
      {mode !== 'feat' && (
        <>
          <div className="lv-scores">
            {ABILITIES.map((a) => {
              const full = c.abilities[a.id] >= 20;
              return (
                <button key={a.id} type="button" className={after[a.id] !== c.abilities[a.id] ? 'up' : ''} disabled={full} onClick={() => tap(a.id)} aria-label={`${a.name} ${c.abilities[a.id]}`}>
                  <small>{a.id.toUpperCase()}</small><b>{after[a.id]}</b>
                </button>
              );
            })}
          </div>
          <p className="hint">
            {mode === 'two' ? 'Tap a score to raise it by 2' : 'Tap two scores to raise each by 1'} (max 20).
            {ABILITIES.filter((a) => after[a.id] !== c.abilities[a.id]).map((a) => ` ${a.id.toUpperCase()} ${c.abilities[a.id]} → ${after[a.id]}${modifier(after[a.id]) !== modifier(c.abilities[a.id]) ? ` (modifier ${signed(modifier(after[a.id]))})` : ''}.`).join('')}
            {caster && after[caster] !== c.abilities[caster] && modifier(after[caster]) !== modifier(c.abilities[caster]) ? ' Your spell save DC and attack go up by 1.' : ''}
          </p>
        </>
      )}
      {mode === 'feat' && (
        <>
          <FeatList feats={feats} picked={d.asi.featId} onPick={(id) => setAsi({ featId: id, answers: d.asi.featId === id ? d.asi.answers : noAnswers() })} />
          {chosen && <RaisePick c={sheetAt(c, d)} ask={chosen.feat} answers={d.asi.answers} scores={c.abilities} onChange={(answers) => setAsi({ answers })} />}
          {chosen && <FeatAsk c={sheetAt(c, d)} scores={c.abilities} ask={chosen.feat} answers={d.asi.answers} taken={featTaken(c, d)} onChange={(answers) => setAsi({ answers })} />}
          {chosen && <section className="card"><h3>What it does</h3><p className="rule-text">{chosen.feat.desc}</p></section>}
        </>
      )}
    </div>
  );
}

function SpellsStep({ c, d, set }: StepProps) {
  const srd = idRules(c);
  const spell = (id: string) => srd.spells.find((s) => s.id === id);
  const sw = spellSwapOptions(c, d);
  const csw = cantripSwapOptions(c, d);
  const asw = arcanumSwapOptions(c, d);
  const named = (name: string, lv: number) => `${name} · ${LEVEL_LABEL[lv]}`;
  const groups = levelSpellGroups(c, d).map((g) => ({
    ...g, what: /cantrip/i.test(g.label) ? 'cantrips' : 'spells',
    from: [...(d.spells[g.key] ?? []), ...spellGroupOptions(c, d, g).filter((o) => !(d.spells[g.key] ?? []).includes(o))].sort((a, b) => g.options.indexOf(a) - g.options.indexOf(b)),
  }));
  const search = usePickSearch([...new Set(groups.map((g) => g.what))].join(' and '), groups.reduce((n, g) => n + g.from.length, 0));
  return (
    <div className="step">
      {search.box}
      {groups.map((g) => (
        <section key={g.key} className="card">
          <ChipPick label={`${g.label}: pick ${g.count}`} count={g.count} hint={g.hint}
            options={g.from}
            selected={d.spells[g.key] ?? []} book={(id) => spell(id)?.book} search={g.what} find={search.find}
            name={(id) => { const s = spell(id); return s ? `${nameHere(s)}${s.level ? ` · ${LEVEL_LABEL[s.level]}` : ''}` : id; }}
            detail={(id) => { const s = spell(id); return s ? <><p className="small muted">{LEVEL_LABEL[s.level]} {s.school} · {s.castingTime} · {s.range} · {s.duration}</p><p className="rule-text">{s.desc}</p>{s.book && <p className="hint">{bookLine(s)}</p>}</> : null; }}
            onChange={(v) => set({ ...d, spells: { ...d.spells, [g.key]: v } })} />
        </section>
      ))}
      {csw && (
        <section className="card">
          <Swap title="Swap a cantrip (optional)" from={csw.from.map((s) => [s.id, s.name])} to={csw.to.map((id) => [id, nameHere(spell(id)!)])} value={d.cantripSwap}
            onChange={(v) => set({ ...d, cantripSwap: v })} about={(id) => spell(id)?.desc ?? ''} hint={`Whenever you gain a ${csw.cls} level you can replace one of your cantrips.`} />
        </section>
      )}
      {asw && (
        <section className="card">
          <Swap title="Swap a Mystic Arcanum spell (optional)" from={asw.from.map((s) => [s.id, named(s.name, s.level)])} to={asw.to.map((id) => { const s = spell(id)!; return [id, named(nameHere(s), s.level)]; })} value={d.arcanumSwap}
            onChange={(v) => set({ ...d, arcanumSwap: v })} about={(id) => spell(id)?.desc ?? ''} hint="Whenever you gain a Warlock level you can replace one arcanum with another Warlock spell of the same level." />
        </section>
      )}
      {initiateSwapOptions(c, d).map((x) => (
        <section key={x.cls} className="card">
          <Swap title={`${x.cls}: swap a spell (optional)`} from={x.from.map((s) => [s.id, named(s.name, s.level)])} to={x.to.map((id) => { const s = spell(id)!; return [id, named(nameHere(s), s.level)]; })} value={d.initiateSwaps?.[x.cls]}
            onChange={(v) => { const { [x.cls]: _old, ...rest } = d.initiateSwaps ?? {}; set({ ...d, initiateSwaps: v ? { ...rest, [x.cls]: v } : rest }); }} about={(id) => spell(id)?.desc ?? ''} hint="Whenever you gain a level you can replace one of the feat’s spells with another of the same level from its list." />
        </section>
      ))}
      {sw && (
        <section className="card">
          <Swap title="Swap a spell (optional)" from={sw.from.map((s) => [s.id, named(s.name, s.level)])} to={sw.to.map((id) => { const s = spell(id)!; return [id, named(nameHere(s), s.level)]; })}
            value={d.spellSwap} onChange={(v) => set({ ...d, spellSwap: v })} about={(id) => spell(id)?.desc ?? ''}
            hint={`Whenever you gain a ${sw.cls} level you can replace one ${sw.cls} spell with another of level ${sw.max === 1 ? '1' : `1 to ${sw.max}`}.`} />
        </section>
      )}
    </div>
  );
}

function Review({ c, d }: StepProps) {
  const ready = levelSteps(c, d).filter((s) => s !== 'review').every((s) => levelStepIssues(c, d, s).length === 0);
  const next = useMemo(() => (ready ? applyLevelUp(c, d) : null), [c, d, ready]);
  if (!next) return <p className="hint">Finish the earlier steps to see what changes.</p>;
  return (
    <div className="step">
      <section className="card lv-review">
        {levelChanges(c, next).map((x) => (
          <div key={x.label} className="li">
            <span>{x.label}</span>
            <span>{x.from !== undefined && x.from !== x.to ? <>{x.from} → </> : null}<span className="plus">{x.to?.replace(/\+ /g, '+\u00a0')}</span></span>
          </div>
        ))}
      </section>
      <p className="hint">You can undo this from the Level up menu on the sheet until you level up again.</p>
      <p className="hint credit">{SRD_CREDIT}</p>
    </div>
  );
}
