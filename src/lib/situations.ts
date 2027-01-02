// What depends on the situation when dice are rolled: advantage and disadvantage from items, bonuses that only count
// sometimes ("against spells"), extra damage on a hit and magic ammunition. Pure logic, no React.
import { hitIsOn } from './itemEffects';
import { isAway } from './containers';
import { itemTitle } from './items';
import type { D20Kind, RollEffects } from './dice';
import { takeOff } from './onYou';
import { hasNoAmount, modText, onHitText } from './items';
import { rageSituations } from './rage';
import { recklessSituations } from './reckless';
import { ELVEN, featNamed, featSituations } from './featEffects';
import { abilityMod, holds, modifierSources, scaled, totalLevel, weaponFits, weaponKey } from './rules';
import type { Ability, Character, Feature, Item, ItemModifier, OnHit, OnYou } from './types';

/** What is being rolled, for finding what applies to it. */
export interface RollContext { kind: D20Kind | 'damage'; ability?: Ability; skill?: string; attackId?: string; spell?: boolean; damage?: string; damageType?: string; label?: string; reaction?: boolean; death?: boolean; keep?: { spell: string; dc: number } }

/** Something the player can tick on the roll card. */
export interface RollOption {
  id: string;
  label: string;
  source: string;
  effect?: 'adv' | 'dis';
  /** Added to the d20 test. */
  bonus?: number;
  /** Added to the damage. */
  damageBonus?: number;
  dice?: string;
  /** Rolled and added to the d20 test ("1d4"). */
  plus?: string;
  /** Damage type of the extra dice. */
  type?: string;
  /** Only on a natural 20. */
  nat20?: boolean;
  /** Ticked to begin with (natural 20 ones: once a 20 is rolled). */
  on: boolean;
  /** What ticking it uses up. */
  cost?: { itemId?: string; charges?: number; qty?: number; featureId?: string; uses?: number; spell?: OnYou };
  /** From a spell on you that always counts: said in a line, not ticked. */
  steady?: boolean;
  /** A switch on the item itself, remembered between rolls. */
  lasting?: { itemId: string; hit: number };
  group?: string;
}

/** Does a bonus target ("saves", "save:dex", "skill:stealth"…) apply to this roll? */
function applies(target: string, x: RollContext): boolean {
  const check = x.kind === 'check' || x.kind === 'initiative';
  switch (target) {
    case 'attack': return x.kind === 'attack';
    case 'spell-attack': return x.kind === 'attack' && !!x.spell;
    case 'spell-damage': return !!x.spell && (x.kind === 'attack' || x.kind === 'damage');
    case 'damage': return (x.kind === 'attack' || x.kind === 'damage') && !!x.attackId;
    case 'saves': return x.kind === 'save';
    case 'death': return !!x.death;
    case 'checks': return check;
    case 'initiative': return x.kind === 'initiative';
    default: {
      const [what, which] = target.split(':');
      return what === 'save' ? x.kind === 'save' && which === x.ability : what === 'check' ? check && which === x.ability : what === 'skill' ? x.kind === 'check' && which === x.skill : false;
    }
  }
}

const NEEDS_AMMO: [RegExp, RegExp][] = [[/crossbow/, /bolt/], [/bow/, /arrow/], [/sling/, /sling/], [/blowgun/, /needle/], [/pistol|musket/, /firearm/]];
/** Can this weapon shoot this ammunition? Ammunition of an unknown kind goes with any weapon that needs some. */
function shoots(weapon: Item, ammo: Item): boolean {
  if (!weapon.weapon?.properties.includes('Ammunition')) return false;
  const w = weaponKey(weapon.baseId ?? weapon.srdId ?? weapon.name), a = `${ammo.baseId ?? ''} ${ammo.srdId ?? ''} ${ammo.name}`.toLowerCase();
  const known = NEEDS_AMMO.some(([, x]) => x.test(a));
  const need = NEEDS_AMMO.find(([x]) => x.test(w))?.[1];
  return !known || !need || need.test(a);
}

/** Dice that grow with the character's level. */
export const diceNow = (grows: Record<string, string> | undefined, level: number): string | undefined =>
  Object.entries(grows ?? {}).filter(([l]) => Number(l) <= level).sort((a, b) => Number(b[0]) - Number(a[0]))[0]?.[1];
/** The feature whose uses pay for this: itself, or the feat it was picked for. */
const payer = (c: Character, f: Feature): Feature | undefined => [f, c.features.find((x) => x.id === f.from)].find((x) => x?.usesMax);
/** "+1d4 radiant", "−1d4". */
export const diceWord = (dice: string, type = ''): string => `${dice.startsWith('-') ? `−${dice.slice(1)}` : `+${dice}`}${type ? ` ${type}` : ''}`;
const attunedIfNeeded = (i: Item) => !i.requiresAttunement || i.attuned;

