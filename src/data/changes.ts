/**
 * What changed in each version, for the "What's new" pop-up after an update. Newest first, a line or two in the player's words.
 * Versions with nothing to see in the app (notes, tools) are left out.
 */
export const CHANGES: { version: string; lines: string[] }[] = [
  { version: '1.249', lines: [
    'Library: Import, Template and Format guide are at the top now, above your books.',
    'Importing a file with several books shows one line per book; tap a name to see what’s in it. If you already have some of them, “Add to all” or “Replace all” decides for every book at once, and you can still choose for each one.',
  ] },
  { version: '1.248', lines: [
    'Books you import can give an item’s bonuses a switch, with a cost in charges and a description. Items already in a bag stay as they are; add the item again to get its switches.',
  ] },
  { version: '1.247', lines: [
    'Items have new colored drawings, over 250 of them, from rapiers and dragon orbs to monster parts. They’re also next to the name on an item’s page.',
    'In the custom item form, the name decides what kind of item it is: write “Cloak of Embers” and it’s clothing, with a cloak as its drawing. Change opens everything you can pick, in five groups. New kinds are clothing, amulet, food, book, treasure and instrument.',
    'An item’s effects are always on, or have a switch. Each effect with a switch gets its own tick box on the item’s page, and turning it on can cost some of the item’s charges. You can also write a line about each effect.',
    'Packs, bags and other containers on the Bag page start closed, also when they’re too full. Tap one to see what’s in it; it stays open until you close it.',
  ] },
  { version: '1.246', lines: [
    'The Zealot’s healing dice and Zealous Presence have their own section below the attacks on Combat, so your attacks are in view again. Their buttons have frames now.',
  ] },
  { version: '1.245', lines: [
    'The small buttons for your rages and under your portrait at 0 hit points are easier to hit, and so are the “i” buttons next to choices. Zealous Presence says why you can’t use it right now.',
  ] },
  { version: '1.244', lines: [
    'Path of the Zealot (from your books): you pick Necrotic or Radiant for Divine Fury at level 3, and the roll card offers its damage once a turn while you rage. Zealots you already have are asked on the Features page. Under the 2024 rules you can still switch the type on every hit.',
    'Fanatical Focus rerolls a failed save on its roll card. Zealous Presence and the 2024 healing dice are on Combat.',
    'For Rage of the Gods (2024), tick the box under “Enter rage”. Its resistances only count in that form. With Rage beyond Death (2014) you stay up at 0 hit points, and three failed death saves only kill you once the rage ends.',
  ] },
  { version: '1.243', lines: [
    'Barbarians have an “Attack recklessly” button above their attacks. Until your next turn, your Strength attacks start with advantage.',
    'Brutal Critical, and the 2014 half-orc’s Savage Attacks, add their dice to a critical hit by themselves. Brutal Strike (2024) is offered on a reckless attack, with its effects.',
    'New turn asks whether your rage goes on when you didn’t attack. Instinctive Pounce shows how far you can move, and you can spend a rage to use Intimidating Presence again (2024).',
  ] },
  { version: '1.242', lines: [
    'Level 20 barbarians get +4 Strength and Constitution from Primal Champion, hit points included. Level 20 monks under the 2024 rules get +4 Dexterity and Wisdom from Body and Mind. If you already added these with the quill, take your own change off again.',
    'Danger Sense and Feral Instinct give their advantage on the roll card. With Indomitable Might, a Strength check is never lower than your Strength score.',
  ] },
  { version: '1.241', lines: [
    'Barbarians have a Rage box at the top of Combat. “Enter rage” spends a rage and your bonus action, adds the extra damage to your Strength attacks, gives you advantage on Strength checks and saves, and offers half damage in the HP menu. Meanwhile you can’t cast or concentrate.',
    'While you rage, the word “Raging” and small flames appear round your portrait. The rage ends when you end it, rest or drop to 0 hit points. From level 11, dropping to 0 gives you the Relentless Rage save first.',
  ] },
  { version: '1.238', lines: [
    'Heavy armor slows you by 10 ft when your Strength is lower than it asks for: 13 for chain mail, 15 for splint and plate. Dwarves under the 2014 rules keep their speed, and so does anyone in mithral armor or Boots of Striding and Springing. Tap Speed to see it.',
  ] },
  { version: '1.237', lines: [
    'Class features that make you faster count in your Speed now: the barbarian’s Fast Movement, the monk’s Unarmored Movement and the 2024 ranger’s Roving. Characters you already have get it too. Tap Speed to see where it comes from; armor that rules it out takes it away.',
    'The 2024 ranger’s climb and swim speeds, and the 2024 Thief’s climb speed, are on the Abilities page.',
  ] },
  { version: '1.236', lines: [
    'The newer 2014 races in your books, such as Goliath, Tabaxi and Eladrin, now give +2 and +1 or three +1, and you choose the scores. Some of them gave both at once. Characters you already have keep their scores; change them with the quill on the Abilities page.',
  ] },
  { version: '1.235', lines: [
    'Subraces from your books stand inside their race now. Pick Dwarf and you find Mountain Dwarf next to Hill Dwarf; the same goes for elves, gnomes, halflings and the rest.',
    'Search for a race while you create a character. Subraces are found too.',
    'Races from your books now ask for picks they only mention in their text: the Mountain Dwarf’s artisan’s tools, the Variant Human’s feat, a skill, a language or a cantrip of your choice.',
  ] },
  { version: '1.234', lines: [
    'Extra damage on a hit can count for spell attacks too. Edit the item and choose under Works with: weapon attacks, spell attacks or both. Staffs, wands and rods can have extra damage now as well.',
  ] },
  { version: '1.233', lines: [
    'Change your max HP by hand: tap your HP and type the new number at Max. Later level ups add to it, and you can go back to what the rules give.',
  ] },
  { version: '1.232', lines: [
    'Search for spells while you pick them, in the creator and at Level up. One box at the top of the Spells step searches cantrips and spells together.',
  ] },
  { version: '1.231', lines: [
    'Divine Soul asks which affinity you have when you level up, also if you imported your books a while ago. If you got all five affinity spells before, pick yours on the Features page and the others go.',
    'Favored by the Gods is no longer listed twice.',
    'With the keyboard open, the page fits above it instead of leaving an empty gap.',
  ] },
  { version: '1.230', lines: [
    'Sorcery points are small crystals now. A filled crystal is a point you still have; tap one to spend it or get it back.',
  ] },
  { version: '1.229', lines: [
    'Mark the spells that are on you, such as Bless, Haste or Pass without Trace, even if someone else cast them. Tap “+ Condition or spell” at the top of the sheet. Your rolls, saving throws, AC, speed, hit points and resistances count them.',
    'After you cast such a spell yourself, the app asks whether it is on you. It ends with your concentration or a rest.',
    'Set what your own spells and spells from your books do for you, such as +2 Constitution: open the spell’s card and tap the quill at “While it’s on you”.',
    '“Where it comes from” has a Spells part that shows what goes into your spell save DC and spell attack.',
    '“Where it comes from” on the Abilities page also lists what your items, feats, features and active spells add to scores, saving throws and skills.',
    'The score boxes on the Abilities page count your items, as rolls already did.',
    'Bonuses on custom items can be larger where it makes sense: speed in steps of 5 ft up to +120, and max HP up to +50.',
  ] },
  { version: '1.228', lines: [
    'See where your numbers come from: the magnifying glass on the Abilities page shows each base score and what raised it, and which source gave each saving throw and skill.',
    'The app didn’t keep the base scores of characters you already have. Fill them in once in that window; your current scores won’t change.',
  ] },
  { version: '1.227', lines: [
    'Subclasses that learn from another class’s spell list, such as a sorcerer with cleric spells, now offer both lists in the creator, at Level up and in Add spell. Import the book again after updating.',
    'When a subclass gives you one spell out of a few, the app asks which one instead of adding them all. Characters who already have them all are asked on the Features page.',
  ] },
  { version: '1.226', lines: [
    'Search for a feat by name or book when you level up, and for an origin feat in the character creator. In Level up you can also show only the feats you qualify for.',
    'Once you pick a feat at Level up, the list folds away and the feat’s own choices are right under it.',
    'Searches ignore hyphens and apostrophes, so “half elf” finds “Half-Elf” and the other way round.',
  ] },
  { version: '1.225', lines: [
    '2024 characters can take subclasses from the 2014 rules. Turn on “Also use the 2014 rules” on the Features page, and Level up lists them under the 2024 ones, also when both have a subclass of the same name.',
    'Once you pick a 2014 subclass, Level up says how it fits your 2024 class: which features come later, and what is left out.',
    'A class with many subclasses has a search box at Level up, and the list folds away after your pick.',
    'The AC of 2024 dragon sorcerers was too high: it is now 10 + DEX + CHA, as the rules say.',
    'A 2014 character who multiclasses into a Life cleric gets the heavy armor training.',
  ] },
  { version: '1.223', lines: [
    'Cast spells from magic items: tap “✦ cast” next to an item on the Bag page, open its card, or look under “From items” on the Spells page. The app spends the charges and your action, and rolls the damage.',
    'Edit an item to set the spells it casts, with their charges, save DC and level. Spells the app finds in the description are filled in for you.',
    'Text boxes grow as you write, and their ruled lines follow the text at any text size.',
    'Charges are gold sparks on an item’s card. Tap one to spend it, or to give it back.',
    'When you spend the last charge of a wand or staff, the app offers to roll the d20 that decides what happens to it.',
    'Rest has a “Time of day” tab: dawn, dusk or midnight recharges the items that go by it when time passes without a rest.',
    'Finishing a rest rolls the charges you haven’t rolled yourself, so no item misses out.',
  ] },
  { version: '1.222', lines: [
    'When concentration ends, a message tells you why and what happens to the creatures you summoned. Tap “Undo” to bring both back.',
    'Being incapacitated, stunned, paralyzed, petrified or unconscious ends concentration, and so does a rest that outlasts the spell.',
    'Cast and Summon ask before they end another concentration spell. When your last summoned creature is gone, the app asks if you want to stop concentrating.',
    'The abilities on a follower’s card have larger text.',
  ] },
  { version: '1.221', lines: ['Add follower › From a spell shows your character’s own summoning spells first. The others are under “Another spell”.'] },
  { version: '1.220', lines: ['Summoning uses a spell slot, which is only spent when you tap Summon. Pick “No slot” when a scroll or a magic item casts the spell, or when the creatures are already with you.', 'When you cast a summoning spell on the Spells page, you pick the creatures next. If you close that window, nothing is spent.'] },
  { version: '1.219', lines: ['Add follower › From a spell has every summoning spell of the free rules, such as Conjure Animals, Animate Dead and Animate Objects. Pick the slot, and the app shows what can appear and how many.', 'A group of the same creature is one line on the Allies page, such as “8 wolves”. Open it to change the hit points of one of them, or of all at once.'] },
  { version: '1.218', lines: ['With Elven Accuracy, an attack with advantage rolls three d20s and the highest counts. It works for attacks with DEX, INT, WIS or CHA, spell attacks included.'] },
  { version: '1.217', lines: ['When damage threatens your concentration, tap “Roll the save” in the HP menu. The roll card tells you whether you keep the spell, and stops concentrating if you don’t.'] },
  { version: '1.216', lines: ['Palimpsest has moved to palimpsest-tome.web.app.'] },
  { version: '1.215', lines: ['Feats have their own group at the top of Features and traits, with the plus next to its heading. Each one shows where it came from and what it does.'] },
  { version: '1.214', lines: ['Edit the Abilities page by hand: tap the quill next to Ability scores, then change any score, saving throw, skill or other proficiency. Everything you change can be put back.', 'When a feat raises a score that’s already as high as it can go, the score is crossed out and the reason is under it.'] },
  { version: '1.213', lines: ['New turn on the Combat page is drawn like Action, Bonus, Reaction and Movement. Its hourglass runs out once you’ve used your action or bonus action, and turns over when you tap it.'] },
  { version: '1.212', lines: ['Some hints and messages are worded more clearly, mostly in the character creator.'] },
  { version: '1.210', lines: ['The curled corner of a window scrolls away with the rest of the page.'] },
  { version: '1.209', lines: ['Items, spells and feats have small drawings for adding (a plus), editing (a quill) and removing (a bin).', 'Every window’s top right corner curls over like a page. Tap it to close the window.'] },
  { version: '1.208', lines: ['In the lists for adding spells, feats, items and followers, the book’s name is part of the small text, so names have room again.'] },
  { version: '1.207', lines: ['A character can use both rule sets: on the Features page, turn on “Also use the 2014 rules” (or 2024). Spells, feats, items and followers from the other rules then join the lists.', 'When both have a version, you can read each one and pick the one you want.'] },
  { version: '1.206', lines: ['What’s in a container is shown as drawings on its card. Tap a thing to open it, or hold it to take out as many as you want.', 'You can pick another drawing for an item in Edit item.'] },
  { version: '1.205', lines: ['Reactions on the Combat page show their whole description, and opening one no longer repeats it.'] },
  { version: '1.204', lines: ['Hold a thing that’s in a container, on the Bag page or the container’s card, to take it out.'] },
  { version: '1.202', lines: ['Some hints and messages are worded more clearly.'] },
  { version: '1.201', lines: ['After an update, this list tells you what changed since the version you had.'] },
  { version: '1.200', lines: ['This turn on the Combat page has drawn symbols. Tap one to strike it through once it’s used.'] },
];
