// Writes src/data/item-art.json: the coloured drawing of every kind of item, from game-icons.net (CC BY 3.0).
//   npm pack @iconify-json/game-icons   (unpack it somewhere)   then   node scripts/build-item-art.mjs <folder>/package/icons.json
// Ids are those of ITEM_ICONS in src/lib/itemIcons.ts, plus the families' own. Each gets a tint; the ink outline is drawn by CSS.
import { readFileSync, writeFileSync } from 'node:fs';
const { icons } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const TINT = { steel: '#6f8796', wood: '#8d5a2b', gold: '#c08a1e', red: '#a8321f', green: '#5d7a3a', blue: '#3f6a94', plum: '#7a4a80', tan: '#b07a45', fire: '#cc6a24', bone: '#f6efdc' };
const ART = `
sword broadsword steel|dagger plain-dagger steel|axe battle-axe steel|hammer thor-hammer steel|mace flanged-mace steel|flail flail steel|club wood-club wood|spear barbed-spear steel
polearm sharp-halberd steel|staff wizard-staff wood|wand crystal-wand plum|rod winged-scepter gold|bow pocket-bow wood|crossbow crossbow wood|sling slingshot tan|whip whip tan|net fishing-net tan
dart dart steel|gun blunderbuss steel|arrows arrow-cluster wood|balls stone-pile steel|armor breastplate steel|shield round-shield wood|helmet visored-helm steel|clothes shirt green|robe robe plum
cloak cape red|boots leather-boot tan|gloves gloves tan|bracers bracer steel|belt belt wood|hat pointy-hat blue|crown crown gold|goggles steampunk-goggles wood|ring power-ring gold|amulet gem-pendant gold
holy holy-symbol gold|orb crystal-ball blue|crystal crystal-growth plum|gem cut-diamond blue|star sparkles gold|potion round-potion red|flask bubbling-flask green|vial corked-tube green|bottle square-bottle green
jug amphora tan|oil drop gold|perfume perfume-bottle plum|waterskin waterskin tan|food meat red|pot cauldron steel|ink quill-ink blue|feather feather blue|paper papers bone|parchment scroll-unfurled bone
scroll tied-scroll tan|book book-cover blue|map treasure-map tan|lamp magic-lamp gold|lantern lantern-flame fire|torch torch fire|candle candle-light fire|tinderbox campfire fire|rope rope-coil tan
string sewing-string red|chain crossed-chains steel|hook hook steel|ladder ladder wood|bedroll sleeping-bag green|blanket rolled-cloth blue|tent camping-tent green|tools anvil steel|kit briefcase tan|key key gold
lock padlock steel|mirror mirror-mirror steel|bell ringing-bell gold|spyglass spyglass gold|magnifier magnifying-glass blue|hourglass hourglass gold|manacles manacles steel|trap wolf-trap steel|spikes caltrops steel
shovel spade steel|pick war-pick steel|crowbar crowbar steel|pole bo wood|pulley crane wood|scales scales gold|herb herbs-bundle green|block stone-block steel|dust swap-bag tan|paint palette red|dice rolling-dices red
cards poker-hand red|lute banjo wood|drum drum red|flute flute wood|horn hunting-horn bone|coin two-coins gold|saddle saddle wood|horse horse-head wood|wheel cartwheel wood|boat sailboat blue|figurine pawn bone
rug rolled-cloth plum|broom broom wood|parcel cardboard-box-closed tan|pack light-backpack tan
greatsword two-handed-sword steel|rapier stiletto steel|scimitar curvy-knife steel|katana katana steel|sickle sickle steel|runesword rune-sword blue|holysword winged-sword gold|magicsword energy-sword plum|ritual sacrificial-dagger red
venom dripping-knife green|handaxe tomahawk steel|magicaxe magic-axe plum|warhammer warhammer steel|morningstar spiked-mace steel|boneclub bone-mace bone|trident trident steel|scythe scythe steel|claws wolverine-claws steel
knuckles brass-knuckles gold|boomerang boomerang wood|shuriken shuriken steel|cannon cannon steel|firearrow flaming-arrow fire|bullet silver-bullet steel|leather leather-armor tan|mail chain-mail steel|scale scale-mail steel
kite templar-shield blue|tower roman-shield red|dragonshield dragon-shield green|wingshield winged-shield gold|hood hood green|furs fur-shirt tan|wingboots wingfoot gold|slippers slippers plum|gauntlet gauntlet steel
pauldrons pauldrons steel|wings angel-wings bone|piratehat pirate-hat plum|turban turban red|dwarfhelm dwarf-helmet steel|hornhelm horned-helm steel|tiara tiara gold|laurel laurel-crown green|eyepatch eyepatch tan
mask carnival-mask plum|tribalmask tribal-mask wood|gemring diamond-ring blue|skullring skull-ring bone|pearls pearl-necklace bone|locket heart-necklace red|feathercharm feather-necklace blue|toothcharm primitive-necklace bone|scarab gold-scarab gold
beads prayer-beads wood|earrings crystal-earrings blue|moonwand lunar-wand blue|starwand fairy-wand gold|skullstaff skull-staff bone|moonstaff crescent-staff blue|snakerod rod-of-asclepius green|dragonorb dragon-orb red|frostorb frozen-orb blue
firegem fire-gem fire|rune rune-stone blue|cube cube blue|portal magic-portal plum|eye eyeball green|doll voodoo-doll tan|dreamcatcher dream-catcher tan|pentacle pentacle red|charm triquetra green
genie djinn blue|tarot tarot-18-the-moon plum|gargoyle gargoyle steel|dragon dragon-head red|egg dinosaur-egg green|moon moon blue|sun sun gold|fire flame fire|spellbook spell-book plum
cursedbook evil-book red|secretbook secret-book green|healing health-potion red|elixir standing-potion blue|philter magic-potion plum|poison poison-bottle green|holywater holy-water blue|storm bottled-bolt gold|shadow bottled-shadow plum
bomb unlit-bomb steel|smokebomb smoke-bomb steel|dynamite dynamite red|bread bread tan|cheese cheese-wedge gold|apple shiny-apple red|fish fish-cooked blue|berries berries-bowl plum|mushroom mushroom red
honey honey-jar gold|ale beer-stein gold|wine wine-bottle red|teapot teapot blue|bandage bandage-roll bone|mortar pestle-mortar tan|root plant-roots green|flowers flowers plum|incense incense plum
letter envelope bone|skeletonkey skeleton-key gold|lockpicks lockpicks steel|chisel chisel steel|saw hand-saw steel|needle sewing-needle red|fishingrod fishing-pole wood|grapple grapple steel|firewood wood-pile wood
hoard coins-pile gold|bar gold-bar gold|ruby rupee red|emerald emerald green|sapphire saphir blue|amethyst amethyst plum|jewels gems blue|goblet jeweled-chalice gold|grail holy-grail gold
vase painted-pottery tan|bust stone-bust steel|medal medal gold|ore ore steel|skull animal-skull bone|hornskull horned-skull bone|bones crossed-bones bone|fangs fangs bone|claw bird-claw tan
dragonscale fish-scales green|hide animal-hide tan|tusks ivory-tusks bone|antlers stag-head tan|batwing bat-wing plum|web spider-web steel|books book-pile red|journal open-book tan|tablet stone-tablet steel
music musical-score blue|deed diploma bone|seal wax-seal red|lyre lyre gold|harp harp gold|violin violin wood|panflute pan-flute wood|ocarina ocarina blue|bagpipes bagpipes red
trumpet trumpet gold|handdrum djembe wood|tambourine tambourine tan|whistle whistle steel|compass compass gold|sextant sextant gold|astrolabe astrolabe gold|watch pocket-watch gold|d20 dice-twenty-faces-twenty red
chess chess-knight bone|pipe smoking-pipe wood|masks drama-masks plum|banner vertical-banner red|umbrella umbrella blue|cage bird-cage gold|leaf oak-leaf green|horseshoe horseshoe steel`;
const out = {};
for (const row of ART.trim().split(/[|\n]/)) {
  const [id, from, tint] = row.trim().split(' ');
  const d = /\bd="([^"]+)"/.exec(icons[from]?.body ?? '')?.[1];
  if (!d || !TINT[tint]) throw new Error(`No drawing or colour: ${row}`);
  out[id] = [TINT[tint], d];
}
writeFileSync(new URL('../src/data/item-art.json', import.meta.url), JSON.stringify(out));
console.log(Object.keys(out).length, 'drawings');