const aboutConcentration = (when?: string) => /concentrat/i.test(when ?? '');
/** Features that only say it in their text, such as the Eldritch Mind invocation: advantage on the save to keep concentrating. */
const mindful = (c: Character): string[] => (c.features ?? []).filter((f) => !f.modifiers?.some((m) => aboutConcentration(m.when))
  && /advantage on constitution saving throws (that )?you make to (maintain|keep) (your )?concentration/i.test(f.description ?? ''))
  .map((f) => `${f.name.replace(/^Eldritch Invocation: /, '')}: advantage`);

/** Everything items and feats do to this roll: `notes` count by themselves, `options` are for the player to tick. */
export function rollSituations(c: Character, x: RollContext): { notes: RollEffects['notes']; options: RollOption[] } {
  const notes: RollEffects['notes'] = [];
  const options: RollOption[] = [];
  const attack = x.attackId ? c.attacks.find((a) => a.id === x.attackId) : undefined;
  const weapon = attack?.itemId ? c.items.find((i) => i.id === attack.itemId) : undefined;

  const replaced = modifierSources(c).flatMap((s) => s.modifiers!.flatMap((m) => m.instead?.toLowerCase() ?? []));
  modifierSources(c).forEach((src, i) => src.modifiers!.forEach((given, j) => {
    const m = given.grows ? { ...given, dice: diceNow(given.grows, totalLevel(c)) ?? given.dice } : given;
    const side = /^(adv|dis):(.+)$/.exec(m.target);
    // The rest is in the numbers already.
    if (!side && !m.when && !m.dice && !m.uses) return;
    if (m.itemId && m.itemId !== weapon?.id) return;
    if (m.dice && !m.instead && replaced.some((r) => src.name.toLowerCase().includes(r))) return;
    if (m.target === 'crit' || !holds(c, m) || (m.only && !weaponFits(c, attack, m.only))) return;
    if (m.with === 'this' && src !== weapon) return;
    if (m.with === 'other' && (!attack || src === weapon)) return;
    if (!applies(side ? side[2] : m.target, x)) return;
    // The save to keep concentrating: what is said to be for that counts by itself.
    const fits = !m.when || (!!x.keep && aboutConcentration(m.when));
    if (side && fits && !m.uses) { notes.push({ text: `${src.name}: ${side[1] === 'adv' ? 'advantage' : 'disadvantage'}`, effect: side[1] as 'adv' | 'dis' }); return; }
    const damage = m.target === 'damage' || m.target === 'spell-damage';
    const amount = scaled(c, m.by, m.amount);
    const pay = m.uses && 'usesMax' in src ? payer(c, src as Feature) : undefined;
    if (m.uses && 'usesMax' in src && !pay) return;
    const spend = pay ? { featureId: pay.id, uses: m.uses } : m.once ? { spell: c.onYou!.find((o) => o.name === src.name)! } : undefined;
    options.push({
      id: `m${i}.${j}`, source: src.name, on: (!!m.dice || !!m.when) && fits && !m.uses && !m.once, ...('spell' in src && m.dice && !damage && fits && !m.once ? { steady: true } : {}),
      ...(side ? { effect: side[1] as 'adv' | 'dis' } : m.dice ? (damage ? { dice: m.dice, type: m.type || x.damageType || 'damage' } : { plus: m.dice }) : damage ? { damageBonus: amount } : { bonus: amount, ...(m.damage ? { damageBonus: m.damage } : {}) }),
      ...(spend ? { cost: spend } : {}),
      label: [side ? (side[1] === 'adv' ? 'Advantage' : 'Disadvantage') : m.dice ? diceWord(m.dice, damage ? m.type || 'damage' : m.once ? 'once' : '') : `${amount < 0 ? '−' : '+'}${Math.abs(amount)}${damage ? ' damage' : ''}${m.damage ? ` to hit, +${m.damage} damage` : ''}`, m.when, pay && `(${pay.usesMax - pay.usesUsed} left)`].filter(Boolean).join(' '),
    });
  }));
  // The roll card does Elven Accuracy itself, with a third d20.
  const elven = featNamed(c, ELVEN);
  for (const f of c.features ?? []) for (const r of f.reminders ?? []) {
    if (f === elven && (r.on === 'attack' || r.on === 'spell-attack')) continue;
    if ((r.only && !weaponFits(c, attack, r.only)) || (r.on === 'crit' ? x.kind !== 'attack' : !applies(r.on, x))) continue;
    notes.push({ text: `${f.name}: ${r.on === 'crit' ? 'on a critical hit, ' : ''}${r.text}`, effect: 'info' });
  }

  // Armor that is noisy: disadvantage on Dexterity (Stealth) checks.
  if (x.skill === 'stealth') for (const a of c.items) if (a.equipped && a.armor?.stealthDis) notes.push({ text: `${a.name}: disadvantage on Stealth`, effect: 'dis' });

  // Spells that only ask for a save don't hit, so they get none of it.
  const spellHit = !attack && !!x.spell && x.kind === 'attack';
  if (spellHit || (attack && (x.kind === 'attack' || x.kind === 'damage'))) {
    const ownType = (attack ? attack.damageType : x.damageType) || 'damage';
    /** Does this extra damage go with the attack being rolled? A spell attack rolled without its damage gets a line instead of dice. */
    const goesWith = (o: OnHit, source: string, dice = o.dice): boolean => {
      if (spellHit ? !o.hits : o.hits === 'spells') return false;
      if (!spellHit || !dice || x.damage) return true;
      notes.push({ text: `${source}: ${onHitText({ ...o, dice, type: o.type || 'damage' })} on a hit`, effect: 'info' });
      return false;
    };
    const add = (it: Item, list: OnHit[] | undefined, uses?: RollOption['cost']) => list?.forEach((given, k) => {
      if (attack && !weaponFits(c, attack, given.only)) return;
      const o = given.grows ? { ...given, dice: diceNow(given.grows, totalLevel(c)) ?? given.dice } : given;
      if (!goesWith(o, it.name)) return;
      const flat = o.by ? scaled(c, o.by, 1) : 0;
      options.push({
        id: `h${it.id}.${k}`, source: it.name, label: flat && !o.dice ? `+${flat} ${o.type || ownType}${o.when ? ` ${o.when}` : ''}` : onHitText(o), dice: o.dice, type: o.dice ? o.type || ownType : undefined, ...(o.bonus ? { bonus: o.bonus } : {}), ...(o.bonus || flat ? { damageBonus: (o.bonus ?? 0) + flat } : {}),
        nat20: o.auto === 'nat20' || undefined, on: o.auto === 'always' || (o.auto === 'nat20' && !o.ask) || hitIsOn(it, o),
        cost: uses ?? (o.charges && it.charges ? { itemId: it.id, charges: o.charges } : undefined), ...(o.lasting ? { lasting: { itemId: it.id, hit: k } } : {}), ...(o.group ? { group: `${it.id}.${o.group}` } : {}),
      });
    });
    if (weapon && attunedIfNeeded(weapon)) add(weapon, weapon.onHit);
    for (const it of c.items) {
      if (it === weapon) continue;
      if (it.kind === 'ammunition') {
        if (!weapon || !shoots(weapon, it) || it.qty < 1 || isAway(c, it)) continue;
        if (it.magicBonus) options.push({ id: `a${it.id}`, source: itemTitle(it), label: `+${it.magicBonus} to hit and damage`, bonus: it.magicBonus, damageBonus: it.magicBonus, on: false, cost: { itemId: it.id, qty: 1 }, group: 'ammo' });
        add(it, it.onHit?.map((o) => ({ ...o, hits: undefined, group: 'ammo' })), { itemId: it.id, qty: 1 });
      } else if ((!it.weapon || spellHit) && it.equipped && attunedIfNeeded(it)) add(it, it.onHit);
    }
    for (const f of c.features ?? []) f.onHit?.forEach((o, k) => {
      const pay = o.uses ? payer(c, f) : undefined;
      if ((attack && !weaponFits(c, attack, o.only)) || (o.uses && !pay)) return;
      const dice = diceNow(o.grows, totalLevel(c)) ?? o.dice;
      if (!goesWith(o, f.name, dice)) return;
      const flat = o.by ? scaled(c, o.by, o.bonus ?? 1) : 0;
      options.push({
        id: `f${f.id}.${k}`, source: f.name, label: `+${[dice, flat || '', dice ? o.type || ownType : 'damage'].filter(Boolean).join(' ')}${o.when ? ` ${o.when}` : ''}${pay ? ` (${pay.usesMax - pay.usesUsed} left)` : ''}`,
        ...(dice ? { dice, type: o.type || ownType } : {}), ...(flat ? { damageBonus: flat } : {}),
        nat20: o.auto === 'nat20' || undefined, on: o.auto === 'always' || (o.auto === 'nat20' && !o.ask), ...(pay ? { cost: { featureId: pay.id, uses: o.uses } } : {}), ...(o.group ? { group: `${f.id}.${o.group}` } : {}),
      });
    });
    // Every pick of magic ammunition is one piece shot, whatever item it comes from.
    for (const o of options) if (o.group?.endsWith('.ammo')) o.group = 'ammo';
  }
  if (x.keep) for (const text of mindful(c)) notes.push({ text, effect: 'adv' });
  const feats = featSituations(c, x);
  const reckless = recklessSituations(c, x);
  const rage = rageSituations(c, x, (a) => abilityMod(c, a));
  return { notes: [...notes, ...rage.notes, ...reckless.notes, ...feats.notes], options: [...options, ...rage.options, ...reckless.options, ...feats.options] };
}

