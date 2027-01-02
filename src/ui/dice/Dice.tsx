import { deathParts, deathSave } from '../../lib/dying';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  diceUsed, addToLog, ago, critText, d20Detail, d20From, diceDetail, modeOf, rollDice, rollDie, rollEffects, type CritRule, type D20Kind, type DiceRoll, type RollEffects, type RollMode,
} from '../../lib/dice';
import { newId } from '../../lib/character';
import { compose, dieFaces, dot, rollPath, tilt, rotate, rotationCss, type Vec } from '../../lib/polyhedra';
import { canAim, fateReady, greatWeapon, greatWeaponDice, greatWeaponLine, savageFor, setFate, threeDice } from '../../lib/featEffects';
import { endConcentration } from '../../lib/concentration';
import { answerRelentless, calmed, mightFloor } from '../../lib/rage';
import { checkParts, concentrationSave, critFrom, damageParts, initiativeParts, type Part, saveParts, signed, skillParts, toHitParts } from '../../lib/rules';
import { paySeeking, seekCost } from '../../lib/metamagic';
import { canPay, rollSituations, settle, type RollOption } from '../../lib/situations';
import type { Ability, Character } from '../../lib/types';
import { extraAttack, held, type ExtraAttack } from '../../lib/hands';
import { attackBlocked, extraCost, spendAttack, type AttackCost } from '../../lib/turn';
import { payPsi, psiOffers, psiOutcome, psiPools, psiSave, type PowerId, type PsiOffer } from '../../lib/psionics';
import { passTurn } from '../../lib/passTurn';
import { brutalStrike, toggleBlow } from '../../lib/reckless';
import { divineFury, focusBonus, FURY_TYPES, type FuryType } from '../../lib/zealot';
import { sneakFor, sneakLeft, strikeMax, strikesOf, toggleStrike, type Strike } from '../../lib/sneak';
import type { Edit } from '../types';
import { useBack } from '../back';
import { useEscape } from '../outside';
import { Curl } from '../Curl';

// ---------- settings: simple or 3D dice ----------

export type DiceLook = 'simple' | '3d';
const LOOK_KEY = 'palimpsest.dice.v1';
const readLook = (): DiceLook => { try { return localStorage.getItem(LOOK_KEY) === '3d' ? '3d' : 'simple'; } catch { return 'simple'; } };
let lookNow: DiceLook = readLook();
const lookListeners = new Set<(l: DiceLook) => void>();

export function useDiceLook(): [DiceLook, (l: DiceLook) => void] {
  const [look, setLook] = useState(lookNow);
  useEffect(() => { lookListeners.add(setLook); return () => { lookListeners.delete(setLook); }; }, []);
  const set = (l: DiceLook) => {
    lookNow = l;
    try { localStorage.setItem(LOOK_KEY, l); } catch { /* preview may block storage */ }
    lookListeners.forEach((f) => f(l));
  };
  return [look, set];
}

// ---------- settings: critical hits ----------

const CRIT_KEY = 'palimpsest.crit.v1';
const readCrit = (): CritRule => { try { return localStorage.getItem(CRIT_KEY) === 'max' ? 'max' : 'double'; } catch { return 'double'; } };
let critNow: CritRule = readCrit();

/** What a critical hit does to damage on this device: the rules' double dice (the default) or maximum dice. */
export function useCritRule(): [CritRule, (r: CritRule) => void] {
  const [rule, setRule] = useState(critNow);
  const set = (r: CritRule) => {
    critNow = r;
    try { localStorage.setItem(CRIT_KEY, r); } catch { /* preview may block storage */ }
    setRule(r);
  };
  return [rule, set];
}

// ---------- tap to roll, long-press for more ----------

/** What a long press opens may move the page, so the finger can come up over something else: that click counts for nothing either. */
function skipClick(done: () => void) {
  const click = (e: Event) => { e.preventDefault(); e.stopPropagation(); done(); off(); };
  const off = () => { document.removeEventListener('click', click, true); document.removeEventListener('pointerup', up, true); document.removeEventListener('pointercancel', up, true); };
  const up = () => { window.setTimeout(off, 100); };
  document.addEventListener('click', click, true);
  document.addEventListener('pointerup', up, true);
  document.addEventListener('pointercancel', up, true);
}

/** Tap calls onTap; holding about half a second calls onLong with the element (for a popover). */
export function usePress(onTap: () => void, onLong?: (el: HTMLElement) => void) {
  const timer = useRef<number | null>(null);
  const longFired = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const clear = () => { if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null; } };
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      longFired.current = false;
      if (!onLong) return;
      const el = e.currentTarget;
      start.current = { x: e.clientX, y: e.clientY };
      clear();
      timer.current = window.setTimeout(() => { longFired.current = true; timer.current = null; skipClick(() => { longFired.current = false; }); onLong(el); }, 450);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) clear();
    },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onContextMenu: (e: React.MouseEvent<HTMLElement>) => { if (onLong) { e.preventDefault(); if (!longFired.current) { longFired.current = true; onLong(e.currentTarget); } } },
    onClick: () => { if (longFired.current) { longFired.current = false; return; } onTap(); },
  };
}

// ---------- context ----------

export interface RollRequest {
  kind: D20Kind | 'damage';
  label: string;
  /** d20 tests: the bonus. */
  bonus?: number;
  ability?: Ability;
  /** Damage dice like "1d8+3" (attacks roll it after the to-hit). */
  damage?: string;
  damageType?: string;
  /** Empowered Spell (paid when cast): up to this many damage dice can be rerolled once. */
  empower?: number;
  /** Seeking Spell (2024): a missed spell attack's d20 can be rerolled for 1 sorcery point. */
  seeking?: boolean;
  /** Something besides conditions that gives advantage, in words. */
  advantage?: string;
  /** Lines to show with the result, such as who a twinned spell also hits. */
  notes?: string[];
  /** Skill checks: which skill, for what items do to it. */
  skill?: string;
  /** The attack on the sheet being rolled, for its extra damage. */
  attackId?: string;
  /** What the attack takes of your turn; rolling it spends that. */
  cost?: AttackCost;
  /** The extra attack with the other hand. */
  offHand?: boolean;
  /** A versatile weapon swung with both hands. */
  twoHands?: boolean;
  /** An attack made as a reaction: no off-hand attack after it, and Sneak Attack counts anew, since it is another creature's turn. */
  reaction?: boolean;
  /** A death save: the card counts the result on the sheet. */
  death?: boolean;
  /** The save to keep concentrating after damage: the card ends the spell's concentration when it fails. */
  keep?: { spell: string; dc: number };
  /** The Relentless Rage save at 0 HP: its DC. The card counts the result on the sheet. */
  relentless?: number;
  /** A spell attack. */
  spell?: boolean;
  /** Roll for someone else (a follower): their conditions set advantage/disadvantage instead of yours. */
  who?: { conditions: string[]; exhaustion?: number };
  /** A Psionic Energy die rolled for one of its powers (`damage` holds the dice), already paid for unless it is a bonus to a failed roll. */
  psi?: { pool: string; power: PowerId; bonus: boolean; note?: string };
}

/** The roll for the extra attack with the off-hand weapon. */
export const offHandRoll = (x: ExtraAttack): RollRequest => ({ kind: 'attack', label: `${x.attack.name} (off hand)`, bonus: x.toHit, ability: x.attack.ability, damage: x.damage, damageType: x.attack.damageType, attackId: x.attack.id, offHand: true, cost: extraCost(x) });

interface DiceApi { roll: (r: RollRequest) => void; openDrawer: () => void; /** A roll card is open. */ busy: boolean }
const DiceContext = createContext<DiceApi>({ roll: () => {}, openDrawer: () => {}, busy: false });
export const useDice = () => useContext(DiceContext);

