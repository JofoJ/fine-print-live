// 2D collision on the XZ floor plane. Contestants and monsters are circles; walls and
// props are axis-aligned or yaw-rotated boxes, or circles. The same resolver is
// used by contestant bodies, enemies, and the navigation validator.

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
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
      rotation: Number.isFinite(collider.rotation) ? collider.rotation : 0,
      tag: collider.tag ?? null,
    };
  }
  throw new TypeError(`Unknown collider type: ${collider.type}`);
}

/** Resolve a circle against one box collider. Returns null when separated. */
export function circleVsBox(x, z, radius, box) {
  const cos = Math.cos(box.rotation ?? 0);
  const sin = Math.sin(box.rotation ?? 0);
  const dx = x - box.x;
  const dz = z - box.z;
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

export class CollisionWorld {
  constructor({ bounds = null } = {}) {
    this.colliders = [];
    this.bounds = null;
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
  }

  /**
   * Push a circle out of every obstacle and the walkable bounds. Returns the
   * corrected position and contact normals (pointing away from the obstacle),
   * which callers use to slide velocity along walls.
   */
  resolveCircle(x, z, radius, { maxIterations = 5 } = {}) {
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
        const hit = collider.type === 'circle'
          ? circleVsCircle(px, pz, radius, collider)
          : circleVsBox(px, pz, radius, collider);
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

  /** True when a circle at (x, z) overlaps nothing. */
  isFree(x, z, radius) {
    if (this.bounds) {
      if (x - radius < this.bounds.minX || x + radius > this.bounds.maxX) return false;
      if (z - radius < this.bounds.minZ || z + radius > this.bounds.maxZ) return false;
    }
    for (const collider of this.colliders) {
      const hit = collider.type === 'circle'
        ? circleVsCircle(x, z, radius, collider)
        : circleVsBox(x, z, radius, collider);
      // Exact surface contact (zero depth) counts as free.
      if (hit && hit.depth > 1e-7) return false;
    }
    return true;
  }
}
