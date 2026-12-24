// What the pointer is on. Aim is a point on the floor, and the floor seen beside a tall
// monster's head is well behind it: pointing at a boss who stands between you and the
// camera would aim away from it. So pointing at a body is aiming at the body.

import { LIVE_MONSTERS } from '../game/content/live/monsters.js';

const SPARE_WIDTH = 0.15;

/** How tall a monster is drawn, near enough to point at. */
export const heightOf = ({ kind, boss, bossScale }) => (boss ? 1.8 * (bossScale ?? 1.5) : 1.6 * (LIVE_MONSTERS[kind]?.scale ?? 1));

/**
 * The body the pointer is on, or null. `ray` is where the line of sight meets the floor,
 * and how far it moves over the floor for each metre up: { x, z, liftX, liftZ }.
 * Of several, it is the one seen: the nearest to the camera.
 */
export function bodyUnder({ x, z, liftX, liftZ }, bodies) {
  let best = null;
  let nearest = -Infinity;
  for (const body of bodies) {
    const height = heightOf(body);
    const [dx, dz] = [liftX * height, liftZ * height];
    const along = Math.max(0, Math.min(1, ((body.x - x) * dx + (body.z - z) * dz) / Math.max(1e-6, dx * dx + dz * dz)));
    if (Math.hypot(x + dx * along - body.x, z + dz * along - body.z) > body.radius + SPARE_WIDTH) continue;
    const near = body.x * liftX + body.z * liftZ;
    if (near > nearest) { best = body; nearest = near; }
  }
  return best;
}
