// A floor's outline: its rooms by name and which of them matter, for whoever only reads those.
// Building a floor for them costs as much as opening it, and there is one more with each floor.

import { OUTLINES } from './outlines.js';

/** The outline of a floor as it is drawn. `build` gives the same one for every seed. */
export function drawOutline({ build }) {
  const { rooms, startRoomId, keyRoomId, exitRoomId } = build({ seed: '' });
  return { rooms: rooms.map(({ id, name, role, monsters }) => ({ id, name, role, monsters })), startRoomId, keyRoomId, exitRoomId };
}

/** The outline of one of FLOORS: the one written down, or drawn now for a floor that nobody has written down yet. */
export const outlineOf = (floor, written = OUTLINES) => (Object.hasOwn(written, floor.number) ? written[floor.number] : drawOutline(floor));
