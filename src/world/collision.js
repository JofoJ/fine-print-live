// 2D collision on the XZ floor plane. Contestants and monsters are circles; walls and
// props are axis-aligned or yaw-rotated boxes, or circles. The same resolver is
// used by contestant bodies, enemies, and the navigation validator.

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// A body pushed back to a surface can overlap it by a rounding error, and is not in it.
const TOUCHING = 1e-6;
const STOPPABLE = ['effect', 'monster', 'contestant'];

/** A frozen copy of a collider's `stops`, or null when it stops everything. */
function normalizeStops(stops) {
  if (stops === undefined || stops === null) return null;
  if (!Array.isArray(stops) || !stops.every((word) => STOPPABLE.includes(word))) {
    throw new TypeError(`Collider stops must be a list from ${STOPPABLE.join(', ')}`);
  }
  return Object.freeze([...stops]);
}

/** Whether a collider is solid to `as`. One with `stops` is solid only to what it names. */
function isSolidTo(collider, as) {
  return collider.stops === null || collider.stops.includes(as);
}

function normalizeCollider(collider) {
  if (!collider || !Number.isFinite(collider.x) || !Number.isFinite(collider.z)) {
    throw new TypeError('Collider needs finite x and z');
  }
  if (collider.type === 'circle') {
    const radius = Number(collider.radius);
    if (!(radius > 0)) throw new TypeError('Circle collider needs a positive radius');
    return {
      type: 'circle',
      x: collider.x,
      z: collider.z,
      radius,
      tag: collider.tag ?? null,
      stops: normalizeStops(collider.stops),
    };
  }
  if (collider.type === 'box') {
    const halfX = Number(collider.halfX);
    const halfZ = Number(collider.halfZ);
    if (!(halfX > 0) || !(halfZ > 0)) throw new TypeError('Box collider needs positive half extents');
    return {
      type: 'box',
      x: collider.x,
      z: collider.z,
      halfX,
      halfZ,
      reach: Math.hypot(halfX, halfZ),
      rotation: Number.isFinite(collider.rotation) ? collider.rotation : 0,
      tag: collider.tag ?? null,
      stops: normalizeStops(collider.stops),
    };
  }
  throw new TypeError(`Unknown collider type: ${collider.type}`);
}

/** Resolve a circle against one box collider. Returns null when separated. */
export function circleVsBox(x, z, radius, box) {
  const dx = x - box.x;
  const dz = z - box.z;
  // Most boxes of a floor are nowhere near: those are told from their corners' reach alone.
  const near = box.reach + radius + 1e-6; // Not a number for a box that was never added to a world.
  if (Math.abs(dx) > near || Math.abs(dz) > near) return null;
  const cos = Math.cos(box.rotation ?? 0);
  const sin = Math.sin(box.rotation ?? 0);
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;

  const closestX = clamp(localX, -box.halfX, box.halfX);
  const closestZ = clamp(localZ, -box.halfZ, box.halfZ);
  const offsetX = localX - closestX;
  const offsetZ = localZ - closestZ;
  const distanceSq = offsetX * offsetX + offsetZ * offsetZ;
  if (distanceSq > radius * radius) return null;

  let normalX;
  let normalZ;
  let newLocalX;
  let newLocalZ;
  let depth;

  if (distanceSq > 1e-12) {
    const distance = Math.sqrt(distanceSq);
    normalX = offsetX / distance;
    normalZ = offsetZ / distance;
    depth = radius - distance;
    newLocalX = closestX + normalX * radius;
    newLocalZ = closestZ + normalZ * radius;
  } else {
    // Circle centre is inside the box: push out through the nearest face.
    const faceX = box.halfX - Math.abs(localX);
    const faceZ = box.halfZ - Math.abs(localZ);
    if (faceX < faceZ) {
      normalX = localX >= 0 ? 1 : -1;
      normalZ = 0;
      newLocalX = normalX * (box.halfX + radius);
      newLocalZ = localZ;
      depth = faceX + radius;
    } else {
      normalX = 0;
      normalZ = localZ >= 0 ? 1 : -1;
      newLocalX = localX;
      newLocalZ = normalZ * (box.halfZ + radius);
      depth = faceZ + radius;
    }
  }

  return {
    x: box.x + newLocalX * cos + newLocalZ * sin,
    z: box.z - newLocalX * sin + newLocalZ * cos,
    nx: normalX * cos + normalZ * sin,
    nz: -normalX * sin + normalZ * cos,
    depth,
    type: 'box',
    tag: box.tag ?? null,
  };
}

