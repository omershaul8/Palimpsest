// Characters that also use the other edition's spells, feats, items and followers. The character keeps its own edition
// for every rule; things from the other one join the lists with ids like "2014:fireball" and `edition` set, and keep
// both on the sheet. A 2024 character can also take a 2014 subclass; species, backgrounds and whole classes are never
// mixed. Pure logic, no React.
import type { Edition } from './types';
import type { Character, Spell } from './types';
import { keyOf, SRD, type FeatureFx, type Srd, type SrdClass, type SrdGear, type SrdSpell, type SrdSubclass } from './srd';
import { srdSpell } from './spells';

export const otherEdition = (e: Edition): Edition => (e === '2014' ? '2024' : '2014');
/** "Meld into Stone" and "Meld Into Stone" are one name. */
export const nameKey = (name: string): string => { const k = name.toLowerCase().replace(/[^a-z0-9]+/g, ''); return SAME.get(k) ?? k; };
/** Free items that were only renamed: the 2014 name, and what 2024 calls it. */
const SAME = new Map(Object.entries({
  acidvial: 'acid', alchemistsfireflask: 'alchemistsfire', antitoxinvial: 'antitoxin', arrow: 'arrows', ballbearingsbagof1000: 'ballbearings', chain10feet: 'chain', clothescostume: 'costume',
  crossbowbolt: 'bolts', crossbowhand: 'handcrossbow', crossbowheavy: 'heavycrossbow', crossbowlight: 'lightcrossbow', deckofmanythings: 'mysteriousdeck', diceset: 'dice', flaskortankard: 'flask',
  glamouredstuddedleatherarmor: 'glamouredstuddedleather', holywaterflask: 'holywater', ink1ouncebottle: 'ink', ironbandsofbinding: 'ironbands', jugorpitcher: 'jug', ladder10foot: 'ladder', mirrorsteel: 'mirror',
  oilflask: 'oil', orbofdragonkind: 'dragonorb', paperonesheet: 'paper', parchmentonesheet: 'parchment', perfumevial: 'perfume', playingcardset: 'playingcards', poisonbasicvial: 'poisonbasic', pole10foot: 'pole',
  rations1day: 'rations', robes: 'robe', ropehempen50feet: 'rope', slingbullet: 'bulletssling', spikeiron: 'spikesiron', stoneofgoodluckluckstone: 'stoneofgoodluck', string10feet: 'string', tenttwoperson: 'tent',
}));

interface Mix { own: Srd; from: Srd; /** The other edition's things as this edition's characters see them. */ guest: Srd; full: Srd; lists: Srd; /** This edition with the older subclasses in its classes. */ subs: Srd }
const made: Partial<Record<Edition, Mix>> = {};

