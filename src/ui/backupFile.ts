import { toSaveFile } from '../lib/character';
import { clipsForBackup } from '../lib/clips';
import { libraryBooks } from '../lib/library';
import type { Character } from '../lib/types';

/** Download everything as one file: characters, books and animated portraits. */
export async function downloadBackup(characters: Character[]): Promise<void> {
  const blob = new Blob([toSaveFile(characters, libraryBooks(), await clipsForBackup(characters))], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `palimpsest-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}
