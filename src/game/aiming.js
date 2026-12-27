// Aim help for what a contestant shoots. The keys turn a contestant to eight ways only, and a
// shot is a hand's width across, so a shot goes to a foe near the way they face: the contestant
// turns to that foe as the attack starts, and the shot bends a little to stay on it. What a
// contestant swings or walks with is not helped. Functions of the state that change nothing.

import { AHEAD_HALF, foesOf } from './attacks.js';
import { canReach, inArc, inCircle } from './shapes.js';
import { skillById } from './skills.js';

// Half the way between two of the eight ways the keys can turn. Inside it, the nearer foe is meant.
const KEY_HALF = Math.PI / 8;
// How many metres nearer a foe has to be to make up for a radian it is off, within that and beyond it.
const OFF_COST = Object.freeze({ within: 2, beyond: 7 });

const HELPED = Object.freeze(['projectile', 'beam', 'cone']);

/** Whether an attack is one that this helps. */
export function isShot({ shape, hits }) {
  return HELPED.includes(shape.kind) && hits === 'foes';
}

const facingTo = (from, { x, z }) => Math.atan2(x - from.x, z - from.z);
const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/**
 * The foe that a shot from where its source stands, facing so, is meant for, or null. It is
 * in range and in sight, and ahead: the nearest, but one well off the facing has to be a good
 * deal nearer. With nobody ahead, one who is `free`, asking for no way with the keys, means
 * the nearest foe all round.
 */
export function aimedFoe({ combat, collision }, { source, record, facing, free = false }) {
  if (!isShot(record)) return null;
  const { range } = record.shape;
  let best = null;
  let least = Infinity;
  for (const foe of foesOf(combat, source.side)) {
    if (!inCircle(source, range, foe)) continue;
    const off = apart(facingTo(source, foe), facing);
    const ahead = off <= AHEAD_HALF;
    if (!ahead && !free) continue;
    const gap = Math.hypot(foe.x - source.x, foe.z - source.z);
    const cost = ahead
      ? gap + OFF_COST.within * Math.min(off, KEY_HALF) + OFF_COST.beyond * Math.max(0, off - KEY_HALF)
      : 1000 + gap; // Anyone ahead comes before anyone who is not.
    if (cost < least && canReach(collision, source, foe)) [best, least] = [foe, cost];
  }
  return best;
}

/** Whether a cone, faced so, has a foe in it already, and so needs no turning. */
function coneHasFoe({ combat, collision }, { source, record: { shape }, facing }) {
  return shape.kind === 'cone' && foesOf(combat, source.side)
    .some((foe) => inArc(source, facing, shape.range, shape.arcHalf, foe) && canReach(collision, source, foe));
}

/** How a shot starts: { facing, targetId }, the way to face for it and the foe it is meant for, if any. */
export function aimShot(ctx, given) {
  const { source, facing } = given;
  const foe = !isShot(given.record) || coneHasFoe(ctx, given) ? null : aimedFoe(ctx, given);
  return foe ? { facing: facingTo(source, foe), targetId: foe.id } : { facing, targetId: null };
}

/** The shot a contestant would make next: their weapon's, or else that of the ready skill that reaches furthest. */
function nextShot({ body, sheet, cooldowns }) {
  if (isShot(body.swings[0])) return body.swings[0];
  return sheet.loadout.map((id) => skillById(id))
    .filter((record) => record && isShot(record) && !(cooldowns[record.id] > 0))
    .reduce((best, record) => (best && best.shape.range >= record.shape.range ? best : record), null);
}

/** The foe a contestant is shooting at, or would hit if they shot now, for the picture. Or null. */
export function markedFoe(ctx, contestant) {
  const { body, cast, intent } = contestant;
  if (!body.alive) return null;
  const meant = body.attack?.targetId ?? cast?.targetId ?? null;
  if (meant !== null) {
    const foe = ctx.combat.byId(meant);
    return foe?.alive ? foe : null;
  }
  const record = nextShot(contestant);
  return record && aimedFoe(ctx, {
    source: body, record, facing: body.moveFacing(intent), free: !body.asksWay(intent),
  });
}

/** The way to face as a shot goes off: to its foe, which may have moved since it started. */
export function aimAgain({ combat, collision }, { source, record, facing, targetId }) {
  const foe = targetId === null ? null : combat.byId(targetId);
  if (!foe?.alive || !inCircle(source, record.shape.range, foe) || !canReach(collision, source, foe)) return facing;
  return facingTo(source, foe);
}
