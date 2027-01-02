// Which drawing an item gets on its own card, in the item form and on its container's card: the one the player or its book chose, else a word in its name, else its type.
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
  { id: 'greatsword', name: 'Greatsword' }, { id: 'rapier', name: 'Rapier' }, { id: 'scimitar', name: 'Scimitar' }, { id: 'katana', name: 'Katana' }, { id: 'sickle', name: 'Sickle' }, { id: 'runesword', name: 'Rune sword' },
  { id: 'holysword', name: 'Holy sword' }, { id: 'magicsword', name: 'Magic sword' }, { id: 'ritual', name: 'Ritual knife' }, { id: 'venom', name: 'Venom knife' }, { id: 'handaxe', name: 'Handaxe' }, { id: 'magicaxe', name: 'Magic axe' },
  { id: 'warhammer', name: 'Warhammer' }, { id: 'morningstar', name: 'Morningstar' }, { id: 'boneclub', name: 'Bone club' }, { id: 'trident', name: 'Trident' }, { id: 'scythe', name: 'Scythe' }, { id: 'claws', name: 'Claws' },
  { id: 'knuckles', name: 'Knuckles' }, { id: 'boomerang', name: 'Boomerang' }, { id: 'shuriken', name: 'Throwing star' }, { id: 'cannon', name: 'Cannon' }, { id: 'firearrow', name: 'Fire arrow' }, { id: 'bullet', name: 'Bullet' },
  { id: 'leather', name: 'Leather' }, { id: 'mail', name: 'Chain mail' }, { id: 'scale', name: 'Scale mail' }, { id: 'kite', name: 'Kite shield' }, { id: 'tower', name: 'Tower shield' }, { id: 'dragonshield', name: 'Dragon shield' },
  { id: 'wingshield', name: 'Winged shield' }, { id: 'hood', name: 'Hood' }, { id: 'furs', name: 'Furs' }, { id: 'wingboots', name: 'Winged boots' }, { id: 'slippers', name: 'Slippers' }, { id: 'gauntlet', name: 'Gauntlet' },
  { id: 'pauldrons', name: 'Pauldrons' }, { id: 'wings', name: 'Wings' }, { id: 'piratehat', name: 'Pirate hat' }, { id: 'turban', name: 'Turban' }, { id: 'dwarfhelm', name: 'Dwarf helm' }, { id: 'hornhelm', name: 'Horned helm' },
  { id: 'tiara', name: 'Tiara' }, { id: 'laurel', name: 'Laurel' }, { id: 'eyepatch', name: 'Eyepatch' }, { id: 'mask', name: 'Mask' }, { id: 'tribalmask', name: 'Tribal mask' }, { id: 'gemring', name: 'Gem ring' },
  { id: 'skullring', name: 'Skull ring' }, { id: 'pearls', name: 'Pearls' }, { id: 'locket', name: 'Locket' }, { id: 'feathercharm', name: 'Feather charm' }, { id: 'toothcharm', name: 'Tooth charm' }, { id: 'scarab', name: 'Scarab' },
  { id: 'beads', name: 'Prayer beads' }, { id: 'earrings', name: 'Earrings' }, { id: 'moonwand', name: 'Moon wand' }, { id: 'starwand', name: 'Star wand' }, { id: 'skullstaff', name: 'Skull staff' }, { id: 'moonstaff', name: 'Moon staff' },
  { id: 'snakerod', name: 'Snake rod' }, { id: 'dragonorb', name: 'Dragon orb' }, { id: 'frostorb', name: 'Frost orb' }, { id: 'firegem', name: 'Fire gem' }, { id: 'rune', name: 'Rune stone' }, { id: 'cube', name: 'Cube' },
  { id: 'portal', name: 'Portal' }, { id: 'eye', name: 'Eye' }, { id: 'doll', name: 'Voodoo doll' }, { id: 'dreamcatcher', name: 'Dream catcher' }, { id: 'pentacle', name: 'Pentacle' }, { id: 'charm', name: 'Charm' },
  { id: 'genie', name: 'Genie' }, { id: 'tarot', name: 'Tarot card' }, { id: 'gargoyle', name: 'Gargoyle' }, { id: 'dragon', name: 'Dragon' }, { id: 'egg', name: 'Dragon egg' }, { id: 'moon', name: 'Moon' },
  { id: 'sun', name: 'Sun' }, { id: 'fire', name: 'Fire' }, { id: 'spellbook', name: 'Spellbook' }, { id: 'cursedbook', name: 'Cursed book' }, { id: 'secretbook', name: 'Secret book' }, { id: 'healing', name: 'Healing' },
  { id: 'elixir', name: 'Elixir' }, { id: 'philter', name: 'Philter' }, { id: 'poison', name: 'Poison' }, { id: 'holywater', name: 'Holy water' }, { id: 'storm', name: 'Bottled storm' }, { id: 'shadow', name: 'Bottled shadow' },
  { id: 'bomb', name: 'Bomb' }, { id: 'smokebomb', name: 'Smoke bomb' }, { id: 'dynamite', name: 'Dynamite' }, { id: 'bread', name: 'Bread' }, { id: 'cheese', name: 'Cheese' }, { id: 'apple', name: 'Apple' },
  { id: 'fish', name: 'Fish' }, { id: 'berries', name: 'Berries' }, { id: 'mushroom', name: 'Mushroom' }, { id: 'honey', name: 'Honey' }, { id: 'ale', name: 'Ale' }, { id: 'wine', name: 'Wine' },
  { id: 'teapot', name: 'Teapot' }, { id: 'bandage', name: 'Bandage' }, { id: 'mortar', name: 'Mortar' }, { id: 'root', name: 'Roots' }, { id: 'flowers', name: 'Flowers' }, { id: 'incense', name: 'Incense' },
  { id: 'letter', name: 'Letter' }, { id: 'skeletonkey', name: 'Skeleton key' }, { id: 'lockpicks', name: 'Lockpicks' }, { id: 'chisel', name: 'Chisel' }, { id: 'saw', name: 'Saw' }, { id: 'needle', name: 'Needle' },
  { id: 'fishingrod', name: 'Fishing rod' }, { id: 'grapple', name: 'Grapple' }, { id: 'firewood', name: 'Firewood' }, { id: 'hoard', name: 'Hoard' }, { id: 'bar', name: 'Gold bar' }, { id: 'ruby', name: 'Ruby' },
  { id: 'emerald', name: 'Emerald' }, { id: 'sapphire', name: 'Sapphire' }, { id: 'amethyst', name: 'Amethyst' }, { id: 'jewels', name: 'Jewels' }, { id: 'goblet', name: 'Goblet' }, { id: 'grail', name: 'Grail' },
  { id: 'vase', name: 'Vase' }, { id: 'bust', name: 'Bust' }, { id: 'medal', name: 'Medal' }, { id: 'ore', name: 'Ore' }, { id: 'skull', name: 'Skull' }, { id: 'hornskull', name: 'Horned skull' },
  { id: 'bones', name: 'Bones' }, { id: 'fangs', name: 'Fangs' }, { id: 'claw', name: 'Claw' }, { id: 'dragonscale', name: 'Scales' }, { id: 'hide', name: 'Hide' }, { id: 'tusks', name: 'Tusks' },
  { id: 'antlers', name: 'Antlers' }, { id: 'batwing', name: 'Bat wing' }, { id: 'web', name: 'Spider web' }, { id: 'books', name: 'Books' }, { id: 'journal', name: 'Journal' }, { id: 'tablet', name: 'Stone tablet' },
  { id: 'music', name: 'Sheet music' }, { id: 'deed', name: 'Deed' }, { id: 'seal', name: 'Wax seal' }, { id: 'lyre', name: 'Lyre' }, { id: 'harp', name: 'Harp' }, { id: 'violin', name: 'Violin' },
  { id: 'panflute', name: 'Pan flute' }, { id: 'ocarina', name: 'Ocarina' }, { id: 'bagpipes', name: 'Bagpipes' }, { id: 'trumpet', name: 'Trumpet' }, { id: 'handdrum', name: 'Hand drum' }, { id: 'tambourine', name: 'Tambourine' },
  { id: 'whistle', name: 'Whistle' }, { id: 'compass', name: 'Compass' }, { id: 'sextant', name: 'Sextant' }, { id: 'astrolabe', name: 'Astrolabe' }, { id: 'watch', name: 'Pocket watch' }, { id: 'd20', name: 'D20' },
  { id: 'chess', name: 'Chess' }, { id: 'pipe', name: 'Pipe' }, { id: 'masks', name: 'Stage masks' }, { id: 'banner', name: 'Banner' }, { id: 'umbrella', name: 'Umbrella' }, { id: 'cage', name: 'Cage' },
  { id: 'leaf', name: 'Leaf' }, { id: 'horseshoe', name: 'Horseshoe' },
] as const;
export type ItemIcon = (typeof ITEM_ICONS)[number]['id'];

