import { idRules } from './editions';
import { rollDice } from './dice';
import { charLevel, isSpellAttack, spellBeams, spellDamage, spellDamageType, spellSave } from './metamagic';
import { noteCast } from './onYou';
import { syncItemAttack, useCharges } from './items';
import { profBonus, signed, spellAttack, spellSaveDC } from './rules';
import { LEVEL_LABEL, srdSpell } from './spells';
import type { SrdSpell } from './srd';
import { spellBlocked, spendSpell } from './turn';
import type { Character, Item, ItemCast, Spell } from './types';

/** A spell a magic item can cast, read from the item's rules text (free rules, books and custom items alike). */
export interface ItemSpell {
  spell: SrdSpell;
  /** Charges it takes; 0 = as often as you like. */
  cost: number;
  /** The level it is cast at with `cost` charges. */
  level: number;
  /** One level higher for every further charge, up to this many charges. */
  upTo?: number;
  /** The item's own save DC and attack bonus; without them it goes by yours. */
  dc?: number;
  attack?: number;
  /** The item says how long casting takes; otherwise the spell's own casting time. */
  time?: 'Action' | 'Bonus Action';
  /** Without charges but not at will either ("once until the next dawn"): the app doesn't count these. */
  limited?: boolean;
  /** The item says this spell needs no concentration. */
  free?: boolean;
}

/** What the player can pick for one casting: how many charges, and the level that gives. */
export interface ItemCasting { cost: number; level: number }

/** Texts that need more than charges to cast (a check, a broken gem), or that say who else casts. The card's text covers them. */
const NOT = ['Amulet of the Planes', 'Helm of Brilliance', 'Necklace of Prayer Beads', 'Candle of Invocation', 'Robe of Stars', 'Wand of Wonder', 'Deck of Many Things', 'Mysterious Deck', 'Efreeti Bottle', 'Hat of Many Spells', 'Potion of Animal Friendship', 'Silver Raven Figurine of Wondrous Power'];

/** Spells whose limit in the text belongs to another property of the item. */
const AT_WILL: Record<string, string[]> = { 'Rod of Alertness': ['*'], 'Crystal Ball of Telepathy': ['Scrying'], 'Helm of Telepathy 2014': ['Detect Thoughts'] };

const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]");
const lvl = (s: string): number | undefined => { const m = s.match(/\blevel (\d)\b|\b(\d)(?:st|nd|rd|th)-level\b/i); return m ? Number(m[1] ?? m[2]) : undefined; };
const num = (s: string): number => (/^(?:one|a|an)$/i.test(s) ? 1 : Number(s));

/** The charges a sentence takes: "expend 1 charge", "expend 2 of the ring's charges". */
const sentenceCost = (s: string): number | undefined => {
  const m = s.match(/\b(?:expend|spend)s? (?:up to )?(\d+|one|a)\b(?! (?:or more|to \d))(?: of (?:its|the|this)\b[^.,;]*?)? charges?\b/i) ?? s.match(/\busing (\d+|one|a) charges?\b/i);
  return m ? num(m[1]) : undefined;
};