export function DiceProvider({ c, edit, children }: { c: Character; edit: Edit; children: React.ReactNode }) {
  const [req, setReq] = useState<{ r: RollRequest; key: string } | null>(null);
  const [drawer, setDrawer] = useState(false);
  const latest = useRef(edit);
  latest.current = edit;
  const busy = !!req;
  const api = useMemo<DiceApi>(() => ({
    roll: (r) => {
      spend(latest.current, r);
      setDrawer(false); setReq({ r, key: newId() });
    },
    openDrawer: () => { setReq(null); setDrawer(true); },
    busy,
  }), [busy]);
  return (
    <DiceContext.Provider value={api}>
      {children}
      {req?.r.psi && <PsiCard key={req.key} c={c} edit={edit} req={req.r} psi={req.r.psi} onClose={() => setReq(null)} />}
      {req && !req.r.psi && <RollCard key={req.key} c={c} edit={edit} req={req.r} onClose={() => setReq(null)} />}
      {drawer && <DiceDrawer c={c} edit={edit} onClose={() => setDrawer(false)} />}
    </DiceContext.Provider>
  );
}

/** An attack takes the action, bonus action or Nick attack it needs. */
const spend = (edit: Edit, r: RollRequest) => {
  // Rolling initiative gives Boon of Fate back.
  if (r.kind === 'initiative' && !r.who) edit((d) => setFate(d, false));
  if (r.kind === 'attack' && r.cost) edit((d) => { d.turn = { ...spendAttack(d, r.cost!, d.attacks.find((a) => a.id === r.attackId)), struck: true }; });
  else if (r.kind === 'attack' && r.reaction && !r.who) edit((d) => { d.turn = { ...d.turn, struck: true }; });
};

const log = (edit: Edit, e: Parameters<typeof addToLog>[1]) => edit((d) => { d.rollLog = addToLog(d.rollLog, e); });

// ---------- pictures ----------

/** Flat drawings of each die (100 × 100): its outline, the face that carries the number, the other edges, where the number sits, and its height
 *  as a share of the die for one, two and three digits (small enough to keep clear of the lines). */
interface DieDrawing { outline: string; face: string; edges: string; at: [number, number]; font?: [number, number, number] }
const DRAWINGS: Record<number, DieDrawing> = {
  4: { outline: '44,5 97,68 76,93 3,83', face: '44,5 76,93 3,83', edges: '', at: [42, 65] },
  6: { outline: '6,27 27,6 94,6 94,73 73,94 6,94', face: '6,27 73,27 73,94 6,94', edges: 'M73,27 L94,6', at: [39.5, 60.5] },
  8: { outline: '50,3 96,45 83,67 50,97 17,67 4,45', face: '50,3 83,67 17,67', edges: '', at: [50, 47] },
  10: { outline: '50,3 96,42 96,58 50,97 4,58 4,42', face: '50,3 83,58 50,77 17,58', edges: 'M83,58 L96,58 M17,58 L4,58 M50,77 L50,97', at: [50, 49.5], font: [0.34, 0.29, 0.22] },
  12: {
    outline: '50,3 77.6,12 94.7,35.5 94.7,64.5 77.6,88 50,97 22.4,88 5.3,64.5 5.3,35.5 22.4,12', face: '50,20 78.5,40.7 67.6,74.3 32.4,74.3 21.5,40.7',
    edges: 'M50,20 L50,3 M78.5,40.7 L94.7,35.5 M67.6,74.3 L77.6,88 M32.4,74.3 L22.4,88 M21.5,40.7 L5.3,35.5', at: [50, 50],
  },
  20: {
    outline: '50,4 93,28 93,72 50,96 7,72 7,28', face: '50,15 83,71 17,71',
    edges: 'M50,4 L50,15 M93,28 L83,71 M7,28 L17,71 M50,96 L83,71 M50,96 L17,71 M93,72 L83,71 M7,72 L17,71 M93,28 L50,15 M7,28 L50,15', at: [50, 56.3], font: [0.27, 0.27, 0.2],
  },
};
/** A d100 is a ten-sided die; anything unusual is drawn as a d20. */
const drawingOf = (sides: number): DieDrawing => DRAWINGS[sides === 100 ? 10 : sides] ?? DRAWINGS[20];

