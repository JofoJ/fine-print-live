// Attacks as data. A record says what an attack costs, how long it takes, the
// shape it covers and the effects it has; `resolveAttack` turns one into hits,
// whoever the source is, and effects.js does to each what the record says.
// `ctx` is the sim's { game, combat, events, collision, fields }.

import { contestantOf } from './contestants.js';
import { applyEffects, castLanded, landedOn } from './effects.js';
import { piecesFor, sweepUp } from './helpings.js';
import { modsOf } from './power.js';
import {
  CARRIED, canReach, clampToRange, directionTo, inArc, inCircle, inLine, lastFit, lastInSight, linesOf, marksOf, moverOf,
  pointAhead, setDown, travel,
} from './shapes.js';

// A foe counts as ahead of a cast when it is within this angle of the facing.
export const AHEAD_HALF = Math.PI / 3;
// In a season nobody aims by hand, so a narrow attack bends up to this far to the nearest foe ahead.
const BEND = Math.PI / 9;
const NARROW = Object.freeze(['projectile', 'beam', 'dash', 'line']);
// Who steps out of nothing beside a foe stands this far from touching it.
const BESIDE_GAP = 0.15;
// Nothing can hit a contestant for this long after it steps from one place to another.
const SLIP_SECONDS = 1;

/** What a shape covers: the point its hits come from, and the test for being in it, walls aside. */
function areaOf(shape, { source, origin, facing, point }) {
  switch (shape.kind) {
    case 'arc': {
      const range = shape.range * modsOf(source).reach;
      return { from: origin, reaches: (target) => inArc(origin, facing, range, shape.arcHalf, target) };
    }
    case 'cone':
      return { from: origin, reaches: (target) => inArc(origin, facing, shape.range, shape.arcHalf, target) };
    case 'circle':
      return {
        from: point,
        reaches: (target) => inCircle(point, shape.radius, target)
          // One with an `inner` radius leaves whoever stands inside it alone.
          && !(shape.inner && Math.hypot(target.x - point.x, target.z - point.z) <= shape.inner),
      };
    case 'leap': // Round where it comes down.
      return { from: origin, reaches: (target) => inCircle(origin, shape.radius, target) };
    case 'line': {
      const lines = linesOf(shape, origin, facing, point);
      return { from: origin, reaches: (target) => lines.some((line) => inLine(line, target)) };
    }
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
  if (hits === 'others') return target.side === source?.side && target.id !== source?.id;
  if (hits === 'downed') return target.side === source?.side && !target.alive;
  return target.side !== source?.side;
}

/** The combatants a record's `hits` could mean, wherever they are: the living, or the downed. */
export function targetsFor(combat, hits, source) {
  const pool = hits === 'downed' ? combat.downed(source?.side) : combat.combatants();
  return [...pool.filter((target) => mayHit(hits, source, target)), ...piecesFor(combat, hits, source)];
}

/**
 * The targets of a record that an area covers and sight reaches. A source needs no
 * sight of itself: it may stand in the Curtain, which stops effects.
 */
function targetsIn(ctx, { source, record, area: { from, reaches } }) {
  return targetsFor(ctx.combat, record.hits, source)
    .filter((target) => reaches(target) && (target === source || canReach(ctx.collision, from, target)));
}

/** Whether a record for the downed, cast now along `facing`, would reach any. It has to cover an area. */
export function reachesDowned(ctx, { source, record, origin, facing }) {
  const point = lastInSight(ctx.collision, origin, castPoint(ctx, { source, record, origin, facing }));
  const area = areaOf(record.shape, { source, origin, facing, point });
  return targetsIn(ctx, { source, record, area }).length > 0;
}

/** Run a record's effects, or those given, on everyone an area reaches. */
function applyIn(ctx, { source, record, area, comboStep = null, effects }) {
  const targets = targetsIn(ctx, { source, record, area });
  const results = targets.map((target) => applyEffects(ctx, {
    source, target, record, from: area.from, comboStep, effects,
  }));
  return { targets, results };
}

/** Every living combatant that is not on this side, but for the monsters of a room not yet live. */
export function foesOf(combat, side) {
  return combat.combatants().filter((target) => target.side !== side && !target.held);
}

/** The target nearest a point, by their centres, or null. */
function nearestTo(point, targets) {
  const gap = ({ x, z }) => Math.hypot(x - point.x, z - point.z);
  return targets.reduce((best, target) => (best === null || gap(target) < gap(best) ? target : best), null);
}

/**
 * Where a cast lands. For a chain, a leap, a shadow or a circle that has a range, it is on
 * the nearest foe ahead (for the downed, the nearest of them) that is in range and in
 * sight, held to the range. Otherwise it is as far ahead as the shape goes.
 */
export function castPoint(ctx, { source, record, origin, facing }) {
  const { kind, range, distance } = record.shape;
  const seeks = kind === 'chain' || kind === 'leap' || kind === 'shadow' || (kind === 'circle' && range > 0);
  const sought = () => (record.hits === 'downed' ? ctx.combat.downed(source?.side) : foesOf(ctx.combat, source?.side));
  const ahead = seeks
    ? sought().filter((foe) => inArc(origin, facing, range, AHEAD_HALF, foe) && canReach(ctx.collision, origin, foe))
    : [];
  const foe = nearestTo(origin, ahead);
  return foe ? clampToRange(origin, foe, range) : pointAhead(origin, facing, range ?? distance ?? 0);
}

/** The way an attack begun along `facing` goes: in a season, a narrow one goes at the nearest foe it all but points at. */
export function bentFacing(ctx, { source, record, origin, facing }) {
  const { kind, range, distance, length } = record.shape;
  if (!ctx?.game?.season || record.hits !== 'foes' || !NARROW.includes(kind)) return facing;
  const foe = nearestTo(origin, foesOf(ctx.combat, source.side)
    .filter((each) => inArc(origin, facing, range ?? distance ?? length, BEND, each) && canReach(ctx.collision, origin, each)));
  return foe && Math.hypot(foe.x - origin.x, foe.z - origin.z) > 1e-6 ? Math.atan2(foe.x - origin.x, foe.z - origin.z) : facing;
}

function resolveChain(ctx, { source, record, origin, aim, effects }) {
  const { range, jumps, jumpRange } = record.shape;
  const points = [{ x: origin.x, z: origin.z }];
  const struck = new Set(); // in the order of the chain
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
    results.push(applyEffects(ctx, { source, target, record, from, effects }));
  }
  if (struck.size > 0) ctx.events?.emit('chain', { points, skillId: record.skillId ?? record.id });
  return { targets: [...struck], results };
}

