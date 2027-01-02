import { countSaves, deathParts, deathRules, hurtWhileDown, isDead, isDoomed, isStable, NO_SAVES } from '../lib/dying';
import { newId } from '../lib/character';
import { addToLog, diceDetail, rollDice } from '../lib/dice';
import { afterCut, damageCuts, spendReaction, type Reaction } from '../lib/reactions';
import { ruleMaxHp, setMaxHp } from '../lib/byHand';
import { passTurn } from '../lib/passTurn';
import { acSituations, saveNotes } from '../lib/situations';
import { useEffect, useRef, useState } from 'react';
import { endConcentration } from '../lib/concentration';
import {
  acBreakdown, applyDamage, applyHealing, classSummary, concentrationDC, saveBonus, exhaustionEffects, initiative, inspirationLabel,
  maxHp, type Part, profBonus, signed, speedBreakdown,
} from '../lib/rules';
import { RollButton, useDice } from './dice/Dice';
import { canLevelUp, missingBooks, undoLevelUp } from '../lib/levelup';
import { gainTempHp, hpFraction, type PadKey, pressKey } from '../lib/hpPad';
import { bookName, libraryBooks } from '../lib/library';
import { NumInput, Pips } from './fields';
import { NameField } from './Pages';
import { Icon } from './icons';
import { PortraitImg } from './Portrait';
import { shownPortrait } from '../lib/defaultPortraits';
import { archName, healthStage, hpReaction } from '../lib/portrait';
import type { TabProps } from './types';
import { Floating } from './outside';
import { useBack } from './back';
import { ActButton } from './ActIcon';
import { answerRelentless, beyondDeath, endRage, relentlessDC } from '../lib/rage';
import { RageRing } from './Flame';
import { onYou } from '../lib/onYou';
import { OnYouWindow } from './OnYou';
import { ByHandMark } from './tabs/ByHand';

