// Attacks as data. A record says what an attack costs, how long it takes, the
// shape it covers and the effects it has; `resolveAttack` turns one into hits,
// whoever the source is, and effects.js does to each what the record says.
// `ctx` is the sim's { game, combat, events, collision, fields }.

import { contestantOf } from './contestants.js';
import { applyEffects, castLanded, hitCount } from './effects.js';
import {
  canReach, clampToRange, directionTo, inArc, inCircle, lastInSight, pointAhead, travel,
} from './shapes.js';

// A foe counts as ahead of a cast when it is within this angle of the facing.
const AHEAD_HALF = Math.PI / 3;

/** What a shape covers: the point its hits come from, and the test for being in it, walls aside. */
function areaOf(shape, { source, origin, facing, point }) {
  switch (shape.kind) {
    case 'arc':
    case 'cone':
      return { from: origin, reaches: (target) => inArc(origin, facing, shape.range, shape.arcHalf, target) };
    case 'circle':
      return { from: point, reaches: (target) => inCircle(point, shape.radius, target) };
    case 'self':
      return { from: origin, reaches: (target) => target === source };
    default:
      throw new TypeError(`No such shape: ${shape.kind}`);
  }
}

/** Whether a record's `hits` lets a source, given as { id, side }, hit a target. */
export function mayHit(hits, source, target) {
  if (hits === 'all') return true;
  if (hits === 'self') return target.id === source?.id;
  if (hits === 'allies') return target.side === source?.side;
  if (hits === 'downed') return target.side === source?.side && !target.alive;
  return target.side !== source?.side;
}

/** The combatants a record's `hits` could mean, wherever they are: the living, or the downed. */
export function targetsFor(combat, hits, source) {
  const pool = hits === 'downed' ? combat.downed(source?.side) : combat.combatants();
  return pool.filter((target) => mayHit(hits, source, target));
}

/** The targets of a record that an area covers and sight reaches. */
function targetsIn(ctx, { source, record, area: { from, reaches } }) {
  return targetsFor(ctx.combat, record.hits, source)
    .filter((target) => reaches(target) && canReach(ctx.collision, from, target));
}

/** Whether a record for the downed, cast now along `facing`, would reach any. It has to cover an area. */
export function reachesDowned(ctx, { source, record, origin, facing }) {
  const point = lastInSight(ctx.collision, origin, castPoint(ctx, { source, record, origin, facing }));
  const area = areaOf(record.shape, { source, origin, facing, point });
  return targetsIn(ctx, { source, record, area }).length > 0;
}

/** Every living combatant that is not on this side. */
export function foesOf(combat, side) {
  return combat.combatants().filter((target) => target.side !== side);
}

/** The target nearest a point, by their centres, or null. */
function nearestTo(point, targets) {
  const gap = ({ x, z }) => Math.hypot(x - point.x, z - point.z);
  return targets.reduce((best, target) => (best === null || gap(target) < gap(best) ? target : best), null);
}

/**
 * Where a cast lands. For a chain, or a circle that has a range, it is on the
 * nearest foe ahead (for the downed, the nearest of them) that is in range and in
 * sight, held to the range. Otherwise it is as far ahead as the shape goes.
 */
export function castPoint(ctx, { source, record, origin, facing }) {
  const { kind, range, distance } = record.shape;
  const seeks = kind === 'chain' || (kind === 'circle' && range > 0);
  const sought = () => (record.hits === 'downed' ? ctx.combat.downed(source?.side) : foesOf(ctx.combat, source?.side));
  const ahead = seeks
    ? sought().filter((foe) => inArc(origin, facing, range, AHEAD_HALF, foe) && canReach(ctx.collision, origin, foe))
    : [];
  const foe = nearestTo(origin, ahead);
  return foe ? clampToRange(origin, foe, range) : pointAhead(origin, facing, range ?? distance ?? 0);
}

function resolveChain(ctx, { source, record, origin, aim }) {
  const { range, jumps, jumpRange } = record.shape;
  const points = [{ x: origin.x, z: origin.z }];
  const struck = new Set();
  const results = [];
  for (let jump = 0; jump <= jumps; jump += 1) {
    const from = points.at(-1);
    const reach = jump === 0 ? range : jumpRange;
    const inReach = foesOf(ctx.combat, source?.side)
      .filter((foe) => !struck.has(foe) && inCircle(from, reach, foe) && canReach(ctx.collision, from, foe));
    const target = nearestTo(jump === 0 ? aim : from, inReach);
    if (!target) break;
    struck.add(target);
    points.push({ x: target.x, z: target.z });
    results.push(applyEffects(ctx, { source, target, record, from }));
  }
  if (struck.size > 0) ctx.events?.emit('chain', { points });
  return results.filter((result) => result !== null);
}

