// What a boss sets moving that hurts to touch: carts round a ring, a line of dancers, a
// spotlight that hunts. A hazard is one field of several `bodies`, and its `path` says how
// they move. It ends with its time or with whoever set it going. `shelves` are walls that
// cross a room, one after another, each with a gap to stand in. `lanes` cross it too, with ground between any
// two of a row, and the next row comes where that was. A `well` stays where it is
// and draws everybody it may hurt toward it, at `pull` metres a second.
//
// A contestant it touches is hit, and not again for a second. One with a `dwell` hits only
// who has been in it for that long.

import { foesOf } from './attacks.js';
import { canReach, carry, inCircle, pointAhead, travel } from './shapes.js';

const AGAIN_SECONDS = 1;
/** Seconds after it appears before it can hurt anybody: it is seen first. */
const WARM_SECONDS = 0.7;
const CRUMB = 0.1; // The metres between two points of the path a line follows.
const RAYS = 12;

const facingTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

/** How wide a ring round a point may be, up to `wish`, for bodies of this radius to clear the walls all the way round. */
export function fittingOrbit(collision, centre, wish, radius) {
  let least = wish;
  for (let i = 0; i < RAYS; i += 1) {
    const angle = (i / RAYS) * Math.PI * 2;
    const { distance } = travel(centre, { x: Math.sin(angle), z: Math.cos(angle) }, wish + radius, { radius: 0.2, collision });
    least = Math.min(least, distance - radius);
  }
  return Math.max(wish * 0.55, least);
}

/** How far one wall of shelves is behind another, and how far apart the shelves of one are. */
const WALLS_APART = 7;
const SHELF_STEP = 1.1;

/**
 * How walls of shelves cross a room: the long way of it, from the end its foe is further from.
 * Each gap is a short run to one side of where the foe stands, or of the gap before.
 */
export function crossingOf({ minX, maxX, minZ, maxZ }, foe, { gap, count, more = 0 }, rng) {
  const alongX = maxX - minX >= maxZ - minZ;
  const [start, end, least, most] = alongX ? [minX, maxX, minZ, maxZ] : [minZ, maxZ, minX, maxX];
  const [at, across] = alongX ? [foe.x, foe.z] : [foe.z, foe.x];
  const dir = at - start >= end - at ? 1 : -1;
  const gaps = [];
  let from = across;
  for (let i = 0; i < count + more; i += 1) {
    const by = rng.float(2.4, 4.2);
    const side = from - least > most - from ? -1 : 1;
    from = Math.min(most - gap, Math.max(least + gap, from + side * by));
    gaps.push(from);
  }
  return { alongX, dir, from: dir > 0 ? start : end, span: end - start, least, most, gaps };
}

/** The lanes of a room that rows go along: the long way of it, from the end a foe is further from, the first row at them and the next between. */
export function lanesOf({ minX, maxX, minZ, maxZ }, foe, { step, count, more = 0 }) {
  const alongX = maxX - minX >= maxZ - minZ;
  const [start, end, least, most] = alongX ? [minX, maxX, minZ, maxZ] : [minZ, maxZ, minX, maxX];
  const [at, across] = alongX ? [foe.x, foe.z] : [foe.z, foe.x];
  const dir = at - start >= end - at ? 1 : -1;
  // How far across the room each of a row is.
  const spots = Array.from({ length: count + more }, (_, row) => {
    const first = across + (row % 2) * (step / 2);
    const from = first - Math.floor((first - least) / step) * step;
    return Array.from({ length: Math.floor((most - from) / step) + 1 }, (_each, i) => from + i * step);
  });
  return { alongX, dir, from: dir > 0 ? start : end, span: end - start, least, most, spots };
}

/** The shelves of one wall, as how far across the room each is: from the gap outward, both ways. */
function shelvesOf({ least, most, gaps }, wall, gap) {
  const spots = [];
  for (let at = gaps[wall] - gap; at > least - SHELF_STEP / 2; at -= SHELF_STEP) spots.push(at);
  for (let at = gaps[wall] + gap; at < most + SHELF_STEP / 2; at += SHELF_STEP) spots.push(at);
  return spots;
}

