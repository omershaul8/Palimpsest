/**
 * Android's photo picker has no way to Google Drive (Omer, Galaxy S26), and Chrome opens it for every field that takes only
 * pictures and videos. A field that takes this general type opens Android's file screen instead, which lists Drive, Downloads
 * and the phone's folders, and doesn't ask for the camera. Computers would hide pictures behind it, and iPhones offer their
 * files anyway, so it is for Android only.
 */
export const ANY_FILE = 'application/octet-stream';
export const needsFilesButton = (agent: string): boolean => /android/i.test(agent);

const KINDS: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif',
  mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
};

/** Files that come through the file screen can arrive without their kind; the name's ending tells it. */
export function withKind(file: File): File {
  if (file.type && file.type !== ANY_FILE) return file;
  const kind = KINDS[/\.([a-z0-9]+)$/i.exec(file.name)?.[1].toLowerCase() ?? ''];
  return kind ? new File([file], file.name, { type: kind }) : file;
}
