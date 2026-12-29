// The Feats group on the Features page: which features are feats, where each came from, and what it does in a line. Pure logic, no React.
import { ADDED } from './addFeat';
import { tagsOf } from './bookFeats';
import { LESSONS } from './originFeat';
import { grantedSources, SKILLS } from './rules';
import type { Character, Feature } from './types';

const SOURCE = /^(.*?)(?: (\d+))? \((origin feat|feat|epic boon)\)$/;

/** Feats from the background, the species, Level up, an invocation or the player. Fighting styles a class gives stay with the class. */
export const isFeat = (f: Feature): boolean => !!f.added || f.source === ADDED || f.source === LESSONS || SOURCE.test(f.source);

/** Where a feat came from: "Criminal, origin feat", "Ranger level 4", "Added at level 5". */
export function featFrom(f: Feature): string {
  if (f.added) return `Added at level ${f.added.level}`;
  const m = SOURCE.exec(f.source);
  if (!m) return f.source;
  const [, from, level, kind] = m;
  return `${from}${level ? ` level ${level}` : ''}${kind === 'feat' ? '' : `, ${kind}`}`;
}

/** The free rules' feats in our own words, by edition and name; scores raised come in front by themselves. */
const LINES: Record<string, Record<string, string>> = {
  '2014': { grappler: 'Advantage on attacks against a creature you’re grappling, and you can try to pin it.' },
  '2024': {
    alert: 'Your proficiency bonus is added to initiative, and you can swap initiative with a willing ally.',
    grappler: 'Punch and grapple with the same Unarmed Strike once a turn, with advantage on attacks against a creature you’re grappling.',
    'savage attacker': 'Once a turn, roll a weapon’s damage dice twice and use either roll.',
    skilled: 'Proficiency in three skills or tools.',
    'magic initiate': 'Two cantrips, and a level 1 spell you can cast once per long rest without a slot.',
    'boon of combat prowess': 'Turn a miss into a hit, once until the start of your next turn.',
    'boon of dimensional travel': 'Teleport up to 30 feet right after the Attack or Magic action.',
    'boon of fate': 'Add or subtract 2d4 from a d20 Test within 60 feet, once per initiative or rest.',
    'boon of irresistible offense': 'Your weapon damage ignores resistance, and a natural 20 deals extra damage.',
    'boon of spell recall': 'When you cast with a level 1–4 slot, a 1d4 can save the slot.',
    'boon of the night spirit': 'In dim light or darkness you can turn Invisible, and you resist most damage.',
    'boon of truesight': 'Truesight, 60 feet.',
  },
};
const list = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} and ${x[x.length - 1]}`);

/** What a feat does: the scores it raised, the picks made for it, and its benefits in short. Empty when its text says nothing more. */
export function featLine(c: Character, f: Feature): string {
  const up = Object.entries(f.raised ?? {}).filter(([, by]) => by).map(([a, by]) => `+${by} ${a.toUpperCase()}`);
  return [up.length ? `${list(up)}.` : '', gist(c, f)].filter(Boolean).join(' ');
}

function gist(c: Character, f: Feature): string {
  if (f.added?.custom) return benefits(f.description);
  const name = f.name.toLowerCase().replace(/ \(.*\)$/, '');
  if (name === 'magic initiate') {
    const from = f.name === 'Magic Initiate' ? /^Magic Initiate \(\w+\)$/ : null;
    const spells = c.spells.filter((s) => (from ? from.test(s.source ?? '') : s.source === f.name)).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
    if (spells.length) return `${list(spells.map((s) => s.name))}${spells[0].ability ? `, cast with ${spells[0].ability.toUpperCase()}` : ''}.`;
  }
  if (name === 'skilled') {
    const tags = [...tagsOf(f), f.name];
    const got = Object.entries(grantedSources(c)).filter(([k, from]) => /^(skill|tool):/.test(k) && from.some((x) => tags.includes(x))).map(([k]) => { const x = k.slice(k.indexOf(':') + 1); return SKILLS.find((s) => s.id === x)?.name ?? x; });
    if (got.length) return `Proficiency in ${list(got)}.`;
  }
  return LINES[f.edition ?? c.edition]?.[name] ?? benefits(f.description);
}

const ROOM = 150;
/** The benefits in a feat's text: the first sentence of each while they fit, then only the names of the others. */
export function benefits(text: string): string {
  const all = text.replace(/\*+/g, '').split(/\n+/).map((x) => x.replace(/^[-•–]\s*/, '').trim()).filter(Boolean);
  const at = all.findIndex((x) => /following benefits?\b.*[.:]$/i.test(x));
  const parts = all.slice(at + 1).filter((x) => !/^(ability score increase|prerequisite|source)\b/i.test(x) && !/^increase (your|one|an)\b.*\b(score|by 1)\b/i.test(x))
    .map((x) => { const m = /^((?:[A-Z][\w’'-]*|of|the|and|to|a|in|with|for|or|from)(?: (?:[A-Z][\w’'-]*|of|the|and|to|a|in|with|for|or|from)){0,5})[.:] (?=[A-Z])(.+)$/.exec(x); return { name: m?.[1] ?? '', first: sentence(m?.[2] ?? x) }; })
    // Lines without a name after a named one only go on about it.
    .filter((x, _i, xs) => x.name || !xs.some((y) => y.name));
  const said: string[] = [], rest: string[] = [];
  let used = 0;
  for (const p of parts) {
    if (!rest.length && (used + p.first.length <= ROOM || (!used && (!p.name || p.first.length <= 200)))) { said.push(p.first); used += p.first.length; }
    else if (p.name) rest.push(p.name);
    else break;
  }
  if (rest.length) said.push(`${said.length ? 'Also ' : ''}${list(rest)}.`);
  return said.join(' ');
}
const sentence = (x: string) => /^.+?[.!?](?= [A-Z“]|$)/.exec(x)?.[0] ?? `${x.replace(/[:;,]$/, '')}.`;
