// Which drawing a container gets: the one the player chose, else its rules item's, else a word in its name.
import type { ContainerIcon, Item } from './types';

export const CONTAINER_ICONS: { id: ContainerIcon; name: string }[] = [
  { id: 'backpack', name: 'Backpack' }, { id: 'sack', name: 'Sack' }, { id: 'pouch', name: 'Pouch' }, { id: 'basket', name: 'Basket' },
  { id: 'chest', name: 'Chest' }, { id: 'barrel', name: 'Barrel' }, { id: 'crate', name: 'Crate' }, { id: 'saddlebags', name: 'Saddlebags' },
  { id: 'quiver', name: 'Quiver' }, { id: 'bolt-case', name: 'Bolt case' }, { id: 'map-case', name: 'Map case' }, { id: 'magic-bag', name: 'Magic bag' },
];

/** The free rules' containers whose name alone would give the wrong drawing. */
const RULES: Record<string, ContainerIcon> = {
  backpack: 'backpack', chest: 'chest', bucket: 'barrel', 'case-crossbow-bolt': 'bolt-case', 'case-map-or-scroll': 'map-case', 'handy-haversack': 'backpack',
  'bag-of-holding': 'magic-bag', 'bag-of-devouring': 'magic-bag', 'portable-hole': 'magic-bag',
};
/** Tried in this order, so "Map chest" is a chest and "Saddlebags" aren't a sack. */
const WORDS: [RegExp, ContainerIcon][] = [
  [/quiver/, 'quiver'], [/chest|trunk|coffer|strongbox|lockbox/, 'chest'], [/barrel|keg|cask|bucket/, 'barrel'], [/saddle/, 'saddlebags'], [/\bbolt/, 'bolt-case'],
  [/\b(map|scroll|tube|case)/, 'map-case'], [/crate|\bbox/, 'crate'], [/basket|hamper/, 'basket'], [/pouch|purse|satchel|wallet/, 'pouch'], [/pack\b|haversack|rucksack|knapsack/, 'backpack'],
];

/** The drawing without the player's own choice. */
export function iconByName(it: Pick<Item, 'name' | 'srdId' | 'container'>): ContainerIcon {
  const id = it.srdId?.replace(/^.*:/, '') ?? '';
  if (Object.prototype.hasOwnProperty.call(RULES, id)) return RULES[id];
  const name = it.name.toLowerCase();
  return WORDS.find(([w]) => w.test(name))?.[1] ?? (it.container?.weightless || /\bbag of\b/.test(name) ? 'magic-bag' : 'sack');
}

export const iconOf = (it: Pick<Item, 'name' | 'srdId' | 'container'>): ContainerIcon => it.container?.icon ?? iconByName(it);
