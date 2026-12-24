// What ends a cast from outside the casting system: a hit, a death, a new start,
// or gear that takes its skill away. The cast itself is run by casting.js.

import { lastFit } from './shapes.js';

export function letGo(contestant) {
  contestant.cast = null;
  contestant.body.hold = null;
  contestant.body.castPose = null;
}

/** Where a leap has got to, on its line. */
export function inTheAir({ fromX, fromZ, x, z, share }) {
  return { x: fromX + (x - fromX) * share, z: fromZ + (z - fromZ) * share };
}

/** Drop a cast in progress. Its cost and its cooldown stay. A leap comes down at the last spot on its line that fits. */
export function cancelCast(contestant) {
  if (!contestant.cast) return;
  const { skillId, itemId, slot, phase, leap } = contestant.cast;
  if (leap) {
    const { body } = contestant;
    const spot = lastFit(body.collision, { x: leap.fromX, z: leap.fromZ }, inTheAir(leap), body.radius);
    body.moveTo(spot.x, spot.z);
  }
  letGo(contestant);
  const { id, body: { events } } = contestant;
  if (itemId) events?.emit('itemCancelled', { id, itemId, slot, phase });
  else events?.emit('skillCancelled', { id, skillId, phase });
}

/** Forget every cast and cooldown, for a new start. */
export function clearCasting(contestant) {
  letGo(contestant);
  contestant.cooldowns = {};
}
