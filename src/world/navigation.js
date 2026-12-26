// Grid navigation on the XZ floor plane: 8-neighbor A* with no corner cutting,
// optional hazard costs (traps), and collision-checked string pulling.

const SQRT2 = Math.SQRT2;
const CARDINALS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, 1, SQRT2],
  [-1, -1, SQRT2],
];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

class MinHeap {
  constructor() {
    this.items = [];
  }

  get size() {
    return this.items.length;
  }

  push(node, priority) {
    const item = { node, priority };
    const items = this.items;
    items.push(item);
    let index = items.length - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (items[parent].priority <= item.priority) break;
      items[index] = items[parent];
      index = parent;
    }
    items[index] = item;
  }

  pop() {
    const items = this.items;
    if (items.length === 0) return undefined;
    const top = items[0];
    const last = items.pop();
    if (items.length > 0) {
      let index = 0;
      const length = items.length;
      while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        if (left >= length) break;
        let smallest = left;
        if (right < length && items[right].priority < items[left].priority) smallest = right;
        if (items[smallest].priority >= last.priority) break;
        items[index] = items[smallest];
        index = smallest;
      }
      items[index] = last;
    }
    return top.node;
  }
}

const PATCH = 4; // metres along each side of what a way is straightened by, see `#worldAt`

export class NavGrid {
  #patches = null; // only while a way is being straightened

  constructor({
    bounds,
    cellSize = 0.5,
    collision = null,
    clearance = 0.32,
  } = {}) {
    if (!bounds) throw new Error('NavGrid requires bounds');
    const { minX, maxX, minZ, maxZ } = bounds;
    if (![minX, maxX, minZ, maxZ].every(Number.isFinite)) throw new TypeError('Invalid nav bounds');
    this.minX = Math.min(minX, maxX);
    this.maxX = Math.max(minX, maxX);
    this.minZ = Math.min(minZ, maxZ);
    this.maxZ = Math.max(minZ, maxZ);
    this.cellSize = cellSize;
    this.cols = Math.max(1, Math.ceil((this.maxX - this.minX) / cellSize - 1e-9));
    this.rows = Math.max(1, Math.ceil((this.maxZ - this.minZ) / cellSize - 1e-9));
    this.clearance = clearance;
    this.collision = collision;
    this.blocked = new Uint8Array(this.cols * this.rows);
    this.hazardCost = new Float32Array(this.cols * this.rows).fill(1);
    this.lastQuery = null;
    this.areas = null; // For each cell the area it is in, once there is one.
    this.fenced = new Set();
  }

  get length() {
    return this.cols * this.rows;
  }

  index(ix, iz) {
    return iz * this.cols + ix;
  }

  inBounds(ix, iz) {
    return ix >= 0 && iz >= 0 && ix < this.cols && iz < this.rows;
  }

  worldToCell(x, z) {
    return {
      ix: clamp(Math.floor((x - this.minX) / this.cellSize), 0, this.cols - 1),
      iz: clamp(Math.floor((z - this.minZ) / this.cellSize), 0, this.rows - 1),
    };
  }

  cellToWorld(ix, iz) {
    return {
      x: this.minX + (ix + 0.5) * this.cellSize,
      z: this.minZ + (iz + 0.5) * this.cellSize,
    };
  }

  isBlocked(ix, iz) {
    if (!this.inBounds(ix, iz)) return true;
    return this.blocked[this.index(ix, iz)] === 1;
  }

  isHazard(ix, iz) {
    if (!this.inBounds(ix, iz)) return false;
    return this.hazardCost[this.index(ix, iz)] > 1.01;
  }

  /**
   * Mark an area by a number: `holds(x, z)` says what is in it, and it is asked of no place outside `square`, a room's
   * `x`, `z`, `width` and `depth`, if there is one. A way may be asked for that stays `within` the area.
   */
  fence(area, holds, square = { x: this.minX, z: this.minZ, width: Infinity, depth: Infinity }) {
    this.areas ??= new Int16Array(this.length).fill(-1);
    this.fenced.add(area);
    const from = this.worldToCell(square.x, square.z);
    const to = this.worldToCell(square.x + square.width, square.z + square.depth);
    for (let iz = from.iz; iz <= to.iz; iz += 1) {
      for (let ix = from.ix; ix <= to.ix; ix += 1) {
        const { x, z } = this.cellToWorld(ix, iz);
        if (holds(x, z)) this.areas[this.index(ix, iz)] = area;
      }
    }
  }