/**
 * A line along the facing, as far as a projectile of its width would get. The
 * nearest foe on it is hit, or with `pierce` all of them: a foe is on it when it
 * is ahead, within half the width of the line and in sight. `beam` is told its
 * two ends, hit or miss: it ends at the foe it stops at.
 */
function resolveBeam(ctx, { source, record, origin, facing, effects }) {
  const { range, width, pierce = false } = record.shape;
  const direction = { x: Math.sin(facing), z: Math.cos(facing) };
  const { distance: reach } = travel(origin, direction, range, { radius: width / 2, collision: ctx.collision });
  const along = ({ x, z }) => (x - origin.x) * direction.x + (z - origin.z) * direction.z;
  const onIt = foesOf(ctx.combat, source?.side)
    .filter((foe) => along(foe) >= 0
      && inCircle(pointAhead(origin, facing, Math.min(along(foe), reach)), width / 2, foe)
      && canReach(ctx.collision, origin, foe))
    .sort((a, b) => along(a) - along(b));
  const targets = pierce ? onIt : onIt.slice(0, 1);
  const end = pointAhead(origin, facing, !pierce && targets.length ? Math.min(along(targets[0]), reach) : reach);
  ctx.events?.emit('beam', { points: [{ x: origin.x, z: origin.z }, end], skillId: record.skillId ?? record.id });
  const results = targets.map((target) => applyEffects(ctx, { source, target, record, from: origin, effects }));
  sweepUp(ctx, { source, record, from: origin, to: end, reach: width / 2 });
  return { targets, results };
}

/** Put a source on a free spot. A contestant's body has a method for it; a monster is plain data. */
function relocate(source, { x, z }) {
  if (source.moveTo) source.moveTo(x, z);
  else Object.assign(source, { x, z });
}

function resolveBlink(ctx, { source, record, origin, facing, aim, effects }) {
  const length = Math.min(record.shape.distance, Math.hypot(aim.x - origin.x, aim.z - origin.z));
  const end = travel(origin, directionTo(origin, aim, facing), length, {
    radius: source.radius, collision: ctx.collision, as: CARRIED,
  });
  const { x, z } = setDown(ctx.collision, origin, end, source.radius, moverOf(source));
  relocate(source, { x, z });
  source.slipAway?.(SLIP_SECONDS);
  ctx.events?.emit('blink', { id: source.id, fromX: origin.x, fromZ: origin.z, x, z });
  const result = applyEffects(ctx, { source, target: source, record, from: { x, z }, effects });
  return { targets: [source], results: [result] };
}

