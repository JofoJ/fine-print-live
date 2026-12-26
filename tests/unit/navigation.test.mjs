import test from 'node:test';
import assert from 'node:assert/strict';

import { buildNavGrid, createSim } from '../../src/game/sim.js';
import { CollisionWorld } from '../../src/world/collision.js';
import { floorAtWorld, roomAtWorld } from '../../src/world/dungeon.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { NavGrid } from '../../src/world/navigation.js';

function makeGrid(cols, rows, { cellSize = 1, blocked = null } = {}) {
  const grid = new NavGrid({
    bounds: { minX: 0, maxX: cols * cellSize, minZ: 0, maxZ: rows * cellSize },
    cellSize,
    clearance: 0.3,
  });
  grid.buildFromMask((ix, iz) => (blocked ? blocked(ix, iz) : false));
  return grid;
}

function center(grid, ix, iz) {
  return grid.cellToWorld(ix, iz);
}

test('open grid: A* finds the shortest diagonal path and string-pulling reduces it to two points', () => {
  const grid = makeGrid(8, 6);
  const start = center(grid, 0, 0);
  const goal = center(grid, 7, 5);
  const path = grid.findPath(start, goal);

  assert.equal(path.reached, true);
  assert.equal(path.partial, false);
  assert.equal(path.points.length, 2);
  assert.deepEqual(path.points[0], start);
  assert.deepEqual(path.points[1], goal);
  assert.ok(Math.abs(path.length - Math.hypot(7, 5)) < 1e-6);
  assert.ok(path.expanded > 0);
  assert.equal(grid.lastQuery.reached, true);
  assert.equal(grid.getInfo().lastQuery.points, 2);
});

test('no corner cutting: diagonal step and smoothed line reject a blocked orthogonal cell', () => {
  const grid = makeGrid(3, 3, { blocked: (ix, iz) => ix === 1 && iz === 0 });
  const start = center(grid, 0, 0);
  const goal = center(grid, 1, 1);

  assert.equal(grid.lineOfSight(start, goal), false);

  const path = grid.findPath(start, goal);
  assert.equal(path.reached, true);
  assert.ok(path.cost >= 2 - 1e-9, `corner was cut: cost=${path.cost}`);
  assert.ok(path.length >= 2 - 1e-6, `corner was cut: length=${path.length}`);
  assert.equal(path.cells.some((cell) => cell.ix === 1 && cell.iz === 0), false);
  for (let i = 1; i < path.points.length; i += 1) {
    assert.equal(grid.lineOfSight(path.points[i - 1], path.points[i]), true);
  }
});

test('hazard cells are avoided when an alternate route exists and respected by smoothing', () => {
  const grid = makeGrid(6, 3);
  grid.setHazard(3, 1, 20);
  const start = center(grid, 0, 1);
  const goal = center(grid, 5, 1);

  const safe = grid.findPath(start, goal);
  assert.equal(safe.reached, true);
  assert.equal(safe.cells.some((cell) => cell.ix === 3 && cell.iz === 1), false);
  assert.ok(safe.cost < 12, `did not route around hazard: cost=${safe.cost}`);
  for (let i = 1; i < safe.points.length; i += 1) {
    assert.equal(grid.lineOfSight(safe.points[i - 1], safe.points[i]), true);
  }

  const direct = grid.findPath(start, goal, { allowHazards: true });
  assert.equal(direct.reached, true);
  assert.ok(Math.abs(direct.cost - 5) < 1e-6, `hazard-ignoring cost should be 5, got ${direct.cost}`);
  assert.ok(direct.length < safe.length);
  assert.equal(grid.getInfo().hazardCells, 1);
});

test('unreachable goals return no path, or a partial path when allowed', () => {
  const grid = makeGrid(6, 3, { blocked: (ix) => ix === 3 });
  const start = center(grid, 0, 1);
  const goal = center(grid, 5, 1);

  const none = grid.findPath(start, goal);
  assert.equal(none.reached, false);
  assert.equal(none.partial, false);
  assert.deepEqual(none.points, []);
  assert.equal(none.cost, Infinity);

  const partial = grid.findPath(start, goal, { allowPartial: true });
  assert.equal(partial.reached, false);
  assert.equal(partial.partial, true);
  assert.ok(partial.points.length >= 1);
  assert.ok(partial.points[partial.points.length - 1].x < 3);
});

test('blocked start/goal snap to the nearest walkable cell', () => {
  const grid = makeGrid(5, 5, { blocked: (ix, iz) => ix === 2 && iz === 2 });
  const start = { x: 2.5, z: 2.5 };
  const goal = center(grid, 4, 4);
  const path = grid.findPath(start, goal);
  assert.equal(path.reached, true);
  assert.equal(path.startAdjusted, true);
  assert.ok(path.points.length >= 2);
  assert.equal(grid.isBlocked(...Object.values(grid.worldToCell(path.points[0].x, path.points[0].z))), false);
  assert.deepEqual(path.points[path.points.length - 1], goal);
});