/** Put every shelf where its wall has got to. One that is not in the room yet, or any more, is `out`. */
function placeShelves({ bodies, crossing: { alongX, dir, from, span }, gone }) {
  for (const body of bodies) {
    const along = gone - body.wall * WALLS_APART;
    const at = from + dir * along;
    Object.assign(body, alongX ? { x: at, z: body.across } : { x: body.across, z: at }, { out: along < 0 || along > span });
  }
}

/** What a hazard's path adds to its field, from where it starts. `count` is its shape's, or more in a boss's second half. */
export function layOut({ path, count, orbit, spin, gap, speed }, { x, z, facing, fit, count: asked = count }) {
  if (path === 'orbit') {
    const angles = Array.from({ length: asked }, (_, i) => facing + (i * Math.PI * 2) / asked);
    const bodies = angles.map((angle) => ({ ...pointAhead({ x, z }, angle, fit), facing: angle + Math.sign(spin) * Math.PI / 2 }));
    return { cx: x, cz: z, orbit: fit ?? orbit, angle: facing, bodies };
  }
  if (path === 'shelves' || path === 'lanes') {
    const facing = fit.alongX ? (fit.dir * Math.PI) / 2 : fit.dir > 0 ? 0 : Math.PI;
    const bodies = Array.from({ length: asked }, (_, wall) => (path === 'lanes' ? fit.spots[wall] : shelvesOf(fit, wall, gap)).map((across) => ({ x, z, facing, wall, across, out: true }))).flat();
    const laid = { crossing: structuredClone(fit), gone: 0, bodies, life: (fit.span + (asked - 1) * WALLS_APART) / speed };
    placeShelves(laid);
    return laid;
  }
  if (path === 'well') return { bodies: [{ x, z, facing }] };
  if (path === 'train') return { crumbs: [{ x, z }], bodies: Array.from({ length: asked }, () => ({ x, z, facing })) };
  return { bodies: Array.from({ length: asked }, (_, i) => ({ ...pointAhead({ x, z }, facing + i * Math.PI, i * 3), facing })) };
}

/** Round and round. */
function moveOrbit(hazard, dt) {
  hazard.angle += (hazard.spin * hazard.speed / hazard.orbit) * dt;
  hazard.bodies.forEach((body, i) => {
    const angle = hazard.angle + (i * Math.PI * 2) / hazard.bodies.length;
    Object.assign(body, pointAhead({ x: hazard.cx, z: hazard.cz }, angle, hazard.orbit), {
      facing: angle + Math.sign(hazard.spin) * Math.PI / 2,
    });
  });
}

/** The first goes after the nearest foe, turning only so fast, and the rest go where it went. */
function moveTrain(hazard, foes, collision, dt) {
  const [lead] = hazard.bodies;
  const foe = foes.reduce((best, other) => (
    best && Math.hypot(best.x - lead.x, best.z - lead.z) <= Math.hypot(other.x - lead.x, other.z - lead.z) ? best : other), null);
  const wish = foe ? facingTo(lead, foe) : lead.facing;
  const off = Math.atan2(Math.sin(wish - lead.facing), Math.cos(wish - lead.facing));
  const most = hazard.turn * dt;
  lead.facing += Math.max(-most, Math.min(most, off));
  const ahead = (facing) => travel(lead, { x: Math.sin(facing), z: Math.cos(facing) }, hazard.speed * dt, {
    radius: hazard.radius * 0.7, collision,
  });
  let step = ahead(lead.facing);
  // At a wall it turns along it, to the side its foe is on.
  for (let i = 0; i < 8 && step.blocked; i += 1) {
    lead.facing += (off >= 0 ? 1 : -1) * 0.4;
    step = ahead(lead.facing);
  }
  Object.assign(lead, { x: step.x, z: step.z });
  const last = hazard.crumbs[0];
  if (Math.hypot(lead.x - last.x, lead.z - last.z) >= CRUMB) hazard.crumbs.unshift({ x: lead.x, z: lead.z });
  const apart = Math.round(hazard.spacing / CRUMB);
  hazard.crumbs.length = Math.min(hazard.crumbs.length, apart * hazard.bodies.length + 1);
  hazard.bodies.slice(1).forEach((body, i) => {
    const spot = hazard.crumbs[Math.min(hazard.crumbs.length - 1, (i + 1) * apart)];
    if (Math.hypot(spot.x - body.x, spot.z - body.z) > 1e-3) body.facing = facingTo(body, spot);
    Object.assign(body, spot);
  });
}

