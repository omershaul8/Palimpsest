/**
 * What changed in each version, for the "What's new" pop-up after an update. Newest first, a line or two in the player's words.
 * Versions with nothing to see in the app (notes, tools) are left out.
 */
export const CHANGES: { version: string; lines: string[] }[] = [
  { version: '1.206', lines: ['What’s in a container is shown as drawings on its card. Tap a thing to open it, or hold it to take out as many as you want.', 'You can pick another drawing for an item in Edit item.'] },
  { version: '1.205', lines: ['Reactions on the Combat page show their whole description, and opening one no longer repeats it.'] },
  { version: '1.204', lines: ['Hold a thing that’s in a container, on the Bag page or the container’s card, to take it out.'] },
  { version: '1.202', lines: ['Some hints and messages are worded more clearly.'] },
  { version: '1.201', lines: ['After an update, this list tells you what changed since the version you had.'] },
  { version: '1.200', lines: ['This turn on the Combat page has drawn symbols. Tap one to strike it through once it’s used.'] },
];
