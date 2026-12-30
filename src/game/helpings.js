// The rule of Second Helping, the last boss of Floor 14: it comes to pieces as it is eaten, and has to be cleared up.
// `helpings` of its kind says how:
//   pieces   it is in so many. One comes off for each of them that it loses in Health, and the last is what gets up
//   back     what a piece that goes back on it brings, as a share of the Health it came off with
//   second   what it gets up with once it is beaten, as a share of its Health
//   each     and as much more for each piece that is still lying there then
//   after    the seconds it lies there first
// Pieces lie on the cloth round it. Any blow of a contestant's that would hurt somebody there clears one, and does
// nothing else to it. As the Cook looks in she has every piece that is lying put back: `cookLooks`, of cook.js. Where
// there is no Cook they lie until it is beaten. What is left then gets up, once, and has no more pieces.
//
// All of it is plain data on the boss: `cloth`, the pieces that lie, each { id, x, z }, `off`, how many it is short of,
// `shed`, how many have ever come off, `nextOff`, its Health when the next one does, `again`, that it has got up, and
// `under`, the seconds until it does. It lies there as the Perennial is under: `ebbed` and `held`, by the same
// functions of perennial.js. So nothing reaches it, its room cannot clear, and nothing but time gets it up: it does
// so whoever is near, or nobody. It is one monster all along, paid for once, and its `kill` is told once, at the end.
//
// A piece is no combatant. Nobody aims at one, it stops nothing, and nothing is earned by it: attacks.js adds those
// that a blow could reach to whom it lands on, effects.js clears them, and what flies or dashes over one clears it.

import { LIVE_MONSTERS } from './content/live/monsters.js';
import { bringUp, putUnder } from './perennial.js';
import { canReach, pointAhead } from './shapes.js';
import { propsNear, strikeProp } from './stageProps.js';
import { isItsGround } from './strays.js';

/** How big a piece is. */
export const PIECE_RADIUS = 0.5;
/** How far off they fall, in metres from its middle: the first of these that there is room at. */
const OUT = Object.freeze([3.6, 2.9, 4.4, 2.2, 5.2]);
/** Each falls so far round from the one before, in radians, so that they lie all round it, and else a little to either side. */
const ROUND = 2.4;
const ASIDE = Object.freeze([0, 0.5, -0.5, 1, -1, 1.6, -1.6]);
const APART = PIECE_RADIUS * 2;
/** Seconds after it has got up before it does anything. */
const UP_SECONDS = 1;
/** How much of it gets up, as a share of its size, and how much faster that goes. */
export const SECOND = Object.freeze({ size: 0.74, pace: 1.7 });
const EPSILON = 1e-6;

const ruleOf = ({ kind }) => LIVE_MONSTERS[kind]?.helpings;
const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const pieceOf = (enemy) => enemy.maxHp / ruleOf(enemy).pieces;

/** What a new one of a kind keeps for this, or nothing for a kind that is in one piece. */
export const helpingsOf = ({ helpings }) => (helpings ? { ebbed: false, under: 0, cloth: [], off: 0, shed: 0, nextOff: null, again: false } : {});

function tell({ events }, name, { id, kind, roomId }, more) {
  events?.emit(name, { enemyId: id, kind, roomId, ...more });
}

// ---- Coming to pieces ----------------------------------------------------------

/** Where the next piece falls: on free ground of its room that can be seen from the pie, clear of the others. Under the pie itself if there is nowhere. */
function spotFor({ ctx }, enemy) {
  const fits = (spot) => ctx.collision.isFree(spot.x, spot.z, PIECE_RADIUS) && isItsGround(ctx, enemy, spot) && canReach(ctx.collision, enemy, spot)
    && enemy.cloth.every((other) => gapBetween(other, spot) >= APART);
  for (const out of OUT) {
    for (const by of ASIDE) {
      const spot = pointAhead(enemy, enemy.shed * ROUND + by, out);
      if (fits(spot)) return spot;
    }
  }
  return { x: enemy.x, z: enemy.z };
}

/** Let go of each piece that is due, down to so much Health. */
function shed(den, enemy, hp) {
  const piece = pieceOf(enemy);
  enemy.nextOff ??= enemy.maxHp - piece;
  while (hp <= enemy.nextOff + EPSILON && enemy.nextOff > EPSILON && enemy.off < ruleOf(enemy).pieces - 1) {
    const { x, z } = spotFor(den, enemy);
    enemy.shed += 1;
    enemy.off += 1;
    enemy.nextOff -= piece;
    enemy.cloth.push({ id: enemy.shed, x, z });
    tell(den.ctx, 'pieceOff', enemy, { pieceId: enemy.shed, x, z, lying: enemy.cloth.length });
  }
}

/** One step of it while it is up. */
export function stepHelpings(den, enemy) {
  if (!enemy.again) shed(den, enemy, enemy.hp);
}

