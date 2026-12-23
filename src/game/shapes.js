// The geometry of attacks: which targets a shape reaches, and where one lands.
// Pure functions of plain points. A facing of 0 looks toward +z.

/**
 * Whether an arc reaches a target. Its reach is measured to the edge of the
 * target, and its width to the target's centre.
 */
export function inArc(origin, facing, range, arcHalf, target) {
  if (!inCircle(origin, range, target)) return false;
  const dx = target.x - origin.x;
  const dz = target.z - origin.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= 1e-6) return true;
  const cosine = (dx * Math.sin(facing) + dz * Math.cos(facing)) / distance;
  return Math.acos(Math.max(-1, Math.min(1, cosine))) <= arcHalf;
}

export function inCircle(center, radius, target) {
  return Math.hypot(target.x - center.x, target.z - center.z) <= radius + target.radius;
}

/** The point itself, or the furthest point toward it that is within `range`. */
export function clampToRange(origin, point, range) {
  const dx = point.x - origin.x;
  const dz = point.z - origin.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= range) return { x: point.x, z: point.z };
  return { x: origin.x + (dx / distance) * range, z: origin.z + (dz / distance) * range };
}

/** Where an Intent aims, held to `range`; with no aim, `range` ahead along the facing. */
export function aimPoint(origin, facing, intent, range) {
  if (intent?.hasAim) return clampToRange(origin, { x: intent.aimX, z: intent.aimZ }, range);
  return { x: origin.x + Math.sin(facing) * range, z: origin.z + Math.cos(facing) * range };
}
