// The painted ground of a world, as far as it can be checked without a browser.

import test from 'node:test';
import assert from 'node:assert/strict';

import { FRINGE, HILL, MIST, paintLand, viewOf } from '../../src/render/land.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { isLeased } from '../../src/world/worldFloor.js';

const STEP = 5; // Every fifth texel each way: a plot is 32 of them wide, so they fall all over it.

/** How far a point is from the nearest leased plot, found by asking every one of them, and what a metre of it counts for. */
function farFrom(world, plots, px, pz) {
  const { plot, floor, landmarks } = world;
  if (isLeased(world, floor, px, pz)) return { far: 0, scale: 1 };
  const sold = landmarks.find(({ id, state }) => id === 'hill' && state === 'sold');
  let least = Infinity;
  for (const [x, z] of plots) {
    const dx = Math.max(x - px, 0, px - x - plot);
    const dz = Math.max(z - pz, 0, pz - z - plot);
    least = Math.min(least, dx * dx + dz * dz);
  }
  return { far: Math.sqrt(least), scale: sold && px < sold.x + sold.width / 2 && pz > sold.z - sold.depth / 2 ? HILL : 1 };
}

/** Check how much ground there is at each point, and say how far off the lease there still is some. */
function check(world, view, what) {
  const { plot, leases, floor } = world;
  const plots = leases.flatMap((row, j) => [...row].map((mark, i) => [i * plot, j * plot]))
    .filter(([x, z]) => isLeased(world, floor, x, z));
  const { wide, deep, pictures } = paintLand(world, view);
  let furthest = 0;
  for (let j = 0; j < deep; j += STEP) {
    for (let i = 0; i < wide; i += STEP) {
      const [px, pz] = [view.x + ((i + 0.5) * view.width) / wide, view.z + ((j + 0.5) * view.depth) / deep];
      const { far, scale } = farFrom(world, plots, px, pz);
      const value = far === 0 ? 1 : Math.max(0, Math.min(0.75, 0.75 * (1 - (far * scale - FRINGE) / MIST)));
      const painted = pictures[1][(j * wide + i) * 4 + 3];
      if (painted !== Math.floor(value * 255)) assert.fail(`${what}: ${painted} and not ${Math.floor(value * 255)} at ${px}, ${pz}`);
      if (painted > 0) furthest = Math.max(furthest, far);
    }
  }
  return furthest;
}

const withHill = (world, state) => ({
  ...world, landmarks: world.landmarks.map((landmark) => (landmark.id === 'hill' ? { ...landmark, state } : landmark)),
});

test('the ground fades by the nearest leased plot, on every visit and wherever the view begins', () => {
  let furthest = 0;
  for (const floor of [3, 6, 9]) {
    const { world } = FLOORS[floor].build({ seed: 'ground' });
    for (const state of ['gated', 'sold']) {
      const seen = withHill(world, state);
      const view = viewOf(seen);
      furthest = Math.max(furthest, check(seen, view, `Floor ${floor}, ${state}`));
      check(seen, { ...view, x: view.x + 3, z: view.z - 5 }, `Floor ${floor}, ${state}, moved`);
    }
  }
  assert.ok(furthest > 0.9 * ((FRINGE + MIST) / HILL), `ground is seen ${furthest} m off at most: too near to tell whether far plots are asked`);
});
