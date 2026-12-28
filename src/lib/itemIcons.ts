// Which drawing an item gets on its container's card: the one the player or its book chose, else a word in its name, else its type.
// The drawings themselves are in src/ui/ItemArt.tsx; containers have their own (containerIcons.ts).
import type { Item } from './types';

export const ITEM_ICONS = [
  { id: 'sword', name: 'Sword' }, { id: 'dagger', name: 'Dagger' }, { id: 'axe', name: 'Axe' }, { id: 'hammer', name: 'Hammer' }, { id: 'mace', name: 'Mace' },
  { id: 'flail', name: 'Flail' }, { id: 'club', name: 'Club' }, { id: 'spear', name: 'Spear' }, { id: 'polearm', name: 'Polearm' }, { id: 'staff', name: 'Staff' },
  { id: 'wand', name: 'Wand' }, { id: 'rod', name: 'Rod' }, { id: 'bow', name: 'Bow' }, { id: 'crossbow', name: 'Crossbow' }, { id: 'sling', name: 'Sling' },
  { id: 'whip', name: 'Whip' }, { id: 'net', name: 'Net' }, { id: 'dart', name: 'Dart' }, { id: 'gun', name: 'Firearm' }, { id: 'arrows', name: 'Arrows' },
  { id: 'balls', name: 'Balls' }, { id: 'armor', name: 'Armor' }, { id: 'shield', name: 'Shield' }, { id: 'helmet', name: 'Helmet' },
  { id: 'clothes', name: 'Clothes' }, { id: 'robe', name: 'Robe' }, { id: 'cloak', name: 'Cloak' }, { id: 'boots', name: 'Boots' },
  { id: 'gloves', name: 'Gloves' }, { id: 'bracers', name: 'Bracers' }, { id: 'belt', name: 'Belt' }, { id: 'hat', name: 'Hat' }, { id: 'crown', name: 'Crown' },
  { id: 'goggles', name: 'Goggles' }, { id: 'ring', name: 'Ring' }, { id: 'amulet', name: 'Amulet' }, { id: 'holy', name: 'Holy symbol' },
  { id: 'orb', name: 'Orb' }, { id: 'crystal', name: 'Crystal' }, { id: 'gem', name: 'Gem' }, { id: 'star', name: 'Magic' }, { id: 'potion', name: 'Potion' },
  { id: 'flask', name: 'Flask' }, { id: 'vial', name: 'Vial' }, { id: 'bottle', name: 'Bottle' }, { id: 'jug', name: 'Jug' }, { id: 'oil', name: 'Oil' },
  { id: 'perfume', name: 'Perfume' }, { id: 'waterskin', name: 'Waterskin' }, { id: 'food', name: 'Food' }, { id: 'pot', name: 'Pot' }, { id: 'ink', name: 'Ink' },
  { id: 'feather', name: 'Feather' }, { id: 'paper', name: 'Paper' }, { id: 'parchment', name: 'Parchment' }, { id: 'scroll', name: 'Scroll' },
  { id: 'book', name: 'Book' }, { id: 'map', name: 'Map' }, { id: 'lamp', name: 'Lamp' }, { id: 'lantern', name: 'Lantern' }, { id: 'torch', name: 'Torch' },
  { id: 'candle', name: 'Candle' }, { id: 'tinderbox', name: 'Tinderbox' }, { id: 'rope', name: 'Rope' }, { id: 'string', name: 'String' },
  { id: 'chain', name: 'Chain' }, { id: 'hook', name: 'Hook' }, { id: 'ladder', name: 'Ladder' }, { id: 'bedroll', name: 'Bedroll' },
  { id: 'blanket', name: 'Blanket' }, { id: 'tent', name: 'Tent' }, { id: 'tools', name: 'Tools' }, { id: 'kit', name: 'Kit' }, { id: 'key', name: 'Key' },
  { id: 'lock', name: 'Lock' }, { id: 'mirror', name: 'Mirror' }, { id: 'bell', name: 'Bell' }, { id: 'spyglass', name: 'Spyglass' },
  { id: 'magnifier', name: 'Magnifying glass' }, { id: 'hourglass', name: 'Hourglass' }, { id: 'manacles', name: 'Manacles' }, { id: 'trap', name: 'Trap' },
  { id: 'spikes', name: 'Spikes' }, { id: 'shovel', name: 'Shovel' }, { id: 'pick', name: 'Pick' }, { id: 'crowbar', name: 'Crowbar' },
  { id: 'pole', name: 'Pole' }, { id: 'pulley', name: 'Pulley' }, { id: 'scales', name: 'Scales' }, { id: 'herb', name: 'Herb' }, { id: 'block', name: 'Block' },
  { id: 'dust', name: 'Small bag' }, { id: 'paint', name: 'Paint' }, { id: 'dice', name: 'Dice' }, { id: 'cards', name: 'Cards' }, { id: 'lute', name: 'Lute' },
  { id: 'drum', name: 'Drum' }, { id: 'flute', name: 'Flute' }, { id: 'horn', name: 'Horn' }, { id: 'coin', name: 'Coin' }, { id: 'saddle', name: 'Saddle' },
  { id: 'horse', name: 'Animal' }, { id: 'wheel', name: 'Vehicle' }, { id: 'boat', name: 'Boat' }, { id: 'figurine', name: 'Figurine' },
  { id: 'rug', name: 'Carpet' }, { id: 'broom', name: 'Broom' }, { id: 'parcel', name: 'Parcel' },
] as const;
export type ItemIcon = (typeof ITEM_ICONS)[number]['id'];

