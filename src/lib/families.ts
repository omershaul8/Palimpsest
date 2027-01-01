// Which race of the free rules a race from a book belongs to: a book's Mountain Dwarf is a dwarf, so the creator offers it
// next to Hill Dwarf. It goes by the name, since books write each subrace as a race of its own. Pure logic.
import type { SrdSpecies } from './srd';

/** Names that don't say their race. */
const KIN: [string, string][] = [['duergar', 'dwarf'], ['drow', 'elf'], ['eladrin', 'elf'], ['shadar-kai', 'elf'], ['svirfneblin', 'gnome']];

/** "Mark of Finding Half-Orc" → half-orc, "Elf (Zendikar)" → elf, "Duergar (Gray Dwarf)" → dwarf. */
export function familyOf(name: string, families: { id: string; name: string }[]): string | null {
  const bare = name.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  // The longest name first, so a half-elf isn't an elf.
  const names = [...families.map((f) => [f.name.toLowerCase(), f.id]), ...KIN.flatMap(([kin, of]) => { const f = families.find((x) => x.name.toLowerCase() === of); return f ? [[kin, f.id]] : []; })].sort((a, b) => b[0].length - a[0].length);
  return names.find(([n]) => bare === n || bare.endsWith(` ${n}`) || bare.startsWith(`${n} of `) || bare.startsWith(`${n}, `))?.[1] ?? null;
}

/**
 * The races as the creator lists them: those of the free rules, and the books' own. `kin` are the books' races that stand
 * inside one of the free rules. A book's own Dwarf with subraces of its own stays in the list.
 */
export function byFamily(species: SrdSpecies[]): { top: SrdSpecies[]; kin: Map<string, SrdSpecies[]> } {
  const free = species.filter((s) => !s.book);
  const kin = new Map<string, SrdSpecies[]>();
  const top = species.filter((s) => {
    const home = s.book && !s.subraces.length && !free.some((f) => f.name === s.name) ? familyOf(s.name, free) : null;
    if (home) kin.set(home, [...(kin.get(home) ?? []), s]);
    return !home;
  });
  return { top, kin };
}
