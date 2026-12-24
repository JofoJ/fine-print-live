// Attacks as data. A record says what an attack costs, how long it takes, the
// shape it covers and the effects it has; `resolveAttack` turns one into hits,
// whoever the source is. `ctx` is the sim's { game, combat, events, collision, fields }.

import { deepFreeze } from '../core/freeze.js';
import { cancelCast } from './casting.js';
import { interruptWindup } from './enemies.js';
import { slow } from './pace.js';
import {
  canReach, clampToRange, directionTo, inArc, inCircle, inLine, lastInSight, linesOf, marksOf, pointAhead, travel,
} from './shapes.js';

const BEHIND_COSINE = Math.cos(Math.PI / 3);
// A foe counts as ahead of a cast when it is within this angle of the facing.
const AHEAD_HALF = Math.PI / 3;
/** The shapes a guard can stop. A zone or a projectile in play has no shape, and goes past one. */
const MELEE_SHAPES = Object.freeze(['arc', 'dash']);

function basicAttack({ id, name, times: [windup, active, recovery], range, arcHalf, base, scale, force, ...rest }) {
  return deepFreeze({
    id,
    name,
    pays: null,
    cost: 0,
    cooldown: 0,
    windup,
    active,
    recovery,
    rooted: true,
    shape: { kind: 'arc', range, arcHalf },
    effects: [
      { kind: 'damage', type: 'sharp', base, stat: 'brawn', scale },
      { kind: 'knockback', force },
    ],
    hits: 'foes',
    heavy: false,
    ...rest,
  });
}

/** The three swings of the basic attack, in the order they chain. */
export const BASIC_ATTACK = Object.freeze([
  basicAttack({
    id: 'slash', name: 'Slash', times: [0.09, 0.11, 0.17], range: 1.55, arcHalf: Math.PI * 0.38,
    base: 2, scale: 1.6, force: 2.3, hitPause: 0.05, shake: 0.2,
  }),
  basicAttack({
    id: 'backhand', name: 'Backhand', times: [0.08, 0.11, 0.19], range: 1.55, arcHalf: Math.PI * 0.42,
    base: 2, scale: 1.6, force: 2.4, hitPause: 0.055, shake: 0.22,
  }),
  basicAttack({
    id: 'finisher', name: 'Finisher', times: [0.11, 0.14, 0.28], range: 1.75, arcHalf: Math.PI * 0.5,
    base: 4, scale: 3.2, force: 4.4, hitPause: 0.09, shake: 0.38, heavy: true,
  }),
]);

export function damageOf(effect, source) {
  return effect.base + (effect.scale ?? 0) * (source?.stats?.[effect.stat] ?? 0);
}

/** Whether the source stands within 60 degrees of directly behind the way the target faces. */
function isBehind(source, target) {
  if (!source || !Number.isFinite(target.facing)) return false;
  const dx = source.x - target.x;
  const dz = source.z - target.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= 1e-6) return false;
  return (dx * Math.sin(target.facing) + dz * Math.cos(target.facing)) / distance <= -BEHIND_COSINE;
}

/** Stop what a target is winding up for, be it a monster's attack or a contestant's cast. */
function interrupt(game, target) {
  interruptWindup(target);
  const contestant = game?.contestants.find(({ body }) => body === target);
  if (contestant?.cast?.phase === 'windup') cancelCast(contestant);
}

/**
 * Run a record's effects on one target, in order. Returns what `combat.hurt` said
 * of its damage: null if the hit did not land, and { damage: 0 } if it deals none.
 * Effects after a hit that was blocked, did not land or killed are skipped. A
 * `flat` damage effect has the source's statuses worked into its base already.
 */
export function applyEffects({ game, combat }, { source, target, record, from, comboStep = null }) {
  let result = { damage: 0 };
  for (const effect of record.effects) {
    switch (effect.kind) {
      case 'damage': {
        const factor = isBehind(source, target) ? effect.behind ?? 1 : 1;
        result = combat.hurt(target, {
          amount: damageOf(effect, source) * factor,
          type: effect.type,
          source,
          x: from.x,
          z: from.z,
          knockback: record.effects.find(({ kind }) => kind === 'knockback')?.force ?? 0,
          heavy: record.heavy,
          bypassGuard: !MELEE_SHAPES.includes(record.shape?.kind),
          comboStep,
          hitPause: record.hitPause,
          shake: record.shake,
          flat: effect.flat ?? false,
        });
        if (!result || result.blocked || result.killed) return result;
        break;
      }
      case 'knockback': // The damage effect's hit carries it.
        break;
      case 'status':
        if (effect.id === 'burning' && result.noBurning) break;
        combat.applyStatus(target, effect.id, effect.seconds, {
          amount: effect.amount ?? 0, sourceId: source?.id ?? null,
        });
        break;
      case 'heal':
        combat.heal(target, effect.amount, effect.seconds);
        break;
      case 'slow':
        slow(target, effect.seconds);
        combat.events?.emit('slowed', { targetId: target.id, seconds: effect.seconds });
        break;
      case 'interrupt':
        interrupt(game, target);
        break;
      default:
        throw new TypeError(`No such effect: ${effect.kind}`);
    }
  }
  return result;
}

