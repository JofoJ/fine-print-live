// Which line of Clause's belongs to what happens to a green on Floor 12: holding.js. The words are
// in clauseLines.js, and floorUi.js says them.

/** What happens to a green, and is told of by an event. */
export const HOLDING_EVENTS = Object.freeze(['noticeServed', 'noticeAnswered', 'greenHeld', 'greenLost', 'greenRetaken', 'machineStarted']);

/** The line for one of those, as { event, vars }. `rooms` are the floor's, by id. */
export function holdingLine(type, event, rooms) {
  const named = (roomId) => rooms[roomId]?.name;
  switch (type) {
    case 'noticeServed': return { event: type, vars: { green: named(event.greens[0]), other: named(event.greens[1]) } };
    case 'greenHeld': return { event: `greenHeld.${event.by}`, vars: { green: named(event.roomId) } };
    case 'machineStarted': return { event: `machineStarted.${event.machine}`, vars: {} };
    default: return { event: type, vars: { green: named(event.roomId) } };
  }
}