/** Hero header: name, HP ring (tap for the number pad), key numbers and status chips. */
export function Header({ c, edit, replace, onBack, onHp, onLevelUp, onPortrait, onRest }: TabProps & { onBack: () => void; onHp: () => void; onLevelUp: () => void; onPortrait: () => void; onRest: () => void }) {
  const [showConditions, setShowConditions] = useState(false);
  const { roll } = useDice();
  const [lvMenu, setLvMenu] = useState<'menu' | 'confirm' | null>(null);
  const [explain, setExplain] = useState<'ac' | 'speed' | null>(null);
  const conc = archName(c.spellcasting.concentration);
  const spells = onYou(c).length;
  const ac = acBreakdown(c);
  const speed = speedBreakdown(c);
  // A hand-made sheet keeps its typed numbers, so what spells make of them is said under them.
  const withSpells = c.locked || !spells ? [] : [ac.total !== c.ac ? `AC ${ac.total}` : '', speed.total !== c.speed ? `speed ${speed.total} ft` : ''].filter(Boolean);
  const toggle = (k: 'ac' | 'speed') => setExplain((e) => (e === k ? null : k));
  const effects = exhaustionEffects(c.edition, c.exhaustion);
  const frac = hpFraction(c);
  const low = frac <= 0.25;
  const react = useHpReaction(c.hp.current);
  const stage = healthStage(c, maxHp(c));
  const glowing = useLowGlow(stage === 'critical');
  const press = useSlowTap(onHp);
  const pic = shownPortrait(c);

  const missing = c.locked ? missingBooks(c) : [];

  return (
    <header className="hero framed">
      <div className="hero-top">
        <div className="hero-id">
          <button type="button" className="back" onClick={onBack}>‹ Characters</button>
          <NameField value={c.name} onChange={(v) => edit((d) => { d.name = v; })} />
          <div className="sub">
            {[c.species, classSummary(c).replace(/ (\d)/g, '\u00a0$1')].filter(Boolean).join(' · ')}
            <span className={`badge ed${c.edition}`} title="Rules edition (shown on the Features page)">{c.edition}</span>
          </div>
          <div className="lv-btns">
            {c.locked && canLevelUp(c) && <button type="button" className="lv-btn" onClick={onLevelUp}><Icon name="levelUp" size={15} /> Level up</button>}
            <button type="button" className="rest-btn" onClick={onRest}><Icon name="flame" size={16} /> Rest</button>
            {c.locked && c.levelUndo && <button type="button" className="lv-more" aria-label="Level up menu" aria-expanded={lvMenu !== null} onClick={() => setLvMenu(lvMenu ? null : 'menu')}>⋯</button>}
          </div>
        </div>
        <div className={['ring-wrap', stage === 'critical' ? 'crit' : '', isStable(c) ? 'stable' : '', react ? `re-${react.kind} re-${react.n % 2 ? 'a' : 'b'}` : ''].filter(Boolean).join(' ')}>
          <button
            type="button"
            className={['ring', low ? 'low' : '', `photo st-${stage}`, glowing ? 'glow' : '', c.hp.temp > 0 ? 'temp' : ''].filter(Boolean).join(' ')}
            style={{ ['--p' as string]: `${frac * 100}%` }}
            {...press}
            aria-label={`Hit points ${c.hp.current} of ${maxHp(c)}${c.rage ? ', raging' : ''}. Tap to change.`}
          >
            <PortraitImg c={c} className="in-ring" play react={react} />
          </button>
          {react?.kind === 'heal' && <i key={react.n} className="ring-heal" aria-hidden />}
          {pic.effects && !!c.spellcasting.concentration && <span className="mv-conc" aria-hidden>
            {/* Turning Pages: the spell's name is written round the top of the arch instead of a turning circle */}
            <svg viewBox="0 0 146 216" preserveAspectRatio="xMidYMin meet">
              <path id="conc-arch" d="M-6 110 V73 A79 79 0 0 1 152 73 V110" fill="none" />
              <text fontSize={conc.size}><textPath href="#conc-arch" startOffset="50%" textAnchor="middle">✦ {conc.text} ✦</textPath></text>
            </svg>
          </span>}
          {pic.effects && c.rage && !c.spellcasting.concentration && <RageRing />}
          <span className="hp-badge" aria-hidden {...press}>
            {stage === 'dead' ? 'Dead' : <>{c.hp.current}<small> / {maxHp(c)}</small>{c.hp.temp > 0 && <em> +{c.hp.temp}</em>}</>}
          </span>
          <button type="button" className="cam-dot" onClick={onPortrait} aria-label={c.portrait ? 'Change portrait' : 'Add portrait'} title={c.portrait ? 'Portrait' : 'Add a portrait'}><Icon name="camera" size={16} /></button>
        </div>
      </div>

      <div className="pills">
        {c.locked
          ? <button type="button" className={explain === 'ac' ? 'pill on' : 'pill'} onClick={() => toggle('ac')} aria-expanded={explain === 'ac'}><b>{ac.total}</b><small>AC</small></button>
          : <label className="pill"><NumInput value={c.ac} label="Armor class" onChange={(v) => edit((d) => { d.ac = v; })} /><small>AC</small></label>}
        <RollButton className="pill" label="Roll initiative" onTap={() => roll({ kind: 'initiative', label: 'Initiative', bonus: initiative(c), ability: 'dex' })}><b>{signed(initiative(c))}</b><small>Init</small></RollButton>
        {c.locked
          ? <button type="button" className={explain === 'speed' ? 'pill on' : 'pill'} onClick={() => toggle('speed')} aria-expanded={explain === 'speed'}><b>{speed.total}</b><small>Speed</small></button>
          : <label className="pill"><NumInput value={c.speed} min={0} label="Speed" onChange={(v) => edit((d) => { d.speed = v; })} /><small>Speed</small></label>}
        <div className="pill"><b>{signed(profBonus(c))}</b><small>Prof</small></div>
      </div>
      {withSpells.length > 0 && <p className="with-spells">With spells: {withSpells.join(', ')}</p>}

      {missing.map((m) => (
        <p key={m.name} className="hint missing-book">{libraryBooks().some((b) => b.id === m.book)
          ? `${m.name} comes from “${bookName(m.book)}”, which is switched off. Switch it on under Settings › Library to level up.`
          : `${m.name} comes from the book “${m.book}”, which isn’t in your library. Import it under Settings › Library to level up.`}</p>
      ))}

      {explain && (
        <Breakdown
          title={explain === 'ac' ? 'Armor class' : 'Speed'}
          parts={explain === 'ac' ? ac.parts : speed.parts}
          total={explain === 'ac' ? ac.total : speed.total}
          unit={explain === 'speed' ? ' ft' : ''}
          note={explain === 'ac' ? 'Equip or unequip armor and shields in the Bag.' : undefined}
          sometimes={explain === 'ac' ? acSituations(c) : undefined}
          onClose={() => setExplain(null)}
        />
      )}

      {c.levelUndo && lvMenu === 'menu' && (
        <Floating className="lv-menu" onClose={() => setLvMenu(null)} keep=".lv-more">
          <button type="button" onClick={() => setLvMenu('confirm')}>↶ Undo level up ({c.levelUndo.label})</button>
        </Floating>
      )}
      {c.levelUndo && lvMenu === 'confirm' && (
        <div className="lv-undo">
          <b>Undo {c.levelUndo.label}?</b>
          <p>Puts back everything from before: class level, HP, features, spells, slots, scores. Your bag, coins, notes, portrait and followers stay as they are.</p>
          <div className="row">
            <button type="button" className="grow" onClick={() => setLvMenu(null)}>Keep</button>
            <button type="button" className="danger grow" onClick={() => { setLvMenu(null); replace(undoLevelUp(c)); }}>Undo</button>
          </div>
        </div>
      )}

      {c.hp.current <= 0 && <DeathSaves c={c} edit={edit} replace={replace} />}

      <div className="status">
        <button type="button" className={c.inspiration ? 'chip gold on' : 'chip gold'} aria-pressed={c.inspiration} onClick={() => edit((d) => { d.inspiration = !d.inspiration; })}>
          ✦ {inspirationLabel(c.edition)}
        </button>
        <span className={c.exhaustion ? 'chip exh on' : 'chip exh'}>
          <button type="button" onClick={() => edit((d) => { d.exhaustion = Math.max(0, d.exhaustion - 1); })} aria-label="Less exhaustion">−</button>
          Exhaustion {c.exhaustion}
          <button type="button" onClick={() => edit((d) => { d.exhaustion = Math.min(6, d.exhaustion + 1); })} aria-label="More exhaustion">+</button>
        </span>
        {c.conditions.map((k) => (
          <button key={k} type="button" className="chip cond" onClick={() => edit((d) => { d.conditions = d.conditions.filter((x) => x !== k); })} title="Remove">{k} ×</button>
        ))}
        {spells > 0 && <button type="button" className="chip on-spell" onClick={() => setShowConditions(true)}>{spells === 1 ? '1 spell on you' : `${spells} spells on you`}</button>}
        <button type="button" className="chip add" onClick={() => setShowConditions(true)}>+ Condition or spell</button>
      </div>
      {effects.length > 0 && <div className="effects">{effects.join(' · ')}</div>}
      {showConditions && <OnYouWindow c={c} edit={edit} replace={replace} onClose={() => setShowConditions(false)} />}
    </header>
  );
}