/**
 * Step out of nothing behind a foe within range, facing its back, and do to it what the
 * record says. The strikes of one cast go from foe to foe, each to the nearest it has not
 * been to, and round again when it has been to all; with `same` they stay with the first,
 * a quarter of the way round it each time. With no foe in range it steps `miss` metres ahead.
 */
function resolveShadow(ctx, { source, record, origin, facing, aim, effects, state }) {
  const { range, miss = 0, same = false } = record.shape;
  const visited = state.visited ?? [];
  const inReach = foesOf(ctx.combat, source.side)
    .filter((foe) => inCircle(origin, range, foe) && canReach(ctx.collision, origin, foe));
  const fresh = inReach.filter(({ id }) => !visited.includes(id));
  const foe = (same && inReach.find(({ id }) => id === visited[0]))
    || nearestTo(visited.length ? origin : aim, fresh.length ? fresh : inReach);
  const turns = same ? visited.length : 0;
  state.visited = fresh.includes(foe) || same ? [...visited, foe?.id] : foe ? [foe.id] : [];
  let to;
  let turned = facing;
  if (foe) {
    const back = (Number.isFinite(foe.facing) ? foe.facing + Math.PI : Math.atan2(foe.x - origin.x, foe.z - origin.z))
      + (turns * Math.PI) / 2;
    const beside = pointAhead(foe, back, foe.radius + source.radius + BESIDE_GAP);
    to = lastFit(ctx.collision, foe, beside, source.radius);
    if (to.x === foe.x && to.z === foe.z) to = origin;
    const toward = directionTo(to, foe, facing);
    turned = Math.atan2(toward.x, toward.z);
  } else {
    to = travel(origin, directionTo(origin, aim, facing), miss, { radius: source.radius, collision: ctx.collision, as: CARRIED });
  }
  to = setDown(ctx.collision, origin, to, source.radius, moverOf(source));
  relocate(source, to);
  source.slipAway?.(SLIP_SECONDS);
  source.facing = turned;
  const cast = contestantOf(ctx.game, source)?.cast;
  if (cast) cast.facing = turned;
  ctx.events?.emit('blink', { id: source.id, fromX: origin.x, fromZ: origin.z, x: to.x, z: to.z, skillId: record.id });
  if (!foe) return { targets: [], results: [] };
  ctx.events?.emit('shadowStrike', { id: source.id, skillId: record.id, targetId: foe.id, x: foe.x, z: foe.z, facing: turned });
  return { targets: [foe], results: [applyEffects(ctx, { source, target: foe, record, from: { x: to.x, z: to.z }, effects })] };
}

/**
 * Set the cast that a leap belongs to off; the casting system moves it and calls
 * `landLeap`. It ends at the aim, or short of it: at the last point in sight, and from
 * there the last spot that the body fits. Out of a Curtain it can go, but not into one.
 */
function startLeap(ctx, { source, origin, aim }) {
  const cast = contestantOf(ctx.game, source)?.cast;
  if (!cast) throw new TypeError('Only a cast can leap');
  const fit = lastFit(ctx.collision, origin, lastInSight(ctx.collision, origin, aim, { leaving: true }), source.radius);
  const end = setDown(ctx.collision, origin, fit, source.radius, moverOf(source));
  cast.leap = { fromX: origin.x, fromZ: origin.z, x: end.x, z: end.z, share: 0 };
  return [];
}

/** A leap has come down where its source now stands. */
export function landLeap(ctx, { source, record, state }) {
  const origin = { x: source.x, z: source.z };
  const { targets, results } = applyIn(ctx, { source, record, area: areaOf(record.shape, { source, origin }) });
  castLanded(ctx, state, { source, record, struck: landedOn(targets, results) });
}

/** Set the cast that a dash belongs to moving; the casting system calls `advanceDash` each step. */
function startDash({ game }, { source, record, facing, castId }) {
  const cast = contestantOf(game, source)?.cast;
  if (!cast) throw new TypeError('Only a cast can dash');
  cast.dash = {
    dirX: Math.sin(facing), dirZ: Math.cos(facing), left: record.shape.distance, castId, struck: [],
    ...(record.trail && { bare: 0 }), // the metres since it last left something behind
  };
  const { through = false, distance, speed } = record.shape;
  if (through) source.slipAway?.(distance / speed + SLIP_SECONDS / 2); // Straight through them is out of their reach.
  return [];
}

