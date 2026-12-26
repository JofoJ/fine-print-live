// Everybody who has more to say than a list of lines, and the favours they ask. One file a
// floor. The shape of a person is at the top of talk.js, that of a favour in favours.js.
//
// A map places somebody with a mark of its OBJECTS, `D: personMark('dot', { facing: Math.PI })`,
// on a tile of floor. Their figure is in src/render/peopleFigures.js, by the same id, or in
// havenFigures.js for the residents of Lesser Haven, who stand at spots of their world instead.

import { BOOKED_FAVOURS, BOOKED_LOOKS, BOOKED_NAMES, BOOKED_PEOPLE, BOOKED_PLACES, withBooked } from './doubleBooked.js';
import { FLOOR1_FAVOURS, FLOOR1_PEOPLE } from './floor1.js';
import { FLOOR10_FAVOURS, FLOOR10_PEOPLE } from './floor10.js';
import { FLOOR11_FAVOURS, FLOOR11_PEOPLE } from './floor11.js';
import { FLOOR13_FAVOURS, FLOOR13_PEOPLE } from './floor13.js';
import { FLOOR14_FAVOURS, FLOOR14_PEOPLE } from './floor14.js';
import { FLOOR2_FAVOURS, FLOOR2_PEOPLE } from './floor2.js';
import { FLOOR8_FAVOURS, FLOOR8_PEOPLE } from './floor8.js';
import { HOLDING_NAMES, HOLDING_PEOPLE, HOLDING_PLACES } from './holdingOver.js';
import { HAVEN_FAVOURS, HAVEN_PEOPLE, HAVEN_PLACES, HAVEN_STANDS } from './lesserHaven.js';

const byId = (list) => Object.freeze(Object.fromEntries(list.map((entry) => [entry.id, entry])));

export const PEOPLE = byId([...FLOOR1_PEOPLE, ...FLOOR2_PEOPLE, ...HAVEN_PEOPLE, ...FLOOR8_PEOPLE, ...FLOOR10_PEOPLE, ...FLOOR11_PEOPLE, ...HOLDING_PEOPLE.map(withBooked), ...FLOOR13_PEOPLE, ...FLOOR14_PEOPLE, ...BOOKED_PEOPLE]);
export const FAVOURS = byId([...FLOOR1_FAVOURS, ...FLOOR2_FAVOURS, ...HAVEN_FAVOURS, ...FLOOR8_FAVOURS, ...FLOOR10_FAVOURS, ...FLOOR11_FAVOURS, ...FLOOR13_FAVOURS, ...FLOOR14_FAVOURS, ...BOOKED_FAVOURS]);

/** Who comes to a floor's last fight, by the floor, and whom it is against: neighbours.js. */
export const LAST_STANDS = Object.freeze({ 9: Object.freeze({ boss: 'the_undersigned', stands: HAVEN_STANDS }) });

/** What a map holds for one of these. `facing` is the way they look when nobody is near. */
export function personMark(id, { facing = 0 } = {}) {
  const { name, fixed = false, girth = null } = PEOPLE[id];
  return Object.freeze({ kind: 'person', id, name, facing, ...(fixed && { fixed }), ...(girth && { girth }) });
}

/** Who else is met on a visit to Lesser Haven, what the ten go by there, and whoever has a figure of their own on it, by its floor. */
const VISITS = Object.freeze({
  12: Object.freeze({ places: HOLDING_PLACES, names: HOLDING_NAMES }),
  15: Object.freeze({ places: BOOKED_PLACES, names: BOOKED_NAMES, looks: BOOKED_LOOKS }),
});

/** The `residents` of a visit to Lesser Haven, on its floor: each with the spot they stand at, which says how they face. */
export function residentsOn(floor) {
  const { places = {}, names = {}, looks = {} } = VISITS[floor] ?? {};
  return Object.entries({ ...HAVEN_PLACES, ...places }).map(([id, { spot, moved = {} }]) => {
    const { facing, ...person } = personMark(id);
    return { ...person, ...(names[id] && { name: names[id] }), ...(looks[id] && { figure: looks[id] }), spot: moved[floor] ?? spot };
  });
}