/** Resolve a circle against one circle collider. Returns null when separated. */
export function circleVsCircle(x, z, radius, circle) {
  const dx = x - circle.x;
  const dz = z - circle.z;
  const minDistance = radius + circle.radius;
  const distanceSq = dx * dx + dz * dz;
  if (distanceSq >= minDistance * minDistance) return null;
  const distance = Math.sqrt(distanceSq);
  let nx;
  let nz;
  if (distance > 1e-9) {
    nx = dx / distance;
    nz = dz / distance;
  } else {
    nx = 1;
    nz = 0;
  }
  return {
    x: circle.x + nx * minDistance,
    z: circle.z + nz * minDistance,
    nx,
    nz,
    depth: minDistance - distance,
    type: 'circle',
    tag: circle.tag ?? null,
  };
}

/**
 * Whether a circle is too far from a collider to overlap it, told from the collider's reach alone. Most of a floor is.
 * With no reach to go by it is not a number, and nothing is ruled out.
 */
function isFar(x, z, radius, collider) {
  const near = (collider.reach ?? collider.radius) + radius + 1e-6;
  return Math.abs(x - collider.x) > near || Math.abs(z - collider.z) > near;
}

function overlapOf(x, z, radius, collider) {
  return collider.type === 'circle' ? circleVsCircle(x, z, radius, collider) : circleVsBox(x, z, radius, collider);
}

/** Bring a circle back to the depth it had at `from` in what it overlapped there. Null if it is no deeper. */
function heldAt(x, z, from, { nx, nz, type, tag }) {
  const deeper = (from.x - x) * nx + (from.z - z) * nz;
  if (deeper <= 1e-9) return null;
  return { x: x + nx * deeper, z: z + nz * deeper, nx, nz, depth: deeper, type, tag };
}

/** Where a segment enters a box centred on the origin, as a fraction of its length, or null. */
function enterBox(x, z, dx, dz, halfX, halfZ) {
  let enter = 0;
  let leave = 1;
  for (const [at, step, half] of [[x, dx, halfX], [z, dz, halfZ]]) {
    if (step === 0) {
      if (Math.abs(at) > half) return null;
      continue;
    }
    const a = (-half - at) / step;
    const b = (half - at) / step;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
  }
  return enter <= leave ? enter : null;
}

function segmentVsBox(from, dx, dz, box) {
  const cos = Math.cos(box.rotation ?? 0);
  const sin = Math.sin(box.rotation ?? 0);
  const x = from.x - box.x;
  const z = from.z - box.z;
  return enterBox(
    x * cos - z * sin, x * sin + z * cos, dx * cos - dz * sin, dx * sin + dz * cos, box.halfX, box.halfZ,
  );
}

function segmentVsCircle(from, dx, dz, circle) {
  const x = from.x - circle.x;
  const z = from.z - circle.z;
  const c = x * x + z * z - circle.radius * circle.radius;
  if (c <= 0) return 0;
  const a = dx * dx + dz * dz;
  const b = x * dx + z * dz;
  const root = b * b - a * c;
  if (b >= 0 || root < 0) return null;
  const enter = (-b - Math.sqrt(root)) / a;
  return enter <= 1 ? enter : null;
}

/** Where a segment leaves the bounds, as a fraction of its length, or null if it stays inside. */
function leaveBounds(from, dx, dz, { minX, maxX, minZ, maxZ }) {
  if (from.x < minX || from.x > maxX || from.z < minZ || from.z > maxZ) return 0;
  let leave = Infinity;
  if (dx !== 0) leave = Math.min(leave, ((dx > 0 ? maxX : minX) - from.x) / dx);
  if (dz !== 0) leave = Math.min(leave, ((dz > 0 ? maxZ : minZ) - from.z) / dz);
  return leave < 1 ? leave : null;
}

export class CollisionWorld {
  constructor({ bounds = null } = {}) {
    this.colliders = [];
    this.bounds = null;
    this.ground = null;
    this.setBounds(bounds);
  }

  setBounds(bounds) {
    if (!bounds) {
      this.bounds = null;
      return;
    }
    const { minX, maxX, minZ, maxZ } = bounds;
    if (![minX, maxX, minZ, maxZ].every(Number.isFinite)) throw new TypeError('Invalid collision bounds');
    this.bounds = {
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
    };
  }

