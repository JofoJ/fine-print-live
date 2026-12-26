// Which line of Clause's belongs to what the Cook of Floor 14 does, and to what becomes of the pie: cook.js, and
// helpings.js for the last boss. The words are in clauseLines.js, and floorUi.js says each of them once.
//
// Nothing is said as she comes. That is what the steps, the light and the plate at the top of the screen are for, and
// a line of Clause's would be one more thing to read. It speaks once the door has opened, and is done well before she
// is heard again.
//
// And the one thing that she says herself, which is the last thing on the floor.

import { LAID, LEFT } from '../game/content/live/people/floor14.js';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';

/** What there is to say something about, and is told of by an event. */
export const COOK_EVENTS = Object.freeze(['cookLooks', 'pieceOff', 'piecesBack', 'secondHelping']);

/**
 * What there is to say to one of those, as [{ event, vars }], what matters most first. All but the first are for when
 * that has been said. The first time that she looks in is about her, whoever was seen.
 */
export function cookLines(type, event, contestants, kinds = LIVE_MONSTERS) {
  if (type !== 'cookLooks') return [{ event: type, vars: { monster: kinds[event.kind]?.name } }];
  const seen = contestants.find(({ id }) => event.caught.includes(id));
  return [
    { event: type, vars: {} },
    ...(seen ? [{ event: 'cookLooks.back', vars: { name: seen.name } }] : []),
    ...(!seen && event.caught.length > 0 ? [{ event: 'cookLooks.served', vars: {} }] : []),
  ];
}

const SAYS = 'There you are.';
const SCENES = Object.freeze([
  [LAID, 'The Cook comes in to dinner. She looks at the second plate for some time. Then she sees you, by the salt, very small.'],
  [LEFT, 'The Cook comes in to dinner. She straightens the one fork. Then she sees you, by the salt, very small.'],
  [null, 'The Cook comes in, and sits down to dinner. Then she sees you, by the salt, very small.'],
]);

/** The end of Floor 14: { scene, says }, or null on any other floor. What was done with the plate changes what is seen, and not what she says. */
export function cookSays({ floorNumber, record }) {
  if (floorNumber !== 14) return null;
  const [, scene] = SCENES.find(([entry]) => entry === null || record.includes(entry));
  return { scene, says: SAYS };
}
