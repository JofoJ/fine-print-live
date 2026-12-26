// The geometry of attacks: which targets a shape reaches, where one lands, and
// how far a moving one gets. Functions of plain points that change nothing. A
// facing of 0 looks toward +z.

const PATH_STEP = 0.1;
// The pieces a line is stepped back in, to find where a body fits.
const FIT_STEP = 0.05;
// To tell whether a body is stuck it is walked this many ways, this far, at two paces no faster than a contestant
// makes against furniture, as the length of a step can decide in a narrow place. Where it then fits it must be able
// to get CLEAR metres off, in steps of ROAM_STEP. A spot for one that is stuck is looked for within LOOK of it.
const WAYS = 16;
const WALKED = 2;
const STOOD = 12; // steps that it stands first, as after a skill
const PACES = [0.04, 0.055];
const CLEAR = 1.6;
const ROAM_STEP = 0.05;
const LOOK = 3;
const LOOK_STEP = 0.1;
// A body pushed back to a wall can overlap it by a rounding error, and is free to leave.
const SKIN = 1e-6;
// A point stopped by a wall stays this far short of it, so that it can see along the wall.
const WALL_GAP = 0.01;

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

/**
 * The strips a line shape covers, as { x, z, facing, length, width }, each from its near
 * end: one for each of its `angles` from the facing, out of the origin, or through the aim. With
 * `rows` there is one beside another, each so many metres to the side of the origin.
 */
export function linesOf({ length, width, angles = [0], through = false, rows = null }, origin, facing, aim) {
  return angles.flatMap((angle) => {
    const along = facing + angle;
    const start = through ? pointAhead(aim, along, -length / 2) : { x: origin.x, z: origin.z };
    if (!rows) return { ...start, facing: along, length, width };
    return rows.map((aside) => ({ ...pointAhead(start, along + Math.PI / 2, aside), facing: along, length, width }));
  });
}

/** Whether a point is on a piece of the floor, { x, z, width, depth } from its corner. */
export function inRect({ x, z, width, depth }, point) {
  return point.x >= x && point.x < x + width && point.z >= z && point.z < z + depth;
}

/** The same piece as a strip, a hand's breadth inside its edges, where the walls of a room are. */
export function stripOf({ x, z, width, depth }) {
  return { x: x + width / 2, z: z + 0.25, facing: 0, length: depth - 0.5, width: width - 0.5 };
}

/** Whether a target's centre is beside the strip, and any of it is within the width. */
export function inLine({ x, z, facing, length, width }, target) {
  const dx = target.x - x;
  const dz = target.z - z;
  const ahead = dx * Math.sin(facing) + dz * Math.cos(facing);
  const aside = Math.abs(dx * Math.cos(facing) - dz * Math.sin(facing));
  return ahead >= 0 && ahead <= length && aside <= width / 2 + target.radius;
}

/** Where each of a circle's `marks` lands: the first on the aim, the rest spaced evenly round it. */
export function marksOf({ marks = 1, spread = 0 }, aim, facing) {
  const round = Array.from({ length: marks - 1 }, (_, i) => (
    pointAhead(aim, facing + Math.PI / 2 + (i * Math.PI * 2) / (marks - 1), spread)));
  return [{ x: aim.x, z: aim.z }, ...round];
}

/** The point itself, or the furthest point toward it that is within `range`. */
export function clampToRange(origin, point, range) {
  const dx = point.x - origin.x;
  const dz = point.z - origin.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= range) return { x: point.x, z: point.z };
  return { x: origin.x + (dx / distance) * range, z: origin.z + (dz / distance) * range };
}

/** The point `range` ahead of `origin` along `facing`. */
export function pointAhead(origin, facing, range) {
  return { x: origin.x + Math.sin(facing) * range, z: origin.z + Math.cos(facing) * range };
}

/** What a body counts as, where a collider's `stops` tells movers apart, when it walks or is pushed. */
export function moverOf({ side }) {
  return side === 'contestant' ? 'contestant' : 'monster';
}

/** What it counts as when a skill moves it: a leap, a blink or a dash goes no further than the skill does. */
export const CARRIED = 'effect';

/** Unit vector from one point to another; along the facing when they are the same. */
export function directionTo(from, to, facing) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= 1e-6) return { x: Math.sin(facing), z: Math.cos(facing) };
  return { x: dx / distance, z: dz / distance };
}

/** Carry a body along by so much, as a walkway or a pull does: it slides along what is solid. */
export function carry(body, dx, dz, collision) {
  const { x, z } = collision.moveCircle(body, { x: body.x + dx, z: body.z + dz }, body.radius, { as: moverOf(body) });
  body.x = x;
  body.z = z;
}

/**
 * Move a circle along a unit vector for up to `length`, in short pieces. It ends
 * early at the last free spot before a wall, or where `touches(point)` first
 * returns something. What it overlaps as it starts, as a body does that leans on
 * the Curtain, stops it only on the way further in. `as` says what is moving, for
 * colliders with `stops`. Returns the end point, the distance covered, what it
 * touched and whether a wall stopped it.
 */
