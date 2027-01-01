// Races in books that only tell in words what the player picks ("one tool of your choice"): the picks are read from the
// trait's text, so a book doesn't have to be imported again. Anything the book says itself wins. Pure logic.
import type { Raw } from './bookFile';
import { SKILLS } from './rules';
import type { Edition } from './types';

const NUMBER: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4 };
const N = '(a|one|two|three|four)';
const ABILITY: Record<string, string> = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };
const list = (s: string) => s.split(/,\s*(?:or\s+|and\s+)?|\s+or\s+/).map((x) => x.trim()).filter(Boolean);
const title = (s: string) => s.replace(/(^|\s)\w/g, (x) => x.toUpperCase());

export interface ToolNames { all: string[]; artisan: string[]; instruments: string[] }

/** What one sentence gives a pick of. Sentences about something that comes and goes, or one thing instead of another, are left alone. */
function picksIn(s: string, tools: ToolNames): Raw {
  if (!/\b(gain|have|are|learn|know)\b/i.test(s) || /\b(whenever|until|while|instead|if you|when you|for the next|can gain|any two of|one of those)\b/i.test(s)) return {};
  const out: Raw = {};
  const named = /artisan[’']?s?[’']? tools(?: of your choice)?:\s*(.+?)\.?$/i.exec(s);
  const mix = new RegExp(`\\b${N} (?:other )?skills? or (?:with )?(?:${N} )?tools? of your choice`, 'i').exec(s);
  const artisan = new RegExp(`\\b${N} (?:(?:kinds?|types?|sets?) of )?artisan[’']?s?[’']? tools?\\b`, 'i').exec(s);
  const instrument = /\bone musical instrument\b(?! or the)/i.test(s);
  const any = new RegExp(`\\b${N} tools?(?: proficienc(?:y|ies))? of your choice`, 'i').exec(s);
  const count = (m: RegExpExecArray) => NUMBER[m[1].toLowerCase()];
  if (named) out.tools = { choose: 1, from: list(named[1]).map((x) => tools.all.find((t) => t.toLowerCase().replace(/’/g, "'") === x.toLowerCase().replace(/’/g, "'")) ?? title(x)) };
  else if (mix) out.training = { choose: count(mix) };
  else if (/\bor you have proficiency\b/i.test(s)) return {};
  else if (artisan) out.tools = { choose: count(artisan), from: [...tools.artisan, ...(instrument ? tools.instruments : [])] };
  else if (instrument && !/\bor one\b/i.test(s)) out.tools = { choose: 1, from: tools.instruments };
  else if (any) out.tools = { choose: count(any), from: tools.all };
  const skill = mix ? null : new RegExp(`\\b${N} skills?(?: proficienc(?:y|ies))?(?: of your choice|(?=,| and ${N} tool))`, 'i').exec(s);
  if (skill) out.skills = { choose: count(skill), from: SKILLS.map((x) => x.id) };
  const language = new RegExp(`\\b(?:learn|fluency in) ${N} (?:additional |extra )?languages? of your choice`, 'i').exec(s);
  if (language) out.languages = count(language);
  const cantrip = new RegExp(`\\b${N} cantrips? of your choice from the (\\w+) spell list`, 'i').exec(s);
  const few = /\bone of the following cantrips of your choice:\s*(.+?)\.?$/i.exec(s);
  if (cantrip) out.cantrips = { choose: count(cantrip), list: cantrip[2].toLowerCase() };
  else if (few) out.cantrips = { choose: 1, from: list(few[1]).map((x) => x.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-')) };
  return out;
}

/**
 * "+1 to three of all six" is how books write the newer 2014 races, which may also take +2 and +1. Some name a suggested +2
 * and +1 besides; those aren't added on top.
 */
export const freeSplit = (r: Raw, edition: Edition): boolean => {
  const c = r.abilityBonusChoice as { choose: number; amount: number; from: string[] } | undefined;
  return edition === '2014' && !!c && c.choose === 3 && c.amount === 1 && c.from.length === 6;
};

export function readOlderSpecies(r: Raw, tools: ToolNames): Raw {
  const g = (r.gives ?? {}) as Raw;
  // "One kind of artisan's tools" in the list of tools is a pick, not a tool.
  const words = (Array.isArray(r.tools) ? r.tools as string[] : []).filter((t) => /\bone (kind|type|set)\b/i.test(t));
  const own = { tools: !!(r.tools && !words.length) || !!g.tools, skills: !!(r.skills ?? g.skills), languages: !!(r.languageChoice ?? g.languages), cantrips: !!(r.spells ?? g.cantrips) };
  let feat = g.feat as string | undefined, pickedTools = false;
  const traits = ((r.traits ?? []) as Raw[]).map((t) => {
    if (t.gives || t.choose || /^variant\b/i.test(t.name) || typeof t.text !== 'string' || /\bchoose (one|two|three) of the following\b/i.test(t.text)) return t;
    if (!feat && /^you gain one feat of your choice\b/i.test(t.text)) feat = 'origin';
    const gives: Raw = {};
    for (const s of t.text.split(/(?<=[.!?])\s+|\n+/)) {
      for (const [k, v] of Object.entries(picksIn(s, tools))) {
        const field = (k === 'training' ? 'tools' : k) as keyof typeof own;
        if (own[field] || gives[k]) continue;
        if (k === 'training' && own.skills && !/\bother skills\b/i.test(s)) continue;
        gives[k] = v;
        if (field === 'tools') pickedTools = true;
      }
      const ability = /^(.*) is your spellcasting ability\b/i.exec(s);
      if (gives.cantrips && ability) gives.spellAbility = Object.keys(ABILITY).filter((a) => ability[1].toLowerCase().includes(a)).map((a) => ABILITY[a]);
    }
    return Object.keys(gives).length ? { ...t, gives } : t;
  });
  if (feat === g.feat && traits.every((t, i) => t === (r.traits as Raw[])[i])) return r;
  return { ...r, traits, ...(feat ? { gives: { ...g, feat } } : {}), ...(words.length && pickedTools ? { tools: (r.tools as string[]).filter((t) => !words.includes(t)) } : {}) };
}
