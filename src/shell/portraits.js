// A picture of a contestant's face, for the panels. The renderer that takes it is made for
// the one picture and given back: a page may only have so many.

import { createModelPreview } from './modelPreview.js';

const taken = new Map();

export function portraitOf({ look, race }, size = 192) {
  const key = JSON.stringify([look, race, size]);
  if (!taken.has(key)) {
    let picture = null;
    try {
      const preview = createModelPreview();
      picture = preview?.portrait({ look: look ?? {}, race }, size) ?? null;
      preview?.dispose();
    } catch (error) {
      console.warn('No portrait could be taken.', error);
    }
    taken.set(key, picture);
  }
  return taken.get(key);
}
