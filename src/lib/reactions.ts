// The reactions a character has: opportunity attacks, reaction spells, and what features and worn items allow. Pure logic, no React.
import { baseName } from './featureUses';
import { held, notEquipped } from './hands';
import { STOPS } from './stops';
import { itemTitle } from './items';
import { castSlots } from './metamagic';
import { isPsychicBlade, psiEdition, payPsi, psiPools, psiPowers, type PowerId } from './psionics';
import { beyondDeath, rageBonus, rageFeature, rageHelps, rageResists } from './rage';
import { abilityMod, attackToHit, holds, profBonus, scaled, signed } from './rules';
import { isReactionSpell } from './spells';
import type { Ability, Attack, Character, Feature, LessDamage, Spell } from './types';

export interface Reaction {
  id: string;
  name: string;
  /** When it can be used and what it does, in a few words. */
  hint: string;
  /** The full rule, when there is more to read. */
  text?: string;
  /** Uses left, which stays in view while the full rule is open. */
  left?: string;
  /** The word on its button. */
  button: string;
  /** Why it can't be used now, such as "no uses left". */
  blocked?: string;
  /** What using it does besides spending the reaction. */
  attack?: Attack;
  unarmed?: Unarmed;
  spell?: Spell;
  roll?: { dice: string; type: string };
  /** How it lowers damage you take: by half, by a number, or by a roll. The HP pad offers these. */
  cut?: 'half' | number | { dice: string };
  /** The feature whose use it spends. */
  pay?: string;
  /** Lowers damage without the reaction. */
  free?: boolean;
  psi?: { pool: string; power: PowerId; dice: string };
}

interface Unarmed { bonus: number; damage: string; ability: Ability }

/** Why the character can't react at all right now, or null. */
export function noReactions(c: Character): string | null {
  if (c.hp.current <= 0 && !beyondDeath(c)) return 'not at 0 HP';
  const stop = STOPS.find((s) => c.conditions.includes(s));
  return stop ? `not while ${stop}` : null;
}

const SPELLS: Record<string, string> = {
  Counterspell: 'when a creature within 60 ft casts a spell',
  'Feather Fall': 'when you or a creature within 60 ft falls',
  'Hellish Rebuke': 'when a creature within 60 ft damages you',
  Shield: 'when an attack hits you: +5 AC until your next turn',
};

