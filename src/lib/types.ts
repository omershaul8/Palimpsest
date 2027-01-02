import type { Note } from './notes';
import type { LogEntry } from './dice';
import type { ItemIcon } from './itemIcons';
export type Edition = '2014' | '2024';
export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export type Recharge = 'short' | 'long' | 'dawn';
/** 0 = not proficient, 1 = proficient, 2 = expertise. */
export type ProfLevel = 0 | 1 | 2;

export interface ClassEntry {
  name: string;
  level: number;
  hitDie: number; // 6, 8, 10 or 12
  hitDiceUsed: number;
  /** Rules class id ("wizard"), set by the creator and level up. */
  classId?: string;
  subclass?: string;
  subclassId?: string;
}

export interface Attack {
  id: string;
  name: string;
  ability: Ability;
  proficient: boolean;
  bonus: number; // magic or other flat bonus to hit and damage
  damage: string; // e.g. "1d8"
  damageType: string;
  range: string;
  properties: string;
  mastery: string; // 2024 rules only
  /** The inventory item this attack comes from; it changes and goes with the item. */
  itemId?: string;
  /** Hand-added attacks: made with the bonus action. */
  bonusAction?: boolean;
  /** The feature (id) that gives this attack, such as claws. */
  from?: string;
}

export interface Spell {
  id: string;
  name: string;
  level: number; // 0 = cantrip
  concentration: boolean;
  ritual: boolean;
  prepared: boolean;
  /** The rules spell it came from; its stats are read-only. */
  srdId?: string;
  /** From the other edition than the character's (editions.ts); `ownId` = this edition's version of it. */
  edition?: Edition;
  ownId?: string;
  school?: string;
  castingTime?: string;
  range?: string;
  /** "V, S, M" */
  components?: string;
  material?: string;
  duration?: string;
  description?: string;
  /** "At higher levels" / "Using a higher-level spell slot". */
  higher?: string;
  notes?: string;
  /** Cast with this ability instead of the sheet's spellcasting ability (2024 lineage spells, Magic Initiate, another class). */
  ability?: Ability;
  /** What the player says it adds while it is on you ("While it's on you" on the spell's card). onYou.ts counts it. */
  mods?: ItemModifier[];
  /** Where the spell comes from: class, species, feat, subclass… ("Added" for spells added by hand). */
  source?: string;
}

export interface ArmorInfo {
  category: 'Light' | 'Medium' | 'Heavy' | 'Shield';
  /** Base AC, or the bonus for a shield. */
  base: number;
  dex: boolean;
  maxDex: number | null;
  strMin?: number;
  stealthDis?: boolean;
}

