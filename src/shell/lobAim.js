// Where an item out of the pack is about to be lobbed: a spot past the Curtain, moved by the
// walking keys, the stick or the mouse while whoever holds it stands still. It is the shell's
// own. The rules hear of it only as the lob it ends in, and say themselves what is wrong with it.

import { LOB_REACH, lobProblem } from '../game/placed.js';
import { nearestOn } from '../game/rooms.js';

const SPEED = 3.5; // metres a second
/** Where the spot starts: the first of these that is free, in metres into the room and to the side. */
const STARTS = Object.freeze([2, 1.5, 2.5, 3, 1].flatMap((depth) => [0, 1, -1, 2, -2].map((aside) => [depth, aside])));

/** For the contestant at an open door with `itemId` in hand, or null away from one. */
export function createLobAim({ sim, itemId }) {
  const { rooms, game } = sim;
  const { body } = game.local();
  const near = rooms.onHoldNear(body);
  if (!near) return null;
  const { room, door } = near;
  const along = door.orientation === 'vertical' ? 'z' : 'x';
  const from = nearestOn(door, body);
  const problem = (point) => lobProblem({ rooms, game, collision: sim.collision, placed: sim.placed }, game.local(), { itemId, ...point });
  const isInside = ({ x, z }) => rooms.roomAt({ x, z }) === room && Math.hypot(x - from.x, z - from.z) <= LOB_REACH;

  const into = (depth, aside) => (along === 'z' ? { x: from.x + depth, z: from.z + aside } : { x: from.x + aside, z: from.z + depth });
  const inward = isInside(into(1, 0)) ? 1 : -1;
  const starts = STARTS.map(([depth, aside]) => into(depth * inward, aside));
  const start = starts.find((point) => !problem(point)) ?? starts[0];
  let spot = start;

  /** The nearest to a point that is no further than an item flies. */
  function inReach({ x, z }) {
    const far = Math.hypot(x - from.x, z - from.z);
    const share = Math.min(1, (LOB_REACH - 0.01) / far);
    return { x: from.x + (x - from.x) * share, z: from.z + (z - from.z) * share };
  }

  return {
    /** What is drawn on the floor. */
    get spot() { return { itemId, along, ...spot, free: !problem(spot) }; },
    /** Walk the spot, along a wall if it comes to one. */
    move(way, seconds) {
      if (!way.x && !way.z) return;
      if (!isInside(spot)) spot = start; // The mouse was last seen somewhere else.
      const [x, z] = [way.x * SPEED * seconds, way.z * SPEED * seconds];
      spot = [[x, z], [x, 0], [0, z]].map(([dx, dz]) => inReach({ x: spot.x + dx, z: spot.z + dz })).find(isInside) ?? spot;
    },
    /** Put it under the mouse, wherever that is. */
    at({ x, z }) { spot = { x, z }; },
  };
}