/** At 0 hit points: death saves to tick or roll, and what being Stable means once three have succeeded. */
function DeathSaves({ c, edit, replace }: TabProps) {
  const { roll } = useDice();
  const { successes, failures, hours } = c.deathSaves;
  if (c.rage?.saving) {
    const dc = relentlessDC(c);
    return (
      <div className="death" role="status">
        <b className="death-title">Relentless Rage</b>
        <p>Make a Constitution save, DC {dc}, to stay on your feet and keep raging.</p>
        <div className="death-btns">
          <button type="button" className="bad" onClick={() => roll({ kind: 'save', label: 'Relentless Rage', ability: 'con', bonus: saveBonus(c, 'con'), relentless: dc })}>Roll the save</button>
          <button type="button" onClick={() => replace(answerRelentless(c, true))}>Made it</button>
          <button type="button" onClick={() => replace(answerRelentless(c, false))}>Failed</button>
        </div>
      </div>
    );
  }
  if (isStable(c)) {
    const rollHours = () => {
      const r = rollDice('1d4');
      edit((d) => {
        d.deathSaves = { ...NO_SAVES, stable: true, hours: r.total };
        d.rollLog = addToLog(d.rollLog, { id: newId(), label: 'Hours until you wake up', total: r.total, detail: diceDetail(r) });
      });
    };
    return (
      <div className="death stable" role="status">
        <b className="death-title">Stable{hours ? ` · wakes in ${hours} ${hours === 1 ? 'hour' : 'hours'}` : ''}</b>
        <p>{hours ? 'Without healing, you then wake up with 1 hit point.' : `You no longer make death saves. ${beyondDeath(c) ? 'Your rage keeps you on your feet at 0 hit points.' : 'You are still unconscious at 0 hit points.'}`}</p>
        <div className="death-btns">
          {hours
            ? <button type="button" className="good" onClick={() => replace(applyHealing(c, 1))}>Wake up now</button>
            : <button type="button" className="good" onClick={rollHours}>Roll 1d4 hours</button>}
          <button type="button" title="A failed death save, and you are dying again" onClick={() => edit((d) => { d.deathSaves = hurtWhileDown(d.deathSaves, 1, maxHp(d)); })}>Took damage</button>
        </div>
      </div>
    );
  }
  if (isDoomed(c)) return (
    <div className="death" role="status">
      <b className="death-title">Rage beyond Death</b>
      <p>You have failed three death saves, but your rage keeps you going. When it ends at 0 HP, you die. Any healing before that saves you.</p>
      <div className="death-btns">
        <button type="button" className="bad" onClick={() => replace(endRage(c))}>End the rage</button>
        <button type="button" onClick={() => edit((d) => { d.deathSaves = countSaves(d.deathSaves.successes, 2); })}>Take back a failure</button>
      </div>
    </div>
  );
  const rules = deathRules(c);
  return (
    <div className="death">
      {beyondDeath(c) && <p>Rage beyond Death: you stay conscious while you rage, and three failures only kill you once the rage ends.</p>}
      <b>Death saves</b>
      <span>Successes <Pips count={3} filled={successes} label="Success" kind="good" onChange={(v) => edit((d) => { d.deathSaves = countSaves(v, d.deathSaves.failures); })} /></span>
      <span>Failures <Pips count={3} filled={failures} label="Failure" kind="bad" onChange={(v) => edit((d) => { d.deathSaves = countSaves(d.deathSaves.successes, v); })} /></span>
      {saveNotes(c, 'death').map((x) => <span key={x} className="hint">{x}</span>)}
      {!isDead(c) && (
        <div className="death-btns">
          <button type="button" className="bad" onClick={() => roll({ kind: 'save', label: 'Death save', death: true, bonus: deathParts(c).reduce((n, p) => n + p.value, 0), advantage: rules.advantage })}>Roll a death save</button>
        </div>
      )}
    </div>
  );
}