test('collision-built grid routes around a pillar and every path point is free', () => {
  const bounds = { minX: 0, maxX: 5, minZ: 0, maxZ: 4 };
  const collision = new CollisionWorld({ bounds });
  collision.add({ type: 'box', x: 2.5, z: 2, halfX: 0.55, halfZ: 0.55, tag: 'pillar' });
  const grid = new NavGrid({ bounds, cellSize: 0.5, collision, clearance: 0.3 });
  grid.buildFromCollision();

  const start = { x: 0.6, z: 0.6 };
  const goal = { x: 4.4, z: 3.4 };
  const path = grid.findPath(start, goal);
  assert.equal(path.reached, true);
  assert.deepEqual(path.points[0], start);
  assert.deepEqual(path.points[path.points.length - 1], goal);
  assert.ok(path.length > Math.hypot(goal.x - start.x, goal.z - start.z));
  for (const point of path.points) {
    assert.equal(collision.isFree(point.x, point.z, 0.3), true);
  }
  for (let i = 1; i < path.points.length; i += 1) {
    assert.equal(grid.lineOfSight(path.points[i - 1], path.points[i]), true);
  }
  for (const point of path.points) {
    const dx = Math.max(0, Math.abs(point.x - 2.5) - 0.55);
    const dz = Math.max(0, Math.abs(point.z - 2) - 0.55);
    assert.ok(Math.hypot(dx, dz) >= 0.3 - 1e-6, 'path point is too close to the pillar');
  }
  assert.ok(grid.getInfo().blockedCells > 0);
  assert.equal(grid.getInfo().walkableCells + grid.getInfo().blockedCells, grid.cols * grid.rows);
});

test('a way within an area never leaves it, though it is shorter round the outside', () => {
  // A wall across the area from its top edge, with a way round it below, and open ground above.
  const grid = makeGrid(9, 9, { blocked: (ix, iz) => ix === 4 && iz >= 3 && iz <= 6 });
  grid.fence(7, (x, z) => z > 3);
  const [start, goal] = [center(grid, 3, 3), center(grid, 5, 3)];
  const heights = (path) => path.cells.map(({ iz }) => iz);
  assert.ok(Math.min(...heights(grid.findPath(start, goal))) < 3);
  const within = grid.findPath(start, goal, { within: 7 });
  assert.equal(within.reached, true);
  assert.ok(Math.min(...heights(within)) >= 3 && Math.max(...heights(within)) === 7);
  assert.equal(grid.lineOfSight(center(grid, 1, 3), center(grid, 3, 1)), true);
  assert.equal(grid.lineOfSight(center(grid, 1, 3), center(grid, 3, 1), { within: 7 }), false);
  assert.deepEqual(grid.findPath(start, goal, { within: 2 }).cells, grid.findPath(start, goal).cells, 'an area with no fence is all of it');
});

test('each open ground of a floor is fenced to the cell, and no cell far from it is asked about', () => {
  let grounds = 0;
  for (const floor of Object.keys(FLOORS).map(Number)) {
    const { floor: { dungeon, navGrid } } = createSim({ seed: 'fences', floor });
    grounds += navGrid.fenced.size;
    if (!navGrid.fenced.size) continue;
    const areas = Array.from({ length: navGrid.length }, (_, i) => {
      const { x, z } = navGrid.cellToWorld(i % navGrid.cols, Math.floor(i / navGrid.cols));
      const id = roomAtWorld(dungeon, x, z)?.id;
      return navGrid.fenced.has(id) ? id : -1;
    });
    assert.deepEqual([...navGrid.areas], areas, `Floor ${floor}`);
  }
  assert.ok(grounds > 0);

  const grid = makeGrid(50, 50);
  const asked = [];
  grid.fence(3, (x, z) => { asked.push([x, z]); return x < 12; }, { x: 10, z: 20, width: 4, depth: 3 });
  assert.ok(asked.length <= 20, `${asked.length} places`);
  assert.equal(grid.areas.filter((area) => area === 3).length, 2 * 4);
});

for (const floor of Object.keys(FLOORS).map(Number)) {
  test(`Floor ${floor}: the grid is what asking every collider about every cell says`, () => {
    for (const seed of ['row by row', 'cell by cell']) {
      const { collision, floor: { dungeon } } = createSim({ seed, floor });
      const grid = buildNavGrid(collision, collision.bounds, dungeon);
      const shut = { yes: 0, no: 0 };
      // Each row, but only every eleventh cell of it, and others in the next: asked of all of them it takes half a minute.
      for (let iz = 0; iz < grid.rows; iz += 1) {
        for (let ix = iz % 11; ix < grid.cols; ix += 11) {
          const { x, z } = grid.cellToWorld(ix, iz);
          const isOpen = floorAtWorld(dungeon, x, z) && collision.isFree(x, z, grid.clearance, { as: 'monster' });
          assert.equal(grid.isBlocked(ix, iz), !isOpen, `${x}, ${z} with the seed ${seed}`);
          shut[isOpen ? 'no' : 'yes'] += 1;
        }
      }
      assert.ok(shut.yes > 100 && shut.no > 100, JSON.stringify(shut));
    }
  });
}
