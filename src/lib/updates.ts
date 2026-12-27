/** Is version `there` ("1.164") later than `here`? Anything that isn't a version number is not. */
export function isNewer(there: unknown, here: string): there is string {
  if (typeof there !== 'string' || !/^\d+(\.\d+)+$/.test(there)) return false;
  const a = there.split('.').map(Number), b = here.split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  return false;
}

/** The app's script in a page's HTML ("index-AbC1.js"). Its name changes with every version. */
export const scriptOf = (html: string): string | null => /assets\/(index-[\w-]+\.js)/.exec(html)?.[1] ?? null;