/** Slim bar that stays at the top once the hero has scrolled away. */
export function MiniBar({ c, onBack, onHp }: { c: TabProps['c']; onBack: () => void; onHp: () => void }) {
  const frac = hpFraction(c);
  return (
    <div className="minibar">
      <button type="button" className="back" onClick={onBack} aria-label="Back to characters">‹</button>
      <b className="grow">{c.name || 'Unnamed'}</b>
      <button type="button" className={frac <= 0.25 ? 'hp-pill low' : 'hp-pill'} onClick={onHp}>
        <i style={{ width: `${frac * 100}%` }} />
        <span>{c.hp.current}/{maxHp(c)}{c.hp.temp ? ` +${c.hp.temp}` : ''}</span>
      </button>
      <span className="mini-ac">AC {acBreakdown(c).total}</span>
    </div>
  );
}

const KEYS: { key: PadKey; label: string }[] = [
  ...'123456789'.split('').map((k) => ({ key: k as PadKey, label: k })),
  { key: '0', label: '0' }, { key: 'back', label: '⌫' },
];

/** Bottom sheet with a number pad: type an amount, then Damage, Heal or Temp. */
export function HpPad({ c, edit, replace, onClose }: TabProps & { onClose: () => void }) {
  const [amount, setAmount] = useState('');
  /** After damage while concentrating: the CON save to make. */
  const [check, setCheck] = useState<{ dc: number; spell: string; damage: number } | null>(null);
  const n = Number(amount);
  const ready = amount !== '' && n > 0;
  /** A reaction that rolled to lower the damage: what it did, while the rest waits for the Damage button. */
  const [rolled, setRolled] = useState<string | null>(null);
  const { roll } = useDice();
  const cuts = damageCuts(c);
  const apply = (next: typeof c) => { replace(next); setAmount(''); };
  const hurt = (from: typeof c, damage: number) => {
    const next = applyDamage(from, damage);
    const spell = from.spellcasting.concentration;
    // A concentration save still needs answering here; otherwise close at once.
    if (next.spellcasting.concentration && damage > 0) { apply(next); setCheck({ dc: concentrationDC(c.edition, damage), spell, damage }); }
    else applyClose(next);
  };
  const react = (r: Reaction) => {
    const after = spendReaction(c, r);
    if (typeof r.cut !== 'object') { hurt(after, afterCut(r, n)); return; }
    const roll = rollDice(r.cut.dice);
    const left = afterCut(r, n, roll.total);
    replace({ ...after, rollLog: addToLog(after.rollLog, { id: newId(), label: r.name, total: roll.total, detail: diceDetail(roll) }) });
    setRolled(`${r.name}: ${n - left} less damage, ${left ? `${left} left to take` : 'nothing left to take'}.`);
    setAmount(left ? String(left) : '');
  };
  /** Apply and close, so the portrait's reaction is in view. */
  const applyClose = (next: typeof c) => { apply(next); onClose(); };

  useBack(onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Digits typed in Current, Max or Temp belong to that field.
      if (e.target instanceof HTMLInputElement && e.key !== 'Escape') return;
      if (/^[0-9]$/.test(e.key)) setAmount((a) => pressKey(a, e.key as PadKey));
      else if (e.key === 'Backspace') setAmount((a) => pressKey(a, 'back'));
      else if (e.key === 'Escape') onClose();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="scrim hp-scrim" onClick={onClose}>
      <div className="pad hp-pad" role="dialog" aria-label="Change hit points" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <p className="pad-now">
          {c.hp.current} / {maxHp(c)} HP · Temp {c.hp.temp}
        </p>
        <div className={amount ? 'pad-amt' : 'pad-amt empty'} aria-live="polite">{amount || '0'}</div>
        <div className="keys">
          {KEYS.map(({ key, label }) => <button key={key} type="button" className={key === 'back' ? 'key wide' : 'key'} onClick={() => setAmount((a) => pressKey(a, key))} aria-label={key === 'back' ? 'Delete digit' : label}>{label}</button>)}
        </div>
        {!check && rolled && <p className="pad-react" aria-live="polite">{rolled}</p>}
        {!check && !rolled && cuts.some((r) => !r.free) && c.turn.reaction && (
          <div className="psi-row pad-react">
            <div className="grow"><small>Your reaction is used until your next turn ({cuts.filter((r) => !r.free).map((r) => r.name).join(', ')}).</small></div>
            <button type="button" className="ghost" onClick={() => edit((d) => { passTurn(d); })}>New turn</button>
          </div>
        )}
        {!check && !rolled && cuts.filter((r) => r.free || !c.turn.reaction).map((r) => (
          <div key={r.id} className={r.blocked ? 'psi-row pad-react off' : 'psi-row pad-react'}>
            <div className="grow"><b>{r.name}</b><small>{r.hint.replace(/: [^:]*less damage/, '').replace(/: half damage$/, '')}{cuts.length < 3 && !r.free && '; uses your reaction'}{r.blocked && ` (${r.blocked})`}</small></div>
            <button type="button" className="ghost accent" disabled={!ready || !!r.blocked} onClick={() => react(r)}>
              {typeof r.cut === 'object' ? `Roll ${r.cut.dice}` : ready ? `Take ${afterCut(r, n)}` : r.cut === 'half' ? 'Take half' : `Take ${r.cut} less`}
            </button>
          </div>
        ))}
        {check ? (
          <div className="conc-check" role="alert">
            <p><b>Concentration check:</b> you took {check.damage} damage. Make a CON save, DC {check.dc}, to keep {check.spell}. Your CON save: {signed(saveBonus(c, 'con'))}{saveNotes(c, 'concentration').map((x) => `, ${x.replace(/^(.*?): (.*)$/, '$2 ($1)')}`)}.</p>
            <div className="pad-go">
              <button type="button" className="temp conc-roll" onClick={() => { onClose(); roll({ kind: 'save', label: 'Concentration save', ability: 'con', bonus: saveBonus(c, 'con'), keep: { spell: check.spell, dc: check.dc } }); }}>Roll the save</button>
              <button type="button" onClick={() => { setCheck(null); onClose(); }}>Kept it</button>
              <button type="button" className="hurt" onClick={() => { edit((d) => endConcentration(d, 'save')); setCheck(null); onClose(); }}>Lost it (stop)</button>
            </div>
          </div>
        ) : (
          <div className="pad-go hp-go">
            <button type="button" className="hurt" disabled={!ready} onClick={() => hurt(c, n)}>Damage</button>
            <button type="button" className="heal" disabled={!ready} onClick={() => applyClose(applyHealing(c, n))}>Heal</button>
            <button type="button" className="temp" disabled={!ready} onClick={() => applyClose(gainTempHp(c, n))} title="Gain this many temporary HP">Temp</button>
          </div>
        )}
        <div className="pad-fine">
          {/* Above the fields: the sheet grows upwards, so Done stays under the finger that leaves the Max field. */}
          {!!c.byHand?.hp && <p className="hint max-back"><ByHandMark /> Max changed by you. <button type="button" className="link" onClick={() => replace(setMaxHp(c, ruleMaxHp(c)))}>Back to {ruleMaxHp(c)}</button></p>}
          <label>Current <NumInput value={c.hp.current} min={0} max={maxHp(c)} label="Current HP" onChange={(v) => edit((d) => { d.hp.current = v; if (v > 0) d.deathSaves = NO_SAVES; })} /></label>
          <label>Max <NumInput late value={c.locked ? maxHp(c) : c.hp.max} min={1} max={999} label="Max HP" onChange={(v) => replace(setMaxHp(c, v))} /></label>
          <label>Temp <NumInput value={c.hp.temp} min={0} label="Temp HP" onChange={(v) => edit((d) => { d.hp.temp = v; })} /></label>
          <button type="button" className="ghost" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

function Breakdown(props: { title: string; parts: Part[]; total: number; unit: string; note?: string; sometimes?: string[]; onClose: () => void }) {
  return (
    <div className="breakdown" role="region" aria-label={`${props.title} breakdown`}>
      <div className="row"><b className="grow">{props.title}</b><ActButton act="close" label="Close" onClick={props.onClose} /></div>
      <table>
        <tbody>
          {props.parts.map((p, i) => (
            <tr key={i}><td>{p.label}</td><td>{i === 0 ? `${p.value}${props.unit}` : `${signed(p.value)}${props.unit}`}</td></tr>
          ))}
          <tr className="total"><td>Total</td><td>{props.total}{props.unit}</td></tr>
        </tbody>
      </table>
      {props.sometimes?.map((t) => <p key={t} className="hint">Sometimes: {t}</p>)}
      {props.note && <p className="hint">{props.note}</p>}
    </div>
  );
}

/** True while Critical and one second longer, so the frame's red glow can fade out (`--throb` in styles.css). */
function useLowGlow(critical: boolean): boolean {
  const [glowing, setGlowing] = useState(critical);
  if (critical && !glowing) setGlowing(true);
  useEffect(() => {
    if (critical) return;
    const t = setTimeout(() => setGlowing(false), 1000);
    return () => clearTimeout(t);
  }, [critical]);
  return glowing;
}

/**
 * A tap, however slow. Phones turn a held tap into a long press, which gives no click; here it does what a short tap does,
 * also only when the finger lifts.
 */
function useSlowTap(onTap: () => void) {
  const held = useRef(false);
  return {
    onClick: onTap,
    onTouchStart: () => { held.current = false; },
    onTouchCancel: () => { held.current = false; },
    onContextMenu: (e: React.MouseEvent) => {
      if ((e.nativeEvent as PointerEvent).pointerType === 'mouse') return;
      e.preventDefault();
      held.current = true;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      if (!held.current) return;
      held.current = false;
      e.preventDefault(); // no click after this one, which would land on the menu that just opened
      onTap();
    },
  };
}

/** Remembers the last HP and reports a damage/healing reaction (with a counter so it replays) when it changes. */
function useHpReaction(current: number): { kind: 'hit' | 'heal'; n: number } | null {
  const prev = useRef(current);
  const [r, setR] = useState<{ kind: 'hit' | 'heal'; n: number } | null>(null);
  useEffect(() => {
    const kind = hpReaction(prev.current, current);
    prev.current = current;
    if (!kind) return;
    setR((o) => ({ kind, n: (o?.n ?? 0) + 1 }));
    const t = setTimeout(() => setR(null), 1200);
    return () => clearTimeout(t);
  }, [current]);
  return r;
}
