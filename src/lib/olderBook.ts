// Subclasses in books made before the format could say everything: what their rules text states plainly is read from it,
// so a book doesn't have to be imported again. Anything the book says itself wins. Pure logic.
import type { Raw } from './bookFile';
import { FURY_LABEL } from './zealot';

const slug = (s: string) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const COUNTER = /^Counts the uses of .+\.$/;
/** "Favored by Gods" and "Favored by the Gods" are the same feature. */
const bare = (name: string) => slug(name).replace(/(^|-)(the|of|a|an)(?=-|$)/g, '').replace(/^-|-$/g, '');

/** A table in the text that gives one spell per row, such as "Good | cure wounds". */
function spellTable(text: string, spells: string[]): { head: string; rows: [string, string][] } | null {
  const lines = text.split('\n').map((l) => l.split('|').map((x) => x.trim()));
  const at = lines.findIndex((l) => l.length === 2 && /^spell$/i.test(l[1]));
  if (at < 0) return null;
  const rows: [string, string][] = [];
  for (const l of lines.slice(at + 1)) { if (l.length !== 2) break; rows.push([l[0], slug(l[1])]); }
  const ids = rows.map((r) => r[1]);
  return ids.length === spells.length && new Set(ids).size === ids.length && ids.every((id) => spells.includes(id)) ? { head: lines[at][0], rows } : null;
}

export function readOlderSubclass(r: Raw): Raw {
  let out = r;
  const features = () => (out.features ?? []) as Raw[];
  // A counter next to the feature it counts, under nearly the same name.
  const doubled = features().filter((f) => COUNTER.test(f.text ?? '') && features().some((o) => o !== f && o.uses && o.level === f.level && o.name !== f.name && bare(o.name) === bare(f.name)));
  if (doubled.length) out = { ...out, features: features().filter((f) => !doubled.includes(f)) };
  // "You learn an additional spell based on that affinity": one spell of the table, not all of them.
  const spells = (out.spells ?? []) as Raw[];
  const ids = spells.map((s) => s.spell as string);
  if (ids.length > 1 && spells.every((s) => typeof s.spell === 'string' && s.level === spells[0].level)) {
    for (const f of features()) {
      if (f.choose || f.gives || !/\bchoose an?\b[\s\S]*\blearn (an additional|one|a) spell\b/i.test(f.text ?? '')) continue;
      const t = spellTable(f.text, ids);
      if (!t) continue;
      const choose = { count: 1, label: `${f.name.split(' ')[0]} ${t.head}`, from: t.rows.map(([name, spell]) => ({ name, text: `You learn ${spell.replace(/-/g, ' ')}.`, gives: { spells: [{ spell }] } })) };
      out = { ...out, spells: undefined, features: features().map((x) => (x === f ? { ...f, choose } : x)) };
      break;
    }
  }
  // "The extra damage is necrotic or radiant": the type is picked when the feature is gained.
  const fury = features().find((f) => /^divine fury$/i.test(f.name) && !f.choose && !f.gives && /\bnecrotic or radiant\b/i.test(f.text ?? ''));
  if (fury) {
    const choose = { count: 1, label: FURY_LABEL, from: ['Necrotic', 'Radiant'].map((name) => ({ name, text: `Divine Fury deals ${name.toLowerCase()} damage.` })) };
    out = { ...out, features: features().map((x) => (x === fury ? { ...x, choose } : x)) };
  }
  // "You can choose the new spell from the cleric spell list or the sorcerer spell list."
  if (!out.alsoLearns) {
    const lists = features().map((f) => /choose the new spell from the (\w+) spell list or the (\w+) spell list/i.exec(f.text ?? '')).find(Boolean)?.slice(1).map((x) => x.toLowerCase()) ?? [];
    if (lists.includes(r.class)) out = { ...out, alsoLearns: lists.filter((x) => x !== r.class) };
  }
  return out;
}