/** Is there enough left to pay for an option? */
export function canPay(c: Character, o: RollOption): boolean {
  if (o.cost?.spell) return !!c.onYou?.some((x) => x.name === o.cost!.spell!.name);
  if (o.cost?.featureId) { const f = c.features.find((x) => x.id === o.cost!.featureId); return !!f && f.usesMax - f.usesUsed >= (o.cost.uses ?? 1); }
  const it = o.cost && c.items.find((i) => i.id === o.cost!.itemId);
  if (!o.cost) return true;
  return !!it && (o.cost.qty ? it.qty >= o.cost.qty : !!it.charges && it.charges.max - it.charges.used >= (o.cost.charges ?? 0));
}

/** Pay for an option, or (`back`) take the payment back; also flips a lasting switch. Changes `d`. */
export function settle(d: Character, o: RollOption, back = false): void {
  const spell = o.cost?.spell;
  if (spell) {
    // Used up, the spell is over, and so is your concentration on it.
    d.onYou = back ? [...(d.onYou ?? []), spell] : takeOff(d, spell.name).onYou;
    if (spell.conc) d.spellcasting.concentration = back ? spell.name : '';
    return;
  }
  const f = o.cost?.featureId ? d.features.find((x) => x.id === o.cost!.featureId) : undefined;
  if (f) f.usesUsed = Math.min(f.usesMax, Math.max(0, f.usesUsed + (back ? -1 : 1) * (o.cost!.uses ?? 1)));
  const it = d.items.find((i) => i.id === (o.cost?.itemId ?? o.lasting?.itemId));
  if (!it) return;
  if (o.lasting) it.onHit = it.onHit?.map((h, k) => (k === o.lasting!.hit ? { ...h, on: !back } : h));
  if (o.cost?.qty) it.qty = Math.max(0, it.qty + (back ? 1 : -1) * o.cost.qty);
  if (o.cost?.charges && it.charges) it.charges = { ...it.charges, used: Math.min(it.charges.max, Math.max(0, it.charges.used + (back ? -1 : 1) * o.cost.charges)) };
}