/** Words for weapons, armor and ammunition, tried in this order. */
const ARMS: [RegExp, ItemIcon][] = [
  [/crossbow/, 'crossbow'], [/bow\b/, 'bow'], [/pistol|musket|firearm|rifle|\bgun|revolver|shotgun|blunderbuss/, 'gun'], [/dagger|knife|dirk|sickle|kukri|stiletto/, 'dagger'],
  [/halberd|glaive|polearm|guisarme|partisan|scythe/, 'polearm'], [/axe|cleaver/, 'axe'], [/hammer|maul/, 'hammer'], [/war pick|warpick|pickaxe/, 'pick'], [/flail|chain/, 'flail'], [/mace|morningstar/, 'mace'],
  [/club/, 'club'], [/spear|javelin|lance|pike|trident|harpoon/, 'spear'], [/staff/, 'staff'], [/whip/, 'whip'], [/\bnet\b/, 'net'], [/blowgun/, 'flute'], [/sling/, 'sling'], [/\bdart|shuriken/, 'dart'],
  [/sword|blade|rapier|scimitar|sabre|saber|katana|cutlass/, 'sword'],
];
/** Words for everything else, tried in this order: "Oil lamp" is a lamp, "Horn of Blasting" isn't a horse. */
const THINGS: [RegExp, ItemIcon][] = [
  [/barding/, 'armor'], [/\b(cape|cloak|mantle|wings)\b/, 'cloak'], [/robe|vestments/, 'robe'], [/cloth(es|ing)|costume|shirt|tunic|dress\b/, 'clothes'], [/horseshoe/, 'horse'],
  [/boots|shoes|slippers|sandals/, 'boots'], [/gloves|gauntlet/, 'gloves'], [/bracer|bracelet|armband/, 'bracers'], [/\bbelt|girdle|sash/, 'belt'], [/helm|mask/, 'helmet'], [/\b(hat|hood|cap)\b/, 'hat'],
  [/crown|circlet|headband|tiara|diadem/, 'crown'], [/goggles|\beyes of|lens|spectacles|glasses/, 'goggles'], [/signet|\brings?\b/, 'ring'],
  [/amulet|necklace|medallion|periapt|talisman|scarab|brooch|pendant|locket/, 'amulet'], [/holy symbol|emblem|reliquary/, 'holy'],
  [/feather token|\bfeather|ink ?pen|quill/, 'feather'], [/figurine|statuette|totem|idol/, 'figurine'], [/potion|philter|elixir|antitoxin/, 'potion'], [/perfume/, 'perfume'],
  [/lantern/, 'lantern'], [/\blamp/, 'lamp'], [/torch/, 'torch'], [/candle/, 'candle'], [/tinder|flint/, 'tinderbox'], [/\boil\b/, 'oil'], [/water ?skin|canteen/, 'waterskin'],
  [/vial|poison\b/, 'vial'], [/flask|\bacid|alchemist's fire|holy water|solvent|tankard/, 'flask'], [/\bink\b|calligrapher/, 'ink'], [/bottle|\bwine|\bale\b|decanter/, 'bottle'], [/\bjug|pitcher|\burn\b|ointment|salve/, 'jug'],
  [/parchment|vellum/, 'parchment'], [/paper|letter/, 'paper'], [/scroll/, 'scroll'], [/\bmap\b|\bchart|navigator|cartographer/, 'map'], [/book|\btome|manual|codex|journal|forgery/, 'book'],
  [/pigment|paint/, 'paint'], [/rations|\bfood|bread|nourishment|animal feed|cheese|meat\b/, 'food'], [/\bpots?\b|cook|mess kit|cauldron|bowl|brazier|censer|brewer/, 'pot'],
  [/disguise|healer|climber|poisoner/, 'kit'], [/herb|mistletoe|\bseeds?\b/, 'herb'], [/alchemist/, 'flask'], [/glassblower/, 'bottle'], [/potter/, 'jug'], [/jeweler/, 'gem'], [/thieves|\bkeys?\b|lockpick/, 'key'], [/weaver|string|thread/, 'string'],
  [/\blocks?\b|padlock/, 'lock'], [/manacles|shackles|handcuffs|iron bands/, 'manacles'], [/grappling|\bhooks?\b/, 'hook'], [/\brope\b/, 'rope'], [/\bchain\b/, 'chain'], [/ladder/, 'ladder'],
  [/bedroll/, 'bedroll'], [/blanket/, 'blanket'], [/\btent\b/, 'tent'], [/spyglass|telescope/, 'spyglass'], [/magnifying/, 'magnifier'], [/mirror/, 'mirror'], [/hourglass/, 'hourglass'], [/\bbell\b|chime/, 'bell'],
  [/\btrap\b/, 'trap'], [/caltrop|spike|piton|\bnails?\b/, 'spikes'], [/ball bearing|marbles|\bbeads?\b|\bbullet/, 'balls'], [/shovel|spade/, 'shovel'], [/crowbar/, 'crowbar'], [/\bpick\b/, 'pick'], [/\bpole\b/, 'pole'],
  [/block and tackle|pulley/, 'pulley'], [/\bscales?\b|abacus/, 'scales'], [/\bram\b/, 'hammer'],
  [/\bdice\b/, 'dice'], [/\bcards?\b|\bdeck\b|dragon ante/, 'cards'], [/chess/, 'figurine'], [/fishing/, 'pole'],
  [/bagpipe|pipes|flute|shawm|whistle/, 'flute'], [/drum/, 'drum'], [/\bhorn\b|trumpet/, 'horn'], [/lute|lyre|viol|dulcimer|harp|guitar/, 'lute'],
  [/carpet of|\brug\b/, 'rug'], [/broom/, 'broom'], [/\bdust\b|\bsand\b|\bbag\b|pouch/, 'dust'], [/\borb\b|crystal ball|sphere/, 'orb'], [/crystal/, 'crystal'], [/\bgem\b|ioun|pearl|ruby|emerald|diamond|jewel|\bstones? of/, 'gem'], [/\bcub(e|ic)\b/, 'dice'],
  [/\bwand\b/, 'wand'], [/staff/, 'staff'], [/\brod\b/, 'rod'], [/saddle|bridle/, 'saddle'], [/boat|\bship|longship|warship|galley/, 'boat'], [/carriage|\bcart\b|wagon|chariot|\bsled\b/, 'wheel'],
  [/horse|pony|mule|donkey|camel|elephant|mastiff|stabling/, 'horse'], [/coin\b|coins\b/, 'coin'], [/soap|incense|\bwax\b|chalk|whetstone|brick|ingot|sending stones|glue/, 'block'], [/tools|supplies/, 'tools'], [/\bkit\b/, 'kit'], [/fan\b/, 'feather'],
];
const KINDS: Partial<Record<NonNullable<Item['kind']>, ItemIcon>> = {
  weapon: 'sword', armor: 'armor', shield: 'shield', tool: 'tools', ammunition: 'arrows', potion: 'potion', scroll: 'scroll', ring: 'ring', rod: 'rod', staff: 'staff', wand: 'wand', wondrous: 'star',
};
/** These look alike whatever they are called: a "Ring of the Ram" is a ring. */
const SURE = ['shield', 'armor', 'potion', 'scroll', 'ring', 'rod', 'staff', 'wand'];

const find = (words: [RegExp, ItemIcon][], name: string) => words.find(([w]) => w.test(name))?.[1];
type Named = Pick<Item, 'name' | 'kind' | 'baseId' | 'srdId' | 'icon' | 'weapon'>;

/** The drawing without anyone's choice. */
export function itemIconByName(it: Named): ItemIcon {
  const name = `${it.name} ${(it.baseId ?? '').replace(/^.*:/, '').replace(/-/g, ' ')}`.toLowerCase().replace(/’/g, "'");
  const byKind = KINDS[it.kind ?? 'gear'];
  if (SURE.includes(it.kind ?? '')) return byKind!;
  if (it.kind === 'weapon') return find(ARMS, name) ?? (it.weapon?.ranged ? 'bow' : 'sword');
  if (it.kind === 'ammunition') return /bullet|ball|stone|shell/.test(name) ? 'balls' : 'arrows';
  return find(THINGS, name) ?? find(ARMS, name) ?? byKind ?? 'parcel';
}

export const itemIconOf = (it: Named): ItemIcon => it.icon ?? itemIconByName(it);
