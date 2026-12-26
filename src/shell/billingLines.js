// Which line of Clause's belongs to what happens to the running order of Floor 15: billing.js, and headliners.js for
// the last fight. The words are in clauseLines.js, and floorUi.js says them.
//
// All that comes of one place being won is told of on one step, and Clause has room for one line. So it is about
// whatever changes most, by the weights in clauseStrip.js, and it says where the van goes by itself: `vanSent` always
// comes with something that matters more. The first time a place is theirs, and the first time a star walks on, the line
// is the one that explains it.

import { LIVE_MONSTERS } from '../game/content/live/monsters.js';

/** What there is to say something about, and is told of by an event. */
export const BILLING_EVENTS = Object.freeze(['actWon', 'crewPutOut', 'vanWaits', 'starEnters', 'headlinerWorked']);

/**
 * What says it: `(type, event, { billing, rooms, bossName }) => { event, vars, once }`. `rooms` are the floor's, by id, and
 * `once` is for what a headliner does over and over. It remembers which places have been theirs, so that one won back is
 * known for it.
 */
export function createBillingTeller(kinds = LIVE_MONSTERS) {
  const lost = new Set();
  return (type, event, { billing, rooms, bossName }) => {
    const nameOf = (roomId) => rooms[roomId]?.name;
    const next = billing?.van.to ?? null;
    const vars = { block: nameOf(event.roomId), other: nameOf(next) };
    switch (type) {
      case 'actWon':
        if (event.by === 'ours') return { event: lost.delete(event.roomId) ? 'actWon.back' : 'actWon.ours', vars };
        lost.add(event.roomId);
        return { event: next === null ? 'actWon.last' : 'actWon.theirs', vars };
      case 'crewPutOut': return { event: next === null ? 'crewPutOut.last' : type, vars };
      case 'starEnters': return { event: type, vars: { monster: kinds[event.kind]?.name } };
      case 'headlinerWorked': return { event: `${type}.${event.act}.${event.by}`, vars: { monster: bossName }, once: true };
      default: return { event: type, vars };
    }
  };
}