/** What a shape covers: the point its hits come from, and the test for being in it, walls aside. */
function areaOf(shape, { source, origin, facing, point }) {
  switch (shape.kind) {
    case 'arc':
    case 'cone':
      return { from: origin, reaches: (target) => inArc(origin, facing, shape.range, shape.arcHalf, target) };
    case 'circle':
      return { from: point, reaches: (target) => inCircle(point, shape.radius, target) };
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
  return target.side !== source?.side;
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
 * Where a cast lands: on the nearest foe ahead, in range and in sight, held to the range,
 * for a chain or a circle that has one; otherwise as far ahead as the shape goes.
 */
export function castPoint(ctx, { source, record, origin, facing }) {
  const { kind, range, distance } = record.shape;
  const seeks = kind === 'chain' || (kind === 'circle' && range > 0);
  const ahead = seeks
    ? foesOf(ctx.combat, source?.side)
      .filter((foe) => inArc(origin, facing, range, AHEAD_HALF, foe) && canReach(ctx.collision, origin, foe))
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
function startDash({ game }, { source, record, facing }) {
  const cast = game.contestants.find(({ body }) => body === source)?.cast;
  if (!cast) throw new TypeError('Only a cast can dash');
  cast.dash = { dirX: Math.sin(facing), dirZ: Math.cos(facing), left: record.shape.distance };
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
  if (path.touched) applyEffects(ctx, { source, target: path.touched, record, from: { x: path.x, z: path.z } });
  return path.touched !== null || path.blocked || dash.left <= 1e-6;
}

/**
 * Resolve a record once, from `origin` along `facing`; a shape with a range lands
 * at `aim`, which is final, or that far ahead without one. A circle with a range
 * of 0 is centred on `origin`, whatever the aim; any other is pulled back to the
 * last point in sight of `origin`. Returns the result for each combatant it landed
 * on: none yet for a zone, a wave, a projectile or a dash, which land later. An arc
 * is a swing, and says whether it hit anything. A circle with `marks` lands in that many
 * places, and the one numbered `harmless` does nothing.
 */
export function resolveAttack(ctx, {
  source, record, origin, facing, aim = null, comboStep = null, harmless = null,
}) {
  const { shape } = record;
  const onSource = shape.kind === 'circle' && shape.range === 0;
  let point = onSource ? { x: origin.x, z: origin.z }
    : aim ?? pointAhead(origin, facing, shape.range ?? shape.distance ?? 0);
  if (shape.kind === 'circle') point = lastInSight(ctx.collision, origin, point);
  switch (shape.kind) {
    case 'circle':
      if (!shape.delay && !shape.duration) break;
      marksOf(shape, point, facing).forEach((mark, i) => {
        const { x, z } = i === 0 ? mark : lastInSight(ctx.collision, origin, mark);
        ctx.fields.spawnZone({ source, record, x, z, harmless: i === harmless, wait: i * (shape.gap ?? 0) });
      });
      return [];
    case 'wave':
      ctx.fields.spawnWave({ source, record, x: origin.x, z: origin.z });
      return [];
    case 'projectile': {
      const { x: dirX, z: dirZ } = directionTo(origin, point, facing);
      ctx.fields.spawnProjectile({ source, record, x: origin.x, z: origin.z, dirX, dirZ });
      return [];
    }
    case 'dash':
      return startDash(ctx, { source, record, facing });
    case 'chain':
      return resolveChain(ctx, { source, record, origin, aim: point });
    case 'blink':
      return resolveBlink(ctx, { source, record, origin, facing, aim: point });
    default: // The rest cover an area, once.
  }

  const { from, reaches } = areaOf(shape, { source, origin, facing, point });
  // A source needs no sight of itself: it may stand in the Curtain, which stops effects.
  const results = ctx.combat.combatants()
    .filter((target) => mayHit(record.hits, source, target) && reaches(target)
      && (target === source || canReach(ctx.collision, from, target)))
    .map((target) => applyEffects(ctx, { source, target, record, from, comboStep }))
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
      const blocked = results.filter((result) => result.blocked).length;
      ctx.events?.emit('swingHit', { hits: results.length - blocked, blocked, ...swing });
    } else {
      ctx.events?.emit('swingMiss', swing);
    }
  }
  return results;
}