/** Both editions together, made once per edition and again when the Library changes. */
function mix(edition: Edition): Mix {
  const own = SRD[edition], from = SRD[otherEdition(edition)];
  const old = made[edition];
  if (old && old.own === own && old.from === from) return old;
  const mark = otherEdition(edition);
  const index = (list: { id: string; name: string }[]) => ({ ids: new Set(list.map((x) => x.id)), names: new Map([...list].reverse().map((x) => [nameKey(x.name), x.id])) });
  const mine = { spells: index(own.spells), gear: index(own.gear), feats: index([...own.levelFeats, ...own.feats]) };
  const theirs = { spells: new Map(from.spells.map((x) => [x.id, x.name])), gear: new Map(from.gear.map((x) => [x.id, x.name])) };
  /** A book for both editions is already in this one. */
  const shared = (ids: Set<string>, id: string) => id.includes(':') && ids.has(id);
  /** What an id inside a guest means here: this edition's version when there is one. */
  const point = (kind: 'spells' | 'gear') => (id: string): string =>
    (mine[kind].ids.has(id) ? id : mine[kind].names.get(nameKey(theirs[kind].get(id) ?? '')) ?? (theirs[kind].has(id) ? `${mark}:${id}` : id));
  const spellId = point('spells'), gearId = point('gear');
  /** Spell ids anywhere in what a feat gives or asks. */
  const walk = (x: unknown, key = ''): unknown => {
    if (Array.isArray(x)) return x.map((y) => (typeof y === 'string' ? (key === 'spellList' || key === 'ids' ? spellId(y) : y) : key === 'spells' && y && typeof y === 'object' && 'id' in y ? { ...(walk(y) as object), id: spellId((y as { id: string }).id) } : walk(y)));
    if (!x || typeof x !== 'object') return x;
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, walk(v, k)]));
  };
  const feat = <T extends { id: string; fx?: object }>(f: T): T => { const g = walk(f) as T; return { ...g, id: `${mark}:${f.id}`, edition: mark, fx: { ...g.fx, edition: mark } }; };
  const weapon = (w: Srd['weapons'][number]) => own.weapons.find((x) => x.id === w.id) ?? own.weapons.find((x) => nameKey(x.name) === nameKey(w.name));
  const fromGear = new Set([...from.weapons, ...from.armor].map((x) => x.id)), ownGear = new Map(own.gear.map((g) => [g.id, g]));
  /** Plain things that are the same in both editions (a rope, a longsword) don't need a second version. */
  const twin = (g: SrdGear) => {
    const o = !g.extra && !g.magic && !g.book ? ownGear.get(g.id) ?? ownGear.get(mine.gear.names.get(nameKey(g.name)) ?? '') : undefined;
    return !!o && !o.magic && o.cost === g.cost && o.weight === g.weight && (fromGear.has(g.id) || o.desc.trim() === g.desc.trim());
  };
  const gear = from.gear.filter((g) => !shared(mine.gear.ids, g.id) && !twin(g));
  const kept = new Set(gear.map((g) => g.id));
  const guest: Srd = {
    ...from,
    spells: from.spells.filter((s) => !shared(mine.spells.ids, s.id)).map((s): SrdSpell => { const ownId = mine.spells.ids.has(s.id) ? s.id : mine.spells.names.get(nameKey(s.name)); return { ...s, id: `${mark}:${s.id}`, edition: mark, ...(ownId ? { ownId } : {}) }; }),
    gear: gear.map((g): SrdGear => ({ ...g, id: `${mark}:${g.id}`, edition: mark, contents: g.contents.map((p) => ({ ...p, id: gearId(p.id) })), ...(g.magic?.bases ? { magic: { ...g.magic, bases: g.magic.bases.map(gearId) } } : {}) })),
    // Weapon masteries go by the kind of weapon, so an older book's longsword has the longsword's.
    weapons: from.weapons.filter((w) => kept.has(w.id)).map((w) => { const base = w.base ? own.weapons.find((x) => x.id === gearId(w.base!)) : weapon(w); return { ...w, id: `${mark}:${w.id}`, ...(w.base ? { base: gearId(w.base) } : {}), mastery: w.mastery || base?.mastery || '' }; }),
    armor: from.armor.filter((a) => kept.has(a.id)).map((a) => ({ ...a, id: `${mark}:${a.id}` })),
    levelFeats: from.levelFeats.filter((f) => !shared(mine.feats.ids, f.id)).map(feat),
    feats: from.feats.filter((f) => !shared(mine.feats.ids, f.id)).map(feat),
    // Only the fighting styles are taken from these.
    classes: from.classes.map((k) => ({ ...k, choices: k.choices.map((ch) => ({ ...ch, options: ch.options?.map((o) => { const g = walk(o) as typeof o; return { ...g, fx: { ...g.fx, edition: mark } }; }) })) })),
  };
  const only = <T extends { name: string }>(list: T[], names: Map<string, string>) => list.filter((x) => !names.has(nameKey(x.name)));
  const classes = edition === '2024' ? own.classes.map((k) => withOlder(k, from.classes, { mark, walk, spellId, clsId: (id) => own.classes.find((x) => x.id === id || nameKey(x.name) === nameKey(from.classes.find((y) => y.id === id)?.name ?? ''))?.id ?? id })) : own.classes;
  const lists: Srd = { ...own, classes, spells: [...own.spells, ...only(guest.spells, mine.spells.names)], levelFeats: [...own.levelFeats, ...only(guest.levelFeats, mine.feats.names)] };
  const full: Srd = { ...own, classes, spells: [...own.spells, ...guest.spells], gear: [...own.gear, ...guest.gear], weapons: [...own.weapons, ...guest.weapons], armor: [...own.armor, ...guest.armor], levelFeats: [...own.levelFeats, ...guest.levelFeats] };
  return (made[edition] = { own, from, guest, full, lists, subs: classes === own.classes ? own : { ...own, classes } });
}

/** Features of older cleric subclasses that the 2024 class has its own version of (Blessed Strikes says to use only that one). */
const REPLACED = /^(Divine Strike|Potent Spellcasting)$/;
/** Monks spend Focus Points now, so an older subclass says so too. */
const focus = (text: string): string => text.replace(/\bKi-Empowered\b/gi, 'Empowered').replace(/\bki points\b/gi, 'Focus Points').replace(/\bki point\b/gi, 'Focus Point').replace(/\bki\b/gi, 'Focus');