/** Words for weapons, armor and ammunition, tried in this order. */
const ARMS: [RegExp, ItemIcon][] = [
  [/greatsword|two-handed sword|claymore/, 'greatsword'], [/rapier/, 'rapier'], [/scimitar|sabre|saber|cutlass|falchion|kukri/, 'scimitar'], [/katana/, 'katana'], [/sickle/, 'sickle'], [/(dagger|knife|blade) of venom|(venom|poison)\w* (dagger|knife|blade)/, 'venom'],
  [/trident/, 'trident'], [/scythe/, 'scythe'], [/hand ?axe|hatchet|tomahawk/, 'handaxe'], [/war ?hammer/, 'warhammer'], [/morningstar/, 'morningstar'], [/\bclaws\b/, 'claws'], [/knuckle/, 'knuckles'], [/boomerang/, 'boomerang'], [/shuriken|throwing star/, 'shuriken'], [/cannon/, 'cannon'],
  [/crossbow/, 'crossbow'], [/bow\b/, 'bow'], [/pistol|musket|firearm|rifle|\bgun|revolver|shotgun|blunderbuss/, 'gun'], [/dagger|knife|dirk|sickle|kukri|stiletto/, 'dagger'],
  [/halberd|glaive|polearm|guisarme|partisan|scythe/, 'polearm'], [/axe|cleaver/, 'axe'], [/hammer|maul/, 'hammer'], [/war pick|warpick|pickaxe/, 'pick'], [/flail|chain/, 'flail'], [/mace|morningstar/, 'mace'],
  [/club/, 'club'], [/spear|javelin|lance|pike|trident|harpoon/, 'spear'], [/staff/, 'staff'], [/whip/, 'whip'], [/\bnet\b/, 'net'], [/blowgun/, 'flute'], [/sling/, 'sling'], [/\bdart|shuriken/, 'dart'],
  [/sword|blade|rapier|scimitar|sabre|saber|katana|cutlass/, 'sword'],
];
/** Words for everything else, tried in this order: "Oil lamp" is a lamp, "Horn of Blasting" isn't a horse. */
const THINGS: [RegExp, ItemIcon][] = [
  // The special drawings first, then the everyday ones.
  [/barding/, 'armor'], [/figurine/, 'figurine'], [/\bwings\b/, 'wings'], [/winged boots|boots of (flying|levitation|speed)/, 'wingboots'], [/slippers/, 'slippers'], [/gauntlet/, 'gauntlet'], [/pauldron/, 'pauldrons'], [/\bfurs?\b/, 'furs'], [/\bhood\b|cowl/, 'hood'], [/turban/, 'turban'],
  [/tiara|diadem/, 'tiara'], [/laurel/, 'laurel'], [/eye ?patch/, 'eyepatch'], [/\bmask\b/, 'mask'], [/locket/, 'locket'], [/scarab/, 'scarab'], [/prayer beads|necklace of (prayer|fireballs)/, 'beads'], [/earrings?\b/, 'earrings'], [/pearl necklace|necklace of pearls|string of pearls/, 'pearls'],
  [/spell ?book|grimoire/, 'spellbook'], [/diary|journal/, 'journal'], [/necronomicon|vile darkness|(cursed|evil) (book|tome)/, 'cursedbook'], [/sheet music|songbook/, 'music'], [/\bdeed\b|contract|diploma\b/, 'deed'], [/\b(stone|clay) tablet/, 'tablet'], [/\bletter\b|envelope/, 'letter'], [/wax seal|sealing wax/, 'seal'],
  [/holy water/, 'holywater'], [/smoke ?bomb|smoke grenade/, 'smokebomb'], [/dynamite/, 'dynamite'], [/\bbombs?\b|grenade/, 'bomb'], [/^(?!.*proof).*(\bpoison|\bvenom)\b/, 'poison'], [/elixir/, 'elixir'], [/philter/, 'philter'], [/bandage|healer/, 'bandage'], [/mortar|herbalism/, 'mortar'], [/incense/, 'incense'], [/flowers?\b|\brose\b/, 'flowers'], [/\broots?\b/, 'root'],
  [/mushroom|toadstool|fungus/, 'mushroom'], [/bread|loaf/, 'bread'], [/cheese/, 'cheese'], [/\bapples?\b/, 'apple'], [/berry|berries/, 'berries'], [/honey/, 'honey'], [/\bale\b|\bbeer|\bmead\b|tankard|stein\b/, 'ale'], [/\bwine/, 'wine'], [/teapot|\btea\b/, 'teapot'],
  [/skeleton key/, 'skeletonkey'], [/lock ?picks?\b|thieves/, 'lockpicks'], [/chisel|mason|woodcarver/, 'chisel'], [/\bsaw\b|carpenter/, 'saw'], [/needle|weaver/, 'needle'], [/fishing/, 'fishingrod'], [/grappl/, 'grapple'], [/firewood/, 'firewood'],
  [/hoard|pile of (coins|gold)/, 'hoard'], [/(gold|silver|platinum|copper) (bar|ingot)|ingot|bullion/, 'bar'], [/\bruby\b|rubies/, 'ruby'], [/emerald/, 'emerald'], [/sapphire/, 'sapphire'], [/amethyst/, 'amethyst'], [/jewels\b/, 'jewels'], [/grail/, 'grail'], [/goblet|chalice/, 'goblet'], [/\bvase\b|\burn\b/, 'vase'], [/\bbust\b|statue\b/, 'bust'], [/medal\b/, 'medal'], [/\bore\b/, 'ore'],
  [/dragon egg|\begg\b/, 'egg'], [/skull/, 'skull'], [/\bbones?\b(?! dice)/, 'bones'], [/fangs?\b|\bteeth\b|\btooth\b/, 'fangs'], [/\bclaw\b|talon/, 'claw'], [/dragon scale$|\bscale of/, 'dragonscale'], [/\bhide\b|\bpelt\b/, 'hide'], [/tusks?\b/, 'tusks'], [/antler/, 'antlers'], [/spider|cobweb/, 'web'],
  [/\blyre\b/, 'lyre'], [/\bharp\b/, 'harp'], [/violin|fiddle|\bviol\b/, 'violin'], [/pan flute|pan ?pipes|pipes of/, 'panflute'], [/ocarina/, 'ocarina'], [/bagpipe/, 'bagpipes'], [/trumpet/, 'trumpet'], [/tambourine/, 'tambourine'], [/whistle/, 'whistle'],
  [/compass/, 'compass'], [/sextant|navigator/, 'sextant'], [/astrolabe/, 'astrolabe'], [/pocket ?watch/, 'watch'], [/\bd20\b/, 'd20'], [/chess/, 'chess'], [/smoking pipe|tobacco|pipeweed/, 'pipe'], [/disguise kit/, 'masks'], [/banner|\bflag\b/, 'banner'], [/umbrella|parasol/, 'umbrella'], [/\bcage\b/, 'cage'], [/\bleaf\b|leaves/, 'leaf'], [/horseshoe/, 'horseshoe'],
  [/dragon orb|orb of dragon/, 'dragonorb'], [/\brunes?\b|runestone/, 'rune'], [/\bcub(e|ic)\b/, 'cube'], [/well of many|portal/, 'portal'], [/voodoo|\bdoll\b/, 'doll'], [/dream ?catcher/, 'dreamcatcher'], [/pentacle|pentagram/, 'pentacle'], [/\bcharm\b/, 'charm'], [/djinn|genie|efreet/, 'genie'], [/tarot|deck of many/, 'tarot'], [/gargoyle/, 'gargoyle'],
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
  weapon: 'sword', armor: 'armor', shield: 'shield', tool: 'tools', ammunition: 'arrows', potion: 'potion', scroll: 'scroll', ring: 'ring', rod: 'rod', staff: 'staff', wand: 'wand', wondrous: 'star', clothing: 'clothes', amulet: 'amulet', food: 'food', book: 'book', treasure: 'gem', instrument: 'lute',
};
/** Drawings of their own within a kind: "Potion of Healing" is the one with the heart. */
const WITHIN: Partial<Record<NonNullable<Item['kind']>, [RegExp, ItemIcon][]>> = {
  shield: [[/dragon/, 'dragonshield'], [/winged/, 'wingshield'], [/tower/, 'tower'], [/\bkite\b/, 'kite']],
  armor: [[/leather|\bhide\b/, 'leather'], [/dragon scale|scale mail/, 'scale'], [/chain|ring mail/, 'mail']],
  potion: [[/healing/, 'healing'], [/poison/, 'poison'], [/elixir/, 'elixir'], [/philter/, 'philter']],
  ring: [[/skull|bone/, 'skullring'], [/diamond|ruby|emerald|sapphire|jewel|\bgem\b/, 'gemring']],
  staff: [[/skull|wither|necro/, 'skullstaff'], [/python|serpent|snake/, 'snakerod'], [/moon/, 'moonstaff']],
  wand: [[/moon/, 'moonwand'], [/\bstars?\b|fairy/, 'starwand']],
  ammunition: [[/\bfire\b|flaming|burning/, 'firearrow'], [/silver(ed)? bullet|bullets?, (firearm|renaissance|modern)/, 'bullet']],
};
/** These look alike whatever they are called: a "Ring of the Ram" is a ring. */
const SURE = ['shield', 'armor', 'potion', 'scroll', 'ring', 'rod', 'staff', 'wand'];

