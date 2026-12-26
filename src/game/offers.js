// Where the things that a cleared room offers lie: side by side, each on free floor.

/** How far apart they are to lie. */
export const APART = 2.2;
/** No nearer than `least`, and each with so much floor to itself. */
const OFFERS = Object.freeze({ least: 1.7, free: 0.5, step: 0.5, reach: 4 });

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** The free spot of a room nearest a point, clear of those taken; or the point. */
export function spotNear({ rooms, collision }, want, roomId, taken) {
  const { step, reach, free, least } = OFFERS;
  const steps = Math.round(reach / step);
  let best = null;
  for (let i = -steps; i <= steps; i += 1) {
    for (let j = -steps; j <= steps; j += 1) {
      const spot = { x: want.x + i * step, z: want.z + j * step };
      if (best && gapBetween(spot, want) >= gapBetween(best, want)) continue;
      if (rooms.roomAt(spot)?.id !== roomId || taken.some((other) => gapBetween(other, spot) < least)) continue;
      if (collision.isFree(spot.x, spot.z, free, { as: 'contestant' })) best = spot;
    }
  }
  return best ?? want;
}

/** `things` with a place each, as { ...thing, x, z }, in a row about a point of a room. */
export function layOut(ctx, roomId, { x, z }, things) {
  const laid = [];
  things.forEach((thing, i) => {
    laid.push({ ...thing, ...spotNear(ctx, { x: x + (i - (things.length - 1) / 2) * APART, z }, roomId, laid) });
  });
  return laid;
}
