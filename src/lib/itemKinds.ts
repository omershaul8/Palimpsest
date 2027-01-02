// Picking what an item is: five families with the things in them (Omer: the name decides, Change opens the families; project files item-form/).
import { armsIn, ITEM_ICONS, thingIn, type ItemIcon } from './itemIcons';
import type { ItemKind } from './types';

export const KIND_LABEL: Record<ItemKind, string> = {
  weapon: 'Weapon', armor: 'Armor', shield: 'Shield', ammunition: 'Ammo', clothing: 'Clothing', ring: 'Ring', amulet: 'Amulet', wand: 'Wand', staff: 'Staff', rod: 'Rod', wondrous: 'Wondrous item',
  potion: 'Potion', scroll: 'Scroll', food: 'Food', container: 'Container', tool: 'Tool', instrument: 'Instrument', book: 'Book', treasure: 'Treasure', gear: 'Gear', other: 'Other',
};

export interface Thing { icon: ItemIcon | 'pack'; kind: ItemKind; name: string }
const NAME = Object.fromEntries(ITEM_ICONS.map((i) => [i.id, i.name])) as Record<ItemIcon, string>;
/** "weapon: sword dagger" → one thing for each drawing. */
const things = (...rows: [ItemKind, string][]): Thing[] => rows.flatMap(([kind, icons]) => icons.split(' ').map((i) => ({ icon: i as Thing['icon'], kind, name: i === 'pack' ? 'Container' : NAME[i as ItemIcon] })));

const group = (name: string, ...rows: Parameters<typeof things>) => ({ name, things: things(...rows) });
const family = (id: string, name: string, icon: Thing['icon'], ...groups: { name: string; things: Thing[] }[]) => ({ id, name, icon, groups, things: groups.flatMap((g) => g.things) });

/** Each family has its things in small groups; the everyday ones come first, since a long family opens with about 20. */
export const FAMILIES = [
  family('fight', 'Fight', 'sword',
    group('Blades', ['weapon', 'sword greatsword rapier scimitar katana dagger sickle ritual venom runesword holysword magicsword']),
    group('Axes, hammers and clubs', ['weapon', 'axe handaxe magicaxe hammer warhammer mace morningstar flail club boneclub']),
    { name: 'Long weapons', things: [...things(['weapon', 'spear trident polearm scythe']), { icon: 'staff', kind: 'weapon', name: 'Quarterstaff' }, ...things(['weapon', 'whip'])] },
    group('Ranged and thrown', ['weapon', 'bow crossbow sling dart shuriken boomerang net gun cannon'], ['ammunition', 'arrows firearrow balls bullet']),
    group('Hands', ['weapon', 'claws knuckles']),
    group('Armor and shields', ['armor', 'armor leather mail scale'], ['shield', 'shield kite tower dragonshield wingshield'])),
  family('wear', 'Wear', 'cloak',
    group('Clothes', ['clothing', 'cloak hood robe clothes furs wings boots wingboots slippers gloves gauntlet bracers belt pauldrons']),
    group('Head', ['clothing', 'hat piratehat turban helmet dwarfhelm hornhelm crown tiara laurel mask tribalmask goggles eyepatch']),
    group('Jewelry', ['ring', 'ring gemring skullring'], ['amulet', 'amulet locket pearls scarab beads feathercharm toothcharm earrings'])),
  family('magic', 'Magic', 'star',
    group('Wands, staffs and rods', ['wand', 'wand moonwand starwand'], ['staff', 'staff skullstaff moonstaff'], ['rod', 'rod snakerod']),
    group('Wondrous things', ['wondrous', 'star orb dragonorb frostorb crystal firegem rune cube portal eye doll dreamcatcher pentacle charm genie tarot figurine gargoyle dragon egg moon sun fire rug broom']),
    group('Magic books', ['book', 'spellbook cursedbook secretbook'])),
  family('use', 'Use up', 'potion',
    group('Potions and bottles', ['potion', 'potion healing elixir philter'], ['gear', 'poison holywater flask vial oil perfume storm shadow']),
    group('Scrolls and supplies', ['scroll', 'scroll'], ['gear', 'torch candle bandage herb mortar root flowers incense dust ink paper parchment letter block']),
    group('Bombs', ['gear', 'bomb smokebomb dynamite']),
    group('Food and drink', ['food', 'food bread cheese apple fish berries mushroom honey bottle ale wine teapot waterskin'])),
  family('carry', 'Carry', 'pack',
    group('Bags and camp', ['container', 'pack'], ['gear', 'parcel rope grapple lamp lantern tinderbox firewood bedroll blanket tent pot jug ladder']),
    group('Tools', ['tool', 'tools kit key skeletonkey lockpicks shovel pick crowbar chisel saw needle fishingrod']),
    group('Treasure', ['treasure', 'coin hoard bar gem ruby emerald sapphire amethyst jewels goblet grail vase bust medal'], ['gear', 'ore']),
    group('Monster parts', ['gear', 'skull hornskull bones fangs claw dragonscale hide tusks antlers batwing web']),
    group('Books and papers', ['book', 'book books journal tablet'], ['gear', 'map music deed seal']),
    group('Instruments', ['instrument', 'lute lyre harp violin flute panflute ocarina bagpipes horn trumpet drum handdrum tambourine whistle']),
    group('Curios', ['gear', 'holy compass sextant astrolabe watch hourglass spyglass magnifier mirror bell feather leaf horseshoe dice d20 cards chess pipe paint masks banner umbrella cage']),
    group('Gear and travel', ['gear', 'hook chain string manacles lock trap spikes pole pulley scales saddle horse wheel boat'])),
];
const ALL = FAMILIES.flatMap((f) => f.things);