const find = (words: [RegExp, ItemIcon][], name: string) => words.find(([w]) => w.test(name))?.[1];
/** The same word lists, for reading an item's kind out of its name (itemKinds.ts). Names in small letters. */
export const armsIn = (name: string) => find(ARMS, name);
export const thingIn = (name: string) => find(THINGS, name);
type Named = Pick<Item, 'name' | 'kind' | 'baseId' | 'srdId' | 'icon' | 'weapon'>;

/** The drawing without anyone's choice. */
export function itemIconByName(it: Named): ItemIcon {
  const name = `${it.name} ${(it.baseId ?? '').replace(/^.*:/, '').replace(/-/g, ' ')}`.toLowerCase().replace(/’/g, "'");
  const byKind = KINDS[it.kind ?? 'gear'];
  const within = find(WITHIN[it.kind ?? 'gear'] ?? [], name);
  if (within) return within;
  if (SURE.includes(it.kind ?? '')) return byKind!;
  if (it.kind === 'weapon') return find(ARMS, name) ?? (it.weapon?.ranged ? 'bow' : 'sword');
  if (it.kind === 'ammunition') return /bullet|ball|stone|shell/.test(name) ? 'balls' : 'arrows';
  return find(THINGS, name) ?? find(ARMS, name) ?? byKind ?? 'parcel';
}

export const itemIconOf = (it: Named): ItemIcon => it.icon ?? itemIconByName(it);
