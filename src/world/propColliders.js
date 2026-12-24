// Collision shape of each solid prop, in world-space X/Z. The renderer's prop
// kit and the floor layout share these, so what is drawn is what blocks.

function boxCollider(x, z, halfX, halfZ) {
  return { type: 'box', x, z, halfX, halfZ };
}

export function pillarCollider(x, z, { size = 0.8 } = {}) {
  const base = size + 0.24;
  return boxCollider(x, z, base / 2, base / 2);
}

export function crateCollider(x, z, { size = 1, rotation = 0 } = {}) {
  const c = Math.cos(rotation);
  const s = Math.sin(rotation);
  const half = (size / 2 + 0.035) * (Math.abs(c) + Math.abs(s));
  return boxCollider(x, z, half, half);
}

export function barrelCollider(x, z, { scale = 1 } = {}) {
  const radiusBottom = 0.4 * scale;
  return { type: 'circle', x, z, radius: radiusBottom * 1.05 };
}

export function cellCollider(x, z, { width = 3, rotationY = 0 } = {}) {
  const c = Math.cos(rotationY);
  const s = Math.sin(rotationY);
  const halfW = width / 2 + 0.15;
  const halfD = 0.22;
  return boxCollider(
    x,
    z,
    Math.abs(c) * halfW + Math.abs(s) * halfD,
    Math.abs(s) * halfW + Math.abs(c) * halfD,
  );
}

export function stationCollider(x, z, { width, depth, facing = 0 }) {
  const c = Math.abs(Math.cos(facing));
  const s = Math.abs(Math.sin(facing));
  return { ...boxCollider(x, z, (c * width + s * depth) / 2, (s * width + c * depth) / 2), tag: 'station' };
}

export function brazierCollider(x, z, { radius = 0.42 } = {}) {
  return { type: 'circle', x, z, radius: radius + 0.04 };
}

/** Office furniture, each piece on a tile of its own. A partition `runs` along 'x' or 'z'. */
export function deskCollider(x, z) {
  return boxCollider(x, z, 0.5, 0.5);
}

export function partitionCollider(x, z, { runs = 'x' } = {}) {
  return runs === 'x' ? boxCollider(x, z, 0.5, 0.12) : boxCollider(x, z, 0.12, 0.5);
}

export function cabinetCollider(x, z) {
  return boxCollider(x, z, 0.5, 0.36);
}

export function copierCollider(x, z) {
  return boxCollider(x, z, 0.46, 0.4);
}

/**
 * A piece that says its own size, as `solid`: a radius, or half its width and depth. One
 * that `runs` along z is turned a quarter. What is `low` stops whoever walks, and
 * nothing that is thrown, cast or leaps goes any less far for it.
 */
export function pieceCollider({ x, z, solid, low = false, runs = 'x' }) {
  const shape = solid.radius ? { type: 'circle', x, z, radius: solid.radius }
    : boxCollider(x, z, runs === 'z' ? solid.halfZ : solid.halfX, runs === 'z' ? solid.halfX : solid.halfZ);
  return low ? { ...shape, tag: 'low', stops: ['monster', 'contestant'] } : shape;
}

/** Anything that stands on a round foot: a plant, a water cooler, a person. */
export function roundCollider(x, z, { radius = 0.34 } = {}) {
  return { type: 'circle', x, z, radius };
}