/** The thing for a kind with a drawing; a kind that has no such thing gives its family alone. */
export const familyOfThing = (kind: ItemKind, icon: ItemIcon): string => {
  const has = (test: (t: Thing) => boolean) => FAMILIES.find((f) => f.things.some(test))?.id;
  return has((t) => t.kind === kind && t.icon === icon) ?? has((t) => t.icon === icon && kind === 'other') ?? has((t) => t.kind === kind) ?? 'carry';
};
export const thingName = (kind: ItemKind, icon: ItemIcon): string => ALL.find((t) => t.kind === kind && t.icon === icon)?.name ?? NAME[icon];

const ARMOR = /\barmou?r\b|breastplate|\bplate\b|\b(chain|ring|scale|splint) ?mail\b|\bchain shirt\b|studded leather|cuirass|hauberk|brigandine/;
const BOX = /\b(bag|sack|pouch|backpack|knapsack|rucksack|pack|haversack|satchel|purse|chest|coffer|quiver|barrel|basket|crate|box|saddlebags|case)s?\b/;

/** What a name says an item is: "Cloak of Embers" is clothing. Words before "of" count first, so a "Ring of the Sword" stays a ring. Nothing found = gear. */
export function kindByName(name: string): ItemKind {
  const all = name.toLowerCase().replace(/’/g, "'").trim();
  const look = (s: string): ItemKind | undefined => {
    if (/\bshield\b/.test(s)) return 'shield';
    if (ARMOR.test(s)) return 'armor';
    if (BOX.test(s)) return 'container';
    if (/\b(arrow|bolt|bullet|needle)s?\b/.test(s)) return 'ammunition';
    if (/quarterstaff/.test(s)) return 'weapon';
    const arms = /staff|\bchain\b/.test(s) ? undefined : armsIn(s);
    if (arms) return 'weapon';
    const icon = thingIn(s);
    return icon && (ALL.find((t) => t.icon === icon && t.kind !== 'weapon')?.kind ?? 'gear');
  };
  const head = all.split(/ (?:of|for|from) /)[0];
  return look(head) ?? (head === all ? undefined : look(all)) ?? 'gear';
}