interface Own { mark: Edition; walk: (x: unknown, key?: string) => unknown; spellId: (id: string) => string; clsId: (id: string) => string }
/** A 2024 class with the 2014 subclasses of the same class after its own. */
function withOlder(cls: SrdClass, older: SrdClass[], { mark, walk, spellId, clsId }: Own): SrdClass {
  const was = older.find((x) => x.id === cls.id) ?? older.find((x) => nameKey(x.name) === nameKey(cls.name));
  // A book for both editions is already in this one.
  const theirs = was?.subclasses.filter((s) => !(s.id.includes(':') && cls.subclasses.some((x) => x.id === s.id))) ?? [];
  if (!was || !theirs.length) return cls;
  const text = keyOf(cls) === 'monk' ? focus : (t: string) => t;
  const styles = [...cls.choices, ...cls.levels.flatMap((l) => l.choices)].find((ch) => ch.label === 'Fighting Style')?.options;
  const fx = (x?: FeatureFx): FeatureFx => ({ ...(walk(x ?? {}) as FeatureFx), edition: mark });
  const convert = (s: SrdSubclass): SrdSubclass => {
    const leftOut = keyOf(cls) === 'cleric' ? s.features.find((f) => REPLACED.test(f.name))?.name : undefined;
    // The free rules keep what a level 1 subclass picks and trains with the class.
    const first = !s.book && was.subclass?.name === s.name ? was.subclass : null;
    const choices = [...(first?.choices ?? []).filter((ch) => !s.choices.some((x) => x.id === ch.id)).map((ch) => ({ ...ch, level: was.subclassLevel })), ...s.choices];
    const { expandedList: _always, ...rest } = s;
    return {
      ...rest, id: `${mark}:${s.id}`, edition: mark, desc: text(s.desc), fx: fx(s.fx), ...(leftOut ? { leftOut } : {}),
      features: s.features.filter((f) => f.name !== leftOut).map((f) => {
        const profs = first?.profs.length && /^Bonus Proficienc/.test(f.name) ? { grants: { ...f.fx?.grants, armor: first.profs } } : {};
        return { ...f, name: text(f.name), desc: text(f.desc), fx: { ...fx(f.fx), ...profs } };
      }),
      spells: s.spells.map((x) => ({ ...x, id: spellId(x.id) })),
      choices: choices.map((ch) => ({ ...ch, options: ch.label === 'Fighting Style' && styles ? styles
        : ch.options?.map((o) => { const g = walk(o) as typeof o; return { ...g, desc: text(g.desc), fx: { ...g.fx, edition: mark }, ...(g.cantripsFrom ? { cantripsFrom: clsId(g.cantripsFrom) } : {}) }; }) })),
      ...(s.spellPicks ? { spellPicks: s.spellPicks.map((p) => ({ ...(walk(p) as typeof p), list: clsId(p.list), ...(p.lists ? { lists: p.lists.map(clsId) } : {}) })) } : {}),
      ...(s.alsoLists ? { alsoLists: s.alsoLists.map(clsId) } : {}),
      ...(s.casting ? { casting: { ...s.casting, list: clsId(s.casting.list) } } : {}),
    };
  };
  return { ...cls, subclasses: [...cls.subclasses, ...theirs.map(convert)] };
}

type Who = Pick<Character, 'edition' | 'bothEditions'> & Partial<Pick<Character, 'spells' | 'items' | 'features' | 'classes'>>;

/** "2014:life" is a subclass of the other edition; "XGE:forge" only comes from a book. */
export const guestEdition = (id: string | undefined): Edition | undefined => (/^(2014|2024):/.exec(id ?? '')?.[1] as Edition | undefined);
/** An id without the edition mark, so "2014:XGE:forge" is "XGE:forge". */
export const bareId = (id: string): string => id.replace(/^(2014|2024):/, '');
/** Does the character have a subclass of the other edition? It keeps working when the switch is turned off. */
const guestSubclass = (c: Who): boolean => !!c.classes?.some((k) => guestEdition(k.subclassId));
/** This edition's rules, with the older subclasses in its classes when the character uses or has one. */
export const classRules = (c: Who): Srd => (c.bothEditions || guestSubclass(c) ? mix(c.edition).subs : SRD[c.edition]);