  /** Say where there is floor: whatever `has` the keys of its tiles, 'x,z'. Until it is said, there is floor everywhere. */
  setGround(tiles) {
    this.ground = tiles;
  }

  /** Whether there is floor at a point. A river has none, though what stands at its edge is low. */
  hasFloor(x, z) {
    return !this.ground || this.ground.has(`${Math.floor(x)},${Math.floor(z)}`);
  }

  add(collider) {
    const normalized = normalizeCollider(collider);
    this.colliders.push(normalized);
    return normalized;
  }

  addMany(colliders) {
    for (const collider of colliders ?? []) this.add(collider);
    return this;
  }

  /** Remove a previously added (normalized) collider by identity. */
  remove(collider) {
    const index = this.colliders.indexOf(collider);
    if (index >= 0) {
      this.colliders.splice(index, 1);
      return true;
    }
    return false;
  }

  clear() {
    this.colliders.length = 0;
    this.ground = null;
  }

  /** The same world with only what is within `reach` of a point in it, to ask many things of one place. */
  around(x, z, reach) {
    const near = new CollisionWorld();
    near.bounds = this.bounds;
    near.ground = this.ground;
    near.colliders.push(...this.colliders.filter((collider) => !isFar(x, z, reach, collider) && overlapOf(x, z, reach, collider)));
    return near;
  }

  /** The same world with only what a circle of this radius can touch from the line at `z`, to ask of a whole row of places. */
  alongRow(z, radius) {
    const near = new CollisionWorld();
    near.bounds = this.bounds;
    near.ground = this.ground;
    near.colliders.push(...this.colliders.filter((collider) => Math.abs(z - collider.z) <= (collider.reach ?? collider.radius) + radius + 1e-6));
    return near;
  }

  /**
   * Push a circle out of every obstacle and the walkable bounds. Returns the
   * corrected position and contact normals (pointing away from the obstacle),
   * which callers use to slide velocity along walls. `as` says what is moving,
   * for colliders with `stops`; here and in the queries below. `also` is a second
   * thing it counts as. A collider solid to that alone does not throw out a circle
   * that was already in it at `from`: it only keeps it from going further in.
   */
  resolveCircle(x, z, radius, { maxIterations = 5, as = null, also = null, from = null } = {}) {
    const stoodIn = new Map(); // collider -> what it overlapped at `from`
    for (const collider of also && from ? this.colliders : []) {
      if (isFar(from.x, from.z, radius, collider)) continue;
      if (isSolidTo(collider, as) || !isSolidTo(collider, also)) continue;
      const before = overlapOf(from.x, from.z, radius, collider);
      if (before?.depth > TOUCHING) stoodIn.set(collider, before);
    }
    let px = x;
    let pz = z;
    const contacts = [];

    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      let moved = false;

      if (this.bounds) {
        const minX = this.bounds.minX + radius;
        const maxX = this.bounds.maxX - radius;
        const minZ = this.bounds.minZ + radius;
        const maxZ = this.bounds.maxZ - radius;
        if (px < minX) {
          contacts.push({ nx: 1, nz: 0, depth: minX - px, type: 'bounds' });
          px = minX;
          moved = true;
        } else if (px > maxX) {
          contacts.push({ nx: -1, nz: 0, depth: px - maxX, type: 'bounds' });
          px = maxX;
          moved = true;
        }
        if (pz < minZ) {
          contacts.push({ nx: 0, nz: 1, depth: minZ - pz, type: 'bounds' });
          pz = minZ;
          moved = true;
        } else if (pz > maxZ) {
          contacts.push({ nx: 0, nz: -1, depth: pz - maxZ, type: 'bounds' });
          pz = maxZ;
          moved = true;
        }
      }

      for (const collider of this.colliders) {
        // One that was stood in is asked wherever the circle is now.
        if (isFar(px, pz, radius, collider) && !stoodIn.has(collider)) continue;
        if (!isSolidTo(collider, as) && !(also && isSolidTo(collider, also))) continue;
        const before = stoodIn.get(collider);
        const hit = before
          ? heldAt(px, pz, from, before)
          : overlapOf(px, pz, radius, collider);
        if (hit) {
          px = hit.x;
          pz = hit.z;
          contacts.push({ nx: hit.nx, nz: hit.nz, depth: hit.depth, type: hit.type, tag: hit.tag });
          moved = true;
        }
      }

      if (!moved) break;
    }