function moveShelves(hazard, dt) {
  hazard.gone += hazard.speed * dt;
  placeShelves(hazard);
}

/**
 * The gap a body has to be in as the next wall of shelves comes by, or null once they have all
 * passed it: { x, z, near } with `near` how many metres off that wall is.
 */
export function gapAhead({ crossing: { alongX, dir, from, gaps }, gone, bodies }, body) {
  const place = dir * ((alongX ? body.x : body.z) - from);
  for (let wall = 0; wall < gaps.length; wall += 1) {
    if (!bodies.some((shelf) => shelf.wall === wall)) continue;
    const near = place - (gone - wall * WALLS_APART);
    if (near < -1.4) continue;
    return alongX ? { x: body.x, z: gaps[wall], near } : { x: gaps[wall], z: body.z, near };
  }
  return null;
}

/** Each goes straight for a foe of its own, or the same one if there are not enough. */
function moveHunt(hazard, foes, dt) {
  if (foes.length === 0) return;
  hazard.bodies.forEach((body, i) => {
    const foe = foes[i % foes.length];
    // The second of two on one foe goes for where it is about to be.
    const lead = i >= foes.length ? 0.7 : 0;
    const mark = { x: foe.x + (foe.vx ?? 0) * lead, z: foe.z + (foe.vz ?? 0) * lead };
    const gap = Math.hypot(mark.x - body.x, mark.z - body.z);
    const share = gap > 0 ? Math.min(1, (hazard.speed * dt) / gap) : 0;
    body.x += (mark.x - body.x) * share;
    body.z += (mark.z - body.z) * share;
  });
}

/** Draw everybody in sight toward the middle. It is slower than anybody walks: only who stands still arrives. */
function pullIn({ bodies: [body], pull }, foes, collision, dt) {
  for (const foe of foes) {
    const gap = Math.hypot(foe.x - body.x, foe.z - body.z);
    if (gap < 0.1 || !canReach(collision, body, foe)) continue;
    const by = Math.min(gap, pull * dt) / gap;
    carry(foe, (body.x - foe.x) * by, (body.z - foe.z) * by, collision);
  }
}

/** Whoever is hit this step, as { target, body }. */
function touched(hazard, foes, collision, dt) {
  const met = [];
  for (const foe of foes) {
    const body = hazard.bodies.find((each) => !each.out && inCircle(each, hazard.radius, foe)
      && (['hunt', 'shelves', 'lanes'].includes(hazard.path) || canReach(collision, each, foe)));
    hazard.struck[foe.id] = Math.max(0, (hazard.struck[foe.id] ?? 0) - dt);
    if (hazard.dwell > 0) {
      hazard.dwelt[foe.id] = Math.max(0, (hazard.dwelt[foe.id] ?? 0) + (body ? dt : -dt * 2));
      if (hazard.dwelt[foe.id] < hazard.dwell) continue;
      hazard.dwelt[foe.id] = 0;
    }
    if (!body || hazard.struck[foe.id] > 0) continue;
    hazard.struck[foe.id] = AGAIN_SECONDS;
    met.push({ target: foe, body });
  }
  return met;
}

/** One step of a hazard. Returns whom it hits, and from which of its bodies. */
export function stepHazard(hazard, { combat, collision }, dt) {
  hazard.time += dt;
  const foes = foesOf(combat, hazard.side);
  if (hazard.path === 'orbit') moveOrbit(hazard, dt);
  else if (hazard.path === 'train') moveTrain(hazard, foes, collision, dt);
  else if (hazard.path === 'shelves' || hazard.path === 'lanes') moveShelves(hazard, dt);
  else if (hazard.path === 'well') {
    if (hazard.time >= WARM_SECONDS) pullIn(hazard, foes, collision, dt);
  }
  else moveHunt(hazard, foes, dt);
  return hazard.time < WARM_SECONDS ? [] : touched(hazard, foes, collision, dt);
}

/** Whether a hazard is over: its time is up, or who set it going is dead or gone, if only with the tide. */
export function hazardIsOver(hazard, combat) {
  const source = combat.byId(hazard.sourceId);
  return hazard.time >= hazard.life || !source?.alive || Boolean(source.ebbed);
}