/** The rules to pick from at Level up and in feats: this edition, and what only the other one has when the character uses both. */
export const listRules = (c: Who): Srd => (c.bothEditions ? mix(c.edition).lists : classRules(c));
/** Every version of everything, for the Add lists. */
export const everyVersion = (c: Who): Srd => (c.bothEditions ? mix(c.edition).full : SRD[c.edition]);
/** Has the sheet something from the other edition? It stays there when the switch is turned off. */
export const hasGuests = (c: Who): boolean => guestSubclass(c) || [c.spells, c.items, c.features].some((l) => l?.some((x: { edition?: Edition }) => x.edition));
/** The rules to look an id up in: also finds things of the other edition that are already on the sheet. */
export const idRules = (c: Who): Srd => (c.bothEditions || hasGuests(c) ? mix(c.edition).full : SRD[c.edition]);
/** The other edition's things as this character sees them. */
export const guestRules = (c: Who): Srd => mix(c.edition).guest;

export { spellIds, spellIs } from './spellVersion';

/** "Chromatic Orb (2024)" for something of the other edition. */
export const nameHere = (x: { name: string; edition?: Edition }): string => (x.edition ? `${x.name} (${x.edition})` : x.name);

interface Versioned { id: string; name: string; edition?: Edition }
export interface Row<T> { x: T; /** The other edition has its own version of it. */ also: boolean }
/** One row per name: the other edition's version only has a row of its own when this edition's isn't in the list. */
export function rowsOf<T extends Versioned>(shown: T[], all: T[]): Row<T>[] {
  const guests = new Set(all.filter((x) => x.edition).map((x) => nameKey(x.name)));
  if (!guests.size) return shown.map((x) => ({ x, also: false }));
  const mine = new Set(shown.filter((x) => !x.edition).map((x) => nameKey(x.name)));
  return shown.filter((x) => !x.edition || !mine.has(nameKey(x.name))).map((x) => ({ x, also: !x.edition && guests.has(nameKey(x.name)) }));
}
/** The versions to compare on something's page: the one that was tapped or this edition's first, then the other edition's. */
export function versionsOf<T extends Versioned>(x: T, all: T[]): T[] {
  const same = all.filter((y) => nameKey(y.name) === nameKey(x.name));
  return [...(x.edition ? same.filter((y) => !y.edition) : [x]), ...same.filter((y) => y.edition)];
}

/** The spell on the sheet that is another version of this one. */
export const otherVersion = (c: Character, rule: SrdSpell): Spell | undefined =>
  c.spells.find((s) => s.srdId && s.srdId !== rule.id && (s.edition ?? '') !== (rule.edition ?? '') && nameKey(s.name) === nameKey(rule.name));

/** Put the other version of a spell in the place of the one on the sheet; how it is known, prepared and noted stays. */
export function switchVersion(c: Character, spellId: string, rule: SrdSpell): Character {
  const old = c.spells.find((s) => s.id === spellId);
  if (!old) return c;
  const { ownId: _gone, ...next } = srdSpell(rule);
  const spell: Spell = {
    ...next, id: old.id, prepared: old.prepared, ...(rule.edition ? { ownId: old.ownId ?? old.srdId } : {}), ...(old.source ? { source: old.source } : {}),
    ...(old.ability ? { ability: old.ability } : {}), ...(old.notes ? { notes: old.notes } : {}),
  };
  const ended = c.spellcasting.concentration === old.name && !spell.concentration;
  return {
    ...c, spells: c.spells.map((s) => (s === old ? spell : s)),
    spellcasting: c.spellcasting.concentration === old.name ? { ...c.spellcasting, concentration: ended ? '' : spell.name } : c.spellcasting,
  };
}

/** A blank sheet's rules were changed: what came from the edition it now follows isn't a guest any more. */
export function followEdition(c: Character, edition: Edition): Character {
  if (c.edition === edition) return c;
  const home = <T extends { edition?: Edition; srdId?: string }>(x: T): T => {
    if (x.edition !== edition) return x;
    const { edition: _e, ...rest } = x;
    return { ...rest, ...(x.srdId ? { srdId: x.srdId.replace(`${edition}:`, '') } : {}) } as T;
  };
  return { ...c, edition, spells: c.spells.map((s) => { const { ownId, ...x } = home(s); return x.edition && ownId ? { ...x, ownId } : x; }), items: c.items.map(home), features: c.features.map(home), ...(c.followers ? { followers: c.followers.map(home) } : {}) };
}