/** Extra dice that count on every hit right now ("1d6 cold"), for the damage shown on the Combat page. */
export function steadyExtra(c: Character, attackId: string): string {
  return rollSituations(c, { kind: 'damage', attackId }).options.filter((o) => o.on && !o.nat20 && o.dice).map((o) => `${o.dice} ${o.type}`).join(' + ');
}

/** What feats and items do to one kind of roll the app doesn't make itself, in words: death saves, or keeping concentration. */
export const saveNotes = (c: Character, what: 'death' | 'concentration'): string[] =>
  [...modifierSources(c).flatMap((s) => s.modifiers!.filter((m) => holds(c, m) && (what === 'death' ? /^((adv|dis):)?death$/.test(m.target) : /(^|:)(saves|save:con)$/.test(m.target) && (hasNoAmount(m.target) || m.when || m.dice) && (!m.when || /concentrat/i.test(m.when))))
    .map((m) => `${s.name}: ${what === 'death' && m.target !== 'death' ? (m.target[0] === 'a' ? 'advantage' : 'disadvantage') : m.by ? `+${scaled(c, m.by, m.amount)}` : modText({ ...m, when: undefined }).replace(/ on .*$/, '').toLowerCase()}`)), ...(what === 'concentration' ? mindful(c) : [])];

/** What changes your Armor Class or attacks against you in some situations, for the AC breakdown. */
export const acSituations = (c: Character): string[] =>
  modifierSources(c).flatMap((s) => s.modifiers!.filter((m: ItemModifier) => (m.target === 'ac' && m.when) || m.target === 'dis:attacked' || m.target === 'adv:attacked')
    .map((m) => `${s.name}: ${m.target === 'ac' ? `${m.amount < 0 ? '' : '+'}${scaled(c, m.by, m.amount)} AC ${m.when}` : modText(m).replace(/^Attacks/, 'attacks')}`));
