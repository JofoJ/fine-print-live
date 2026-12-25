// Moving walkways: a strip of floor that carries whoever stands on it, contestants and
// monsters alike, at its own pace. Nobody is slower or quicker for it: they walk as they
// did, on a floor that is going somewhere.

import { carry } from './shapes.js';

/** The walkways of a floor's plans: { x, z, halfX, halfZ, carries }, with `carries` in metres a second. */
export function walkwaysOf(plans) {
  if (!plans) return [];
  return [...plans.values()].flatMap(({ props }) => props)
    .filter(({ carries }) => carries)
    .map(({ x, z, width = 1, depth = 1, carries }) => ({ x, z, halfX: width / 2, halfZ: depth / 2, carries: { ...carries } }));
}

const isOn = ({ x, z, halfX, halfZ }, body) => Math.abs(body.x - x) <= halfX && Math.abs(body.z - z) <= halfZ;

/** One step of all of them. What is in the middle of a charge has its feet off the floor. */
export function stepWalkways(walkways, bodies, collision, dt) {
  if (walkways.length === 0) return;
  for (const body of bodies) {
    const under = walkways.find((walkway) => isOn(walkway, body));
    if (under) carry(body, under.carries.x * dt, under.carries.z * dt, collision);
  }
}