/** A die drawn with its facets and its number on the front face. */
export function Die(props: { sides: number; value: number | string; tone?: 'teal' | 'gold' | 'dim' | 'rose' | 'psi'; size?: number; spin?: boolean }) {
  const { sides, value, tone = 'teal', size = 76 } = props;
  const { outline, face, edges, at, font = [0.34, 0.34, 0.26] } = drawingOf(sides);
  return (
    <span className={`die tone-${tone} ${props.spin ? 'spin' : ''}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden>
        <polygon points={outline} className="die-face" />
        <polygon points={face} className="die-line" />
        {edges && <path d={edges} className="die-line thin" />}
      </svg>
      <b style={{ left: `${at[0] - 50}%`, top: `${at[1] - 50}%`, fontSize: Math.round(size * font[Math.min(3, Math.max(1, String(value).length)) - 1]) }}>{value}</b>
    </span>
  );
}

/** Numbers that flicker while a die "rolls" (Simple look), then settle. */
function useFlicker(final: number[], sides: number[], ms: number, deps: unknown[]): number[] {
  const [shown, setShown] = useState(final);
  useEffect(() => {
    if (ms <= 0 || matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setShown(final); return; }
    const id = window.setInterval(() => setShown(sides.map((s) => rollDie(s))), 60);
    const stop = window.setTimeout(() => { window.clearInterval(id); setShown(final); }, ms);
    return () => { window.clearInterval(id); window.clearTimeout(stop); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return shown;
}

/** 3D look: real dice (d4 to d20) tumble across the screen and land on the rolled face, then the card shows. */
function Tumble({ dice, onDone }: { dice: { sides: number; value: number }[]; onDone: () => void }) {
  useEffect(() => {
    const reduce = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(onDone, reduce ? 0 : ROLL_MS + 750);
    return () => window.clearTimeout(t);
  }, [onDone]);
  const shown = dice.slice(0, 6);
  const r = shown.length > 4 ? 34 : shown.length > 2 ? 42 : shown.length > 1 ? 54 : 70;
  return (
    <div className="tumble" aria-hidden onClick={onDone}>
      {shown.map((d, i) => (
        <span key={i} className="tumble-die" style={{ ['--i' as string]: i, ['--n' as string]: shown.length, ['--r' as string]: `${r}px` }}>
          <Die3D sides={d.sides} value={d.value} radius={r} delay={i * 50} />
        </span>
      ))}
    </div>
  );
}

const LIGHT: Vec = [-0.35, -0.55, 0.76];
/** How a landed die leans: a d4 turns further, or only its front face would show. */
const leanOf = (sides: number) => (sides === 4 ? tilt(-8, 34) : tilt(-12, 14));
/** The ten-sided shape is narrow for its height, so it is drawn a little larger to match the others. */
const sizeOf = (sides: number) => (sides === 10 || sides === 100 ? 1.18 : 1);
/** Number height on a solid die, as a share of its radius: smaller where the face is narrow or the number is long. */
const fontOf = (faces: number, digits: number) => (faces >= 20 ? 0.31 : faces === 10 ? [0.42, 0.38, 0.29][digits - 1] : faces > 10 ? 0.42 : 0.6);
/** On a triangle the widest room is below the middle, so a d20's numbers sit a little lower (share of the radius). */
const dropOf = (faces: number) => (faces >= 20 ? 0.055 : 0);
const ROLL_MS = 2100;

/** A solid die built from CSS faces; it spins through random turns and lands with `value` facing you. */
export function Die3D({ sides, value, radius: box, delay = 0 }: { sides: number; value: number; radius: number; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [landed, setLanded] = useState(false);
  const faces = dieFaces(sides);
  const n = faces.length;
  const radius = box * sizeOf(sides);
  const target = sides === 100 ? Math.min(n - 1, Math.floor((value - 1) / 10)) : (Math.max(1, value) - 1) % n;
  const rest = useMemo(() => compose(leanOf(sides), faces[target].rest), [faces, target, sides]);
  const gold = sides === 20 && value === 20;
  const label = (i: number) => (i === target ? String(value) : sides === 100 ? `${i * 10}`.padStart(2, '0') : String(i + 1));
  useEffect(() => {
    const el = ref.current;
    if (!el?.animate) return;
    setLanded(false);
    const frames = rollPath(rest).map((m) => ({ transform: rotationCss(m) }));
    const anim = el.animate(frames, { duration: ROLL_MS, delay, easing: 'linear', fill: 'both' });
    anim.onfinish = () => setLanded(true);
    return () => anim.cancel();
  }, [rest, delay]);
  return (
    <div className="die3d" style={{ width: box * 2, height: box * 2 }}>
      <div ref={ref} className="die3d-body" style={{ transform: rotationCss(rest) }}>
        {faces.map((f, i) => {
          const lit = Math.max(0, dot(rotate(rest, f.normal), norm3(LIGHT)));
          const [w, h] = [f.width * radius, f.height * radius];
          return (
            <div key={i} className={`die3d-face ${gold ? 'gold' : ''} ${landed && i === target ? 'landed' : ''}`}
              style={{ width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2, transform: f.transform(radius), clipPath: f.clip, ['--lit' as string]: lit.toFixed(3) }}>
              <span style={{ left: `${f.label.x}%`, top: `calc(${f.label.y}% + ${(dropOf(n) * radius).toFixed(1)}px)`, fontSize: Math.round(radius * fontOf(n, label(i).length)) }}>{label(i)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const norm3 = (v: Vec): Vec => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };

// ---------- result card ----------

const MODE_NAME: Record<RollMode, string> = { normal: 'Normal', adv: 'Advantage', dis: 'Disadvantage' };

function RollCard({ c, edit, req, onClose }: { c: Character; edit: Edit; req: RollRequest; onClose: () => void }) {
  const [look] = useDiceLook();
  const [critRule] = useCritRule();
  const isD20 = req.kind !== 'damage';
  // What items do to this roll: some of it counts by itself, the rest is ticked below the dice.
  const { notes: itemNotes, options } = useMemo(() => (req.who ? { notes: [], options: [] } : rollSituations(c, req)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [req]);
  const effects: RollEffects = useMemo(() => (isD20 ? rollEffects(req.who ? { edition: c.edition, conditions: req.who.conditions, exhaustion: req.who.exhaustion ?? 0 } : { ...c, conditions: calmed(c) }, req.kind as D20Kind, req.ability, req.advantage, itemNotes) : { mode: 'normal', penalty: 0, notes: [] }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [req]);
  const [mode, setMode] = useState<RollMode>(effects.mode);
  const dmgExpr = req.damage ?? '';
  // Sneak Attack is rolled along with the damage and counts once the player adds it.
  const sneak = dmgExpr ? sneakFor(c, req) : null;
  const [sneaked, setSneaked] = useState(false);
  // Cunning Strike: effects paid for with Sneak Attack dice, which are then not rolled.
  const strikes = sneak ? strikesOf(c) : [];
  const [picks, setPicks] = useState<Strike[]>([]);
  const sneakRest = sneak ? sneakLeft(sneak, picks) : '0';
  // Brutal Strike (2024): gives up the advantage of a reckless attack for more damage and an effect.
  const brutal = dmgExpr ? brutalStrike(c, req) : null;
  const [struck, setStruck] = useState(false);
  const [blows, setBlows] = useState<Strike[]>(() => brutal?.strikes.slice(0, 1) ?? []);
  const [brutalTumble, setBrutalTumble] = useState(false);
  const brutalDone = useCallback(() => setBrutalTumble(false), []);
  // Divine Fury (Zealot): extra damage for the first creature hit on each turn of a rage.
  const fury = dmgExpr ? divineFury(c, req) : null;
  const [furious, setFurious] = useState(false);
  const [furyType, setFuryType] = useState<FuryType>(fury?.type ?? 'radiant');
  const [furyTumble, setFuryTumble] = useState(false);
  const furyDone = useCallback(() => setFuryTumble(false), []);
  // Fanatical Focus (Zealot): a failed save rolled again; null = not used on this card.
  const [focused, setFocused] = useState<number | null>(null);
  // Great Weapon Fighting changes low damage dice: every die in the 2024 rules, the weapon's own in the 2014 rules.
  const heavy = !req.who && greatWeapon(c, c.attacks.find((a) => a.id === req.attackId), req.twoHands);
  const critAt = req.who || req.kind !== 'attack' ? 20 : critFrom(c, c.attacks.find((a) => a.id === req.attackId));
  const isCrit = (d20: number[], m: RollMode) => req.kind === 'attack' && d20From(d20, 0, m).kept >= critAt;
  /** The weapon's dice, and those of every extra that can apply (shown and added when ticked). Extras of a natural 20 don't grow on a crit. */
  const weaponDice = (crit: boolean) => { const r = rollDice(dmgExpr, { crit: crit && critRule }); return heavy ? greatWeaponDice(c, r) : r; };
  const extraDice = (expr: string, crit: boolean) => { const r = rollDice(expr, { crit: crit && critRule }); return heavy && c.edition === '2024' ? greatWeaponDice(c, r) : r; };
  const rollDamage = (crit: boolean) => ({
    dmg: dmgExpr ? weaponDice(crit) : null,
    sneak: sneak ? extraDice(sneakRest, crit) : null,
    brutal: brutal ? extraDice(brutal.dice, crit) : null,
    fury: fury ? extraDice(fury.dice, crit) : null,
    extra: Object.fromEntries(options.filter((o) => o.dice).map((o) => [o.id, extraDice(o.dice!, crit && !o.nat20)])) as Record<string, DiceRoll>,
  });
  /** Dice added to the d20 test itself, such as a feat's 1d4: rolled with it, counted when ticked. */
  const rollPlus = () => Object.fromEntries(options.filter((o) => o.plus).map((o) => [o.id, rollDice(o.plus!).total])) as Record<string, number>;
  // Elven Accuracy: a third d20, which only counts with advantage.
  const [three] = useState(() => threeDice(c, req));
  const rollTest = () => Array.from({ length: three ? 3 : 2 }, () => rollDie(20));
  const [round, setRound] = useState(() => {
    const d20 = rollTest();
    return { n: 0, d20, plus: rollPlus(), ...rollDamage(isCrit(d20, effects.mode)) };
  });
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  // A death save counts from the saves before it, so switching to advantage or adding a die works it out anew.
  const [savesBefore] = useState(c.deathSaves);
  const [ids] = useState(() => ({ test: newId(), dmg: newId() }));
  const crit = isCrit(round.d20, mode);
  const offered = options.filter((o) => !o.nat20 || crit || !isD20);
  const isOn = (o: RollOption) => picked[o.id] ?? (o.on && (!o.nat20 || crit));
  const ticked = offered.filter(isOn);
  const bonus = (req.bonus ?? 0) + effects.penalty + (focused ?? 0) + ticked.reduce((n, o) => n + (o.bonus ?? 0), 0);
  // Psionic Energy dice (Soulknife, Psi Warrior) rolled on this card.
  const [psi, setPsi] = useState<PsiRolled[]>([]);
  const psiBonus = psi.filter((x) => x.offer.power.type === 'bonus').reduce((n, x) => n + x.total, 0);
  const psiDamage = psi.filter((x) => x.offer.power.id === 'strike');
  // Boon of Fate: 2d4 added to this roll.
  const [fate, setFated] = useState<number[] | null>(null);
  const fateBonus = fate ? fate[0] + fate[1] : 0;
  // Savage Attacker: both totals of the weapon's dice, the better one counts. Peerless Aim: this miss is a hit.
  const [savage, setSavage] = useState<[number, number] | null>(null);
  const [aimed, setAimed] = useState(false);
  const added = ticked.filter((o) => o.plus);
  const steady = added.filter((o) => o.steady);
  const addedBonus = added.reduce((n, o) => n + round.plus[o.id], 0);
  const rolledTest = isD20 ? d20From(round.d20, bonus + psiBonus + fateBonus + addedBonus, mode) : null;
  // Indomitable Might: a Strength check never comes out lower than the Strength score.
  const might = req.who || req.death ? 0 : mightFloor(c, req, ticked.some((o) => o.id === 'primal'));
  const lifted = !!rolledTest && might > rolledTest.total;
  const test = rolledTest && lifted ? { ...rolledTest, total: might } : rolledTest;
  const death = req.death && test ? deathSave(c, savesBefore, test.kept, test.total) : null;
  const conc = req.keep && test ? concentrationSave(req.keep, test.total) : null;
  const [angry] = useState({ rage: c.rage, relentless: c.relentless, exhaustion: c.exhaustion });
  const stayed = req.relentless && test ? test.total >= req.relentless : null;
  const extras: { o: Pick<RollOption, 'id' | 'type'>; roll: DiceRoll }[] = round.dmg ? ticked.filter((o) => o.dice).map((o) => ({ o, roll: round.extra[o.id] })) : [];
  if (round.dmg && sneaked && round.sneak?.dice.length) extras.push({ o: { id: 'sneak', type: 'sneak' }, roll: round.sneak });
  if (round.dmg && struck && round.brutal) extras.push({ o: { id: 'strike', type: 'Brutal Strike' }, roll: round.brutal });
  if (round.dmg && furious && round.fury) extras.push({ o: { id: 'fury', type: furyType }, roll: round.fury });
  const dmgFlat = (round.dmg?.flat ?? 0) + ticked.reduce((n, o) => n + (o.damageBonus ?? 0), 0);
// A reduced weapon deals at least 1.
  const dmgSum = (round.dmg?.total ?? 0) - (round.dmg?.flat ?? 0) + dmgFlat + extras.reduce((n, e) => n + e.roll.total, 0) + psiDamage.reduce((n, x) => n + x.total, 0);
  const dmgTotal = extras.some((x) => x.roll.total < 0) ? Math.max(1, dmgSum) : dmgSum;
  const [tumbling, setTumbling] = useState(look === '3d');
  const pickMode = (m: RollMode) => {
    setMode(m);
    // A crit appearing or going away changes the damage dice.
    if (dmgExpr && isCrit(round.d20, m) !== crit) { setRound((r) => ({ ...r, ...rollDamage(isCrit(r.d20, m)) })); setSavage(null); }
  };
  /** Tick or untick an option: pays for it, and lets go of another one of its group. */
  const tick = (o: RollOption) => {
    const on = !isOn(o);
    const gone = on && o.group ? offered.filter((x) => x !== o && x.group === o.group && isOn(x)) : [];
    if (on && o.cost && !canPay(gone.reduce((d, x) => { settle(d, x, true); return d; }, structuredClone(c)), o)) return;
    if ([o, ...gone].some((x) => x.cost || x.lasting)) edit((d) => { gone.forEach((x) => settle(d, x, true)); settle(d, o, !on); });
    const next = { ...picked, [o.id]: on, ...Object.fromEntries(gone.map((x) => [x.id, false])) };
    setPicked(next);
    if (o.effect) pickMode(modeOf([...effects.notes, ...options.filter((x) => x.effect && next[x.id])]));
  };
  /** The next attack starts without what was used up; "against a dragon" and the like stay ticked. */
  const nextRoll = () => setPicked((p) => Object.fromEntries(Object.entries(p).filter(([id]) => !options.some((o) => o.id === id && (o.cost || o.nat20)))));

  // Log the roll (same ids while you switch modes on this card). One edit, so the two entries don't overwrite each other.
  useEffect(() => {
    edit((d) => {
      if (death) { d.deathSaves = death.saves; d.hp.current = death.hp; }
      if (stayed !== null) Object.assign(d, { rage: undefined }, answerRelentless({ ...d, rage: focused === null ? angry.rage : { ...angry.rage, focus: true }, exhaustion: angry.exhaustion }, stayed, angry.relentless));
      if (conc?.good) d.spellcasting.concentration = req.keep!.spell;
      else if (conc) endConcentration(d, 'save', req.keep!.spell);
      if (test) d.rollLog = addToLog(d.rollLog, { id: ids.test, label: req.label, total: test.total, detail: d20Detail(test), crit: test.kept === 20, fumble: test.kept === 1 });
      if (round.dmg) d.rollLog = addToLog(d.rollLog, { id: ids.dmg, label: req.kind === 'damage' ? req.label : `${req.label} damage`, total: dmgTotal, detail: [diceDetail({ ...round.dmg, flat: dmgFlat }), ...extras.map((e) => `${e.roll.total < 0 ? '−' : '+'} ${Math.abs(e.roll.total)} ${e.o.type}`), ...psiDamage.map((x) => `+ ${x.total} force`), ...(sneaked ? picks.map((s) => `· ${s.name}`) : []), ...(struck ? blows.map((s) => `· ${s.name}`) : []), crit ? '· crit' : ''].filter(Boolean).join(' '), crit });
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, mode, picked, psi, sneaked, struck, fate, furious, furyType]);

  /** Rolling a weapon attack again is the next attack, so there has to be one left. Spell attacks roll again for each beam or ray. */
  const attackAgain = req.kind === 'attack' && !!(req.cost || req.reaction);
  const canAgain = !attackAgain || (!!req.cost && !attackBlocked(c, req.cost, c.attacks.find((a) => a.id === req.attackId)));
  const again = () => {
    spend(edit, req);
    const d20 = rollTest();
    // Brutal Strike gave up the advantage of one attack only.
    const from = struck ? effects.mode : mode;
    setMode(from);
    setStruck(false);
    setFurious(false);
    setFocused(null);
    setRound((r) => ({ n: r.n + 1, d20, plus: rollPlus(), ...rollDamage(isCrit(d20, from)) }));
    nextRoll();
    setPsi([]);
    setFated(null);
    setSavage(null);
    setAimed(false);
    setSneaked(false);
    setPicks([]);
    setEmp({ sel: [], done: [] });
    if (look === '3d') setTumbling(true);
  };
  const rollDamageAgain = () => { setRound((r) => ({ ...r, ...rollDamage(crit) })); setEmp({ sel: [], done: [] }); setSavage(null); };
  // Empowered Spell: pick damage dice, reroll them once.
  const [emp, setEmp] = useState<{ sel: number[]; done: number[] }>({ sel: [], done: [] });
  const empMax = req.empower ?? 0;
  const empOpen = empMax > 0 && emp.done.length === 0;
  const pickDie = (i: number) => {
    if (!empOpen) return;
    setEmp((e) => ({ ...e, sel: e.sel.includes(i) ? e.sel.filter((x) => x !== i) : e.sel.length < empMax ? [...e.sel, i] : e.sel }));
  };
  const empower = () => {
    if (!round.dmg) return;
    const dice = round.dmg.dice.map((d, i) => (emp.sel.includes(i) ? { ...d, value: rollDie(d.sides) } : d));
    setRound({ ...round, dmg: { ...round.dmg, dice, total: dice.reduce((n, d) => n + d.sign * d.value, 0) + round.dmg.flat + (round.dmg.max ?? 0) } });
    setEmp({ sel: [], done: emp.sel });
  };
  // Seeking Spell: reroll the d20 that counts, once, for 1 sorcery point or as Arcane Apotheosis's free option.
  const seekFor = seekCost(c);
  const [sought, setSought] = useState(false);
  const seek = () => {
    if (seekFor === null || !test) return;
    edit((d) => { const paid = paySeeking(d); d.features = paid.features; d.turn = paid.turn; });
    const i = mode === 'normal' ? 0 : round.d20.indexOf(test.kept);
    setRound((r) => ({ ...r, n: r.n + 1, d20: r.d20.map((v, j) => (j === i ? rollDie(20) : v)) }));
    setSought(true);
  };
  const flickerMs = look === 'simple' ? 450 : 0;
  const d20Shown = useFlicker(round.d20, [20, 20, 20], flickerMs, [round.n]);
  const dmgDice = round.dmg?.dice ?? [];
  const dmgShown = useFlicker(dmgDice.map((d) => d.value), dmgDice.map((d) => d.sides), flickerMs, [round.dmg]);
  const done = useCallback(() => setTumbling(false), []);

  // A natural 1 always misses and a natural 20 always hits, so a die changes neither.
  const psiNow = psiOffers(c, req).filter((o) => !psi.some((x) => x.offer.power.id === o.power.id)
    && (req.kind !== 'attack' || !(test?.kept === 1 || (o.power.type === 'bonus' && test?.kept === 20))));

  const missed = req.kind === 'attack' && test?.kept === 1 && !aimed;
  const fateNow = !!test && !req.who && !fate && !!fateReady(c) && !(req.kind === 'attack' && (test.kept === 1 || test.kept === 20));
  const addFate = () => { edit((d) => setFate(d, true)); setFated([rollDie(4), rollDie(4)]); };
  const savageNow = !!round.dmg && !missed && !savage && savageFor(c, req);
  const savageRoll = () => {
    if (!round.dmg) return;
    if (!req.reaction) edit((d) => { d.turn = { ...d.turn, savage: true }; });
    const other = weaponDice(crit);
    setSavage([round.dmg.total, other.total]);
    if (other.total > round.dmg.total) setRound((r) => ({ ...r, dmg: other }));
  };
  const lowDice = heavy ? greatWeaponLine(c, round.dmg) : '';
  // What the bonus is made of. Left out where it wouldn't match the number, such as a roll asked for with a bonus of its own.
  const made = req.who ? [] : req.kind === 'initiative' ? initiativeParts(c) : req.death ? deathParts(c) : req.kind === 'save' && req.ability ? saveParts(c, req.ability)
    : req.kind === 'check' ? (req.skill ? skillParts(c, req.skill) : req.ability ? checkParts(c, req.ability, 0) : []) : req.kind === 'attack' && req.attackId ? toHitParts(c, req.attackId) : [];
  const madeDmg = req.attackId && round.dmg ? damageParts(c, req.attackId, { extra: req.offHand && !extraAttack(c)?.style, twoHands: req.twoHands }) : [];
  const partsLine = (parts: Part[], total: number) => {
    const some = parts.filter((p) => p.value);
    return some.length > 1 && some.reduce((n, p) => n + p.value, 0) === total ? some.map((p) => `${p.label} ${signed(p.value)}`).join(' · ') : '';
  };
  const madeLine = partsLine(made, req.bonus ?? 0);
  const madeDmgLine = partsLine(madeDmg, round.dmg?.flat ?? 0);
  // Not with disadvantage: neither advantage nor an ally helps then.
  const sneakNow = !!sneak && (sneaked || (!missed && mode !== 'dis'));
  const sneakSpent = !!c.turn.sneak && !req.reaction;
  const [sneakTumble, setSneakTumble] = useState(false);
  const sneakDone = useCallback(() => setSneakTumble(false), []);
  const addSneak = () => {
    if (!req.reaction) edit((d) => { d.turn = { ...d.turn, sneak: true }; });
    // Rolled now: effects may have taken some of the dice.
    setRound((r) => ({ ...r, sneak: rollDice(sneakRest, { crit: crit && critRule }) }));
    setSneaked(true);
    if (look === '3d' && sneakRest !== '0') setSneakTumble(true);
  };
  // Not with disadvantage from anything else, and once a turn.
  const brutalNow = !!brutal && (struck || (!missed && mode !== 'dis' && !c.turn.brutal && !effects.notes.some((n) => n.effect === 'dis')));
  const addBrutal = () => {
    edit((d) => { d.turn = { ...d.turn, brutal: true }; });
    pickMode('normal');
    setStruck(true);
    if (look === '3d') setBrutalTumble(true);
  };
  const furyNow = !!fury && (furious || (!missed && !c.turn.fury));
  const addFury = () => {
    edit((d) => { d.turn = { ...d.turn, fury: true }; });
    setFurious(true);
    if (look === '3d') setFuryTumble(true);
  };
  // The Relentless Rage save may already have ended the rage, so that one goes by the rage before it.
  const focusNow = req.kind === 'save' && !req.who && focused === null ? focusBonus(c, req.relentless ? angry.rage : c.rage) : null;
  const refocus = () => {
    if (!req.relentless) edit((d) => { if (d.rage) d.rage = { ...d.rage, focus: true }; });
    setFocused(focusNow);
    setRound((r) => ({ ...r, n: r.n + 1, d20: rollTest(), plus: rollPlus() }));
    if (look === '3d') setTumbling(true);
  };
  // After an attack with the main hand, the other hand is one tap away.
  const { roll } = useDice();
  const extra = req.kind === 'attack' && req.attackId && !req.offHand && !req.reaction && !req.who ? extraAttack(c) : null;
  const next = extra && c.attacks.find((a) => a.id === req.attackId)?.itemId === held(c).main?.id && !attackBlocked(c, extraCost(extra!)) ? extra : null;

  useEscape(onClose);
  useBack(onClose);

  if (tumbling) {
    const dice = isD20 ? diceUsed(round.d20, mode).map((v) => ({ sides: 20, value: v })) : [...dmgDice, ...extras.flatMap((e) => e.roll.dice)].map((d) => ({ sides: d.sides, value: d.value }));
    if (dice.length) return <Tumble dice={dice} onDone={done} />;
  }

  const kept = test ? (mode === 'normal' ? 0 : round.d20.indexOf(test.kept)) : -1;
  return (
    <div className="roll-backdrop" onClick={onClose}>
      <div className="roll-card" role="dialog" aria-label={`${req.label} roll`} onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="row">
          <b className="roll-title grow">{req.label}</b>
          {isD20 && <span className="muted small">{signed(req.bonus ?? 0)}{req.kind === 'attack' ? ' to hit' : ''}</span>}
          {!isD20 && <span className="muted small">{crit ? critText(dmgExpr, critRule) : dmgExpr} {req.damageType}</span>}
        </div>
        {madeLine && <p className="made-of">{madeLine}</p>}
        {req.notes?.map((n) => <div key={n} className="roll-note good">{n}</div>)}
        {effects.notes.filter((n) => n.effect !== 'info' || !/ on a critical hit, /.test(n.text) || crit).map((n) => <div key={n.text} className={n.effect === 'adv' || n.effect === 'good' ? 'roll-note good' : 'roll-note'}>{n.text}{n.effect === 'adv' || n.effect === 'dis' ? ' (set for you)' : ''}</div>)}

        {test && (
          <>
            <div className="roll-dice">
              {diceUsed(round.d20, mode).map((_, i) => (
                <Die key={i} sides={20} value={d20Shown[i]} spin={flickerMs > 0}
                  tone={mode !== 'normal' && i !== kept ? 'dim' : test.kept === 20 && i === kept ? 'gold' : test.kept === 1 && i === kept ? 'rose' : 'teal'} />
              ))}
            </div>
            {mode !== 'normal' && <p className="muted small center-text">{three && mode === 'adv' ? `Elven Accuracy: ${round.d20[0]}, ${round.d20[1]} and ${round.d20[2]}, the highest counts` : `${MODE_NAME[mode]}: ${diceUsed(round.d20, mode).join(' and ')}, the ${mode === 'adv' ? 'higher' : 'lower'} counts`}</p>}
            {test.kept === 20 && <p className="crit-text">Natural 20{req.kind === 'attack' ? ' · critical hit' : ''}</p>}
            {crit && test.kept < 20 && <p className="crit-text">{test.kept} is a critical hit too</p>}
            {test.kept === 1 && <p className="fumble-text">Natural 1{req.kind === 'attack' ? ' · miss' : ''}</p>}
            <div className="roll-sum"><span>{test.kept} {bonus < 0 ? '−' : '+'} {Math.abs(bonus)}{psiBonus > 0 && <em className="psi-ink"> + {psiBonus}</em>}{fate && <em className="fate-ink"> + {fateBonus}</em>}{added.map((o) => <em key={o.id} className={o.steady ? 'spelled' : 'fate-ink'}> {round.plus[o.id] < 0 ? '−' : '+'} {Math.abs(round.plus[o.id])}</em>)} =</span><b className={test.kept === 20 ? 'gold' : ''}>{test.total}</b></div>
            {steady.length > 0 && <p className="made-of spelled">{steady.map((o) => `${o.source} ${o.label.replace(/^\+/, '')}: ${Math.abs(round.plus[o.id])}`).join(' · ')}</p>}
            {lifted && <p className="made-of">Indomitable Might: {might}, your Strength score, instead of {rolledTest!.total}</p>}
            {conc && <p className={conc.good ? 'death-said good' : 'death-said bad'} aria-live="polite">{conc.text}</p>}
            {stayed !== null && <p className={stayed ? 'death-said good' : 'death-said bad'} aria-live="polite">{stayed ? `DC ${req.relentless}: you stay up with ${c.hp.current} HP and keep raging.` : c.rage ? `DC ${req.relentless}: you stay at 0 HP, but Rage beyond Death keeps you going.` : `DC ${req.relentless}: you fall unconscious, and the rage is over.`}</p>}
            {death && <p className={death.good ? 'death-said good' : 'death-said bad'} aria-live="polite">{death.text}</p>}
            <div className="seg" role="radiogroup" aria-label="Advantage">
              {(['normal', 'adv', 'dis'] as const).map((m) => <button key={m} type="button" role="radio" aria-checked={mode === m} className={mode === m ? 'on' : ''} onClick={() => pickMode(m)}>{MODE_NAME[m]}</button>)}
            </div>
          </>
        )}

        {offered.some((o) => !o.steady) && (
          <div className="roll-opts">
            <small className="muted">{isD20 && !round.dmg ? 'Tick what applies' : 'Tick what applies to this hit'}</small>
            <div className="row wrap filter-chips">
              {offered.filter((o) => !o.steady).map((o) => (
                <button key={o.id} type="button" className={isOn(o) ? 'chip on' : 'chip'} aria-pressed={isOn(o)} disabled={!isOn(o) && !o.group && !canPay(c, o)} onClick={() => tick(o)}>{o.label}{o.source !== req.label && <small> ({o.source})</small>}</button>
              ))}
            </div>
          </div>
        )}

        {round.dmg && (
          <div className={isD20 ? 'roll-dmg card' : 'roll-dmg'}>
            {isD20 && <div className="row"><b className="grow">Damage · {crit ? critText(dmgExpr, critRule) : dmgExpr} {req.damageType}</b>{crit && <span className="tag gold">{critRule === 'max' ? '+ maximum' : 'dice doubled'}</span>}</div>}
            <div className="row wrap dmg-dice">
              {round.dmg.max && <><span className="crit-max">{round.dmg.max}<small> max</small></span><span className="muted">+</span></>}
              {dmgDice.map((d, i) => empMax > 0
                ? <button key={i} type="button" className={`die-pick${emp.sel.includes(i) ? ' on' : ''}${emp.done.includes(i) ? ' redone' : ''}`} disabled={!empOpen} aria-pressed={emp.sel.includes(i)} aria-label={`Die ${i + 1}: ${d.value}`} onClick={() => pickDie(i)}>
                    <Die sides={d.sides} value={dmgShown[i] ?? d.value} size={isD20 ? 40 : 48} spin={flickerMs > 0} tone={emp.done.includes(i) ? 'gold' : emp.sel.includes(i) ? 'rose' : 'teal'} />
                  </button>
                : <Die key={i} sides={d.sides} value={dmgShown[i] ?? d.value} size={isD20 ? 40 : 56} spin={flickerMs > 0} />)}
              {dmgFlat !== 0 && <span className="muted">{dmgFlat < 0 ? '−' : '+'} {Math.abs(dmgFlat)}</span>}
              {extras.map(({ o, roll }) => (
                <span key={o.id} className="dmg-extra"><span className="muted">{roll.total < 0 ? '−' : '+'}</span>{roll.max && <><span className="crit-max">{roll.max}<small> max</small></span><span className="muted">+</span></>}{roll.dice.map((d, i) => <Die key={i} sides={d.sides} value={d.value} size={roll.dice.length > 6 ? 26 : isD20 ? 34 : 44} tone="rose" />)}<span>{roll.dice.length > 1 || roll.flat || roll.max ? `${Math.abs(roll.total)} ` : ''}{o.type}</span></span>
              ))}
              {psiDamage.map((x) => <span key={x.offer.pool.id} className="dmg-extra"><span className="muted">+</span><Die sides={x.offer.pool.sides} value={x.face} size={isD20 ? 34 : 44} tone="psi" />{x.total !== x.face && <span>{x.total}</span>}<span>force</span></span>)}
              <span className="dmg-sum"><span className="muted">=</span> <b className="dmg-total">{dmgTotal}</b></span>
            </div>
            {madeDmgLine && <p className="made-of">{madeDmgLine}</p>}
            {lowDice && <p className="made-of">{lowDice}</p>}
          </div>
        )}

        {round.dmg && empMax > 0 && (
          <div className="row emp-row">
            <span className="grow muted small">{empOpen ? `Empowered: tap up to ${empMax} dice to reroll (low ones first).` : `Empowered: rerolled ${emp.done.length} di${emp.done.length === 1 ? 'e' : 'ce'} (gold).`}</span>
            {empOpen && <button type="button" className="primary" disabled={!emp.sel.length} onClick={empower}>Reroll {emp.sel.length || ''}</button>}
          </div>
        )}
        {test && req.seeking && !sought && seekFor !== null && (
          <div className="row emp-row">
            <span className="grow muted small">Missed? Seeking Spell rerolls the d20.</span>
            <button type="button" className="ghost accent" onClick={seek}>Seeking · {seekFor ? '1 pt' : 'free'}</button>
          </div>
        )}
        {fateNow && <Ask title="Boon of Fate?" text="Add 2d4 to this roll. Comes back when you roll initiative or rest." button="Add 2d4" onClick={addFate} />}
        {fate && <Ask title="Boon of Fate" text={`${fate[0]} and ${fate[1]}: +${fateBonus}.`} />}
        {test && !aimed && test.kept !== 20 && canAim(c, req) && <Ask title="Missed?" text="Combat Prowess turns the miss into a hit, once until your next turn." button="Hit instead" onClick={() => { edit((d) => { d.turn = { ...d.turn, aim: true }; }); setAimed(true); }} />}
        {aimed && <Ask title="It hits" text="Combat Prowess is used until your next turn." />}
        {savageNow && <Ask title="Savage Attacker?" text="On a hit, roll the weapon’s dice again and keep the better roll. Once a turn." button="Roll again" onClick={savageRoll} />}
        {savage && <Ask title="Savage Attacker" text={savage[1] > savage[0] ? `The second roll is better: ${savage[1]}, not ${savage[0]}.` : `You keep the first roll: ${savage[0]}. The second was ${savage[1]}.`} />}
        {brutalTumble && round.brutal && <Tumble dice={round.brutal.dice} onDone={brutalDone} />}
        {brutalNow && <Ask title={struck ? 'Brutal Strike' : 'Brutal Strike?'} text={struck ? `+${round.brutal!.total} damage on a hit. This attack has no advantage.` : `Give up the advantage on this attack. On a hit: ${brutal!.dice} more damage and ${brutal!.max > 1 ? 'up to two effects' : 'one effect'}.`}
          button={struck ? undefined : `Add ${crit ? critText(brutal!.dice, critRule) : brutal!.dice}`} onClick={addBrutal} />}
        {brutalNow && (
          <div className="roll-opts strikes">
            <div className="row wrap filter-chips" role="group" aria-label="Effects of Brutal Strike">
              {brutal!.strikes.map((s) => {
                const on = blows.some((x) => x.id === s.id);
                return <button key={s.id} type="button" className={on ? 'chip on' : 'chip'} aria-pressed={on} onClick={() => setBlows(toggleBlow(blows, s, brutal!.max))}>{s.name.replace(' Blow', '')}</button>;
              })}
            </div>
          </div>
        )}
        {struck && blows.map((s) => <Ask key={s.id} title={s.name} text={s.text} />)}
        {furyTumble && round.fury && <Tumble dice={round.fury.dice} onDone={furyDone} />}
        {furyNow && <Ask title={furious ? 'Divine Fury' : 'Divine Fury?'} text={furious ? `+${round.fury!.total} ${furyType} damage. Used this turn.` : `The first creature you hit each turn takes ${fury!.dice} more ${fury!.choose ? '' : `${furyType} `}damage.`}
          button={furious ? undefined : `Add ${crit ? critText(fury!.dice, critRule) : fury!.dice}`} onClick={addFury} />}
        {furyNow && fury!.choose && (
          <div className="roll-opts strikes">
            <div className="row wrap filter-chips" role="group" aria-label="Divine Fury damage type">
              {FURY_TYPES.map((t) => <button key={t} type="button" className={furyType === t ? 'chip on' : 'chip'} aria-pressed={furyType === t} onClick={() => setFuryType(t)}>{t.charAt(0).toUpperCase() + t.slice(1)}</button>)}
            </div>
          </div>
        )}
        {focusNow !== null && <Ask title="Failed?" text={`Once per rage, Fanatical Focus lets you roll the save again${focusNow ? ` with ${signed(focusNow)}` : ''}. The new roll counts.`} button={focusNow ? `Reroll ${signed(focusNow)}` : 'Reroll'} onClick={refocus} />}
        {focused !== null && <Ask title="Fanatical Focus" text={`This is the new roll${focused ? `, with ${signed(focused)}` : ''}. You can do this once per rage.`} />}
        {sneakTumble && round.sneak && <Tumble dice={round.sneak.dice} onDone={sneakDone} />}
        {sneakNow && (sneaked || !sneakSpent) && (
          <div className="next-off" aria-live="polite">
            <div className="grow">
              <b>{sneaked ? 'Sneak Attack' : 'Sneak Attack?'}</b>
              <p>{sneaked ? `${sneakRest === '0' ? 'All dice given up.' : `+${round.sneak!.total} damage.`} Used this turn.` : `${mode === 'adv' ? 'You have advantage.' : 'You need advantage, or an ally next to the target.'} Once a turn.`}</p>
            </div>
            {!sneaked && <button type="button" className="primary" onClick={addSneak}>{sneakRest === '0' ? 'Use effects' : `Add ${crit ? critText(sneakRest, critRule) : sneakRest}`}</button>}
          </div>
        )}
        {sneakNow && !sneaked && !sneakSpent && strikes.length > 0 && (
          <div className="roll-opts strikes">
            <small className="muted">Cunning Strike: give up dice for {strikeMax(c) > 1 ? 'up to two effects' : 'an effect'}</small>
            <div className="row wrap filter-chips">
              {strikes.map((s) => {
                const on = picks.some((x) => x.id === s.id);
                return <button key={s.id} type="button" className={on ? 'chip on' : 'chip'} aria-pressed={on} disabled={s.cost > parseInt(sneak!, 10)} onClick={() => setPicks(toggleStrike(c, sneak!, picks, s))}>{s.name} <small>−{s.cost}d6</small></button>;
              })}
            </div>
          </div>
        )}
        {sneaked && picks.map((s) => (
          <div key={s.id} className="next-off">
            <div className="grow"><b>{s.name}</b><p>{s.text}</p></div>
          </div>
        ))}
        {sneakNow && !sneaked && sneakSpent && (
          <div className="next-off">
            <p className="grow">Sneak Attack is used this turn.</p>
            <button type="button" className="ghost" onClick={() => edit((d) => { passTurn(d); })}>New turn</button>
          </div>
        )}
        <PsiBlock c={c} edit={edit} attack={req.kind === 'attack'} offers={psiNow} rolled={psi} setRolled={setPsi} />
        {next && (
          <div className="next-off">
            <div className="grow">
              <b>Off-hand attack?</b>
              <p>{next.attack.name} {signed(next.toHit)}, {next.damage} {next.attack.damageType}. {next.nick ? `Same action (${next.nickBy}).` : 'Bonus action.'}</p>
            </div>
            <button type="button" className="primary" onClick={() => roll(offHandRoll(next))}>Roll {next.attack.name}</button>
          </div>
        )}
        <div className="row roll-btns">
          <button type="button" className="grow" onClick={onClose}>Close</button>
          {isD20 && canAgain && !req.death && !req.keep && !req.relentless && <button type="button" className="primary grow2" onClick={again}>{attackAgain ? 'Next attack' : 'Roll again'}</button>}
          {round.dmg && <button type="button" className={isD20 ? 'grow2' : 'primary grow2'} onClick={isD20 ? rollDamageAgain : again}>{isD20 ? 'Damage again' : 'Roll again'}</button>}
        </div>
      </div>
    </div>
  );
}

/** A line on the roll card about something a feat allows, with a button while it can still be used. */
function Ask({ title, text, button, onClick }: { title: string; text: string; button?: string; onClick?: () => void }) {
  return (
    <div className="next-off" aria-live="polite">
      <div className="grow"><b>{title}</b><p>{text}</p></div>
      {button && <button type="button" className="primary" onClick={onClick}>{button}</button>}
    </div>
  );
}

// ---------- Psionic Energy dice ----------

/** A die rolled for an offer: what it showed, and what it adds. `ask` = waiting for the player to say whether it was enough. */
interface PsiRolled { offer: PsiOffer; face: number; total: number; state: 'ask' | 'spent' | 'kept' }

const payFor = (edit: Edit, pool: string, id: PowerId) => edit((d) => {
  const p = psiPools(d).find((x) => x.id === pool);
  if (p) Object.assign(d, payPsi(d, p, id));
});
const leftText = (c: Character, pool: string) => { const p = psiPools(c).find((x) => x.id === pool); return p ? `${p.left} of ${p.max} left` : ''; };
/** From level 7 a Psionic Strike can also push or topple. */
const thrustText = (c: Character, level: number) => (level >= 7 ? `Telekinetic Thrust: STR save DC ${psiSave(c, 'int')}, or prone or moved 10 ft.` : '');

/** Offers a die for this roll. One that adds to a failed roll is only spent when the player says it was enough. */
function PsiBlock({ c, edit, attack, offers, rolled, setRolled }: { c: Character; edit: Edit; attack: boolean; offers: PsiOffer[]; rolled: PsiRolled[]; setRolled: React.Dispatch<React.SetStateAction<PsiRolled[]>> }) {
  const [look] = useDiceLook();
  const [tumble, setTumble] = useState<{ sides: number; value: number } | null>(null);
  const stop = useCallback(() => setTumble(null), []);
  const add = (offer: PsiOffer) => {
    const r = rollDice(offer.dice);
    const bonus = offer.power.type === 'bonus';
    if (!bonus) payFor(edit, offer.pool.id, offer.power.id);
    setRolled((x) => [...x, { offer, face: r.dice[0].value, total: psiOutcome(offer.power.id, r.total).total, state: bonus ? 'ask' : 'spent' }]);
    if (look === '3d') setTumble({ sides: offer.pool.sides, value: r.dice[0].value });
  };
  const answer = (x: PsiRolled, enough: boolean) => {
    if (enough) payFor(edit, x.offer.pool.id, x.offer.power.id);
    setRolled((all) => all.map((y) => (y === x ? { ...y, state: enough ? 'spent' : 'kept' } : y)));
  };
  return (
    <>
      {tumble && <Tumble dice={[tumble]} onDone={stop} />}
      {rolled.map((x) => {
        const bonus = x.offer.power.type === 'bonus';
        return (
          <div key={x.offer.power.id} className="next-off next-psi" aria-live="polite">
            <Die sides={x.offer.pool.sides} value={x.face} size={40} tone="psi" />
            <div className="grow">
              <b>{x.state !== 'ask' ? x.offer.power.name : attack ? 'Does it hit now?' : 'Enough now?'}</b>
              <p>{x.state === 'ask' ? `+${x.total} from ${x.offer.power.name}.` : x.state === 'kept' ? `Die kept, ${leftText(c, x.offer.pool.id)}.` : `${bonus ? `+${x.total}` : `${x.total} force damage`}. ${leftText(c, x.offer.pool.id)}. ${bonus ? '' : thrustText(c, x.offer.pool.level)}`}</p>
            </div>
            {x.state === 'ask' && (
              <div className="psi-ask">
                <button type="button" className="primary" aria-label="Yes, spend the die" onClick={() => answer(x, true)}>Yes</button>
                <button type="button" aria-label="No, keep the die" onClick={() => answer(x, false)}>No</button>
              </div>
            )}
          </div>
        );
      })}
      {offers.map((o) => {
        const bonus = o.power.type === 'bonus';
        return (
          <div key={o.power.id} className="next-off next-psi">
            <Die sides={o.pool.sides} value={o.pool.sides} size={40} tone="psi" />
            <div className="grow">
              <b>{!bonus ? `${o.power.name}?` : attack ? 'Missed?' : 'Failed?'}</b>
              <p>{bonus ? `${o.power.name} adds a die. You only spend it if it helps.` : `Force damage${attack ? ' if it hit' : ''}, once a turn.`} {o.pool.left} of {o.pool.max} left.</p>
            </div>
            <button type="button" className="primary" onClick={() => add(o)}>Add {o.dice}</button>
          </div>
        );
      })}
    </>
  );
}

/** A power rolled from the Psionic dice section: the die and what it comes to. */
function PsiCard({ c, edit, req, psi, onClose }: { c: Character; edit: Edit; req: RollRequest; psi: NonNullable<RollRequest['psi']>; onClose: () => void }) {
  const [look] = useDiceLook();
  const [r] = useState(() => rollDice(req.damage!));
  const [id] = useState(newId);
  const [tumbling, setTumbling] = useState(look === '3d');
  const [answer, setAnswer] = useState<boolean | null>(null);
  const die = r.dice[0];
  const [shown] = useFlicker([die.value], [die.sides], look === 'simple' ? 450 : 0, []);
  const out = psiOutcome(psi.power, r.total);
  const pool = psiPools(c).find((p) => p.id === psi.pool);
  useEffect(() => log(edit, { id, label: req.label, total: out.total, detail: psi.power === 'teleport' ? `${diceDetail(r)} × 10 ft` : diceDetail(r) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []);
  const done = useCallback(() => setTumbling(false), []);
  useEscape(onClose);
  useBack(onClose);
  if (tumbling) return <Tumble dice={[die]} onDone={done} />;
  const say = (enough: boolean) => { if (enough) payFor(edit, psi.pool, psi.power); setAnswer(enough); };
  return (
    <div className="roll-backdrop" onClick={onClose}>
      <div className="roll-card" role="dialog" aria-label={`${req.label} roll`} onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="row"><b className="roll-title grow">{req.label}</b><span className="muted small">{leftText(c, psi.pool)}</span></div>
        <div className="roll-dice"><Die sides={die.sides} value={shown} spin={look === 'simple'} tone="psi" /></div>
        <div className="roll-sum psi-sum">{r.flat !== 0 && <span>{die.value} {r.flat < 0 ? '−' : '+'} {Math.abs(r.flat)} =</span>}<b>{psi.bonus ? `+${out.total}` : out.total}</b><span>{out.text}</span></div>
        {psi.power === 'strike' && pool && pool.level >= 7 && <p className="muted small center-text">{thrustText(c, pool.level)}</p>}
        {psi.bonus && <p className="muted small center-text">{answer === null ? 'Does the roll succeed with it?' : answer ? 'Die spent.' : 'Die kept.'}</p>}
        <div className="row roll-btns">
          {psi.bonus && answer === null
            ? <><button type="button" className="grow" onClick={() => say(false)}>No, keep the die</button><button type="button" className="primary grow" onClick={() => say(true)}>Yes, spend it</button></>
            : <button type="button" className="primary grow" onClick={onClose}>Close</button>}
        </div>
      </div>
    </div>
  );
}

// ---------- the d20 drawer: any dice + roll log ----------

const SIDES = [4, 6, 8, 10, 12, 20, 100];

function DiceDrawer({ c, edit, onClose }: { c: Character; edit: Edit; onClose: () => void }) {
  const [look] = useDiceLook();
  const [sides, setSides] = useState(20);
  const [count, setCount] = useState(1);
  const [mod, setMod] = useState(0);
  const [result, setResult] = useState<{ roll: DiceRoll; label: string; n: number } | null>(null);
  const [tumbling, setTumbling] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const expr = `${count}d${sides}${mod ? (mod > 0 ? `+${mod}` : `${mod}`) : ''}`;
  const roll = () => {
    const r = rollDice(expr);
    setResult({ roll: r, label: expr, n: (result?.n ?? 0) + 1 });
    log(edit, { label: expr, total: r.total, detail: diceDetail(r) });
    if (look === '3d') setTumbling(true);
  };
  const shown = useFlicker((result?.roll.dice ?? []).map((d) => d.value), (result?.roll.dice ?? []).map((d) => d.sides), look === 'simple' ? 450 : 0, [result?.n]);
  const done = useCallback(() => setTumbling(false), []);
  const entries = c.rollLog ?? [];
  useEscape(onClose);
  useBack(onClose);
  useEffect(() => { if (!confirmClear) return; const t = window.setTimeout(() => setConfirmClear(false), 4000); return () => window.clearTimeout(t); }, [confirmClear]);

  return (
    <div className="roll-backdrop" onClick={onClose}>
      {tumbling && result && <Tumble dice={result.roll.dice} onDone={done} />}
      <div className="roll-card drawer" role="dialog" aria-label="Dice" onClick={(e) => e.stopPropagation()}>
        <Curl onClose={onClose} />
        <div className="grab" />
        <div className="row curl-head"><b className="roll-title grow">Dice</b></div>
        <div className="dice-grid">
          {SIDES.map((s) => <button key={s} type="button" className={sides === s ? 'on' : ''} aria-pressed={sides === s} onClick={() => setSides(s)}>d{s}</button>)}
        </div>
        <div className="dice-line">
          <span className="stepper-mini"><button type="button" aria-label="Fewer dice" onClick={() => setCount((n) => Math.max(1, n - 1))}>−</button><b>{count}</b><button type="button" aria-label="More dice" onClick={() => setCount((n) => Math.min(40, n + 1))}>+</button></span>
          <b className="grow dice-expr">d{sides}</b>
          <small className="muted">mod</small><span className="stepper-mini"><button type="button" aria-label="Lower modifier" onClick={() => setMod((m) => Math.max(-20, m - 1))}>−</button><b>{signed(mod)}</b><button type="button" aria-label="Higher modifier" onClick={() => setMod((m) => Math.min(20, m + 1))}>+</button></span>
          <button type="button" className="primary" onClick={roll}>Roll {expr}</button>
        </div>
        {result && !tumbling && (
          <div className="row wrap dmg-dice drawer-result">
            {result.roll.dice.slice(0, 24).map((d, i) => <Die key={i} sides={d.sides} value={shown[i] ?? d.value} size={result.roll.dice.length > 8 ? 34 : 44} spin={look === 'simple'} />)}
            {result.roll.dice.length > 24 && <span className="muted">…</span>}
            {result.roll.flat !== 0 && <span className="muted">{result.roll.flat < 0 ? '−' : '+'} {Math.abs(result.roll.flat)}</span>}
            <span className="muted">=</span><b className="dmg-total">{result.roll.total}</b>
          </div>
        )}
        <div className="row log-head">
          <b className="grow">Roll log</b>
          <span className="muted small">{entries.length > 0 && `Last ${entries.length === 1 ? 'roll' : `${entries.length} rolls`}`}</span>
          {entries.length > 0 && (confirmClear
            ? <button type="button" className="danger small" onClick={() => { edit((d) => { d.rollLog = []; }); setConfirmClear(false); }}>Clear all?</button>
            : <button type="button" className="ghost small" onClick={() => setConfirmClear(true)}>Clear</button>)}
        </div>
        {entries.length === 0 && <p className="hint">Rolls from the sheet and from here show up in this list.</p>}
        <ul className="roll-log">
          {entries.map((e) => (
            <li key={e.id}>
              <b className={e.crit ? 'gold' : e.fumble ? 'rose' : ''}>{e.total}</b>
              <span className="grow">{e.label}<small>{e.detail}</small></span>
              <small className="muted">{ago(e.at)}</small>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** The gold d20 button on the sheet that opens the drawer. */
export function DiceFab() {
  const { openDrawer } = useDice();
  return (
    <button type="button" className="dice-fab" onClick={openDrawer} aria-label="Dice and roll log">
      <svg viewBox="0 0 100 100" width="32" height="32" aria-hidden><polygon points="50,4 93,28 93,72 50,96 7,72 7,28" /><polygon points="50,24 76,66 24,66" /></svg>
    </button>
  );
}

/** A button that rolls on tap and (optionally) shows more on a long press. */
export function RollButton(props: { onTap: () => void; onLong?: (el: HTMLElement) => void; className?: string; label?: string; expanded?: boolean; children: React.ReactNode }) {
  const press = usePress(props.onTap, props.onLong);
  return (
    <button type="button" className={`rollable ${props.className ?? ''}`} aria-expanded={props.expanded} title={props.onLong ? 'Tap to roll · hold for details' : 'Tap to roll'} {...press}>
      {props.label && <span className="sr-only">{props.label}: </span>}
      {props.children}
    </button>
  );
}
