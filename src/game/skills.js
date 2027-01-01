// The show's skills: the live records of the content, by id, as attacks.js
// describes them. `attack` is left out: the basic attack is swings.js's. The
// records are frozen. The catalogue itself is not, so a test can add its own.

import { SKILLS as CONTENT, hasId } from './content/index.js';

export const SKILLS = Object.fromEntries(Object.entries(CONTENT).filter(([id, { live }]) => live && id !== 'attack'));

/** What a skill is for one contestant: the record as its Provisos have changed it, or as everyone has it. Null if there is none. */
export function skillOf({ derived }, id) {
  return hasId(derived.altered, id) ? derived.altered[id] : skillById(id);
}

/** The record with this id, as everyone has it, or null. */
export function skillById(id) {
  return hasId(SKILLS, id) ? SKILLS[id] : null;
}
