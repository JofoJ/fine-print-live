// The shape of a contestant's skill as a monster can use it, for a Funhouse Reflection.
// What is thrown stays thrown; what moves a contestant moves the monster.

const LEAST_WIDTH = 0.7;

const BORROWED = {
  arc: ({ range, arcHalf }) => ({ kind: 'arc', range: Math.max(1.8, range), arcHalf: Math.min(1.5, arcHalf) }),
  cone: ({ range, arcHalf }) => ({ kind: 'cone', range, arcHalf: Math.min(1.5, arcHalf) }),
  circle: ({ range, radius, delay }) => ({ kind: 'circle', range, radius: Math.min(3, radius), ...(delay ? { delay } : {}) }),
  self: () => ({ kind: 'circle', range: 0, radius: 2.2 }),
  blink: () => ({ kind: 'circle', range: 0, radius: 2.2 }),
  dash: ({ distance, width, speed }) => ({
    kind: 'charge', distance: Math.max(3, distance), width: Math.max(LEAST_WIDTH, width), speed: Math.min(12, speed),
  }),
  leap: ({ range, radius }) => ({ kind: 'circle', range, radius }),
  chain: ({ range }) => ({ kind: 'line', length: range, width: LEAST_WIDTH }),
  beam: ({ range, width }) => ({ kind: 'line', length: range, width: Math.max(LEAST_WIDTH, width) }),
  line: ({ length, width, angles = [0] }) => ({ kind: 'line', length, width, angles: [...angles] }),
  projectile: ({ speed, range, radius, burst }) => ({
    kind: 'projectile', speed: Math.min(9, speed), range, radius, burst: Math.max(0.3, burst),
  }),
  wave: ({ radius, speed, width }) => ({ kind: 'wave', radius, speed: Math.min(7, speed), width }),
};

/** A new shape for a monster, or null when there is none to be had. */
export function borrowShape(shape) {
  return shape && Object.hasOwn(BORROWED, shape.kind) ? BORROWED[shape.kind](shape) : null;
}

/** How far off a borrowed shape is of any use. */
export function reachOf(shape) {
  return shape.distance ?? shape.length ?? (shape.range > 0 ? shape.range : shape.radius) ?? 2;
}