/** Put a source on a free spot. A contestant's body has a method for it; a monster is plain data. */
function relocate(source, { x, z }) {
  if (source.moveTo) source.moveTo(x, z);
  else Object.assign(source, { x, z });
}

function resolveBlink(ctx, { source, record, origin, facing, aim }) {
  const length = Math.min(record.shape.distance, Math.hypot(aim.x - origin.x, aim.z - origin.z));
  const { x, z } = travel(origin, directionTo(origin, aim, facing), length, {
    radius: source.radius, collision: ctx.collision,
  });
  relocate(source, { x, z });
  ctx.events?.emit('blink', { id: source.id, fromX: origin.x, fromZ: origin.z, x, z });
  const result = applyEffects(ctx, { source, target: source, record, from: { x, z } });
  return result ? [result] : [];
}

/** Set the cast that a dash belongs to moving; the casting system calls `advanceDash` each step. */
function startDash({ game }, { source, record, facing, castId }) {
  const cast = contestantOf(game, source)?.cast;
  if (!cast) throw new TypeError('Only a cast can dash');
  cast.dash = { dirX: Math.sin(facing), dirZ: Math.cos(facing), left: record.shape.distance, castId };
  return [];
}

/**
 * Move a dashing source on by `dt`, and hit the first foe in its way. A foe is in
 * the way when it is ahead, within half the width and not behind a wall. Returns
 * whether it is over.
 */
export function advanceDash(ctx, { source, record, dash, dt }) {
  const { speed, width } = record.shape;
  const direction = { x: dash.dirX, z: dash.dirZ };
  const foes = foesOf(ctx.combat, source.side);
  const path = travel(source, direction, Math.min(dash.left, speed * dt), {
    radius: source.radius,
    collision: ctx.collision,
    touches: (point) => nearestTo(point, foes.filter((foe) => inCircle(point, width / 2, foe)
      && (foe.x - point.x) * direction.x + (foe.z - point.z) * direction.z >= 0
      && canReach(ctx.collision, point, foe))),
  });
  dash.left -= path.distance;
  relocate(source, path);
  const results = path.touched
    ? [applyEffects(ctx, { source, target: path.touched, record, from: { x: path.x, z: path.z } })]
    : [];
  const over = path.touched !== null || path.blocked || dash.left <= 1e-6;
  if (over) castLanded(ctx, dash, { source, record, hits: hitCount(results) });
  return over;
}

/**
 * Resolve a record once, from `origin` along `facing`; a shape with a range lands
 * at `aim`, which is final, or that far ahead without one. A circle with a range
 * of 0 is centred on `origin`, whatever the aim; any other is pulled back to the
 * last point in sight of `origin`. Returns the result for each combatant it landed
 * on: none yet for a zone, a projectile or a dash, which land later. An arc is a
 * swing, and says whether it hit anything. `castId` numbers a skill's cast.
 */
export function resolveAttack(ctx, {
  source, record, origin, facing, aim = null, comboStep = null, castId = null,
}) {
  const { shape } = record;
  const onSource = shape.kind === 'circle' && shape.range === 0;
  let point = onSource ? { x: origin.x, z: origin.z }
    : aim ?? pointAhead(origin, facing, shape.range ?? shape.distance ?? 0);
  if (shape.kind === 'circle') point = lastInSight(ctx.collision, origin, point);
  switch (shape.kind) {
    case 'circle':
      if (!shape.delay && !shape.duration) break;
      ctx.fields.spawnZone({ source, record, x: point.x, z: point.z, castId });
      return [];
    case 'projectile': {
      const { x: dirX, z: dirZ } = directionTo(origin, point, facing);
      ctx.fields.spawnProjectile({ source, record, x: origin.x, z: origin.z, dirX, dirZ, castId });
      return [];
    }
    case 'dash':
      return startDash(ctx, { source, record, facing, castId });
    default: // The rest land now.
  }

  const landed = (results) => {
    castLanded(ctx, { castId }, { source, record, hits: hitCount(results) });
    return results;
  };
  if (shape.kind === 'chain') return landed(resolveChain(ctx, { source, record, origin, aim: point }));
  if (shape.kind === 'blink') return landed(resolveBlink(ctx, { source, record, origin, facing, aim: point }));

  const area = areaOf(shape, { source, origin, facing, point });
  const results = targetsIn(ctx, { source, record, area })
    .map((target) => applyEffects(ctx, { source, target, record, from: area.from, comboStep }))
    .filter((result) => result !== null);

  if (shape.kind === 'arc') {
    const swing = {
      sourceId: source?.id ?? null,
      side: source?.side ?? null,
      x: origin.x,
      z: origin.z,
      facing,
      comboStep,
      heavy: record.heavy,
    };
    if (results.length > 0) {
      const hits = hitCount(results);
      ctx.events?.emit('swingHit', { hits, blocked: results.length - hits, ...swing });
    } else {
      ctx.events?.emit('swingMiss', swing);
    }
  }
  return landed(results);
}