  /** Whether a cell is out of bounds, blocked, or not in the area. One that has no fence keeps nobody in. */
  #isShut(ix, iz, within) {
    return this.isBlocked(ix, iz) || (this.fenced.has(within) && this.areas[this.index(ix, iz)] !== within);
  }

  /** Whether a trap reaches here. */
  isHazardAt(x, z) {
    const { ix, iz } = this.worldToCell(x, z);
    return this.isHazard(ix, iz);
  }

  setBlocked(ix, iz, value = true) {
    if (!this.inBounds(ix, iz)) return false;
    this.blocked[this.index(ix, iz)] = value ? 1 : 0;
    return true;
  }

  setBlockedAt(x, z, value = true) {
    const { ix, iz } = this.worldToCell(x, z);
    return this.setBlocked(ix, iz, value);
  }

  setHazard(ix, iz, cost = 1) {
    if (!this.inBounds(ix, iz)) return false;
    const value = Number.isFinite(cost) ? Math.max(1, cost) : 1;
    this.hazardCost[this.index(ix, iz)] = value;
    return true;
  }

  setHazardAt(x, z, cost = 1) {
    const { ix, iz } = this.worldToCell(x, z);
    return this.setHazard(ix, iz, cost);
  }

  /** Rebuild the blocked mask from the collision world at the given clearance. */
  buildFromCollision(collision = this.collision, clearance = this.clearance) {
    if (!collision) throw new Error('buildFromCollision requires a collision world');
    this.collision = collision;
    this.clearance = clearance;
    this.blocked.fill(0);
    for (let iz = 0; iz < this.rows; iz += 1) {
      const row = collision.alongRow(this.cellToWorld(0, iz).z, clearance);
      for (let ix = 0; ix < this.cols; ix += 1) {
        const { x, z } = this.cellToWorld(ix, iz);
        if (!row.isFree(x, z, clearance)) this.blocked[this.index(ix, iz)] = 1;
      }
    }
    return this.getInfo();
  }

  /** Build an arbitrary blocked mask for tests: callback(ix, iz) -> boolean. */
  buildFromMask(isBlockedFn) {
    for (let iz = 0; iz < this.rows; iz += 1) {
      for (let ix = 0; ix < this.cols; ix += 1) {
        this.blocked[this.index(ix, iz)] = isBlockedFn(ix, iz) ? 1 : 0;
      }
    }
    return this.getInfo();
  }

  #nearestWalkable(ix, iz, within, maxRadius = 8) {
    if (!this.#isShut(ix, iz, within)) return { ix, iz };
    for (let radius = 1; radius <= maxRadius; radius += 1) {
      let best = null;
      let bestDistance = Infinity;
      for (let dz = -radius; dz <= radius; dz += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
          const nx = ix + dx;
          const nz = iz + dz;
          if (this.#isShut(nx, nz, within)) continue;
          const distance = dx * dx + dz * dz;
          if (distance < bestDistance) {
            bestDistance = distance;
            best = { ix: nx, iz: nz };
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  #pointIsFree(point, clearance = this.clearance) {
    if (!point) return false;
    if (this.collision) return this.collision.isFree(point.x, point.z, clearance);
    const { ix, iz } = this.worldToCell(point.x, point.z);
    return !this.isBlocked(ix, iz);
  }

  /**
   * The collision world to ask about a point. Straightening a way asks about hundreds of them, so for that long each
   * patch of the floor has a world of its own, with only what a circle in the patch can touch.
   */
  #worldAt(x, z, clearance) {
    if (!this.#patches) return this.collision;
    const [px, pz] = [Math.floor(x / PATCH), Math.floor(z / PATCH)];
    const key = px * 65536 + pz;
    let patch = this.#patches.get(key);
    if (!patch) {
      const reach = Math.hypot(PATCH, PATCH) / 2 + clearance + 0.01; // A hair to spare for rounding.
      patch = this.collision.around((px + 0.5) * PATCH, (pz + 0.5) * PATCH, reach);
      this.#patches.set(key, patch);
    }
    return patch;
  }

  /**
   * Collision- and hazard-checked line of sight used for string pulling.
   * Hazard cells are treated as blocked so smoothing never cuts through traps.
   */
  lineOfSight(a, b, { allowHazards = false, clearance = this.clearance, within = null } = {}) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const distance = Math.hypot(dx, dz);

    // Grid traversal that visits every cell the segment touches. At an exact
    // corner both orthogonal cells must be clear, so smoothing cannot cut a
    // diagonal through two blocked cells.
    const start = this.worldToCell(a.x, a.z);
    const end = this.worldToCell(b.x, b.z);
    const cellClear = (ix, iz) => {
      if (this.#isShut(ix, iz, within)) return false;
      if (!allowHazards && this.isHazard(ix, iz)) return false;
      return true;
    };

    let ix = start.ix;
    let iz = start.iz;
    if (!cellClear(ix, iz)) return false;

    const stepX = Math.sign(dx);
    const stepZ = Math.sign(dz);
    const tDeltaX = dx !== 0 ? Math.abs(this.cellSize / dx) : Infinity;
    const tDeltaZ = dz !== 0 ? Math.abs(this.cellSize / dz) : Infinity;
    let tMaxX = Infinity;
    let tMaxZ = Infinity;
    if (dx > 0) tMaxX = (this.minX + (ix + 1) * this.cellSize - a.x) / dx;
    else if (dx < 0) tMaxX = (a.x - (this.minX + ix * this.cellSize)) / -dx;
    if (dz > 0) tMaxZ = (this.minZ + (iz + 1) * this.cellSize - a.z) / dz;
    else if (dz < 0) tMaxZ = (a.z - (this.minZ + iz * this.cellSize)) / -dz;

    let guard = 0;
    while ((ix !== end.ix || iz !== end.iz) && guard < 4096) {
      guard += 1;
      if (tMaxX < tMaxZ - 1e-9) {
        ix += stepX;
        tMaxX += tDeltaX;
        if (!cellClear(ix, iz)) return false;
      } else if (tMaxZ < tMaxX - 1e-9) {
        iz += stepZ;
        tMaxZ += tDeltaZ;
        if (!cellClear(ix, iz)) return false;
      } else {
        const nextX = ix + stepX;
        const nextZ = iz + stepZ;
        if (!cellClear(nextX, iz) || !cellClear(ix, nextZ)) return false;
        ix = nextX;
        iz = nextZ;
        tMaxX += tDeltaX;
        tMaxZ += tDeltaZ;
        if (!cellClear(ix, iz)) return false;
      }
    }

    // Geometry check along the segment (catches rounded corners and props that
    // the grid clearance alone might miss).
    if (this.collision) {
      const steps = Math.max(1, Math.ceil(distance / (this.cellSize * 0.25)));
      // Asked by itself, a line has no patches: what is near it is picked out once, not at each point. A hair to spare for rounding.
      const near = this.#patches ? null : this.collision.around?.(a.x + dx / 2, a.z + dz / 2, distance / 2 + clearance + 0.01);
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const x = a.x + dx * t;
        const z = a.z + dz * t;
        if (!(near ?? this.#worldAt(x, z, clearance)).isFree(x, z, clearance)) return false;
      }
    }
    return true;
  }

  /**
   * Find a path from start to goal, or one that stays `within` a fenced area.
   *
   * @returns {{
   *   points: {x:number,z:number}[], cells: {ix:number,iz:number}[],
   *   cost: number, length: number, expanded: number, reached: boolean,
   *   partial: boolean, startAdjusted: boolean, goalAdjusted: boolean
   * }}
   */
  findPath(start, goal, {
    allowPartial = false,
    smooth = true,
    allowHazards = false,
    clearance = this.clearance,
    within = null,
  } = {}) {
    if (!start || !goal) throw new TypeError('findPath requires start and goal');
    const startCell = this.worldToCell(start.x, start.z);
    const goalCell = this.worldToCell(goal.x, goal.z);
    const startWalkable = this.#nearestWalkable(startCell.ix, startCell.iz, within);
    const goalWalkable = this.#nearestWalkable(goalCell.ix, goalCell.iz, within);
    if (!startWalkable || !goalWalkable) {
      this.lastQuery = { reached: false, partial: false, expanded: 0, length: 0, points: 0, cost: Infinity };
      return {
        points: [],
        cells: [],
        cost: Infinity,
        length: 0,
        expanded: 0,
        reached: false,
        partial: false,
        startAdjusted: true,
        goalAdjusted: true,
      };
    }

    const startIdx = this.index(startWalkable.ix, startWalkable.iz);
    const goalIdx = this.index(goalWalkable.ix, goalWalkable.iz);
    const total = this.length;
    const gScore = new Float32Array(total).fill(Infinity);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const open = new MinHeap();

    const heuristic = (ix, iz) => {
      const dx = Math.abs(ix - goalWalkable.ix);
      const dz = Math.abs(iz - goalWalkable.iz);
      return (Math.max(dx, dz) + (SQRT2 - 1) * Math.min(dx, dz)) * this.cellSize;
    };

    gScore[startIdx] = 0;
    open.push(startIdx, heuristic(startWalkable.ix, startWalkable.iz));
    let expanded = 0;
    let found = false;
    let bestIdx = startIdx;
    let bestHeuristic = heuristic(startWalkable.ix, startWalkable.iz);
    let endIdx = startIdx;

    while (open.size > 0) {
      const current = open.pop();
      if (closed[current]) continue;
      closed[current] = 1;
      expanded += 1;

      const currentX = current % this.cols;
      const currentZ = Math.floor(current / this.cols);
      if (current === goalIdx) {
        found = true;
        endIdx = current;
        break;
      }

      const currentHeuristic = heuristic(currentX, currentZ);
      if (currentHeuristic < bestHeuristic) {
        bestHeuristic = currentHeuristic;
        bestIdx = current;
      }

      for (const [dx, dz, multiplier] of CARDINALS) {
        const nx = currentX + dx;
        const nz = currentZ + dz;
        if (this.#isShut(nx, nz, within)) continue;
        // No corner cutting: a diagonal step requires both orthogonal cells open.
        if (dx !== 0 && dz !== 0) {
          if (this.#isShut(currentX + dx, currentZ, within) || this.#isShut(currentX, currentZ + dz, within)) continue;
        }
        const nextIdx = this.index(nx, nz);
        if (closed[nextIdx]) continue;

        const hazard = allowHazards ? 1 : this.hazardCost[nextIdx];
        const stepCost = multiplier * this.cellSize * hazard;
        const tentative = gScore[current] + stepCost;
        if (tentative + 1e-9 < gScore[nextIdx]) {
          cameFrom[nextIdx] = current;
          gScore[nextIdx] = tentative;
          open.push(nextIdx, tentative + heuristic(nx, nz));
        }
      }
    }

    if (!found) {
      if (!allowPartial) {
        this.lastQuery = { reached: false, partial: false, expanded, length: 0, points: 0, cost: Infinity };
        return {
          points: [],
          cells: [],
          cost: Infinity,
          length: 0,
          expanded,
          reached: false,
          partial: false,
          startAdjusted: startWalkable.ix !== startCell.ix || startWalkable.iz !== startCell.iz,
          goalAdjusted: true,
        };
      }
      endIdx = bestIdx;
    }

    const cellIndices = [];
    for (let index = endIdx; index !== -1; index = cameFrom[index]) {
      cellIndices.push(index);
      if (index === startIdx) break;
    }
    cellIndices.reverse();

    const cells = cellIndices.map((index) => ({
      ix: index % this.cols,
      iz: Math.floor(index / this.cols),
    }));
    let points = cells.map(({ ix, iz }) => this.cellToWorld(ix, iz));

    // Use the real start/goal when they are valid and reachable from the cell.
    const startAdjusted = startWalkable.ix !== startCell.ix || startWalkable.iz !== startCell.iz;
    if (points.length > 0 && this.#pointIsFree(start, clearance)) {
      if (points.length === 1 || this.lineOfSight(start, points[1] ?? points[0], { allowHazards, clearance, within })) {
        points[0] = { x: start.x, z: start.z };
      }
    }

    const goalAdjusted = goalWalkable.ix !== goalCell.ix || goalWalkable.iz !== goalCell.iz;
    const lastIndex = points.length - 1;
    if (points.length > 0 && this.#pointIsFree(goal, clearance)) {
      const previous = lastIndex > 0 ? points[lastIndex - 1] : points[0];
      if (lastIndex === 0 || this.lineOfSight(previous, goal, { allowHazards, clearance, within })) {
        points[lastIndex] = { x: goal.x, z: goal.z };
      }
    }

    if (smooth && points.length > 2) {
      this.#patches = new Map(); // Nothing is moved, added or taken away until the way is straight.
      const simplified = [points[0]];
      let anchor = 0;
      while (anchor < points.length - 1) {
        let farthest = anchor + 1;
        for (let candidate = points.length - 1; candidate > anchor + 1; candidate -= 1) {
          if (this.lineOfSight(points[anchor], points[candidate], { allowHazards, clearance, within })) {
            farthest = candidate;
            break;
          }
        }
        simplified.push(points[farthest]);
        anchor = farthest;
      }
      points = simplified;
      this.#patches = null;
    }

    let length = 0;
    for (let i = 1; i < points.length; i += 1) {
      length += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    }

    const reached = found;
    const partial = !found;
    const cost = gScore[endIdx];
    this.lastQuery = {
      reached,
      partial,
      expanded,
      length: Number(length.toFixed(4)),
      points: points.length,
      cost: Number.isFinite(cost) ? Number(cost.toFixed(4)) : Infinity,
    };

    return {
      points,
      cells,
      cost,
      length,
      expanded,
      reached,
      partial,
      startAdjusted,
      goalAdjusted,
    };
  }

  /** Add to `cells` a cell that can be walked and every one that can be walked to from it. */
  #joinedTo(cell, cells) {
    const queue = [cell];
    cells.add(cell);
    for (const at of queue) {
      for (const [dx, dz] of CARDINALS) {
        const [ix, iz] = [(at % this.cols) + dx, Math.floor(at / this.cols) + dz];
        if ((dx !== 0 && dz !== 0) || this.isBlocked(ix, iz) || cells.has(this.index(ix, iz))) continue;
        cells.add(this.index(ix, iz));
        queue.push(this.index(ix, iz));
      }
    }
  }

  /**
   * A path for a body of `radius` that stands where no path leads on: the grid is coarse, and takes
   * a gap to be shut that a body still fits through. This looks for the way out in finer steps, up
   * to `reach` metres off, as far as the first cell that `goal` can be reached from. Null without one.
   */
  pathOutOf(start, goal, radius, { reach = 5, stride = 0.25 } = {}) {
    const size = Math.ceil(reach / stride);
    const pointAt = ([ix, iz]) => ({ x: start.x + ix * stride, z: start.z + iz * stride });
    const from = new Map([['0,0', null]]); // each step reached -> the one before it
    const tried = new Set(); // cells that no path leads to `goal` from, and every cell joined to them
    const queue = [[0, 0]];
    for (const step of queue) {
      const here = pointAt(step);
      const { ix, iz } = this.worldToCell(here.x, here.z);
      const cell = this.index(ix, iz);
      if (!this.isBlocked(ix, iz) && !tried.has(cell)) {
        const path = this.findPath(here, goal);
        if (path.reached) {
          const steps = [];
          for (let at = step; at; at = from.get(at.join())) steps.unshift(pointAt(at));
          return { ...path, points: [...steps, ...path.points] };
        }
        this.#joinedTo(cell, tried);
      }
      for (const [dx, dz] of CARDINALS) {
        const next = [step[0] + dx, step[1] + dz];
        const { x, z } = pointAt(next);
        if (from.has(next.join()) || Math.max(...next.map(Math.abs)) > size) continue;
        const between = { x: (here.x + x) / 2, z: (here.z + z) / 2 };
        if (![between, { x, z }].every((point) => this.collision.isFree(point.x, point.z, radius))) continue;
        from.set(next.join(), step);
        queue.push(next);
      }
    }
    return null;
  }

  getInfo() {
    let blockedCells = 0;
    let hazardCells = 0;
    for (let i = 0; i < this.length; i += 1) {
      if (this.blocked[i]) blockedCells += 1;
      if (this.hazardCost[i] > 1.01) hazardCells += 1;
    }
    return {
      cols: this.cols,
      rows: this.rows,
      cellSize: this.cellSize,
      clearance: this.clearance,
      blockedCells,
      walkableCells: this.length - blockedCells,
      hazardCells,
      lastQuery: this.lastQuery ? { ...this.lastQuery } : null,
    };
  }
}

