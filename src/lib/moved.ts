/** Where Palimpsest lives. The same build also runs at the old address, which only helps people move over (Omer's pick B, project files old-site/). */
export const HOME = 'https://palimpsest-tome.web.app/';
export const HOME_NAME = 'palimpsest-tome.web.app';

export const isOldAddress = (host: string): boolean => host === 'omershaul8.github.io';

/** What is kept in this browser, in words: "3 characters and 1 book", or '' for nothing. */
export function thingsHere(characters: number, books: number): string {
  const many = (n: number, word: string) => (n ? [`${n} ${word}${n === 1 ? '' : 's'}`] : []);
  return [...many(characters, 'character'), ...many(books, 'book')].join(' and ');
}

/**
 * May the old address send this visitor straight on? Only when it is certain that nothing is left behind: `characters` and `draft`
 * are the stored texts (unreadable text counts as something), `library` is null when it couldn't be read.
 */
export const nothingHere = (characters: string | null, draft: string | null, library: number | null): boolean =>
  (!characters || characters === '[]') && !draft && library === 0;