/** Only texts far longer than a hint are cut; the full rule is a tap away. */
const clip = (s: string, n = 240): string => (s.length <= n ? s : `${s.slice(0, n).replace(/[\s,;:]+\S*$/, '')}…`);
const lower = (s: string): string => (/^(I|[A-Z]{2})\b/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

/**
 * "When an attacker hits you, you can take a Reaction to halve the damage." → "when an attacker hits you: halve the damage".
 * Null when the text doesn't give this character a reaction (a target that can't take reactions, say).
 */
export function reactionIn(text: string): string | null {
  const flat = text.replace(/\s+/g, ' ');
  for (const raw of flat.split(/(?<=[.!])\s+(?=[A-Z•])|\s*•\s*/)) {
    const s = raw.trim().replace(/[.!]$/, '');
    const m = s.match(/^(.*)\byou (?:can|may|must)(?! see)(?: also| immediately| then)? (.*?)\b(?:your|a|an) reaction\b(.*)$/i);
    // "You can use your action to…; it can't take a reaction": the verb must be close to the word.
    if (!m || /\b(can't|cannot)\b/i.test(m[2])) continue;
    const before = m[1].replace(/^(in addition|additionally|also|starting at \w+ level|beginning at \w+ level|(?:when you reach|at) \w+ level),\s*/i, '')
      // "Shining Wall: When a creature…" and lists: start at the condition.
      .replace(/^.*[:•;]\s*(?=(?:when|whenever|if|immediately|while)\b)/i, '').replace(/[,;\s]+$/, '');
    const verb = m[2].trim();
    const direct = /^(use|take|using|taking|expend|spend)$/i.test(verb);
    // "you can cast Misty Step as a Reaction in response to taking damage"
    if (!direct && !/\b(as|with|using|use|take)$/i.test(verb)) continue;
    const deed = direct ? '' : verb.replace(/\s*\b(as|with|using|and use|and take|use|take)$/i, '').replace(/,$/, '');
    const after = m[3].trim().replace(/^(to|and)\s+/i, '');
    const late = after.match(/^((?:when|if|whenever|immediately after)\b.*?)\s+to\s+(.*)$/i);
    const when = [before, late && !before ? late[1] : ''].filter(Boolean).join(', ');
    const what = [deed, late && !before ? late[2] : after].filter(Boolean).join(' ');
    // "…, potentially causing the attack to miss you" says nothing new.
    return clip((when ? `${lower(when)}${what ? `: ${what}` : ''}` : what).replace(/,\s*potentially (?:causing|turning)\b.*$/i, ''));
  }
  return null;
}

const levelOf = (c: Character, name: string): number => c.classes.find((k) => k.classId === name || k.name.toLowerCase() === name)?.level ?? 0;
const plus = (n: number): string => (n ? (n > 0 ? `+${n}` : String(n)) : '');
const bardDie = (level: number): number => (level >= 15 ? 12 : level >= 10 ? 10 : level >= 5 ? 8 : 6);

/** Features of the free rules with a roll or a number the app can work out. */
const KNOWN: Record<string, (c: Character) => Partial<Reaction> & { hint: string }> = {
  'uncanny dodge': () => ({ hint: 'when an attacker you can see hits you: half damage', cut: 'half' }),
  'deflect attacks': (c) => ({ hint: 'when an attack hits you: less damage', roll: { dice: `1d10${plus(abilityMod(c, 'dex') + levelOf(c, 'monk'))}`, type: 'less damage' } }),
  'deflect missiles': (c) => ({ hint: 'when a ranged weapon hits you: less damage', roll: { dice: `1d10${plus(abilityMod(c, 'dex') + levelOf(c, 'monk'))}`, type: 'less damage' } }),
  'slow fall': (c) => ({ hint: `when you fall: ${5 * levelOf(c, 'monk')} less damage`, cut: 5 * levelOf(c, 'monk') }),
  'fighting style: protection': (c) => ({ hint: 'when a creature you can see attacks someone else within 5 ft of you: disadvantage on the attack', ...(held(c).shield ? {} : { blocked: 'needs a shield' }) }),
  'cutting words': (c) => ({ hint: 'when a creature within 60 ft attacks, checks or rolls damage: take the roll off it', roll: { dice: `1d${bardDie(levelOf(c, 'bard'))}`, type: 'off the roll' } }),
  "giant ancestry: stone's endurance": (c) => ({ hint: 'when you take damage: less damage', roll: { dice: `1d12${plus(abilityMod(c, 'con'))}`, type: 'less damage' } }),
  "stone's endurance": (c) => ({ hint: 'when you take damage: less damage', roll: { dice: `1d12${plus(abilityMod(c, 'con'))}`, type: 'less damage' } }),
  'rage of the gods': (c) => ({ hint: `when a creature within 30 ft would drop to 0 HP: it has ${levelOf(c, 'barbarian')} HP instead, for one of your rages`, ...(c.rage?.gods ? {} : { blocked: 'only in the form it gives' }) }),
  "giant ancestry: storm's thunder": () => ({ hint: 'when a creature within 60 ft damages you', roll: { dice: '1d8', type: 'thunder' } }),
};

/** The feature whose uses a reaction spends: its own, or the one its text names ("a use of your Bardic Inspiration"). */
function payer(c: Character, f: Feature): Feature | null {
  // Its own use is for taking the form; the reaction takes a rage.
  if (/^rage of the gods$/i.test(f.name)) return rageFeature(c);
  if (f.usesMax > 0 && !f.pool) return f;
  const named = c.features.find((x) => x !== f && x.usesMax > 0 && !x.pool && new RegExp(`\\buses? of (?:your |the )?${baseName(x.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(f.description));
  return named ?? (/^giant ancestry:/i.test(f.name) ? c.features.find((x) => /^giant ancestry$/i.test(baseName(x.name)) && x.usesMax > 0) ?? null : null);
}

/** Damage you take that a feature or item lowers, from its words: "halve the damage", "reduce the damage by 1d10 + your Dexterity modifier". */
function cutIn(c: Character, text: string): Reaction['cut'] {
  for (const s of text.replace(/\s+/g, ' ').split(/(?<=[.!])\s+(?=[A-Z])/)) {
    if (!/\breaction\b/i.test(s)) continue;
    // Something that only helps someone else.
    if (/\b(?:another|other) (?:creature|target)|\bally\b|\bother than (?:you|yourself)\b/i.test(s) && !/\byou or\b/i.test(s)) continue;
    if (/\bhalve (?:the|that) (?:attack['’]s )?damage|\bhalve that attack['’]s damage|\bgive yourself resistance to (?:that|the)\b/i.test(s)) return 'half';
    const m = s.match(/\breduce the (?:attack['’]s )?damage (?:you take |taken )?by (\d+d\d+)(?:\s*(?:\+|plus)\s*your (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) modifier)?/i);
    if (m) return { dice: `${m[1]}${m[2] ? plus(abilityMod(c, m[2].slice(0, 3).toLowerCase() as Ability)) : ''}` };
  }
  return undefined;
}

/** What a book's feat takes off damage. */
function lessOf(c: Character, x: LessDamage): Reaction['cut'] {
  if (x.half) return 'half';
  const flat = scaled(c, x.by, x.amount ?? (x.by ? 1 : 0));
  if (!x.dice) return Math.max(0, flat);
  const [n, sides] = x.dice.split('d');
  return { dice: `${x.perProf ? profBonus(c) * (Number(n) || 1) : n}d${sides}${plus(flat)}` };
}

const isMelee = (c: Character, a: Attack): boolean => {
  const w = c.items.find((i) => i.id === a.itemId)?.weapon;
  if (w) return !w.ranged;
  // 2014 Psychic Blades only come with the Attack action.
  if (isPsychicBlade(c, a)) return psiEdition(c) === '2024';
  return !/ammunition/i.test(a.properties) && (/finesse|thrown|reach/i.test(a.properties) || !a.range.trim() || /melee|reach|^\s*(5|10)\b/i.test(a.range));
};

/** The melee attack to react with: the weapon in the main hand, else the first one ready. */
export function meleeAttack(c: Character): Attack | null {
  const away = new Set(notEquipped(c).map((i) => i.id));
  const ready = c.attacks.filter((a) => !(a.itemId && away.has(a.itemId)) && isMelee(c, a));
  const main = held(c).main;
  return ready.find((a) => main && a.itemId === main.id) ?? ready[0] ?? null;
}

/** An Unarmed Strike: 1 + STR, or the Martial Arts die with the better of STR and DEX for a monk. */
function unarmed(c: Character): Unarmed {
  const monk = levelOf(c, 'monk');
  const ability: Ability = monk && abilityMod(c, 'dex') > abilityMod(c, 'str') ? 'dex' : 'str';
  const mod = abilityMod(c, ability);
  const step = monk >= 17 ? 3 : monk >= 11 ? 2 : monk >= 5 ? 1 : 0;
  const rage = ability === 'str' && rageHelps(c) ? rageBonus(c) : 0;
  const damage = monk ? `1d${(c.edition === '2024' ? 6 : 4) + 2 * step}${plus(mod + rage)}` : String(Math.max(0, 1 + mod + rage));
  return { bonus: mod + profBonus(c), damage, ability };
}

const withAttack = (c: Character, a: Attack | null): Pick<Reaction, 'button' | 'attack' | 'unarmed'> => {
  if (a) return { button: `Roll ${signed(attackToHit(c, a.id))}`, attack: a };
  const hand = unarmed(c);
  return { button: `Roll ${signed(hand.bonus)}`, unarmed: hand };
};

/** Every reaction of the character, in the order the list shows them. */
export function reactionsOf(c: Character): Reaction[] {
  const melee = meleeAttack(c);
  const out: Reaction[] = [{ id: 'opportunity', name: 'Opportunity Attack', hint: `when a creature you can see leaves your reach · ${melee?.name ?? 'Unarmed Strike'}`, ...withAttack(c, melee) }];

  for (const f of c.features) {
    const name = baseName(f.name);
    const key = name.toLowerCase().replace(/’/g, "'");
    // The parent lists every giant's gift; the chosen one is its own feature. Psionic Power has its own lines below.
    if (key === 'giant ancestry' || key === 'psionic power') continue;
    const known = KNOWN[key]?.(c);
    const less = f.lessDamage?.find((x) => x.reaction && holds(c, x));
    const hint = known?.hint ?? reactionIn(f.description) ?? less?.when;
    if (!hint) continue;
    const pay = payer(c, f);
    const left = pay ? pay.usesMax - pay.usesUsed : 0;
    const strikes = !known && /\bmake (?:a|one) melee (?:weapon )?attack|\battack that creature\b/i.test(f.description);
    const cut = known ? known.cut ?? (known.roll?.type === 'less damage' ? { dice: known.roll.dice } : undefined) : less ? lessOf(c, less) : cutIn(c, f.description);
    out.push({
      id: `feature:${f.id}`, name: name.replace(/^(Giant Ancestry|Fighting Style): /, ''), hint: pay && !pay.unlimited ? `${hint} · ${left} left` : hint, text: f.description,
      ...(pay && !pay.unlimited ? { left: `${left} left` } : {}),
      ...(strikes ? withAttack(c, melee) : { button: known?.roll ? `Roll ${known.roll.dice}` : 'Use' }),
      ...(known?.roll ? { roll: known.roll } : {}),
      ...(cut ? { cut } : {}),
      ...(known?.blocked ? { blocked: known.blocked } : {}),
      ...(pay && !pay.unlimited ? { pay: pay.id, ...(left <= 0 ? { blocked: 'no uses left' } : {}) } : {}),
    });
  }

  for (const pool of psiPools(c)) {
    for (const p of psiPowers(c, pool)) {
      if (p.id !== 'field') continue;
      out.push({ id: `psi:${pool.id}:${p.id}`, name: p.name, hint: `when you or a creature within 30 ft takes damage: less damage · ${pool.left} dice left`, button: `Roll d${pool.sides}`, psi: { pool: pool.id, power: p.id, dice: p.dice }, cut: { dice: p.dice }, ...(p.blocked ? { blocked: p.blocked } : {}) });
    }
  }

  for (const s of c.spells) {
    if (!isReactionSpell(s) || (s.level > 0 && !s.prepared)) continue;
    const slots = castSlots(c, s);
    const said = (s.castingTime ?? '').replace(/^\s*(1 )?reaction\s*,?\s*(which you take\s*)?/i, '');
    const when = SPELLS[s.name] ?? (said ? clip(said) : 'cast as a reaction');
    out.push({ id: `spell:${s.id}`, name: s.name, hint: s.level > 0 && slots.length ? `${when} · ${slots.length > 1 ? 'slots' : 'slot'}: ${slots.map((x) => x.label).join(', ')}` : when, button: 'Cast', spell: s, ...(c.rage ? { blocked: 'not while raging' } : s.level > 0 && !slots.length ? { blocked: 'no slots left' } : {}) });
  }

  for (const i of c.items) {
    if (!i.equipped || (i.requiresAttunement && !i.attuned) || !i.description) continue;
    const hint = reactionIn(i.description);
    if (!hint) continue;
    const cut = cutIn(c, i.description);
    out.push({ id: `item:${i.id}`, name: itemTitle(i), hint, text: i.description, button: 'Use', ...(cut ? { cut } : {}) });
  }
  return out;
}

/** Use one: the reaction is gone until the next turn, and what it costs is paid. A spell is paid for by casting it. */
export function spendReaction(c: Character, r: Reaction): Character {
  if (r.blocked || (!r.free && (c.turn.reaction || noReactions(c)))) return c;
  let next = c;
  const pool = r.psi && psiPools(c).find((p) => p.id === r.psi!.pool);
  if (pool) next = payPsi(c, pool, r.psi!.power);
  if (r.pay) next = { ...next, features: next.features.map((f) => (f.id === r.pay ? { ...f, usesUsed: f.usesUsed + 1 } : f)) };
  if (r.free) return next;
  return { ...next, turn: { ...next.turn, reaction: true, reacted: r.id } };
}

/** Reactions that lower damage you take, for the HP pad. */
export const damageCuts = (c: Character): Reaction[] => [
  ...(rageHelps(c) ? [{ id: 'rage', name: 'Rage', hint: rageResists(c), button: 'Use', cut: 'half', free: true } as Reaction] : []),
  ...(noReactions(c) ? [] : reactionsOf(c).filter((r) => r.cut)),
  // Feats that lower damage by themselves, such as armor that takes the edge off every hit.
  ...c.features.flatMap((f) => (f.lessDamage ?? []).filter((x) => !x.reaction && holds(c, x)).map((x, i): Reaction => ({
    id: `less:${f.id}:${i}`, name: baseName(f.name), hint: [x.when, x.uses && `${f.usesMax - f.usesUsed} left`].filter(Boolean).join(' · '), button: 'Use', cut: lessOf(c, x), free: true,
    ...(x.uses ? { pay: f.id, ...(f.usesUsed >= f.usesMax ? { blocked: 'no uses left' } : {}) } : {}),
  }))),
];

/** The damage left after a cut; `rolled` is what the dice showed. */
export function afterCut(r: Reaction, damage: number, rolled = 0): number {
  if (r.cut === 'half') return Math.floor(damage / 2);
  // Protective Field always takes off at least 1.
  const off = typeof r.cut === 'number' ? r.cut : r.psi ? Math.max(1, rolled) : rolled;
  return Math.max(0, damage - Math.max(0, off));
}