export const ITEM_KINDS = ['weapon', 'armor', 'shield', 'gear', 'tool', 'ammunition', 'potion', 'scroll', 'ring', 'rod', 'staff', 'wand', 'wondrous', 'container', 'clothing', 'amulet', 'food', 'book', 'treasure', 'instrument', 'other'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
export const RARITIES = ['mundane', 'common', 'uncommon', 'rare', 'very rare', 'legendary', 'artifact'] as const;
export type Rarity = (typeof RARITIES)[number];
export const WEAPON_PROPERTIES = ['Ammunition', 'Finesse', 'Heavy', 'Light', 'Loading', 'Range', 'Reach', 'Special', 'Thrown', 'Two-Handed', 'Versatile'] as const;
export const DAMAGE_TYPES = ['acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder'] as const;
export type CoinUnit = 'cp' | 'sp' | 'ep' | 'gp' | 'pp';

export const RECHARGE_AMOUNTS = ['all', '1', '2', '1d3', '1d4', '1d4+1', '1d4+3', '1d6', '1d6+1', '1d6+2', '1d6+4', '1d8', '1d8+1', '1d8+2', '1d10', '1d12', '1d20', '2d4', '2d6', '2d6+3', '2d8', '2d8+4', '3d6', '4d6+2'] as const;
export const RECHARGE_TIMES = ['dawn', 'dusk', 'midnight', 'short rest', 'long rest', 'short or long rest', 'never'] as const;
export type RechargeTime = (typeof RECHARGE_TIMES)[number];

export interface ItemCharges {
  max: number;
  used: number;
  /** How many come back: "all" or dice like "1d6+1". */
  regain: string;
  when: RechargeTime;
}

/**
 * What an item changes on the character. Targets: "ac", "initiative", "speed", "saves", "save:dex", "checks",
 * "skill:stealth", "score:str", "attack", "damage", "spell-attack", "spell-dc", "prof" (proficiency bonus), "hp-level" (max HP for every level).
 * `set` makes a score at least the amount, like Gauntlets of Ogre Power (STR 19). For "speed" it is the least walking speed,
 * for "ac" the base AC without armor (before DEX).
 * "adv:" and "dis:" before "attack", "saves", "save:dex", "checks", "check:str", "skill:stealth" or "initiative" give advantage or
 * disadvantage; "dis:attacked" is disadvantage for those who attack you.
 */
export interface ItemModifier {
  target: string; amount: number; set?: boolean;
  /** Items: the player's own words about it, shown on the item's card. */
  about?: string;
  /** Scores only: the bonus can't take the score above this. */
  max?: number;
  /**
   * Counts only while this holds, checked on the sheet: "unarmored" (no armor or shield), "giant-strength" (an item that gives it),
   * or words of WORN in rules.ts such as "armored", "no-heavy", "no-shield", "two-weapons" and "bloodied", all of which must hold.
   */
  if?: string;
  /** Attack and damage only: counts for these weapons, which the item also makes you proficient with. */
  weapons?: string[];
  /** Counts only in this situation ("against spells"): never added to the numbers on the sheet, ticked on the roll card instead. */
  when?: string;
  /** Attack rolls: only with this item, or only with other weapons. */
  with?: 'this' | 'other';
  /** The amount is worked out from the sheet, times `amount`: "prof", "half-prof" (rounded up), "level", "half-level", "speed" or an ability. */
  by?: string;
  /** d20 tests: "1d4", rolled and added on the roll card. */
  dice?: string;
  /** Attacks only: counts for weapons that match one of these, such as "ranged", "melee heavy", "unarmed" or "Longsword". */
  only?: string[];
  /** Attack rolls: also changes the damage, as in −5 to hit for +10 damage. */
  damage?: number;
  /** Senses: with the same sense from somewhere else, add this many feet to that instead. */
  orMore?: number;
  /** Dice by character level, for dice that grow. */
  grows?: Record<string, string>;
  /** Rolled in place of the dice of the feat with these words in its name ("Mark of Finding"). */
  instead?: string;
  /** Ticking it on the roll card spends this many uses of the feat it belongs to. */
  uses?: number;
  /** Damage dice: their type, when it isn't the weapon's. */
  type?: string;
  /** Attack and damage only: with this one item of the bag. */
  itemId?: string;
  /** A spell's die that can be used once: ticking it ends the spell. */
  once?: boolean;
  /** Items: counts only while the player has it on (itemEffects.ts), which takes this many of the item's charges. */
  switch?: boolean;
  charges?: number;
  on?: boolean;
}

/** A spell that is on the character (onYou.ts). `pick`: what was chosen for it; `conc`: held by the character's own concentration. */
export interface OnYou { name: string; edition?: Edition; pick?: string[]; conc?: boolean }

/** Another damage die for some weapons: a spear that deals 1d8. The better of the two counts. */
export interface WeaponDie { only: string[]; damage?: string; versatile?: string }
/** Another ability some weapons can be used with, when it is better: Strength for bows. */
export interface AttackWith { only: string[]; ability: Ability }
/** An attack a feature gives; the best of `abilities` is used. */
export interface FeatAttack { name: string; abilities: Ability[]; damage: string; /** Damage by character level. */ grows?: Record<string, string>; damageType: string; range: string; properties: string; bonusAction?: boolean }
/**
 * Damage the character takes that a feat lowers, for the HP pad: by half, by a number (`amount`, or `amount` × `by`), or by a
 * roll (`dice`, `perProf`: as many of them as the proficiency bonus; `by` is added to it).
 */
export interface LessDamage { half?: boolean; amount?: number; by?: string; dice?: string; perProf?: boolean; when?: string; if?: string;
  /** It takes the reaction. */
  reaction?: boolean;
  /** The uses of the feat it costs. */
  uses?: number }
/** A line on the roll card, when it matters: `on` is a roll ("attack", "save:dex", "initiative") or "crit". */
export interface Reminder { on: string; text: string; only?: string[] }

/** Extra damage when an attack hits, like a Flame Tongue's fire. */
export interface OnHit {
  /** "2d6", or a plain number. */
  dice?: string;
  /** Added to the attack roll and the damage. */
  bonus?: number;
  /** Damage type; none = the weapon's (or the spell's) own. */
  type?: string;
  /** Which attacks it goes with: only spell attacks, or those too. None = weapon attacks (on a weapon: its own). */
  hits?: 'spells' | 'all';
  /** When it counts, in words: "against a dragon". */
  when?: string;
  /** Counts by itself: on every hit, or on a natural 20. Without it the player ticks it on the roll card. */
  auto?: 'always' | 'nat20';
  /** Natural 20 only: offered, not ticked for the player. */
  ask?: boolean;
  /** A switch that stays on between rolls, like a burning blade. */
  lasting?: boolean;
  /** That switch is on. Without it `Item.lit` says so. */
  on?: boolean;
  /** Charges of the item it costs. */
  charges?: number;
  /** The player's own words about it, shown on the item's card. */
  about?: string;
  /** Feats: the uses of the feat it costs. */
  uses?: number;
  /** Feats: only with weapons that match one of these (as in `ItemModifier.only`). */
  only?: string[];
  /** Dice that grow, by character level: { "1": "1d6", "5": "1d8" }. */
  grows?: Record<string, string>;
  /** `bonus` is worked out from the sheet (as in `ItemModifier.by`) and only added to the damage. */
  by?: string;
  /** Only one of the same group at a time. */
  group?: string;
}

export interface WeaponInfo {
  category: 'Simple' | 'Martial';
  ranged: boolean;
  damage: string; // "1d8"
  damageType: string;
  /** Two-handed damage of a versatile weapon, e.g. "1d10". */
  versatile: string;
  range: string; // "5 ft" or "80/320 ft"
  properties: string[];
  mastery: string; // 2024 rules
}

export interface Item {
  id: string;
  name: string;
  qty: number;
  weight: number; // per item, lb
  equipped: boolean;
  attuned: boolean;
  /** Armor or shield: equipping it changes AC on created characters. */
  armor?: ArmorInfo;
  /** The rules item it came from, for the item card (looked up in the character's edition). */
  srdId?: string;
  /** From the other edition than the character's. */
  edition?: Edition;
  /** Magic items that can be one of several weapons or armors: the ordinary item it is. */
  baseId?: string;
  /** Player's own notes on the item. */
  notes?: string;
  kind?: ItemKind;
  rarity?: Rarity;
  cost?: { amount: number; unit: CoinUnit } | null;
  description?: string;
  requiresAttunement?: boolean;
  /** Who can attune, e.g. "by a spellcaster". */
  attunementNote?: string;
  /** +1 to +3: added to attack and damage rolls of a weapon, or to the AC of armor or a shield. */
  magicBonus?: number;
  weapon?: WeaponInfo;
  charges?: ItemCharges | null;
  /** The spells it casts, entered or corrected by the player; without it they are read from the item's text (itemSpells.ts). */
  casts?: ItemCast[];
  /** Bonuses the item gives the character while equipped (and attuned, if it needs it). */
  modifiers?: ItemModifier[];
  /** Extra damage: with this weapon or ammunition, or (worn items) with any weapon. */
  onHit?: OnHit[];
  /** Its lasting extra damage is switched on (before v1.247; now each keeps its own `on`). */
  lit?: boolean;
  /** Advantage, situations and extra damage of the rules item were added to an item from before they existed. */
  situated?: boolean;
  /** The drawing the player or its book chose; none = by its name or type (itemIcons.ts). Containers have `container.icon`. */
  icon?: ItemIcon;
  /** What it can hold, on custom and book containers. Those of the free rules are known by name (containers.ts). */
  container?: ContainerInfo;
  /** The container it is kept in (its item id); none = on the character. */
  inside?: string;
  /** Containers: left behind, so nothing in it is carried. */
  away?: boolean;
  /** A container opened on the Bag page. They start closed. */
  open?: boolean;
}

/** A spell the player gave an item. The other fields are those of ItemSpell (itemSpells.ts). */
export interface ItemCast {
  id: string;
  /** Kept for when the spell's book is switched off. */
  name: string;
  cost: number;
  level: number;
  upTo?: number;
  dc?: number;
  attack?: number;
  time?: 'Action' | 'Bonus Action';
  limited?: boolean;
  free?: boolean;
}

/** What a container can hold: `holds` in pounds or `pieces`; neither = no limit. */
export interface ContainerInfo {
  holds?: number;
  pieces?: number;
  /** What is inside adds no weight, as in a Bag of Holding. */
  weightless?: boolean;
  /** Its inside is a space of its own: two of these destroy each other when one goes into the other. */
  otherSpace?: boolean;
  /** The drawing the player chose; none = by the item or its name (containerIcons.ts). */
  icon?: ContainerIcon;
}

export type ContainerIcon = 'backpack' | 'sack' | 'pouch' | 'basket' | 'chest' | 'barrel' | 'crate' | 'saddlebags' | 'quiver' | 'bolt-case' | 'map-case' | 'magic-bag';

/** Class rule for AC without armor, e.g. Barbarian 10 + DEX + CON. */
export interface UnarmoredDefense {
  name: string;
  base: number;
  abilities: Ability[];
  shieldAllowed: boolean;
  /** A fixed Armor Class, such as a shell: DEX isn't added. */
  noDex?: boolean;
}

/** Death saves at 0 hit points. After three successes both counts go back to 0 and `stable` is set; `hours` = the 1d4 hours until you wake with 1 HP, once rolled. */
export interface DeathSaves { successes: number; failures: number; stable?: boolean; hours?: number }

export interface Feature {
  id: string;
  name: string;
  source: string;
  description: string;
  usesMax: number; // 0 = not limited
  usesUsed: number;
  recharge: Recharge;
  /** A feat of the other edition than the character's: it works by that edition's rules. */
  edition?: Edition;
  /** Uses regained on a short rest when only a long rest gives all of them back (2024 Rage, Channel Divinity…). */
  shortRegain?: number;
  /** No limit any more (2014 Rage at level 20). */
  unlimited?: boolean;
  /** A pool of points spent in any amount (Lay on Hands): shown as a number instead of pips. */
  pool?: boolean;
  /** A free casting of this rules spell (species spells), at `spellLevel` when it is cast above its own level. */
  spellId?: string;
  /** The free casting is paid with the uses of another feature: the feat it came from (""), or the one with this name. */
  paidBy?: string;
  spellLevel?: number;
  /** From a book in the Library, kept on the sheet so it still works when the book is switched off: */
  uses?: UsesRule;
  /** Bonuses, resistances and immunities it gives (same targets as items). */
  modifiers?: ItemModifier[];
  /** The modifiers only count sometimes, e.g. "while raging": added to numbers only while `on`. */
  when?: string;
  on?: boolean;
  hpPerLevel?: number;
  /** Rules spells it teaches, by character level. */
  spells?: FeatSpell[];
  /** Extra damage on a hit, better weapon dice and other abilities to attack with. */
  onHit?: OnHit[];
  weaponDice?: WeaponDie[];
  attackWith?: AttackWith[];
  attacks?: FeatAttack[];
  /** AC without armor this feature allows. */
  unarmored?: UnarmoredDefense;
  /** Lines it adds to the roll card. */
  reminders?: Reminder[];
  lessDamage?: LessDamage[];
  /** Spells (ids) it adds to the lists the character's classes learn from. `prepareLists`: all of those are prepared too. */
  spellList?: string[];
  prepareLists?: boolean;
  /** A feat from a book whose questions were answered, or that had none. */
  asked?: boolean;
  /** Ability those spells are cast with, when the feat picks one. */
  spellAbility?: Ability;
  /** Scores a feat from Lessons of the First Ones raised, to take back when it goes. */
  raised?: Partial<Record<Ability, number>>;
  /** Psionic Power: powers used since the last rest that have no feature of their own to count them (psionics.ts). */
  psi?: { used: string[] };
  /** A feat added by hand on the Features page, with what it changed so that removing it can take that back (addFeat.ts). */
  added?: AddedFeat;
  /** The feature (id) this one came with, such as a feat's chosen option. */
  from?: string;
}

/** A spell a feature teaches at a character level. `free`: it can also be cast without a slot, back after this rest. */
export interface FeatSpell { level: number; id: string; free?: 'short' | 'long' | 'will' | 'uses'; usesOf?: string; castLevel?: number }

export interface AddedFeat {
  /** Character level when it was added. */
  level: number;
  /** Written by the player, so it can be edited. */
  custom?: boolean;
  /** Skills it changed, with their proficiency before it. */
  skills?: Record<string, ProfLevel>;
  /** Ids of the spells that came with it. */
  spells?: string[];
  /** Hand-made sheets: the line it wrote under other proficiencies. */
  profs?: string;
  unarmored?: boolean;
  /** Saving throws and weapon masteries that came with it. */
  saves?: Ability[];
  masteries?: string[];
  /** Hand-made sheets: added to initiative. */
  initiative?: number;
}

/** How often a feature can be used: a number, the proficiency bonus, an ability modifier, or numbers by level. */
/** Something that raised ability scores. `guess`: worked out when the player filled in the base scores. */
export interface ScoreRaise { kind: 'start' | 'level' | 'feat' | 'hand' | 'other'; from: string; by: Partial<Record<Ability, number>>; guess?: boolean }
export interface UsesRule { max: number | 'proficiency' | 'raised' | 'unlimited' | Ability | Record<string, number | 'unlimited'>; recharge: Recharge }

export interface Slot {
  max: number;
  used: number;
}

export interface Character {
  id: string;
  edition: Edition;
  /** Spells, feats, items and followers of the other edition are in the lists too. */
  bothEditions?: boolean;
  name: string;
  species: string;
  background: string;
  classes: ClassEntry[];
  abilities: Record<Ability, number>;
  saveProfs: Ability[];
  skills: Record<string, ProfLevel>;
  jackOfAllTrades: boolean;
  otherProfs: string;
  hp: { max: number; current: number; temp: number };
  ac: number;
  speed: number;
  initiativeBonus: number;
  conditions: string[];
  exhaustion: number;
  inspiration: boolean;
  deathSaves: DeathSaves;
  attacks: Attack[];
  masteries: string;
  /** The weapons (bag items) the player put in each hand; unset until they pick. An equipped shield takes the off hand. */
  hands?: { main: string | null; off: string | null };
  defenses: { resistances: string; immunities: string; vulnerabilities: string; acNotes: string };
  turn: { action: boolean; bonus: boolean; reaction: boolean; movement: boolean;
    /** Attacks made with this turn's Attack action; unset when the action went to something else. */
    attacks?: number;
    /** A monk's Unarmed Strikes made with the bonus action. */
    strikes?: number;
    /** The extra attack of a Nick weapon is made. */
    nick?: boolean;
    /** Action Surge is used this turn. */
    surged?: boolean;
    /** Arcane Apotheosis (2024 sorcerer 20): this turn's free Metamagic option is used. */
    freeMeta?: boolean;
    /** Psi Warrior: this turn's Psionic Strike is used. */
    psiStrike?: boolean;
    /** Rogue: this turn's Sneak Attack is used. */
    sneak?: boolean;
    /** Attacking recklessly until the next turn (reckless.ts); `brutal`: this turn's Brutal Strike is used. */
    reckless?: boolean;
    brutal?: boolean;
    /** Zealot: this turn's Divine Fury is used. */
    fury?: boolean;
    /** Since the last New turn: an attack was rolled, and damage was taken. They keep a rage going. */
    struck?: boolean;
    hurt?: boolean;
    /** Savage Attacker is used this turn. */
    savage?: boolean;
    /** Boon of Combat Prowess: a miss was turned into a hit. */
    aim?: boolean;
    /** Which reaction was used (its id in reactions.ts). */
    reacted?: string };
  /** Raging now (rage.ts). `frenzy`: the 2014 Berserker's frenzy; `saving`: at 0 HP, the Relentless Rage save isn't made yet;
   *  `fresh`: begun this turn; `fading`: nothing kept it going last turn, so the player is asked; `focus`: the Zealot's Fanatical Focus is used;
   *  `gods`: in the form of Rage of the Gods. */
  rage?: { frenzy?: boolean; saving?: boolean; fresh?: boolean; fading?: boolean; focus?: boolean; gods?: boolean };
  /** How often Relentless Rage was used since the last rest. */
  relentless?: number;
  spellcasting: {
    ability: Ability | '';
    slots: Slot[]; // index 0 = 1st level … index 8 = 9th level
    pact: Slot & { level: number };
    concentration: string;
    /** Sorcerer Font of Magic: extra slots made from sorcery points per level (index 0 = 1st); they vanish on a long rest. */
    made?: number[];
    /** 2024 Sorcerous Restoration used since the last long rest. */
    restoreUsed?: boolean;
    /** 2024 Innate Sorcery is active: +1 save DC and advantage on attacks with sorcerer spells. */
    innate?: boolean;
    /** What the last spell's Metamagic does and to whom, until you clear it. */
    metaNote?: { spell: string; lines: string[] } | null;
  };
  /** The item whose last charge was just spent, until its pop-up is answered (itemSpells.ts). */
  lastCharge?: string;
  /** Concentration ended (or its last creature is gone) and the pop-up about it isn't answered yet. */
  concEnded?: ConcEnded;
  /** Spells that are on the character now, and the one just cast that the app still asks about. */
  onYou?: OnYou[];
  askOnYou?: OnYou & { level: number };
  spells: Spell[];
  items: Item[];
  coins: { cp: number; sp: number; ep: number; gp: number; pp: number };
  features: Feature[];
  notes: { backstory: string; session: string; npcs: string; quests: string };
  updatedAt: number;
  /** When the sheet was last opened (the table's "Last opened" and ribbon); older saves have none. */
  openedAt?: number;
  /**
   * Made with the character creator: fields the rules set (AC, speed, max HP, features, scores, proficiencies…)
   * are read-only and AC is worked out from equipped armor.
   */
  locked?: boolean;
  unarmored?: UnarmoredDefense | null;
  /** Where the base speed comes from, e.g. "Hill Dwarf". */
  speedSource?: string;
  /**
   * Where each proficiency came from, keyed "save:str", "skill:athletics", "expertise:stealth", "armor:Light Armor",
   * "weapon:Martial Weapons", "tool:Thieves' Tools", "language:Elvish".
   */
  profSources?: Record<string, string[]>;
  /**
   * What the player changed on the Abilities page of a created character (byHand.ts). `scores`: how far each score was moved.
   * `gone`: proficiencies taken off, with the sources that gave them. `skills` and `saves`: the changed ones, with what they were when no source says so.
   */
  byHand?: { /** How far the highest HP was moved. */ hp?: number; scores?: Partial<Record<Ability, number>>; gone?: Record<string, string[]>; skills?: Record<string, ProfLevel>; saves?: Partial<Record<Ability, boolean>> };
  /**
   * The base ability scores of a created character and what raised them (scores.ts); feats and changes by hand keep their own.
   * `typed`: filled in by the player, since sheets from before v1.228 don't have them.
   */
  scoreFrom?: { base?: Record<Ability, number>; raises?: ScoreRaise[]; typed?: boolean };
  /** Rules ids of the species and lineage (created characters since v1.104). */
  speciesId?: string;
  subraceId?: string;
  /** The sheet as it was before the last level up, so it can be undone. */
  levelUndo?: { label: string; before: Character } | null;
  /** Last 50 dice rolls, newest first. */
  rollLog?: LogEntry[];
  /** Familiars, companions, mounts, summons, sidekicks and hirelings. */
  followers?: Follower[];
  /** Notes with titles and categories (replaces the old four text boxes in `notes`). */
  journal?: Note[];
  /** Headshot shown in the HP ring and on the Characters list. */
  portrait?: Portrait | null;
}

export const HEALTH_STAGES = ['healthy', 'hurt', 'bloodied', 'critical', 'down'] as const;
export type HealthStage = (typeof HEALTH_STAGES)[number];

/** Images are small square JPEG data URLs (cropped when saved). */
export interface Portrait {
  main: string;
  /** Your own picture for a health stage; stages without one use the main photo with effects. */
  stages?: Partial<Record<HealthStage, string>>;
  /** The moving version of a picture above (which is then its still frame); the file itself is kept by lib/clips.ts. */
  clips?: Partial<Record<'main' | HealthStage, Clip>>;
  /** Show the automatic health effects (default on). */
  effects: boolean;
}

/** The kept square, as shares of the clip's width and height. */
export interface ClipCrop { x: number; y: number; w: number; h: number }
/** An animated portrait: a looping video, or a moving GIF, WebP or PNG. `at`: second of a video that its still frame shows, if not the start. */
export interface Clip { id: string; video: boolean; crop: ClipCrop; at?: number }

export const FOLLOWER_KINDS = ['familiar', 'companion', 'mount', 'summon', 'sidekick', 'hireling', 'other'] as const;
export type FollowerKind = (typeof FOLLOWER_KINDS)[number];

export interface BlockEntry { n: string; d: string }
/** A stat block action; attacks have a bonus and damage dice, saves a DC. */
export interface BlockAction extends BlockEntry { atk?: number; dmg?: string; type?: string; dc?: number }

/** A creature stat block (SRD monster, spell summon or hand-made). */
export interface StatBlock {
  name: string; size: string; type: string; align: string;
  ac: number; acNote: string; hp: number; hd: string; speed: string;
  /** STR, DEX, CON, INT, WIS, CHA. */
  scores: number[];
  saves?: Partial<Record<Ability, number>>;
  skills?: Record<string, number>;
  senses: string; languages: string; cr: string; pb: number;
  vul?: string; res?: string; imm?: string; condImm?: string;
  traits: BlockEntry[]; actions: BlockAction[]; bonus?: BlockAction[]; reactions?: BlockEntry[]; legendary?: BlockEntry[];
}

export interface Follower {
  id: string;
  name: string;
  kind: FollowerKind;
  /** The SRD creature it came from, if any. */
  srdId?: string;
  /** From the other edition than the character's. */
  edition?: Edition;
  /** Hirelings may have no stat block. */
  block: StatBlock | null;
  hp: { max: number; current: number; temp: number };
  /** Several equal creatures kept as one follower: the hit points of each. `hp.max` is then one creature's maximum. */
  group?: { current: number; temp: number }[];
  conditions: string[];
  notes: string;
  /** Summoned by a spell: shown on the card; a concentration summon is flagged when your concentration ends. */
  spell?: { name: string; level: number; concentration: boolean; /** Your concentration broke and it turned on you. */ turned?: boolean } | null;
  /** Hirelings: job and pay, e.g. "Guard", "2 sp/day". */
  role?: string;
  pay?: string;
  /** Your own picture (square JPEG data URL), shown instead of the type emoji. */
  photo?: string;
}

/** Why concentration ended, for the pop-up (concentration.ts). "gone": you still concentrate, but the spell's last creature is gone. */
export interface ConcEnded { spell: string; why: 'save' | 'hp' | 'condition' | 'rest' | 'stop' | 'cast' | 'rage' | 'gone' | 'other'; detail?: string }
