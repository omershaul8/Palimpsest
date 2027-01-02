# Palimpsest book format

This is how rules content is written in JSON, so that Palimpsest can import it and show it by source. Import a file under **Settings › Library**, or paste its text there. The app checks every entry first and says in plain words what's wrong, so one mistake never blocks the rest.

The quickest start is the template (Settings › Library › Get the template): a small made-up book with every field of this guide filled in somewhere. It comes in two parts, for the 2024 and the 2014 rules, so importing it adds two books.

- The kinds of element and their fields follow how the official books lay them out: classes, species, backgrounds, feats, spells and equipment in the *Player's Handbook*, magic items in the *Dungeon Master's Guide*, and stat blocks in the *Monster Manual*.
- The examples use the free rules (SRD 5.1 and 5.2.1), because the full text of the books is copyrighted. Long texts are shortened here with "…".

## 1. The whole file

One file can hold elements from one book or from many. Leave out any list you don't need.

```json
{
  "format": "palimpsest-data",
  "version": 1,
  "sources": [],
  "classes": [],
  "subclasses": [],
  "species": [],
  "backgrounds": [],
  "feats": [],
  "spells": [],
  "items": [],
  "creatures": [],
  "options": []
}
```

`options` holds the smaller choices that belong to a class: Eldritch Invocations, Metamagic, maneuvers and similar. A file can also have `credits`, a list of licence texts to show in the app.

## 2. Sources

Each book is described once, at the top of the file:

```json
"sources": [
  { "id": "PHB 2024", "name": "Player's Handbook (2024)", "rules": "2024", "publisher": "Wizards of the Coast" },
  { "id": "XGE", "name": "Xanathar's Guide to Everything", "rules": "2014", "publisher": "Wizards of the Coast" },
  { "id": "HOME", "name": "Our table's house rules", "rules": "both" }
]
```

| Field | Needed | Meaning |
|---|---|---|
| `id` | yes | Short name that elements point to. It is also the tag shown next to an element. |
| `name` | yes | Full title, used as the heading when content is shown by source. |
| `rules` | yes | `"2014"`, `"2024"` or `"both"`: which characters can use it. |
| `publisher`, `license` | no | Shown on the book's page. |

The `id` has no colon in it. A source from the list below doesn't need a description. Any other source without one counts for both rules.

Suggested ids, so every file uses the same ones:

| Id | Book | Rules |
|---|---|---|
| `PHB 2014` / `PHB 2024` | Player's Handbook | 2014 / 2024 |
| `DMG 2014` / `DMG 2024` | Dungeon Master's Guide | 2014 / 2024 |
| `MM 2014` / `MM 2024` | Monster Manual | 2014 / 2024 |
| `XGE` | Xanathar's Guide to Everything | 2014 |
| `TCE` | Tasha's Cauldron of Everything | 2014 |
| `MPMM` | Mordenkainen Presents: Monsters of the Multiverse | 2014 |
| `SRD 5.1` / `SRD 5.2` | The free rules, already in the app | 2014 / 2024 |

Any other book gets its own id in the same way.

## 3. Fields every element has

| Field | Needed | Meaning |
|---|---|---|
| `id` | yes | Lowercase with dashes, such as `"high-elf"`. Unique per kind within one source. |
| `name` | yes | As shown in the app. |
| `source` | yes | The `id` of a source, such as `"PHB 2024"`. |
| `page` | no | Page number in that book. |
| `rules` | no | Only if this element differs from its source's `rules`. |
| `text` | varies | The rules text. Use `\n` for a new line. |

**Belonging to a source.** `source` goes on whole elements. The features inside a class or the traits inside a species belong to that element's source. A subclass is an element of its own, so a subclass from one book can belong to a class from another.

**The same thing in two books.** Fireball from 2014 and Fireball from 2024 are two entries with the same `id` and different `source`.

**Pointing to another element.** Use its `id`, such as `"spell": "fireball"`. The app looks in the same source first, then in other sources with the same rules. To be exact, write the source first: `"PHB 2024:fireball"`.

**Short names.** Abilities are `str`, `dex`, `con`, `int`, `wis`, `cha`. Skills are written like `arcana`, `animalHandling`, `sleightOfHand`.

## 4. Classes