/** Drop a record's `trail` behind a dash, once for every `every` metres, the first at its start. */
function leaveTrail(ctx, { source, record, dash, distance }) {
  dash.bare -= distance;
  if (dash.bare > 0) return;
  dash.bare += record.trail.shape.every;
  ctx.fields.spawnZone({ source, record: record.trail, x: source.x, z: source.z });
}

/**
 * Move a dashing source on by `dt`, and hit the first foe in its way; a dash
 * `through` goes on, and hits each it passes once, whose id it keeps. A foe is in
 * the way when it is ahead, within half the width and not behind a wall. Returns
 * whether it is over.
 */
export function advanceDash(ctx, { source, record, dash, dt }) {
  const { speed, width, through = false } = record.shape;
  const direction = { x: dash.dirX, z: dash.dirZ };
  const foes = foesOf(ctx.combat, source.side);
  const inWay = (point) => foes.filter((foe) => inCircle(point, width / 2, foe)
    && (foe.x - point.x) * direction.x + (foe.z - point.z) * direction.z >= 0
    && canReach(ctx.collision, point, foe));
  const met = []; // { target, from } for each foe this step
  const path = travel(source, direction, Math.min(dash.left, speed * dt), {
    radius: source.radius,
    collision: ctx.collision,
    as: CARRIED,
    touches: (point) => {
      if (!through) return nearestTo(point, inWay(point));
      for (const foe of inWay(point)) {
        if (dash.struck.includes(foe.id)) continue;
        dash.struck.push(foe.id);
        met.push({ target: foe, from: { x: point.x, z: point.z } });
      }
      return null;
    },
  });
  if (path.touched) met.push({ target: path.touched, from: { x: path.x, z: path.z } });
  dash.left -= path.distance;
  sweepUp(ctx, { source, record, from: source, to: path, reach: width / 2 });
  relocate(source, path);
  if (record.trail) leaveTrail(ctx, { source, record, dash, distance: path.distance });
  const results = met.map(({ target, from }) => applyEffects(ctx, { source, target, record, from }));
  const over = path.touched !== null || path.blocked || dash.left <= 1e-6;
  const cast = contestantOf(ctx.game, source)?.cast; // A hit that ended the cast has set its source down.
  if (over && cast) {
    relocate(source, setDown(ctx.collision, { x: cast.fromX, z: cast.fromZ }, source, source.radius, moverOf(source)));
  }
  if (over || met.length > 0) {
    castLanded(ctx, dash, { source, record, struck: landedOn(met.map(({ target }) => target), results) });
  }
  return over;
}

/**
 * What one strike does to its targets: its own damage effect, and with the last, all
 * that is no damage. Effects on the caster are `castLanded`'s, and come with the first.
 */
function strikeEffects(record, strike) {
  const damage = record.effects.filter(({ kind }) => kind === 'damage');
  const rest = strike === record.strikes.length - 1
    ? record.effects.filter(({ kind, to, when }) => kind !== 'damage' && to !== 'self' && !when)
    : [];
  return [damage[strike], ...rest];
}

/**
 * Lay a lattice's circles round a point, all of those that will land. They go in turn like
 * the squares of a chess board, and one is drawn only once its turn has come.
 */
function layLattice(ctx, { source, record, origin, point, castId }) {
  const { cells, step, gap, beats } = record.shape;
  const half = (cells - 1) / 2;
  const centre = lastInSight(ctx.collision, origin, point);
  for (let i = 0; i < cells * cells; i += 1) {
    const [column, row] = [i % cells, Math.floor(i / cells)];
    const spot = { x: centre.x + (column - half) * step, z: centre.z + (row - half) * step };
    if (!canReach(ctx.collision, centre, spot)) continue;
    // The middle one lands on the second beat: whoever it is aimed at has time to look.
    for (let beat = (column + row + cells) % 2; beat < beats; beat += 2) {
      ctx.fields.spawnZone({ source, record, ...spot, castId, wait: beat * gap, lit: beat * gap });
    }
  }
}

/** How far ahead of whoever swings it the head of a hammer comes down. */
const HEAD_AT = 1;

/** Send out the ring of a swing that quakes, hit or miss, from where it came down. */
function quake(ctx, { source, record, origin, facing }) {
  const { x, z } = lastInSight(ctx.collision, origin, pointAhead(origin, facing, HEAD_AT));
  ctx.fields.spawnWave({ source, record: record.quake, x, z });
}

