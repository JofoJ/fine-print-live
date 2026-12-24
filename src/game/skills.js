// The show's skills: the live records of the content, by id, as attacks.js
// describes them. `attack` is left out: the basic attack is swings.js's. The
// records are frozen. The catalogue itself is not, so a test can add its own.

import { SKILLS as CONTENT } from './content/index.js';

export const SKILLS = Object.fromEntries(Object.entries(CONTENT).filter(([id, { live }]) => live && id !== 'attack'));

/** The record with this id, or null. */
export function skillById(id) {
  return Object.hasOwn(SKILLS, id) ? SKILLS[id] : null;
}