```json
{
  "id": "wizard",
  "name": "Wizard",
  "source": "SRD 5.2",
  "hitDie": 6,
  "primaryAbility": ["int"],
  "saves": ["int", "wis"],
  "skills": {
    "choose": 2,
    "from": ["arcana", "history", "insight", "investigation", "medicine", "religion"]
  },
  "armor": [],
  "weapons": ["simple"],
  "tools": [],
  "equipment": [
    [
      {
        "items": [
          { "item": "dagger", "qty": 2 },
          { "item": "quarterstaff", "qty": 1 },
          { "item": "robe", "qty": 1 },
          { "item": "spellbook", "qty": 1 },
          { "item": "scholars-pack", "qty": 1 }
        ],
        "gold": 5
      },
      { "gold": 55 }
    ]
  ],
  "multiclass": { "requires": { "int": 13 }, "gains": [] },
  "spellcasting": {
    "ability": "int",
    "slots": "full",
    "cantrips": [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
    "prepared": [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
    "spellbook": { "start": 6, "perLevel": 2 }
  },
  "subclassLevel": 3,
  "abilityIncreaseLevels": [4, 8, 12, 16],
  "epicBoonLevel": 19,
  "features": [
    {
      "level": 1,
      "name": "Arcane Recovery",
      "text": "You can regain some of your magical energy by studying your…",
      "uses": { "max": 1, "recharge": "long rest" }
    },
    {
      "level": 5,
      "name": "Memorize Spell",
      "text": "Whenever you finish a Short Rest, you can study your…"
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `hitDie`, `primaryAbility`, `saves` | From the class's core traits. |
| `skills` | How many to choose, and from which. |
| `armor`, `weapons`, `tools` | Training: `light`, `medium`, `heavy`, `shields`; `simple`, `martial` or a weapon's id. To let the player pick tools, write `tools` as `{ "label": "Three musical instruments", "choose": 3, "from": [ … ] }`. |
| `equipment` | A list of choices. Each choice is a list of options (A, B…), and each option has `items`, `gold`, `pick` or a mix. 2024 classes have one choice, 2014 classes have several. |
| `multiclass` | Minimum scores (any number, usually 13) and what you gain. Use `requiresAny` when one of several scores is enough, and `skills` when a skill is gained. |
| `spellcasting.slots` | `full`, `half`, `third` or `pact`. The app already knows those slot tables. For a different table, write `slotTable` with 20 rows of slots. |
| `spellcasting.cantrips`, `.prepared` | 20 numbers, one per class level. For 2014 classes that know spells, use `known` instead. For 2014 classes that prepare by formula, write `"prepared": "ability + level"` or `"ability + half level"`. |
| `subclassLevel` | Level at which the subclass is chosen. |
| `abilityIncreaseLevels`, `epicBoonLevel` | `epicBoonLevel` is 2024 only. |
| `weaponMasteries` | 2024 only: 20 numbers. |
| `features` | Each has `level`, `name` and `text`. |

**Limited uses.** A feature can have `uses`:

- `{ "max": 1, "recharge": "long rest" }` for a fixed number.
- `{ "max": "proficiency", "recharge": "long rest" }` for the proficiency bonus, or `"cha"` for an ability modifier.
- `{ "max": { "1": 2, "3": 3, "6": 4 }, "recharge": "long rest" }` when it grows. The keys are the levels where it changes. `"unlimited"` also works as a number.

**Choices.** A feature can have `choose`:

- `{ "count": 1, "from": [{ "name": "…", "text": "…" }] }` for a list written in place.
- `{ "count": 2, "options": "metamagic" }` for a list from `options`, or `{ "count": 1, "feats": "fighting-style" }` for feats of one category.
- `count` can grow like `max` does: `{ "2": 2, "10": 4, "17": 6 }`.
- `{ "count": 1, "write": "Favored enemy" }` lets the player type the answer.
- Add `"label": "…"` to change the heading over the choice.

An option can ask for picks of its own in `gives`, such as a skill or a cantrip, and a feat or an entry of `options` can have its own `choose` too. The app asks for them as soon as the option is picked. Spells picked inside an option are level 1 unless you add `"level"`.

An option that needs a pick from the shop list has `pick` in the same style: `{ "label": "any martial weapon", "choose": 1, "from": "martial weapons" }`. `from` is a list of item ids or the name of an item `group`.

**Effects.** Text alone changes nothing on the sheet. To make the app apply something, add `gives` to a feature, trait, feat, species, lineage, subclass or class option:

| In `gives` | Example |
|---|---|
| `skills`, `tools`, `languages` | `["arcana"]`, or `{ "choose": 1, "from": [ … ] }`. `languages` can also be a number: `1` for any one. Languages that come with a pick go in `also`: `{ "choose": 1, "also": ["Giant"] }`. |
| `orExpertise` | `true`: a skill from `skills` that the character already has becomes Expertise. |
| `armor`, `weapons` | `["heavy"]`, `["martial"]`. `weapons` can be a pick too: `{ "choose": 2, "from": ["net", "blowgun"] }`; without `from`, any weapon. |
| `training` | `{ "choose": 3 }`: any mix of skills and tools. |
| `masteries` | `{ "choose": 1 }`: a weapon mastery (2024). |
| `saves` | `["wis"]`, `{ "choose": 1, "from": ["str", "con"] }`, or `"raised"` for the score the feat raised. |
| `expertise` | `2` (how many), `["stealth"]`, or `{ "choose": 1, "from": [ … ] }` |
| `spells`, `cantrips` | `[{ "level": 3, "spell": "misty-step" }]`, or `{ "choose": 1, "list": "wizard" }`. Add `"level": 2` to a pick of spells for the highest spell level; without it, feats offer level 1 and class features the levels you can cast. See "Spells in `gives`" below. |
| `spellAbility` | `"wis"`, a list to pick from, or `"raised"` for the score the feat raised. |
| `hpPerLevel` | `1` |
| `resistances`, `immunities` | `["poison"]`, or `{ "types": ["slashing"], "when": "while raging" }`. `immunities` can also name conditions: `["Frightened"]`. |
| `unarmoredAC` | `{ "base": 10, "add": ["dex", "con"], "shield": true }`. DEX only counts when it's in `add`, so `{ "base": 17 }` is always 17. |
| `lessDamage` | Damage taken off a hit, offered in the HP menu: `[{ "half": true, "reaction": true, "when": "when an attack hits you" }]`. Instead of `half`, `amount` (a number or a word from "Amounts" below) or `dice`. `perProficiency` rolls as many dice as the proficiency bonus, `uses` spends uses of the feat. |
| `onHit` | Extra damage on a hit, as on items (section 10). Also: `only` for some weapons, `amount` for a word such as `"proficiency"`, `uses` for uses of the feat, and dice by level: `{ "1": "1d6", "5": "2d6" }`. |
| `attacks` | An attack of its own on the Combat page: `[{ "name": "Claws", "ability": ["str", "dex"], "damage": "1d6", "damageType": "slashing" }]`. Optional: `range`, `properties`, `bonusAction`. `damage` can go by level. |
| `weaponDice` | Better dice for some weapons: `[{ "only": ["spear"], "damage": "1d8", "versatile": "1d10" }]` |
| `attackWith` | Another ability for some weapons, used when it's better: `[{ "only": ["longbow"], "ability": "str" }]` |
| `reminders` | A line on the roll card: `[{ "on": "crit", "text": "you can move the target 5 feet" }]`. `on` is a roll written like a bonus (`attack`, `save:dex`, `check:str`), `crit` or `spell-damage`. |
| `spellList` | Spells that join the list the character learns from: `["shield", "fly"]`. With `"prepareLists": true` they are always prepared. |
| `bonuses` | The same list as on items (section 10) |
| `when` | `"while raging"`: the bonuses and resistances only count then. The player switches them on. |
| `feat` | `"origin"` for one feat of that category |

**Spells in `gives`.** `spells` and `cantrips` can mix spells and picks in one list: `[{ "spell": "misty-step", "free": "long rest" }, { "choose": 1, "schools": ["divination"], "free": "long rest" }]`.

- `free` lets the spell be cast without a slot: `"short rest"` and `"long rest"` for once per rest, `"at will"`, or `"uses"` to spend the uses of the feat itself (or of the feature named in `usesOf`). `castLevel` casts it at a higher level.
- A pick takes `list` (a class or a list of classes), `level` (the highest), `exact: true` for only that level, `schools`, `ritual: true`, `attack: true` (spells with an attack roll) and `from` (a list of spell ids).
- `choose` can be `"proficiency"` or `"half proficiency"`. The app then asks for one more when the bonus grows.

**Amounts.** Wherever a bonus has `amount`, it can be a number or one of these words: `"proficiency"`, `"half proficiency"`, `"level"`, `"half level"`, `"speed"`, an ability such as `"wis"` (its modifier) or `"con score"`. `times` multiplies it: `{ "to": "hp", "amount": "level", "times": 2 }`.

**Which weapons (`only`).** A list; a weapon that fits one entry counts. An entry is a weapon's name, or words that must all fit: `"melee"`, `"ranged"`, `"thrown"`, `"heavy"`, `"light"`, `"finesse"`, `"versatile"`, `"reach"`, `"two-handed"`, `"one-handed"`, `"simple"`, `"martial"`, `"unarmed"`. So `["melee heavy", "unarmed"]` is heavy melee weapons and Unarmed Strikes.

**While worn or held (`while`).** Words the sheet checks by itself. Several with a space between them must all hold: `armored`, `no-armor`, `unarmored` (no armor or shield), `light-armor`, `medium-armor`, `heavy-armor`, `no-medium`, `no-heavy`, `shield`, `no-shield`, `armor-or-shield`, `one-weapon`, `two-weapons`, `finesse-weapon`, `versatile-weapon` and `bloodied`. For anything the sheet can't know, use `when`.

## 5. Subclasses

```json
{
  "id": "evoker",
  "name": "Evoker",
  "source": "SRD 5.2",
  "class": "wizard",
  "summary": "Create Explosive Elemental Effects",
  "features": [
    {
      "level": 3,
      "name": "Evocation Savant",
      "text": "Choose two Wizard spells from the Evocation school, each of…"
    },
    {
      "level": 3,
      "name": "Potent Cantrip",
      "text": "Your damaging cantrips affect even creatures that avoid the…"
    },
    {
      "level": 6,
      "name": "Sculpt Spells",
      "text": "You can create pockets of relative safety within the…"
    }
  ]
}
```

`class` is the id of the class it belongs to. If the subclass gives spells, add them with the class level at which they arrive:

```json
{
  "id": "life-domain",
  "name": "Life Domain",
  "source": "SRD 5.1",
  "class": "cleric",
  "summary": "The Life domain focuses on the vibrant positive energy--one…",
  "spells": [
    { "level": 1, "spell": "bless" },
    { "level": 1, "spell": "cure-wounds" },
    { "level": 3, "spell": "lesser-restoration" },
    { "level": 3, "spell": "spiritual-weapon" }
  ],
  "features": [
    {
      "level": 1,
      "name": "Bonus Proficiency",
      "text": "When you choose this domain at 1st level, you gain…"
    }
  ]
}
```

A subclass that brings its own magic to a class without it has its own `spellcasting`, written as on a class, with `"slots": "third"` and `"list": "wizard"` for whose spells it learns:

```json
"spellcasting": {
  "ability": "int",
  "slots": "third",
  "list": "wizard",
  "cantrips": [0, 0, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
  "known": [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13]
}
```

The numbers go by level in the class. In 2024 rules, write `prepared` instead of `known`.

The `spells` of a subclass are always prepared. For a 2014 warlock patron they join the list the warlock picks from instead; `"spellsAre": "list"` or `"spellsAre": "prepared"` says which one you want. When the player may choose from another class's whole list as well, write `"alsoLearns": ["cleric"]`; it covers cantrips, new spells and swaps. When the subclass gives one spell out of a few, don't put them in `spells`: give a feature a `choose` whose options each have the spell in `gives`. A spell that belongs to one kind of land has `"land": "Coast"`. The circle then needs a feature that asks for the land: a `choose` with `"label": "Circle Land"` and the same names in `from`.

## 6. Species (races in 2014)

A 2024 species:

```json
{
  "id": "elf",
  "name": "Elf",
  "source": "SRD 5.2",
  "creatureType": "Humanoid",
  "size": ["Medium"],
  "speed": 30,
  "darkvision": 60,
  "skills": { "choose": 1, "from": ["insight", "perception", "survival"] },
  "traits": [
    {
      "name": "Fey Ancestry",
      "text": "You have Advantage on saving throws you make to avoid or…"
    },
    {
      "name": "Keen Senses",
      "text": "You have proficiency in the Insight, Perception, or…"
    }
  ],
  "lineages": [
    {
      "id": "high-elf",
      "name": "High Elf",
      "spellAbility": ["int", "wis", "cha"],
      "spells": [
        { "level": 1, "spell": "prestidigitation" },
        { "level": 3, "spell": "detect-magic" },
        { "level": 5, "spell": "misty-step" }
      ],
      "traits": [
        {
          "name": "Cantrip Versatility",
          "text": "Whenever you finish a Long Rest, you can replace that…"
        }
      ]
    }
  ]
}
```

`skills` is either a plain list, when the skills are fixed, or `choose` and `from`.

A 2014 race, which also has ability bonuses and languages:

```json
{
  "id": "dwarf",
  "name": "Dwarf",
  "source": "SRD 5.1",
  "creatureType": "Humanoid",
  "size": ["Medium"],
  "speed": 25,
  "darkvision": 60,
  "abilityBonuses": { "con": 2 },
  "languages": ["Common", "Dwarvish"],
  "weapons": ["battleaxe", "handaxe", "light-hammer", "warhammer"],
  "tools": { "choose": 1, "from": ["Smith's Tools", "Brewer's Supplies", "Mason's Tools"] },
  "gives": { "resistances": ["poison"] },
  "traits": [
    {
      "name": "Dwarven Resilience",
      "text": "You have advantage on saving throws against poison, and you…"
    }
  ],
  "lineages": [
    {
      "id": "hill-dwarf",
      "name": "Hill Dwarf",
      "abilityBonuses": { "wis": 1 },
      "gives": { "hpPerLevel": 1 },
      "traits": [
        {
          "name": "Dwarven Toughness",
          "text": "Your hit point maximum increases by 1, and it increases by…"
        }
      ]
    }
  ]
}
```

`lineages` covers 2024 lineages, legacies and ancestries as well as 2014 subraces. A lineage can change `speed` or `darkvision`, and add its own `traits` and `spells`. The `level` on those spells is the character level. When the player picks where a bonus goes, add `"abilityBonusChoice": { "choose": 2, "amount": 1, "from": [ … ] }`. In 2014 rules, `{ "choose": 3, "amount": 1 }` with all six abilities in `from` is the rule of the newer races: the player takes +2 and +1, or three +1, and any `abilityBonuses` next to it are not added. Free languages are `"languageChoice": 1`.

A 2014 subrace can also be a race of its own. When its name ends in a race of the free rules, such as “Reef Dwarf”, the creator offers it under that race.

## 7. Backgrounds

```json
{
  "id": "criminal",
  "name": "Criminal",
  "source": "SRD 5.2",
  "abilityScores": ["dex", "con", "int"],
  "feat": "alert",
  "skills": ["sleightOfHand", "stealth"],
  "tools": ["Thieves' Tools"],
  "equipment": [
    [
      {
        "items": [
          { "item": "dagger", "qty": 2 },
          { "item": "thieves-tools", "qty": 1 },
          { "item": "crowbar", "qty": 1 },
          { "item": "pouch", "qty": 2 },
          { "item": "clothes-travelers", "qty": 1 }
        ],
        "gold": 16
      },
      { "gold": 50 }
    ]
  ]
}
```

For a feat with a set version, write `{ "feat": "magic-initiate", "list": "cleric" }`.

2014 backgrounds leave out `abilityScores` and `feat`, and have `languages` (how many to choose) and `feature` (`name` and `text`) instead.

## 8. Feats

```json
{
  "id": "grappler",
  "name": "Grappler",
  "source": "SRD 5.2",
  "category": "general",
  "requires": { "level": 4, "anyScore": { "str": 13, "dex": 13 } },
  "abilityIncrease": { "choose": 1, "from": ["str", "dex"], "amount": 1, "max": 20 },
  "text": "You gain the following benefits.\nAbility Score Increase.…"
}
```

- `category` is `origin`, `general`, `fighting-style` or `epic-boon`. 2014 feats use `general`.
- `requires` can have `level`, `scores` (all of them), `anyScore` (one of them), `species`, `spellcasting: true` or `text` for anything else. The app reads texts like `"Proficiency with medium armor"`, `"7th-level Ranger"`, `"Elf or Half-Elf"`, `"Pact of the Blade feature"` or `"Harbor Scholar feat"` and checks them. What it can't know (`"Eberron Campaign"`) it asks the player to confirm with a tick.
- `abilityIncrease` can raise several scores (`"choose": 2`) or one by more (`"amount": 2`). When `choose` covers the whole list, nothing is asked. `fromLevel` and `untilLevel` are for a raise that only comes with a feat taken from, or up to, that character level.
- `uses` works as on class features, also with `"max": "raised"` for the modifier of the score the feat raised.
- When a book is replaced by a better version, feats already on a character are updated, and picks the old version didn't have are asked for on the Features page. The name and text must stay the same.
- What a feat lets you pick goes in `gives` (section 4), and options of its own in `choose`. The creator and Level up ask for all of it. When a feat gives spells, the app also asks what they're cast with, unless the feat raises one of INT, WIS or CHA: then it's that one.

```json
{
  "id": "harbor-scholar",
  "name": "Harbor Scholar",
  "source": "HOME",
  "category": "general",
  "requires": { "level": 4 },
  "abilityIncrease": { "choose": 1, "from": ["int", "wis"] },
  "gives": {
    "skills": { "choose": 1, "from": ["history", "nature", "survival"] },
    "languages": 1,
    "spells": { "choose": 1, "list": "wizard", "level": 2 }
  },
  "text": "Years among the archives of the port taught you a skill, a language and one Wizard spell of level 1 or 2."
}
```

## 9. Spells

```json
{
  "id": "fireball",
  "name": "Fireball",
  "source": "SRD 5.2",
  "level": 3,
  "school": "Evocation",
  "classes": ["sorcerer", "wizard"],
  "castingTime": "Action",
  "range": "150 feet",
  "components": "V, S, M",
  "material": "a ball of bat guano and sulfur",
  "duration": "Instantaneous",
  "concentration": false,
  "ritual": false,
  "text": "A bright streak flashes from you to a point you choose…",
  "higherLevels": "The damage increases by 1d6 for each spell slot level above 3."
}
```

`level` is 0 for a cantrip. `classes` decides which spell lists it's on. Subclass spells are listed on the subclass, not here. The app reads damage and saves from `text`.

## 10. Items

A weapon:

```json
{
  "id": "longsword",
  "name": "Longsword",
  "source": "SRD 5.2",
  "kind": "weapon",
  "cost": "15 gp",
  "weight": 3,
  "weapon": {
    "category": "martial",
    "type": "melee",
    "damage": "1d8",
    "damageType": "slashing",
    "versatile": "1d10",
    "properties": ["Versatile"],
    "mastery": "Sap"
  }
}
```

Armor:

```json
{
  "id": "chain-mail",
  "name": "Chain Mail",
  "source": "SRD 5.2",
  "kind": "armor",
  "cost": "75 gp",
  "weight": 55,
  "armor": {
    "category": "heavy",
    "ac": 16,
    "addDex": false,
    "minStrength": 13,
    "stealthDisadvantage": true
  }
}
```

A magic item:

```json
{
  "id": "cloak-of-protection",
  "name": "Cloak of Protection",
  "source": "SRD 5.2",
  "kind": "wondrous",
  "rarity": "uncommon",
  "attunement": true,
  "bonuses": [{ "to": "ac", "amount": 1 }, { "to": "saves", "amount": 1 }],
  "text": "You gain a +1 bonus to Armor Class and saving throws while…"
}
```

| Field | Meaning |
|---|---|
| `kind` | `weapon`, `armor`, `shield`, `gear`, `tool`, `ammunition`, `potion`, `scroll`, `ring`, `rod`, `staff`, `wand`, `wondrous`, `container`, `clothing`, `amulet`, `food`, `book`, `treasure`, `instrument` or `other`. |
| `group` | Optional family, such as `"holy symbols"` or `"gaming sets"`, so that starting equipment can offer "any holy symbol". |
| `cost`, `weight` | Such as `"15 gp"`, and pounds for one item. |
| `weapon.range` | Only for ranged and thrown weapons, such as `"80/320"`. |
| `armor.maxDex` | For medium armor: 2. |
| `rarity` | `common`, `uncommon`, `rare`, `very rare`, `legendary` or `artifact`. Leave it out for ordinary items. |
| `attunement` | `true`, or text such as `"by a Wizard"`. |
| `magicBonus` | For +1, +2 and +3 weapons, armor and shields. A magic weapon counts as the ordinary weapon in its name (“Dagger +1”, “Dagger of Venom”), or the one with the same stats, for training and Weapon Mastery. |
| `charges` | `{ "max": 7, "regain": "1d6+1", "when": "dawn" }` |
| `bonuses` | What it changes on the character. `to` can be `ac`, `initiative`, `speed`, `saves`, `save:dex`, `checks`, `skill:stealth`, `score:str`, `attack`, `damage`, `spell-attack`, `spell-dc`, `prof` (proficiency bonus), `hp` (max HP), `hp-level` (max HP per level), `death` (death saves), `attunement`, `spell-damage`, `passive:perception`, `medium-dex` (most DEX in medium armor), or `resist:fire`. Senses, extra speeds and critical hits: `{ "to": "sense:darkvision", "set": 60, "orMore": 30 }` (60 feet, or 30 more if you have it), `{ "to": "speed:swim", "set": "speed" }`, `{ "to": "crit", "set": 19 }`. For a fixed score, use `{ "to": "score:str", "set": 19 }`. `adv:` and `dis:` give advantage and disadvantage and need no amount: `{ "to": "adv:skill:stealth" }`, `adv:saves`, `adv:save:dex`, `adv:check:str`, `adv:initiative`, `adv:attack`. Add `"when": "against spells"` to a bonus that only counts sometimes: it stays out of the numbers and is offered on the roll card. `dice` instead of `amount` is rolled and added there (`"1d4"`, or by level); `damage` goes with an attack bonus (`"amount": -5, "damage": 10`); `uses` spends uses of the feat. `"instead": "Weather Eye"` replaces the dice another feature gives, for a die that grows. `amount` words, `only` and `while` are explained in section 4. On items only: `"counts": "switch"` gives the bonus a tick box on the item's card, so it only counts while the player has it on. `{ "to": "speed", "amount": "speed" }` doubles the speed. `"charges": 1` is what turning it on costs, and `about` is a line of your own shown with it: `{ "to": "resist:cold", "counts": "switch", "charges": 1, "about": "Lasts 1 hour." }`. |
| `onHit` | Extra damage on a hit: `[{ "dice": "2d6", "type": "fire", "counts": "switch", "when": "while it burns" }]`. `counts` is `always` (the default), `natural 20`, `ask` (the player ticks it on the roll card) or `switch` (stays on until switched off). Without `type` it is the weapon's own. `bonus` adds to the attack roll and the damage, `charges` is what it costs, and on items `about` is a line of your own shown with it. On ammunition it goes with any weapon that shoots it, on worn items with every weapon. `with` says which attacks it goes with: `weapons` (the default), `spells` (spell attacks only) or `all`. Spells that only ask for a saving throw don't get it. `only` limits it to some attacks, such as `["unarmed"]`, and `"amount": "cha"` adds an ability modifier. |
| `contents` | For packs: a list of `{ "item": "torch", "qty": 10 }`. |
| `icon` | The drawing it gets on its own card and on the card of a container it is kept in, such as `"lamp"`. Without it the app goes by the name, or else by `kind`, so most items don't need one. The names are `sword`, `dagger`, `axe`, `hammer`, `mace`, `flail`, `club`, `spear`, `polearm`, `staff`, `wand`, `rod`, `bow`, `crossbow`, `sling`, `whip`, `net`, `dart`, `gun`, `arrows`, `balls`, `armor`, `shield`, `helmet`, `clothes`, `robe`, `cloak`, `boots`, `gloves`, `bracers`, `belt`, `hat`, `crown`, `goggles`, `ring`, `amulet`, `holy`, `orb`, `crystal`, `gem`, `star`, `potion`, `flask`, `vial`, `bottle`, `jug`, `oil`, `perfume`, `waterskin`, `food`, `pot`, `ink`, `feather`, `paper`, `parchment`, `scroll`, `book`, `map`, `lamp`, `lantern`, `torch`, `candle`, `tinderbox`, `rope`, `string`, `chain`, `hook`, `ladder`, `bedroll`, `blanket`, `tent`, `tools`, `kit`, `key`, `lock`, `mirror`, `bell`, `spyglass`, `magnifier`, `hourglass`, `manacles`, `trap`, `spikes`, `shovel`, `pick`, `crowbar`, `pole`, `pulley`, `scales`, `herb`, `block`, `dust`, `paint`, `dice`, `cards`, `lute`, `drum`, `flute`, `horn`, `coin`, `saddle`, `horse`, `wheel`, `boat`, `figurine`, `rug`, `broom`, `parcel`, `greatsword`, `rapier`, `scimitar`, `katana`, `sickle`, `runesword`, `holysword`, `magicsword`, `ritual`, `venom`, `handaxe`, `magicaxe`, `warhammer`, `morningstar`, `boneclub`, `trident`, `scythe`, `claws`, `knuckles`, `boomerang`, `shuriken`, `cannon`, `firearrow`, `bullet`, `leather`, `mail`, `scale`, `kite`, `tower`, `dragonshield`, `wingshield`, `hood`, `furs`, `wingboots`, `slippers`, `gauntlet`, `pauldrons`, `wings`, `piratehat`, `turban`, `dwarfhelm`, `hornhelm`, `tiara`, `laurel`, `eyepatch`, `mask`, `tribalmask`, `gemring`, `skullring`, `pearls`, `locket`, `feathercharm`, `toothcharm`, `scarab`, `beads`, `earrings`, `moonwand`, `starwand`, `skullstaff`, `moonstaff`, `snakerod`, `dragonorb`, `frostorb`, `firegem`, `rune`, `cube`, `portal`, `eye`, `doll`, `dreamcatcher`, `pentacle`, `charm`, `genie`, `tarot`, `gargoyle`, `dragon`, `egg`, `moon`, `sun`, `fire`, `spellbook`, `cursedbook`, `secretbook`, `healing`, `elixir`, `philter`, `poison`, `holywater`, `storm`, `shadow`, `bomb`, `smokebomb`, `dynamite`, `bread`, `cheese`, `apple`, `fish`, `berries`, `mushroom`, `honey`, `ale`, `wine`, `teapot`, `bandage`, `mortar`, `root`, `flowers`, `incense`, `letter`, `skeletonkey`, `lockpicks`, `chisel`, `saw`, `needle`, `fishingrod`, `grapple`, `firewood`, `hoard`, `bar`, `ruby`, `emerald`, `sapphire`, `amethyst`, `jewels`, `goblet`, `grail`, `vase`, `bust`, `medal`, `ore`, `skull`, `hornskull`, `bones`, `fangs`, `claw`, `dragonscale`, `hide`, `tusks`, `antlers`, `batwing`, `web`, `books`, `journal`, `tablet`, `music`, `deed`, `seal`, `lyre`, `harp`, `violin`, `panflute`, `ocarina`, `bagpipes`, `trumpet`, `handdrum`, `tambourine`, `whistle`, `compass`, `sextant`, `astrolabe`, `watch`, `d20`, `chess`, `pipe`, `masks`, `banner`, `umbrella`, `cage`, `leaf` and `horseshoe`. Containers have their own, below. |
| `container` | For things that hold other items, whatever their `kind`: `{ "holds": 60 }` in pounds, or `{ "pieces": 20 }`. Leave both out when there is no limit. `"weightless": true` means that what is inside adds no weight, and `"otherSpace": true` marks a magic bag that is destroyed when it goes into another one. `"icon"` picks its drawing: `backpack`, `sack`, `pouch`, `basket`, `chest`, `barrel`, `crate`, `saddlebags`, `quiver`, `bolt-case`, `map-case` or `magic-bag`; without it the app goes by the name. The containers of the free rules, such as a Backpack, are known by their name. |

## 11. Creatures

```json
{
  "id": "wolf",
  "name": "Wolf",
  "source": "SRD 5.2",
  "size": "Medium",
  "type": "beast",
  "alignment": "unaligned",
  "ac": 12,
  "hp": 11,
  "hitDice": "2d8 + 2",
  "speed": "40 ft.",
  "scores": { "str": 14, "dex": 15, "con": 12, "int": 3, "wis": 12, "cha": 6 },
  "skills": { "perception": 5, "stealth": 4 },
  "senses": "darkvision 60 ft., Passive Perception 15",
  "languages": "None",
  "cr": "1/4",
  "xp": 50,
  "proficiencyBonus": 2,
  "traits": [
    {
      "name": "Pack Tactics",
      "text": "The wolf has Advantage on attack rolls against a creature…"
    }
  ],
  "actions": [
    {
      "name": "Bite",
      "text": "Melee Attack Roll: +4, reach 5 ft. Hit: 5 (1d6 + 2)…",
      "attack": 4,
      "damage": "1d6+2",
      "damageType": "piercing"
    }
  ]
}
```

- `attack`, `damage` and `damageType` on an action let you roll it by tapping. For a saving throw, add `saveDC`.
- Optional: `armorNote` (such as "natural armor"), `saves`, `vulnerabilities`, `resistances`, `immunities`, `conditionImmunities`, `bonusActions`, `reactions`, `legendaryActions`.

## 12. Class options

```json
{
  "id": "ascendant-step",
  "name": "Ascendant Step",
  "source": "SRD 5.2",
  "kind": "invocation",
  "requires": { "class": "warlock", "level": 5 },
  "text": "You can cast Levitate on yourself without expending a spell…"
}
```

`kind` is `invocation`, `metamagic`, `maneuver` or a new word of your own, which a class feature then names in `choose`. Metamagic also has `cost`, in sorcery points. `requires` can also name another option (`"option": "pact-of-the-blade"`) or a known spell (`"spell": "eldritch-blast"`). `"repeatable": true` allows taking it more than once.

## 13. What the app does with it

These work by themselves once a book is switched on:

- **Classes** to level 20 in the creator and in Level up: hit points, training, equipment, features, limited uses, choices, spell slots and spells, weapon masteries, multiclassing.
- **Subclasses** in Level up, or in the creator when they come at level 1. They can belong to a built-in class or to one from another book.
- **Species** with lineages, trait choices, resistances and spells at later levels, and **backgrounds** with their feat and equipment.
- **Feats** where the rules offer them, with what they give, the picks they ask for, their requirements and the scores they raise. This includes a feat picked inside another one.
- **Bonuses that only count sometimes** (`"when"`): a switch on the Combat and Features pages adds them to the numbers while they apply. Resistances with `when` always show, with the condition next to them.
- **Spells** on the lists of their classes, **items** with their bonuses, extra damage and charges, **creatures** as followers.
- **Invocations** and **Metamagic** join the built-in ones. Other options are offered by the feature that names their `kind`.

If a feature's text says something that `gives` doesn't, the app shows it but doesn't work it out, so set it by hand. The check screen points out most of these for each entry.

## 14. How the app shows it by source

- **Library:** one entry per source, with what it holds and an on/off switch. A file with three books in it gives three entries. Importing a source again asks whether to add to it or replace it.
- **Creator:** classes, species, backgrounds and spells stand under the name of their book.
- **Level up, Add spell, Add item, followers:** a tag with the book on each entry. The add lists also have a source menu.
- **Cards:** the full book name, and the page if it's given.
- **Switched off or deleted books:** characters keep everything they have, but a character can't gain a level in a class or subclass whose book is off.
- **Backup:** the backup file under Settings holds your books as well as your characters.

## Credits

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.