/**
 * Resolve a record once, from `origin` along `facing`; a shape with a range lands
 * at `aim`, which is final, or that far ahead without one. A circle with a range
 * of 0 is centred on `origin`, whatever the aim; any other is pulled back to the
 * last point in sight of `origin`. Returns the result for each combatant it landed
 * on: none yet for a zone, a wave, a projectile, a dash or a leap, which land later.
 * An arc is a swing, and says whether it hit anything; one with a `quake` sends that ring out as well. A circle with `marks` lands in
 * that many places, and the one numbered `harmless` does nothing. `castId` numbers a
 * skill's cast; `state` is what stays with a cast that lands more than once, and
 * `strike` which of its strikes this is. A lone projectile bends toward `targetId`, the
 * foe it is meant for, if it is given one: see aiming.js.
 */
export function resolveAttack(ctx, {
  source, record, origin, facing, aim = null, comboStep = null, castId = null, state = { castId }, strike = null,
  harmless = null, targetId = null,
}) {
  const { shape } = record;
  const onSource = shape.kind === 'circle' && shape.range === 0;
  let point = onSource ? { x: origin.x, z: origin.z }
    : aim ?? pointAhead(origin, facing, shape.range ?? shape.distance ?? 0);
  if (shape.kind === 'circle') point = lastInSight(ctx.collision, origin, point);
  switch (shape.kind) {
    case 'circle': {
      if (!shape.delay && !shape.duration) break;
      let volley = null;
      marksOf(shape, point, facing).forEach((mark, i) => {
        const { x, z } = i === 0 ? mark : lastInSight(ctx.collision, origin, mark);
        const zone = ctx.fields.spawnZone({
          source, record, x, z, castId, volley, harmless: i === harmless, wait: i * (shape.gap ?? 0),
        });
        volley = zone.volley;
      });
      return [];
    }
    case 'wave':
      ctx.fields.spawnWave({ source, record, x: origin.x, z: origin.z, castId });
      return [];
    case 'lattice':
      layLattice(ctx, { source, record, origin, point, castId });
      return [];
    case 'projectile': {
      const { x, z } = directionTo(origin, point, facing);
      // One for each of its `angles` from there, or `count` of them spread over a `fan`.
      const { count = 1, fan = 0 } = shape;
      const angles = shape.angles ?? Array.from({ length: count }, (_, i) => (count > 1 ? fan * (i / (count - 1) - 0.5) : 0));
      let volley = null;
      for (const angle of angles) {
        const [sine, cosine] = [Math.sin(angle), Math.cos(angle)];
        volley = ctx.fields.spawnProjectile({
          source, record, x: origin.x, z: origin.z, dirX: x * cosine + z * sine, dirZ: z * cosine - x * sine, castId, volley,
          seeks: angles.length === 1 ? targetId : null,
        }).volley;
      }
      if (record.swing) {
        ctx.events?.emit('swingShot', {
          sourceId: source.id, side: source.side, x: origin.x, z: origin.z, facing, comboStep, heavy: record.heavy,
        });
      }
      return [];
    }
    case 'dash':
      return startDash(ctx, { source, record, facing, castId });
    case 'leap':
      return startLeap(ctx, { source, origin, aim: point });
    default: // The rest land now.
  }

  if (shape.kind === 'cone') ctx.growth?.underCone(record, origin, facing);
  const effects = strike === null ? undefined : strikeEffects(record, strike);
  const given = { source, record, origin, facing, aim: point, effects, state };
  let met;
  if (shape.kind === 'chain') met = resolveChain(ctx, given);
  else if (shape.kind === 'blink') met = resolveBlink(ctx, given);
  else if (shape.kind === 'shadow') met = resolveShadow(ctx, given);
  else if (shape.kind === 'beam') met = resolveBeam(ctx, given);
  else met = applyIn(ctx, { source, record, area: areaOf(shape, { source, origin, facing, point }), comboStep, effects });
  const struck = landedOn(met.targets, met.results);
  const results = met.results.filter((result) => result !== null);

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
      const hits = struck.length;
      ctx.events?.emit('swingHit', { hits, blocked: results.length - hits, ...swing });
    } else {
      ctx.events?.emit('swingMiss', swing);
    }
    if (record.quake) quake(ctx, { source, record, origin, facing });
  }
  castLanded(ctx, state, { source, record, struck });
  return results;
}