export function travel(from, direction, length, { radius, collision, as = 'effect', touches = () => null }) {
  let distance = 0;
  let point = { x: from.x, z: from.z };
  for (;;) {
    const touched = touches(point) ?? null;
    if (touched || distance >= length) return { ...point, distance, touched, blocked: false };
    const next = Math.min(length, distance + PATH_STEP);
    const ahead = { x: from.x + direction.x * next, z: from.z + direction.z * next };
    if (!collision.isFree(ahead.x, ahead.z, radius - SKIN, { as, from })) {
      return { ...point, distance, touched, blocked: true };
    }
    point = ahead;
    distance = next;
  }
}

/**
 * The point itself, or the last spot toward it, on the line from `origin`, that a
 * body that a skill moves fits. `origin` always counts as fitting.
 */
export function lastFit(collision, origin, point, radius) {
  const dx = point.x - origin.x;
  const dz = point.z - origin.z;
  const distance = Math.hypot(dx, dz);
  for (let left = distance; left > 0; left -= FIT_STEP) {
    const share = left / distance;
    const spot = { x: origin.x + dx * share, z: origin.z + dz * share };
    if (collision.isFree(spot.x, spot.z, radius - SKIN, { as: CARRIED })) return spot;
  }
  return { x: origin.x, z: origin.z };
}

/** One of the ways round about, as a unit vector. */
const turnOf = (way) => [Math.sin((way * 2 * Math.PI) / WAYS), Math.cos((way * 2 * Math.PI) / WAYS)];

/** Whether a body of this size fits at a point, with floor under it. */
const fits = (collision, { x, z }, radius, as) => collision.isFree(x, z, radius - SKIN, { as }) && collision.hasFloor(x, z);

/** Whether a body fits at a point and can get well away from it: closed in by furniture, it cannot. */
function roams(collision, spot, radius, as) {
  const seen = new Set();
  const open = [[0, 0]];
  while (open.length) {
    const [i, j] = open.pop();
    const at = { x: spot.x + i * ROAM_STEP, z: spot.z + j * ROAM_STEP };
    if (seen.has(`${i},${j}`) || !fits(collision, at, radius, as)) continue;
    if (Math.hypot(i, j) * ROAM_STEP >= CLEAR) return true;
    seen.add(`${i},${j}`);
    open.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return false;
}

/** Whether a body can walk away from a spot. In something, it is most often pushed clear while it stands. */
function canWalkOff(collision, spot, radius, as) {
  if (!collision.hasFloor(spot.x, spot.z)) return false; // Out over the river nobody is let walk.
  let stood = spot;
  for (let i = 0; i < STOOD; i += 1) stood = collision.stepCircle(stood, stood, radius, { as });
  // Pushed out through a wall is not out.
  const isOff = (at) => canReach(collision, spot, at) && roams(collision, at, radius, as);
  if (isOff(stood)) return true;
  for (const pace of PACES) {
    for (let way = 0; way < WAYS; way += 1) {
      const [dx, dz] = turnOf(way);
      let at = stood;
      let fitted = false;
      for (let gone = 0; gone < WALKED; gone += pace) {
        at = collision.stepCircle(at, { x: at.x + dx * pace, z: at.z + dz * pace }, radius, { as }); // As a contestant's own step is.
        const fitting = fits(collision, at, radius, as);
        if (fitting && !fitted && isOff(at)) return true;
        fitted = fitting;
      }
    }
  }
  return false;
}

/**
 * Where a body that a skill has moved to `spot` is set down: there, unless it is stuck
 * there, as it is between a sofa and the wall behind it, or there is no floor. Then it is the nearest spot
 * that it can walk off from, with nothing solid between, or else `origin`, which it came from.
 */
export function setDown(world, origin, spot, radius, as) {
  const collision = world.around(spot.x, spot.z, CLEAR + WALKED + LOOK);
  if (canWalkOff(collision, spot, radius, as)) return { x: spot.x, z: spot.z };
  for (let away = LOOK_STEP; away <= LOOK; away += LOOK_STEP) {
    for (let way = 0; way < WAYS; way += 1) {
      const [dx, dz] = turnOf(way);
      const near = { x: spot.x + dx * away, z: spot.z + dz * away };
      if (canReach(collision, spot, near) && roams(collision, near, radius, as)) return near;
    }
  }
  return { x: origin.x, z: origin.z };
}

/**
 * How far along the line from one point to another an effect gets before something
 * solid stops it, as a fraction, or null when nothing does. This is the one place
 * that says what stops an effect: every collider, unless its `stops` leaves effects
 * out, and the edge of the floor. Combatants are not colliders, so they never do.
 */
function stoppedAt(collision, from, to, leaving = false) {
  return collision?.firstHit(from, to, { as: 'effect', leaving }) ?? null;
}

/** Whether an effect at a point reaches a combatant: is the straight line to its centre clear? */
export function canReach(collision, from, target) {
  return stoppedAt(collision, from, target) === null;
}

/**
 * The point itself, or the last spot toward it that an effect from `origin` can get
 * to. With `leaving`, what `origin` is inside of does not stop a line on its way out.
 */
export function lastInSight(collision, origin, point, { leaving = false } = {}) {
  const stop = stoppedAt(collision, origin, point, leaving);
  if (stop === null) return { x: point.x, z: point.z };
  const dx = point.x - origin.x;
  const dz = point.z - origin.z;
  const distance = Math.hypot(dx, dz);
  if (distance === 0) return { x: origin.x, z: origin.z };
  const share = Math.max(0, stop - WALL_GAP / distance);
  return { x: origin.x + dx * share, z: origin.z + dz * share };
}
