// Containers: backpacks, pouches, chests and magic bags, and what is kept in them. Pure logic, no React.
import type { Character, ContainerInfo, Edition, Item } from './types';

/**
 * The containers of the free rules. The books give a chest and barrel in cubic feet too; only pounds and pieces are used here.
 * No limit = the rules give none in pounds.
 */
const KNOWN: Record<string, ContainerInfo> = {
  backpack: { holds: 30 }, sack: { holds: 30 }, pouch: { holds: 6 }, basket: { holds: 40 }, chest: { holds: 300 },
  barrel: {}, bucket: {}, saddlebags: {},
  quiver: { pieces: 20 }, 'case-crossbow-bolt': { pieces: 20 }, 'case-map-or-scroll': { pieces: 10 },
  'bag-of-holding': { holds: 500, weightless: true, otherSpace: true },
  'handy-haversack': { holds: 900, weightless: true, otherSpace: true },
  'portable-hole': { weightless: true, otherSpace: true },
  'efficient-quiver': { weightless: true },
  'bag-of-devouring': { weightless: true },
};
const HAVERSACK_2014: ContainerInfo = { ...KNOWN['handy-haversack'], holds: 120 };

/** What an item can hold, or null when it isn't a container. */
export function containerInfo(edition: Edition, it: Pick<Item, 'name' | 'srdId' | 'container' | 'weapon' | 'armor' | 'edition'>): ContainerInfo | null {
  if (it.container) return it.container;
  if (it.weapon || it.armor) return null;
  // By its rules item first: a backpack from a pack is called after the pack, and players rename things. Book ids are "SOURCE:id".
  const key = [it.srdId?.replace(/^.*:/, ''), it.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')].find((k) => k && Object.prototype.hasOwnProperty.call(KNOWN, k));
  if (!key) return null;
  return (it.edition ?? edition) === '2014' && key === 'handy-haversack' ? HAVERSACK_2014 : KNOWN[key];
}

/** The container an item is kept in, or null when the character has it on them. */
export function holderOf(c: Character, it: Item): Item | null {
  const box = it.inside ? c.items.find((x) => x.id === it.inside) : undefined;
  return box && box !== it && containerInfo(c.edition, box) ? box : null;
}

/** The containers around an item, nearest first. */
export function holdersOf(c: Character, it: Item): Item[] {
  const out: Item[] = [];
  for (let box = holderOf(c, it); box && box !== it && !out.includes(box); box = holderOf(c, box)) out.push(box);
  return out;
}

export const containersOf = (c: Character): Item[] => c.items.filter((i) => containerInfo(c.edition, i));
/** What is directly inside a container; null = what the character has on them. */
export const itemsIn = (c: Character, box: Item | null): Item[] => c.items.filter((i) => i.id !== box?.id && holderOf(c, i)?.id === box?.id);
/** Everything inside a container, however deep. */
export const allIn = (c: Character, box: Item): Item[] => c.items.filter((i) => holdersOf(c, i).some((x) => x.id === box.id));

/** Left behind, itself or with the container it is in: at the inn, on the horse. */
export const isAway = (c: Character, it: Item): boolean => [it, ...holdersOf(c, it)].some((x) => x.away && containerInfo(c.edition, x));

const round = (n: number): number => Math.round(n * 100) / 100;

/** An item with everything in it. The contents of a Bag of Holding add nothing. */
export function weightOf(c: Character, it: Item): number {
  const box = containerInfo(c.edition, it);
  return round(it.qty * it.weight + (box && !box.weightless ? weightIn(c, it) : 0));
}
export const weightIn = (c: Character, box: Item | null): number => round(itemsIn(c, box).reduce((n, i) => n + weightOf(c, i), 0));

/** Everything the character carries, without what was left behind. */
export const carried = (c: Character): number => round(itemsIn(c, null).reduce((n, i) => n + (isAway(c, i) ? 0 : weightOf(c, i)), 0));

export interface Fill { used: number; max: number; unit: 'lb' | 'pieces'; full: boolean }

/** How full a container is. Several of the same (3 sacks) hold together; max 0 = no limit. */
export function fillOf(c: Character, box: Item): Fill {
  const info = containerInfo(c.edition, box) ?? {};
  const unit = info.pieces ? 'pieces' : 'lb';
  const used = unit === 'pieces' ? itemsIn(c, box).reduce((n, i) => n + i.qty, 0) : weightIn(c, box);
  const max = (info.pieces ?? info.holds ?? 0) * Math.max(1, box.qty);
  return { used, max, unit, full: max > 0 && used > max };
}

/** "28 of 30 lb", "14 of 20", "12 lb". */
export const fillText = (f: Fill): string => (f.unit === 'pieces' ? `${f.used} of ${f.max}` : f.max ? `${f.used} of ${f.max} lb` : `${f.used} lb`);

/** "Holds up to 500 lb; what is inside adds no weight". */
export function holdsText(info: ContainerInfo): string {
  const most = info.pieces ? `Holds ${info.pieces} pieces` : info.holds ? `Holds up to ${info.holds} lb` : 'No limit given';
  return `${most}${info.weightless ? '; what is inside adds no weight' : ''}`;
}

/** A container can't go into itself, or into something it holds. */
export const canKeep = (c: Character, it: Item, box: Item): boolean => it.id !== box.id && !holdersOf(c, box).some((x) => x.id === it.id);

/** The two magic bags that destroy each other when one goes into the other (Bag of Holding, Handy Haversack, Portable Hole), or null. */
export function clash(c: Character, it: Item, box: Item): [string, string] | null {
  const other = (x: Item) => !!containerInfo(c.edition, x)?.otherSpace;
  const goes = [it, ...(containerInfo(c.edition, it) ? allIn(c, it) : [])].find(other);
  const around = [box, ...holdersOf(c, box)].find(other);
  return goes && around && !holdersOf(c, goes).includes(around) ? [goes.name, around.name] : null;
}

/** Things that make up one stack once they lie in the same place. Never what is equipped, attuned, marked or in use. */
export function stacks(a: Item, b: Item): boolean {
  if (a.equipped || b.equipped || a.attuned || b.attuned) return false;
  const bare = (i: Item) => JSON.stringify(Object.entries({ ...i, id: '', qty: 0, inside: undefined, notes: i.notes || undefined }).filter(([, v]) => v !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)));
  return bare(a) === bare(b);
}

/** Put things into a container for as long as they fit; `all` = also when it gets too full, as a pack keeps everything it comes with. */
export function packUp(c: Character, boxId: string, ids: string[], all = false): Character {
  let out = c;
  for (const id of ids) {
    const box = out.items.find((i) => i.id === boxId), it = out.items.find((i) => i.id === id);
    if (!box || !it || it === box || it.inside || it.equipped || (!all && (it.weapon || it.armor))) continue;
    const next = { ...out, items: out.items.map((i) => (i === it ? { ...i, inside: boxId } : i)) };
    if (all || !fillOf(next, box).full) out = next;
  }
  return out;
}

/** The container a pack comes in: the one that holds the most. */
export function packBox(edition: Edition, items: Item[]): Item | undefined {
  const size = (i: Item) => containerInfo(edition, i)?.holds ?? 0;
  return items.filter((i) => size(i) >= 30).sort((a, b) => size(b) - size(a))[0];
}