    return { x: px, z: pz, contacts };
  }

  /**
   * As resolveCircle, for a body's own step. Wedged in among things, it can be pushed into a wall or out on
   * its far side: then it stays where it was, and with no contacts keeps its speed, to climb out by. Its
   * middle never meets a wall otherwise, so no other step changes.
   */
  stepCircle(from, to, radius, options = {}) {
    const resolved = this.resolveCircle(to.x, to.z, radius, options);
    // Asked as nobody, it counts only what stops everybody.
    if (!resolved.contacts.length || this.firstHit(from, resolved, { leaving: true }) === null) return resolved;
    return { x: from.x, z: from.z, contacts: [] };
  }

  /** How deep a circle at (x, z) is in whatever it is deepest in, or 0. */
  #deepest(x, z, radius, as) {
    let deepest = 0;
    for (const collider of this.colliders) {
      if (isFar(x, z, radius, collider)) continue;
      if (isSolidTo(collider, as)) deepest = Math.max(deepest, overlapOf(x, z, radius, collider)?.depth ?? 0);
    }
    return deepest;
  }

  /**
   * As resolveCircle, for one that goes from one place to another. In a gap too narrow for it the pushes
   * never settle, and can end inside what they push from: it then stays where it was, unless that is worse.
   */
  moveCircle(from, to, radius, options = {}) {
    const resolved = this.resolveCircle(to.x, to.z, radius, options);
    if (resolved.contacts.length < (options.maxIterations ?? 5)) return resolved;
    const { as = null } = options;
    const depth = this.#deepest(resolved.x, resolved.z, radius, as);
    if (depth <= this.#deepest(from.x, from.z, radius, as) + TOUCHING) return resolved;
    return { x: from.x, z: from.z, contacts: resolved.contacts };
  }

  /**
   * How far along the straight line between two points the first collider or edge
   * of the bounds is, as a fraction from 0 to 1, or null when the line is clear.
   * With `leaving`, a collider it starts inside of does not count on the shorter way out.
   */
  firstHit(from, to, { as = null, leaving = false } = {}) {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    let first = this.bounds ? leaveBounds(from, dx, dz, this.bounds) : null;
    // Most of a floor cannot reach the upright box round the line, and is passed over. It has a hair to spare for rounding.
    const [midX, midZ] = [from.x + dx / 2, from.z + dz / 2];
    const hair = 0.01 + (Math.abs(dx) + Math.abs(dz)) * 1e-6;
    const [halfX, halfZ] = [Math.abs(dx / 2) + hair, Math.abs(dz / 2) + hair];
    for (const collider of this.colliders) {
      const reach = collider.reach ?? collider.radius;
      if (Math.abs(midX - collider.x) > halfX + reach || Math.abs(midZ - collider.z) > halfZ + reach) continue;
      if (!isSolidTo(collider, as)) continue;
      const hit = collider.type === 'circle'
        ? segmentVsCircle(from, dx, dz, collider)
        : segmentVsBox(from, dx, dz, collider);
      if (leaving && hit === 0) {
        const inside = collider.type === 'circle'
          ? circleVsCircle(from.x, from.z, 0, collider)
          : circleVsBox(from.x, from.z, 0, collider);
        if (inside && dx * inside.nx + dz * inside.nz >= 0) continue;
      }
      if (hit !== null && (first === null || hit < first)) first = hit;
    }
    return first;
  }

  /**
   * True when a circle at (x, z) overlaps nothing. One that comes from `from` may
   * still overlap what it did there, so long as it has not moved further in.
   */
  isFree(x, z, radius, { as = null, from = null } = {}) {
    if (this.bounds) {
      if (x - radius < this.bounds.minX || x + radius > this.bounds.maxX) return false;
      if (z - radius < this.bounds.minZ || z + radius > this.bounds.maxZ) return false;
    }
    for (const collider of this.colliders) {
      if (isFar(x, z, radius, collider)) continue;
      if (!isSolidTo(collider, as)) continue;
      const hit = overlapOf(x, z, radius, collider);
      // Exact surface contact (zero depth) counts as free.
      if (!hit || hit.depth <= 1e-7) continue;
      // Every collider is convex: a way that starts out of one never turns back in.
      const before = from && overlapOf(from.x, from.z, radius, collider);
      if (!before || (x - from.x) * before.nx + (z - from.z) * before.nz < -1e-9) return false;
    }
    return true;
  }
}
