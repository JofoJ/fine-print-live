// Everybody who has more to say than a list of lines, and the favours they ask. One file a
// floor. The shape of a person is at the top of talk.js, that of a favour in favours.js.
//
// A map places somebody with a mark of its OBJECTS, `D: personMark('dot', { facing: Math.PI })`,
// on a tile of floor. Their figure is in src/render/peopleFigures.js, by the same id, or in
// havenFigures.js for the residents of Lesser Haven, whom no map has placed yet.

import { FLOOR1_FAVOURS, FLOOR1_PEOPLE } from './floor1.js';
import { FLOOR2_FAVOURS, FLOOR2_PEOPLE } from './floor2.js';
import { HAVEN_FAVOURS, HAVEN_PEOPLE } from './lesserHaven.js';

const byId = (list) => Object.freeze(Object.fromEntries(list.map((entry) => [entry.id, entry])));

export const PEOPLE = byId([...FLOOR1_PEOPLE, ...FLOOR2_PEOPLE, ...HAVEN_PEOPLE]);
export const FAVOURS = byId([...FLOOR1_FAVOURS, ...FLOOR2_FAVOURS, ...HAVEN_FAVOURS]);

/** What a map holds for one of these. `facing` is the way they look when nobody is near. */
export function personMark(id, { facing = 0 } = {}) {
  const { name, fixed = false } = PEOPLE[id];
  return Object.freeze({ kind: 'person', id, name, facing, ...(fixed && { fixed }) });
}