/** The Cook has looked in: every piece that lies there goes back, and brings some of its Health. */
export function putBack(ctx, enemy) {
  if (!enemy.alive || enemy.again || enemy.ebbed || enemy.held || enemy.cloth.length === 0) return;
  const count = enemy.cloth.length;
  const before = enemy.hp;
  const pieces = enemy.cloth;
  Object.assign(enemy, { cloth: [], off: enemy.off - count });
  ctx.combat.heal(enemy, Math.round(count * ruleOf(enemy).back * pieceOf(enemy)));
  enemy.nextOff = Math.min(enemy.maxHp - pieceOf(enemy), enemy.nextOff + enemy.hp - before);
  tell(ctx, 'piecesBack', enemy, { count, healed: enemy.hp - before, x: enemy.x, z: enemy.z, pieces });
}

/** Listen for the Cook. She looks into one room at a time, and with no room into the practice room. */
export const hearHelpings = ({ ctx, enemies }) => ({
  cookLooks({ roomId = null }) {
    for (const enemy of enemies.values()) if (enemy.cloth && enemy.roomId === roomId) putBack(ctx, enemy);
  },
});

// ---- Clearing up -----------------------------------------------------------------

/** The pieces that a blow of a contestant's side could reach, wherever they lie, each as { x, z, radius, piece, of }, and the props of stageProps.js, each with its `prop`. */
export function piecesFor(combat, hits, source) {
  if (source?.side !== 'contestant' || (hits !== 'foes' && hits !== 'all')) return [];
  const found = [];
  for (const target of combat.targets.values()) {
    const { id, alive, cloth } = target;
    if (alive && !target.held) found.push(...propsNear(target));
    if (alive && cloth) for (const piece of cloth) found.push({ x: piece.x, z: piece.z, radius: PIECE_RADIUS, side: 'monster', piece: piece.id, of: id });
  }
  return found;
}

/** A blow has reached a piece. It is gone if that would have hurt anybody. Always null: it is nobody that was hit. */
export function clearPiece(ctx, { source, target, effects }) {
  const { combat, events } = ctx;
  const enemy = combat.targets.get(target.of);
  if (target.prop) {
    if (effects.some(({ kind }) => kind === 'damage')) strikeProp(ctx, enemy, target, source);
    return null;
  }
  const at = effects.some(({ kind }) => kind === 'damage') ? enemy?.cloth.findIndex(({ id }) => id === target.piece) ?? -1 : -1;
  if (at < 0) return null;
  enemy.cloth.splice(at, 1);
  tell({ events }, 'pieceCleared', enemy, { pieceId: target.piece, by: source?.id ?? null, x: target.x, z: target.z, lying: enemy.cloth.length });
  return null;
}

/** Clear whatever something passes over on its way from one point to another, `reach` metres to either side. It stops for none of it. */
export function sweepUp(ctx, { source, record, from, to, reach }) {
  for (const target of piecesFor(ctx.combat, record.hits, source)) {
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    const along = Math.max(0, Math.min(1, ((target.x - from.x) * dx + (target.z - from.z) * dz) / Math.max(EPSILON, dx * dx + dz * dz)));
    if (gapBetween(target, { x: from.x + dx * along, z: from.z + dz * along }) <= reach + target.radius) clearPiece(ctx, { source, target, effects: record.effects });
  }
}

// ---- Beaten, once ------------------------------------------------------------------

const shareUp = (enemy) => ruleOf(enemy).second + ruleOf(enemy).each * enemy.cloth.length;

/** Fall in, in place of dying. False for one that has been up again already. */
export function fallIn(den, enemy) {
  if (enemy.again) return false;
  shed(den, enemy, 0);
  putUnder(den, enemy, ruleOf(enemy).after);
  tell(den.ctx, 'pieFell', enemy, { x: enemy.x, z: enemy.z, seconds: enemy.under, lying: enemy.cloth.length });
  return true;
}

/** One step of lying there. What it is to get up with comes back meanwhile, for the bar to show, and is less with every piece that is cleared in time. */
export function stepFallen(den, enemy, step) {
  enemy.under -= step;
  const share = shareUp(enemy);
  enemy.hp = Math.max(1, Math.round(enemy.maxHp * share * Math.max(0, Math.min(1, 1 - enemy.under / ruleOf(enemy).after))));
  if (enemy.under > EPSILON) return;
  const lying = enemy.cloth.length;
  bringUp(den, enemy, share, UP_SECONDS);
  Object.assign(enemy, { again: true, cloth: [], radius: LIVE_MONSTERS[enemy.kind].radius * SECOND.size });
  tell(den.ctx, 'secondHelping', enemy, { x: enemy.x, z: enemy.z, lying, share });
}

/** How many times its pace it goes at. */
export const secondPace = ({ again = false }) => (again ? SECOND.pace : 1);
