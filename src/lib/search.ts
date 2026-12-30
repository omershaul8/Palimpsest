/** Whether every word of the search is somewhere in the texts. Capitals, accents, hyphens and apostrophes don't matter; an empty search finds everything. */
export function matches(q: string, ...texts: (string | null | undefined)[]): boolean {
  const plain = (s: string) => s.normalize('NFD').replace(/[\p{M}'’]/gu, '').replace(/[-‐‑–]/g, ' ').toLowerCase();
  const text = plain(texts.filter(Boolean).join('\n'));
  return plain(q).split(/\s+/).every((w) => text.includes(w));
}