/** The spells an item's text lets its owner cast. `spells` is where the names are looked up. */
export function readItemSpells(text: string, spells: SrdSpell[], charges: { max: number } | null | undefined, lower = false): ItemSpell[] {
  if (!/\bcast\b/i.test(text)) return [];
  const low = text.toLowerCase().replace(/’/g, "'");
  // Longest names first, so "Mass Cure Wounds" isn't taken for "Cure Wounds".
  const known = spells.filter((s) => low.includes(s.name.toLowerCase().replace(/’/g, "'"))).sort((a, b) => b.name.length - a.name.length);
  if (!known.length) return [];
  const out = new Map<string, ItemSpell>();
  const dcAll = Number(text.match(/\bsave DC (?:of )?(\d+)/i)?.[1]) || undefined;
  const hit = Number(text.match(/\(\+(\d+) to hit\)|\battack bonus of \+(\d+)/i)?.slice(1).find(Boolean)) || undefined;
  const add = (s: SrdSpell, x: Partial<ItemSpell>, own: boolean) => {
    if (out.has(s.id)) return;
    const one: ItemSpell = { spell: s, cost: x.cost ?? 0, level: x.level ?? s.level };
    if (x.upTo) one.upTo = x.upTo;
    if (x.time) one.time = x.time;
    const dc = x.dc ?? (own ? undefined : dcAll);
    if (dc) one.dc = dc;
    if (hit && !own) one.attack = hit;
    out.set(s.id, one);
  };
  /** The spells named in a piece of text, with what stands in brackets behind each. */
  const named = (part: string): { s: SrdSpell; note: string; at: number }[] => {
    const found: { s: SrdSpell; note: string; at: number }[] = [];
    let rest = part;
    for (const s of known) {
      const re = new RegExp(`(?<![\\w-])${esc(s.name)}(?![\\w-])(?:\\s+spell)?(?:\\s*\\(([^)]*)\\))?`, lower ? 'gi' : 'g');
      rest = rest.replace(re, (all: string, note: string | undefined, at: number) => { found.push({ s, note: note ?? '', at }); return '\u0000'.repeat(all.length); });
    }
    return found.sort((a, b) => a.at - b.at);
  };
  const own = /\byour (?:own )?spell save DC\b|\byour spellcasting ability\b/i.test(text);

  const lines = text.split('\n');
  const each = Number(text.match(/\beach use of [^.]*? expends (\d+) charges?/i)?.[1]) || undefined;
  const limited = !charges && /\bagain until\b|\bcan be used \d+ times\b/i.test(text);
  let list: { cost?: number; time?: ItemSpell['time'] } | null = null;
  let table = false;
  /** "expend 1 charge to cast one of the following spells", with a sentence for each after it. */
  let carried: number | undefined;
  for (const raw of lines) {
    // Books may write a table with bars: "Fireball | 3".
    const line = raw.trim().replace(/^\|\s*|\s*\|$/g, '').replace(/^(Spell|[^|]+?)\s*\|\s*(Charge Cost|\d+|1 charge per spell level[^|]*)$/i, '$1: $2');
    if (!line) continue;
    if (/^Spell: Charge Cost$/i.test(line)) { table = true; continue; }
    if (table) {
      const m = line.match(/^(.+?): (1 charge per spell level|\d+)(.*)$/i);
      const s = m && named(m[1])[0];
      if (m && s) {
        const per = /per spell level/i.test(m[2]);
        add(s.s, { cost: per ? 1 : Number(m[2]), level: per ? s.s.level : lvl(m[1]), upTo: per ? Number(m[3].match(/maximum (\d+)/i)?.[1]) || charges?.max : undefined, dc: Number(s.note.match(/DC (\d+)/i)?.[1]) || undefined }, own);
        continue;
      }
      table = false;
    }
    // The lines after "one of the following spells:" are the spells themselves.
    if (list && !/[.:]\s/.test(line) && named(line).length) {
      for (const { s, note } of named(line)) add(s, { ...(list as Partial<ItemSpell>), dc: Number(note.match(/DC (\d+)/i)?.[1]) || undefined }, own);
      continue;
    }
    list = null;
    // What is left in rows is a table of things that can happen (Wand of Wonder, random properties).
    if (/ \| /.test(line)) continue;
    // Sentences, so one property's charges don't count for another's.
    const parts = line.split(/(?<=[.:]) (?=[A-Z])/);
    parts.forEach((part, i) => {
      if (!/\bcast\b|\([^)]*\d+ charges?\)/i.test(part)) return;
      if (/\bas if you (?:had )?cast\b|\b(?:when|whenever|if|time|after) you (?:first )?cast\b|\bcan(?:'|’|no)t (?:be )?cast\b|\bcast on\b|\bcasts\b|\btargeted by\b|\bonly an?\b.*\bspell\b|\bability to cast\b|\bto (?:repair|end)\b|\bspells? (?:you|he or she) (?:have|know)|\byou cast (?:it|the spell)\b/i.test(part)) return;
      if (!/\b(?:you (?:can|may)|to|and|thereby|then) (?:\w+ ){0,3}cast\b|\byou cast\b|\bused? it to cast\b|\bcast\b.*\bfrom\b|\([^)]*\d+ charges?\)/i.test(part)) return;
      if (!/\byou\b|\byou['’]|\b(?:expend|spend|allow|uses? (?:its|the) |wear|worn|hold|attuned)/i.test(part) && !/\d+ charges?\)/i.test(part)) return;
      const cost = sentenceCost(part) ?? carried ?? each;
      // "For 1 charge, you cast the 3rd-level version" and what each further charge does.
      const after = parts.slice(i + 1).join(' ');
      const grows = /\bfor (?:1|one) charge, you cast the\b/i.test(after) && /\beach additional charge\b|\badditional charges? for each\b/i.test(after);
      const most = Number(part.match(/no more than (\d+)/i)?.[1] ?? part.match(/\bexpend 1 to (\d+)/i)?.[1]) || charges?.max;
      const time = /\bbonus action\b/i.test(part) ? 'Bonus Action' as const : /\b(?:use|uses|using|as|take) (?:an|a|your) (?:magic )?action\b/i.test(part) ? 'Action' as const : undefined;
      // "in dim light or darkness, you can cast…": the spells come after the word.
      const tail = part.slice(Math.max(0, part.search(/\bcast\b/i)));
      const found = named(tail);
      // "1 charge to cast Fly, or 2 charges to cast Fireball"; "Fly for 1 charge or Fireball for 2 charges".
      const priced = [...tail.matchAll(/\b(\d+|one|a) charges? to cast\b/gi)];
      const ownCost = (s: SrdSpell, at: number): number | undefined => {
        const behind = tail.slice(at + s.name.length).match(/^(?: spell)? (?:for|using|with) (\d+|one|a) charges?\b/i);
        const before = priced.filter((m) => m.index! < at).at(-1);
        return behind ? num(behind[1]) : before && num(before[1]);
      };
      const without = /without (?:using|expending) any charges/i.test(part);
      const once = /\bagain until\b|\bonce\b.*\b(?:dawn|dusk|long rest)\b/i.test(text) && charges?.max === 1;
      if (!found.length) {
        if (/following spells/i.test(part) && part.trim().endsWith(':')) list = { cost, time };
        else if (/following spells/i.test(part)) carried = cost;
        return;
      }
      for (const { s, note, at } of found) {
        // "cast fog cloud as an action (1 charge)"
        const own1 = note.match(/(\d+) charges?/i) ?? (found.length === 1 ? part.match(/\((\d+) charges?\)/i) : null);
        const per = /1 charge per spell level/i.test(note);
        const base = grows ? lvl(after) ?? s.level : per ? s.level : lvl(note) ?? lvl(part.match(/\bcast the (?:level \d|\d(?:st|nd|rd|th)-level) version\b/i)?.[0] ?? (found.length === 1 ? part.match(/\bas an? \d(?:st|nd|rd|th)-level spell\b|\bas a level \d spell\b/i)?.[0] : '') ?? '');
        const c1 = without ? 0 : per || grows ? 1 : own1 ? Number(own1[1]) : ownCost(s, at) ?? cost ?? (once ? 1 : 0);
        add(s, {
          cost: c1, level: base, time,
          upTo: grows ? Math.min(most ?? 1, 10 - (base ?? s.level)) : per ? Number(note.match(/up to (\d)/i)?.[1]) || charges?.max : undefined,
          dc: Number(note.match(/DC (\d+)/i)?.[1]) || undefined,
        }, own);
      }
    });
  }
  for (const x of out.values()) if (limited && !x.cost) x.limited = true;
  for (const x of out.values()) if (new RegExp(`don['’]t need to concentrate on this ${esc(x.spell.name)}`, 'i').test(text)) x.free = true;
  return [...out.values()];
}

/** The rules text of an item: its book's or the free rules', else what the player wrote. */
export const itemText = (c: Character, item: Item): string => idRules(c).gear.find((g) => g.id === item.srdId)?.desc || item.description || '';

const cache = new Map<string, { spells: SrdSpell[]; found: ItemSpell[] }>();

/** The spells an item on the sheet can cast: the player's own list, else what its text says. */
export function itemSpells(c: Character, item: Item): ItemSpell[] {
  if (!item.casts) return readSpells(c, item);
  const { spells } = idRules(c);
  return item.casts.flatMap(({ id, name, ...x }) => {
    const spell = spells.find((s) => s.id === id) ?? spells.find((s) => s.name === name);
    return spell && (!x.cost || item.charges) ? [{ spell, ...x }] : [];
  });
}

/** The list for the item form: the player's own, else the one read from the text, which can then be changed. */
export const castList = (c: Character, item: Item): ItemCast[] =>
  item.casts ?? readSpells(c, item).map(({ spell, ...x }) => ({ id: spell.id, name: spell.name, ...x }));

/** A spell just picked for an item: one charge if it has any, at the spell's own level. */
export const newCast = (item: Item, s: SrdSpell): ItemCast => ({ id: s.id, name: s.name, cost: item.charges ? 1 : 0, level: s.level });

/** The spells an item's text gives it. */
export function readSpells(c: Character, item: Item): ItemSpell[] {
  const text = itemText(c, item);
  const rules = idRules(c), edition = item.edition ?? c.edition;
  const name = rules.gear.find((g) => g.id === item.srdId)?.name ?? item.name;
  if (!text || NOT.includes(name)) return [];
  const key = `${edition}|${name}|${item.charges?.max ?? 0}|${text}`;
  const had = cache.get(key);
  if (had?.spells === rules.spells) return had.found.filter((x) => !x.cost || item.charges);
  // With both editions on one sheet, an item goes by the spells of its own edition first.
  const all = rules.spells.filter((s) => (s.edition ?? c.edition) === edition);
  const found = readItemSpells(text, all, item.charges, edition === '2014');
  const will = AT_WILL[name] ?? AT_WILL[`${name} ${edition}`];
  for (const x of found) if (will && (will[0] === '*' || will.includes(x.spell.name))) { x.cost = 0; x.limited = undefined; }
  if (cache.size > 200) cache.clear();
  cache.set(key, { spells: rules.spells, found });
  return found.filter((x) => !x.cost || item.charges);
}

export const chargesLeft = (item: Item): number => (item.charges ? item.charges.max - item.charges.used : 0);
export const chargeWord = (n: number): string => `${n} charge${n === 1 ? '' : 's'}`;

/** The ways to cast it: one, or one for each number of charges. */
export function castings(x: ItemSpell): ItemCasting[] {
  const more = x.upTo ? x.upTo - x.cost : 0;
  return Array.from({ length: more + 1 }, (_, i) => ({ cost: x.cost + i, level: x.level + i })).filter((k) => k.level <= 9);
}
/** "1 to 3 charges", "4 charges", "at will", "once a day". */
export function costWords(item: Item, x: ItemSpell): string {
  const all = castings(x), last = all[all.length - 1].cost;
  if (!x.cost) return x.limited ? 'limited uses' : 'at will';
  if (item.charges?.max === 1) return 'one use';
  return last > x.cost ? `${x.cost} to ${chargeWord(last)}` : chargeWord(x.cost);
}

/** The spell as the item casts it, in the shape the rest of the app casts and rolls. */
export function asSpell(item: Item, x: ItemSpell): Spell {
  const s = srdSpell(x.spell);
  return { ...s, id: `item:${item.id}:${x.spell.id}`, prepared: true, ...(x.time ? { castingTime: x.time } : {}), ...(x.free ? { concentration: false } : {}) };
}

/** Your own save DC and attack for item spells. Without a spellcasting ability they are 8 + PB and PB (SRD, "Spells cast from items"). */
const yourDC = (c: Character, s: Spell): number => spellSaveDC(c, s.ability) ?? 8 + profBonus(c);
const yourAttack = (c: Character, s: Spell): number => spellAttack(c, s.ability) ?? profBonus(c);
export const itemAttackBonus = (c: Character, x: ItemSpell, s: Spell): number => x.attack ?? yourAttack(c, s);
export const itemDamage = (c: Character, s: Spell, level: number): string => spellDamage(s, level, charLevel(c));

/** "DC 15 · 9d6 fire · concentration". */
export function itemSpellLine(c: Character, item: Item, x: ItemSpell, level: number): string {
  const s = asSpell(item, x), dmg = itemDamage(c, s, level), type = spellDamageType(s), beams = spellBeams(s, charLevel(c));
  return [
    level > x.spell.level && !x.upTo ? `${LEVEL_LABEL[level]} level` : '',
    spellSave(s) ? `${spellSave(s).slice(0, 3).toUpperCase()} save DC ${x.dc ?? yourDC(c, s)}` : '',
    isSpellAttack(s) ? `${signed(itemAttackBonus(c, x, s))} to hit` : '',
    dmg ? `${dmg}${type ? ` ${type}` : ''}${beams > 1 ? ' each' : ''}` : '',
    s.concentration ? 'concentration' : '',
  ].filter(Boolean).join(' · ');
}

/** Why the item can't cast at all now: not attuned, or left behind. */
export function itemUnready(c: Character, item: Item): string | null {
  if (item.requiresAttunement && !item.attuned) return 'Attune to it first.';
  const box = item.inside && c.items.find((i) => i.id === item.inside);
  if (item.away || (box && box.away)) return 'It’s left behind.';
  return null;
}

/** Why this casting can't be done now, or null. The turn's reasons are worded as they are for your own spells. */
export function itemBlocked(c: Character, item: Item, x: ItemSpell): string | null {
  return itemUnready(c, item) ?? spellBlocked(c, asSpell(item, x));
}

/** Whether any of its spells can be cast now. */
export const canCast = (c: Character, item: Item): boolean => itemSpells(c, item).some((x) => x.cost <= chargesLeft(item) && !itemBlocked(c, item, x));

/** Cast from an item: spends the charges and the action; a concentration spell becomes the one you concentrate on. Null when it can't be paid. */
export function castItem(c: Character, itemId: string, x: ItemSpell, cost: number): Character | null {
  const item = c.items.find((i) => i.id === itemId);
  if (!item || itemBlocked(c, item, x) || cost < x.cost || (cost > 0 && chargesLeft(item) < cost)) return null;
  const s = asSpell(item, x);
  const items = cost ? c.items.map((i) => (i.id === itemId ? useCharges(i, cost) : i)) : c.items;
  return noteCast({ ...c, items, turn: spendSpell(c, s), ...(s.concentration ? { spellcasting: { ...c.spellcasting, concentration: s.name } } : {}) }, s, x.level + (cost - x.cost));
}

/** Items that cast spells, for the Spells page: those you can use now. */
export const castingItems = (c: Character): { item: Item; spells: ItemSpell[] }[] =>
  c.items.filter((i) => !itemUnready(c, i)).map((item) => ({ item, spells: itemSpells(c, item) })).filter((x) => x.spells.length > 0);

// ---------- the last charge ----------

export interface LastRule {
  /** A d20 decides (most wands and staffs); without it the item is simply spent. */
  roll: boolean;
  /** What the text says about it. */
  text: string;
  one?: string;
  twenty?: string;
}

/** What happens once an item's last charge is gone, from its text. */
export function lastChargeRule(text: string): LastRule | null {
  const flat = text.replace(/\s*\n\s*/g, ' ');
  const m = flat.match(/If you expend (?:the|its) (?:[\w'’]+ )?last charge[,.] roll (?:a d20|1d20|a 20-sided die)\.((?: On an? (?:1|20|roll of 1|roll of 20)\b[^.]*\.)+)/i);
  if (m) {
    const said = m[1].trim();
    return { roll: true, text: said, one: said.match(/On an? (?:roll of )?1,? ([^.]*\.)/i)?.[1], twenty: said.match(/On an? (?:roll of )?20,? ([^.]*\.)/i)?.[1] };
  }
  const gone = flat.split(/(?<=\.) /).find((s) => (/\blast charge\b/i.test(s) || /\ball of the [\w'’]+ charges are expended\b/i.test(s)) && /\bdestroyed|nonmagical|crumbles|vanishes\b/i.test(s));
  return gone ? { roll: false, text: gone } : null;
}

/** Runs on every change of the sheet: notes the item whose last charge was just spent, for the pop-up. */
export function watchCharges(before: Character, after: Character): Character {
  const old = new Map(before.items.map((i) => [i.id, i]));
  // The pop-up's own changes (a 20 that gives charges back) keep it open until it is answered.
  if (before.lastCharge && after.lastCharge === before.lastCharge && after.items.some((i) => i.id === after.lastCharge) && after.rollLog !== before.rollLog) return after;
  const done = after.items.find((i) => { const o = old.get(i.id); return !!o?.charges && !!i.charges && i.charges.max === o.charges.max && chargesLeft(o) > 0 && chargesLeft(i) === 0 && !!lastChargeRule(itemText(after, i)); });
  if (done) return { ...after, lastCharge: done.id };
  // Charges put back (a wrong tap), or the item is gone: nothing left to ask.
  const asked = after.lastCharge && after.items.find((i) => i.id === after.lastCharge);
  return after.lastCharge && !(asked && asked.charges && chargesLeft(asked) === 0) ? { ...after, lastCharge: undefined } : after;
}

export interface LastResult { face: number; text: string;
  /** `gone` = the item is destroyed, `plain` = it is an ordinary thing now. Both wait for the player's tap. */
  end?: 'gone' | 'plain'; next: Character }

const endOf = (text: string): 'gone' | 'plain' => (/\bnonmagical\b/i.test(text) ? 'plain' : 'gone');

/** What is left of an item without its magic. */
export function plainItem(c: Character, itemId: string): Character {
  const next = { ...c, lastCharge: undefined, items: c.items.map((i) => (i.id === itemId ? { ...i, charges: null, casts: [], modifiers: [], onHit: [], magicBonus: undefined, attuned: false, requiresAttunement: false } : i)) };
  return { ...next, attacks: syncItemAttack(next, itemId).attacks };
}
export const lastEnd = (rule: LastRule): 'gone' | 'plain' | undefined => (rule.roll ? undefined : endOf(rule.text));

/** Roll the d20 for the last charge and work out what it does. Destroying the item is left to the player's own tap. */
export function rollLastCharge(c: Character, item: Item, face = rollDice('1d20').total): LastResult {
  const rule = lastChargeRule(itemText(c, item));
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  if (face === 20 && rule?.twenty) {
    const dice = rule.twenty.match(/regains? (\d+d\d+(?:\s*\+\s*\d+)?)/i)?.[1].replace(/\s/g, '');
    const n = dice ? rollDice(dice).total : 0;
    const items = n ? c.items.map((i) => (i.id === item.id ? useCharges(i, -n) : i)) : c.items;
    return { face, text: n ? `It regains ${chargeWord(n)} (${dice}).` : cap(rule.twenty), next: { ...c, items } };
  }
  if (face === 1 && rule?.one) {
    // "loses all other properties": what is left is the plain magic weapon.
    if (/\bretains?\b/i.test(rule.one)) return { face, text: cap(rule.one), next: { ...c, items: c.items.map((i) => (i.id === item.id ? { ...i, charges: null, casts: [], modifiers: [], onHit: [] } : i)) } };
    return { face, text: cap(rule.one), end: endOf(rule.one), next: c };
  }
  return { face, text: 'Nothing happens.', next: c };
}
