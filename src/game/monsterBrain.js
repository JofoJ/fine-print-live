// What runs a monster of the live content: it stands off or closes in, picks one of
// its moves, warns, attacks and recovers. The moves are data, in content/live/monsters.js,
// and what a kind does besides them is a trait there and one rule here or in monsterTraits.js.
//
// `den` is what the EnemySystem lends it:
// { ctx, rng, enemies, contestants, lastSkills, moveToward, sendIn, sendTo, sendBack, leave }.

import { resolveAttack } from './attacks.js';
import { borrowShape, reachOf } from './borrow.js';
import { HELPING, LIVE_MONSTERS, moveOf } from './content/live/monsters.js';
import { applyEffects } from './effects.js';
import { dim, lampsToDim, reachLamp } from './gardeners.js';
import { hasMic } from './doubleAct.js';
import { stepCount } from './gravity.js';
import { crossingOf, fittingOrbit, lanesOf } from './hazards.js';
import { secondPace } from './helpings.js';
import { lightFor, quickerBy } from './larder.js';
import { isWatched } from './monsterTraits.js';
import { danceFrom, grownShape, handOut, isOnBeat, runDance, startDance, sungOut, wardOf } from './noStrings.js';
import { giveLights, spin } from './otherHost.js';
import { paceOf, strikePaceOf } from './pace.js';
import { lotToTake, takeLot } from './possession.js';
import { hasOut } from './propKit.js';
import { aheadOf, fieldToLift, liftField } from './removers.js';
import { canReach, clampToRange, inCircle, inLine, lastInSight, linesOf, marksOf, pointAhead, travel } from './shapes.js';
import { skillById } from './skills.js';
import { hasStatus } from './statuses.js';
import { isItsGround } from './strays.js';
import { loopOf, moveNow } from './telegraph.js';

/** The seconds before a move lands in which it no longer follows its target. */
const SETTLED = 0.35;
const TURN_RATE = 9;
const HURT_SHARE = 0.75; // An ally below this share of its Health is worth helping.
const TRAIL_STEP = 1.1;
const HASTENED_PACE = 1.4;
const SWEEP_LEAD = 0.85; // Radians behind its foe that a sweep starts, so that it is seen to come.
const SWEEP_TURN_SECONDS = 0.5; // How long a sweep that reverses stands still first.
const CHORUS_REACH = 7;
const BUSY = ['windup', 'swing', 'recover'];
const ENRAGED_PHASE = 2;
const AT_STOP = 0.5;

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const facingTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

function setState(enemy, state) {
  enemy.state = state;
  enemy.stateTime = 0;
}

function turnTo(enemy, facing, step) {
  const off = Math.atan2(Math.sin(facing - enemy.facing), Math.cos(facing - enemy.facing));
  const most = (LIVE_MONSTERS[enemy.kind].deflects?.turn ?? Infinity) * step; // Whoever is quick gets round a lid.
  const turned = enemy.facing + Math.max(-most, Math.min(most, off * (1 - Math.exp(-TURN_RATE * step))));
  enemy.facing = Math.atan2(Math.sin(turned), Math.cos(turned));
}

/** The other monsters of its room, or of the practice room. */
function alliesOf({ enemies }, enemy) {
  return [...enemies.values()].filter((other) => other !== enemy && other.alive && !other.held && other.roomId === enemy.roomId);
}

/** Who a helping move would help now, or null: the worst off of those it may. */
function helped(den, enemy, { shape }) {
  return alliesOf(den, enemy)
    .filter((other) => (!shape.only || other.kind === shape.only)
      && (!shape.plants || (LIVE_MONSTERS[other.kind]?.plant && !other.boss))
      && (shape.lacks ? !(other[shape.lacks] > 0) : shape.unless ? !hasStatus(other, shape.unless) : other.hp < other.maxHp * HURT_SHARE))
    .reduce((worst, other) => (worst && worst.hp / worst.maxHp <= other.hp / other.maxHp ? worst : other), null);
}

/** Whether a move that would help nobody sends others in instead. */
function maySendIn(den, enemy, { shape }) {
  return Boolean(shape.sendsIn) && enemy.sentIn < shape.sendsIn.times
    && !alliesOf(den, enemy).some(({ kind }) => kind === shape.only);
}

/** The shape of the last skill its foe used, for a move that borrows one, or null. */
function borrowedFor(den, target) {
  return borrowShape(skillById(den.lastSkills[target.id])?.shape);
}

/** Whether a move that is only for a light room, or only for one with its weight, is for this one, and one that is all for the switch would throw it. */
function isForThisWeight({ gravity }, { roomId }, move) {
  return gravity.allows(move, roomId) && (!move.needs || gravity.mayCue(roomId, move.throws));
}

function isUsable(den, enemy, target, distance, move) {
  if ((enemy.cooldowns[move.id] ?? 0) > 0 || (move.phase ?? 1) > enemy.phase || !hasOut(den.ctx.game, enemy, move)) return false;
  if (!isForThisWeight(den.ctx, enemy, move)) return false;
  if (move.cued || (move.mic !== undefined && move.mic !== hasMic(den.enemies, enemy)) || (move.spins && enemy.show.wheel.phase !== 'rest')) return false;
  if (move.shape.kind === 'aid') return helped(den, enemy, move) !== null || maySendIn(den, enemy, move);
  if (move.shape.kind === 'summon') {
    return enemy.sentIn < move.shape.times && alliesOf(den, enemy).filter(({ unpaid }) => unpaid).length < move.shape.most;
  }
  if (move.lifts && !fieldToLift(den.ctx, enemy, move)) return false;
  if (move.dims) return lampsToDim(den, enemy, move).length > 0;
  if (move.hits === 'self') return enemy.hp < enemy.maxHp;
  if (move.hits === 'others') return alliesOf(den, enemy).length > 0;
  if (move.hits === 'allies') return alliesOf(den, enemy).length > 0 || enemy.hp < enemy.maxHp;
  const borrowed = move.borrows ? borrowedFor(den, target) : null;
  const to = borrowed ? Math.min(move.to, reachOf(borrowed)) : move.to;
  return distance >= move.from && distance <= to && canReach(den.ctx.collision, enemy, target);
}

const isHelp = (move) => move.shape.kind === 'aid' || HELPING.includes(move.hits);

/** The next move: help comes first, and the same attack twice only when there is no other. */
function pickMove(den, enemy, target, distance) {
  const usable = LIVE_MONSTERS[enemy.kind].moves.filter((move) => isUsable(den, enemy, target, distance, move));
  const help = usable.find(isHelp);
  if (help) return help;
  const fresh = usable.filter(({ id }) => id !== enemy.lastMove);
  const pool = fresh.length > 0 ? fresh : usable;
  return pool.length > 0 ? den.rng.pick(pool) : null;
}

/** The move it has promised, once its wait is over: a follow-up, a boss's signature, or one of a chorus. */
function takeQueued(enemy, distance, step) {
  const { queued } = enemy;
  if (!queued) return null;
  queued.wait -= step;
  if (queued.wait > 0) return null;
  enemy.queued = null;
  const move = moveOf(enemy.kind, queued.move);
  return queued.near && distance > move.to + 0.6 ? null : move;
}

/** Where a move that is `placed` goes: between its foe and the middle of its own ground, a short run off. */
function placeNear(den, enemy, target, distance) {
  const home = { x: enemy.homeX, z: enemy.homeZ };
  const gap = gapBetween(home, target);
  const wish = gap > 1.4 ? clampToRange(target, home, distance) : pointAhead(target, den.rng.float(0, Math.PI * 2), distance);
  const spot = lastInSight(den.ctx.collision, target, wish);
  return canReach(den.ctx.collision, enemy, spot) ? spot : { x: enemy.x, z: enemy.z };
}

/** Where a move is aimed: at its foe, or ahead of one that runs. */
function markOf(target, { leads = 0 }) {
  return { x: target.x + (target.vx ?? 0) * leads, z: target.z + (target.vz ?? 0) * leads };
}

/** The others of a chorus do what this one does, one after another. */
function joinIn(den, enemy, move) {
  const { chorus } = LIVE_MONSTERS[enemy.kind];
  if (!chorus || enemy.follows || isHelp(move)) return;
  alliesOf(den, enemy)
    .filter((other) => other.kind === enemy.kind && !BUSY.includes(other.state) && !other.queued && gapBetween(other, enemy) < CHORUS_REACH)
    .forEach((other, i) => {
      other.queued = { move: move.id, wait: chorus * (i + 1), near: true };
      other.follows = true;
    });
}

/** What a hazard has to know of the room before it is warned of: how wide its ring may be, or how its shelves cross. */
function fitOf(den, enemy, target, mark, shape) {
  if (shape.kind === 'claim') return lotToTake(den, enemy, target);
  if (shape.kind === 'dim') return lampsToDim(den, enemy, { shape });
  if (shape.kind === 'dance') return danceFrom(den, enemy, target, shape);
  const { ctx, rng } = den;
  const { roomId } = enemy;
  if (shape.path === 'orbit') return fittingOrbit(ctx.collision, mark, shape.orbit, shape.radius);
  if (shape.path !== 'shelves' && shape.path !== 'lanes') return null;
  const room = ctx.rooms?.dungeon?.rooms[roomId];
  const { bounds } = ctx.collision;
  const walls = room ? { minX: room.x, maxX: room.x + room.width, minZ: room.z, maxZ: room.z + room.depth } : bounds;
  return shape.path === 'lanes' ? lanesOf(walls, target, shape) : crossingOf(walls, target, shape, rng);
}

function startMove(den, enemy, move, target) {
  setState(enemy, 'windup');
  joinIn(den, enemy, move);
  const ally = move.shape.kind === 'aid' ? helped(den, enemy, move) : null;
  const { shape } = move;
  let mark = markOf(target, move);
  if (shape.placed) mark = placeNear(den, enemy, target, shape.placed);
  if (['orbit', 'well'].includes(shape.path)) mark = { x: enemy.homeX, z: enemy.homeZ };
  if (['train', 'hunt'].includes(shape.path)) mark = { x: enemy.x, z: enemy.z }; // It sets out from whoever sends it.
  const fit = fitOf(den, enemy, target, mark, shape);
  if (move.dims && !shape.all) mark = fit[0] ?? mark; // Its back is to its foe.
  Object.assign(enemy, {
    move: move.id,
    lastMove: move.id,
    attack: { name: move.name, type: shape.kind },
    allyId: ally?.id ?? null,
    aimX: mark.x,
    aimZ: mark.z,
    telegraph: 0,
    windupDuration: move.windup,
    lie: move.lies ? den.rng.int(0, shape.marks - 1) : null,
    struck: [],
    guarding: false,
    moveSpeed: 0,
    follows: false,
    borrowed: move.borrows ? borrowedFor(den, target) : grownShape(enemy, move),
    fit,
    breakAt: move.breakable ? Math.max(0, enemy.hp - move.breakable.share * enemy.maxHp) : null,
  });
  enemy.cooldowns[move.id] = move.cooldown;
  den.ctx.events?.emit(enemy.boss ? 'bossWindup' : 'enemyWindup', {
    enemyId: enemy.id, kind: enemy.kind, attack: move.name, x: enemy.x, z: enemy.z, duration: move.windup,
  });
}

/** Follow the target with the aim until the move has settled. */
function takeAim(enemy, target, step, move) {
  if (move.still || (1 - enemy.telegraph) * move.windup <= SETTLED) return;
  const { shape } = move;
  if (move.dims) {
    turnTo(enemy, facingTo(enemy, { x: enemy.aimX, z: enemy.aimZ }), step * 2);
    return;
  }
  if (shape.kind === 'dance') {
    turnTo(enemy, facingTo(enemy, enemy.fit[1]), step * 2);
    return;
  }
  const behind = shape.kind === 'sweep' ? -SWEEP_LEAD * enemy.circleDir : 0;
  turnTo(enemy, facingTo(enemy, target) + behind, step * 2);
  if (shape.placed || shape.path) return;
  const mark = markOf(target, move);
  const aim = shape.range > 0 ? clampToRange(enemy, mark, shape.range) : mark;
  enemy.aimX = aim.x;
  enemy.aimZ = aim.z;
}

/** Lay what a line leaves behind along its length: small zones, a step apart. */
function layTrail({ ctx }, enemy, { shape, trail }) {
  for (let along = TRAIL_STEP; along <= shape.length; along += TRAIL_STEP) {
    const spot = pointAhead(enemy, enemy.facing, along);
    if (!canReach(ctx.collision, enemy, spot)) return;
    ctx.fields.spawnZone({ source: enemy, record: trail, ...spot });
  }
}

/** Leave a puddle under each of a move's circles, there from when that circle lands. */
function layPuddles({ ctx }, enemy, { shape, leaves }, aim) {
  marksOf(shape, shape.range > 0 && !shape.landed ? aim : enemy, enemy.facing).forEach((mark, i) => {
    const wait = i * (shape.gap ?? 0);
    ctx.fields.spawnZone({
      source: enemy, record: leaves, ...lastInSight(ctx.collision, enemy, mark), wait, lit: wait + (shape.delay ?? 0),
    });
  });
}

/** Land a move's circles again where they were, so many seconds after. A second one has a warning of its own. */
function landAgain({ ctx }, enemy, { shape, echo, ...move }, aim) {
  marksOf(shape, shape.range > 0 ? aim : enemy, enemy.facing).forEach((mark, i) => {
    const wait = echo + i * (shape.gap ?? 0);
    ctx.fields.spawnZone({ source: enemy, record: { ...move, shape }, ...lastInSight(ctx.collision, enemy, mark), wait, lit: wait - 0.3 });
  });
}

/** One that is spent by a move is gone with it, and nobody is paid for it. */
function spend({ ctx }, enemy) {
  enemy.unpaid = true;
  enemy.spent = true;
  ctx.combat.hurt(enemy, { amount: enemy.maxHp * 10, type: 'blunt', x: enemy.x, z: enemy.z, dot: true });
}

function giveAid(den, enemy, move) {
  const ally = den.enemies.get(enemy.allyId);
  if (ally?.alive) {
    applyEffects(den.ctx, { source: enemy, target: ally, record: move, from: enemy });
    if (move.gives) handOut(den, enemy, ally, move.gives);
    return;
  }
  if (!maySendIn(den, enemy, move)) return;
  enemy.sentIn += 1;
  for (let i = 0; i < move.shape.sendsIn.count; i += 1) den.sendIn(enemy, move.shape.sendsIn.kind, i === 0 ? -1 : 1);
}

/** Set going what a running move needs while it runs. True if it is one. */
function startRunning(enemy, { shape }, aim) {
  if (shape.kind === 'charge') {
    enemy.charge = { dirX: Math.sin(enemy.facing), dirZ: Math.cos(enemy.facing), left: shape.distance, back: false };
  } else if (shape.kind === 'loop') {
    const { x, z, radius } = loopOf(shape, enemy, aim);
    const whole = radius * Math.PI * 2;
    enemy.charge = { x, z, radius, left: whole, whole, angle: facingTo({ x, z }, enemy) };
  } else if (shape.kind === 'whirl') {
    const whole = shape.turns * Math.PI * 2;
    enemy.charge = { x: enemy.x, z: enemy.z, left: whole, whole, angle: enemy.facing, round: 0 };
  } else if (shape.kind === 'dance') {
    enemy.charge = startDance(enemy.fit);
  } else if (shape.kind === 'sweep') {
    enemy.sweep = { left: shape.seconds, dir: enemy.circleDir, hold: 0, turned: false };
  } else return false;
  return true;
}

/** Who comes this time, of those a monster sends for in their order. In a last fight somebody may be in their way. */
function sentFor({ neighbours }, enemy, acts) {
  const kinds = acts[enemy.sentIn % acts.length];
  return neighbours?.letPast(enemy, kinds) ?? kinds;
}

function release(den, enemy, move) {
  setState(enemy, 'swing');
  enemy.telegraph = 0;
  enemy.swingProgress = 0;
  enemy.braced = false;
  const { ctx } = den;
  const aim = { x: enemy.aimX, z: enemy.aimZ };
  ctx.events?.emit('enemySwing', {
    enemyId: enemy.id, kind: enemy.kind, attack: move.name, x: enemy.x, z: enemy.z, facing: enemy.facing,
  });
  if (move.cues) ctx.revolves?.cue(enemy.roomId);
  if (move.throws) ctx.gravity.cue(enemy.roomId, move.throws, enemy.id);
  if (move.recoils) ctx.gravity.recoil(enemy, move.recoils);
  if (move.spins) spin(den, enemy);
  if (move.darkens) giveLights(den, enemy);
  if (startRunning(enemy, move, aim)) return;
  switch (move.shape.kind) {
    case 'aid':
      giveAid(den, enemy, move);
      return;
    case 'summon':
      sentFor(ctx, enemy, move.shape.acts).forEach((kind, i) => den.sendIn(enemy, kind, i % 2 === 0 ? -1 : 1));
      enemy.sentIn += 1;
      return;
    case 'claim':
      takeLot(den, enemy, move);
      return;
    case 'dim':
      dim(den, enemy);
      return;
    case 'hazard':
      ctx.fields.spawnHazard({
        source: enemy, record: move, ...aim, facing: enemy.facing, fit: enemy.fit,
        count: move.shape.count + (enemy.phase >= ENRAGED_PHASE ? move.shape.more ?? 0 : 0),
      });
      return;
    default:
  }
  if (move.leaps || move.digs) {
    const landing = travel(enemy, { x: Math.sin(facingTo(enemy, aim)), z: Math.cos(facingTo(enemy, aim)) }, gapBetween(enemy, aim), {
      radius: enemy.radius, collision: ctx.collision, as: 'monster',
    });
    Object.assign(enemy, { x: landing.x, z: landing.z });
  }
  if (move.lifts) liftField(ctx, enemy, move);
  resolveAttack(ctx, {
    source: enemy, record: move, origin: { x: enemy.x, z: enemy.z }, facing: enemy.facing, aim, harmless: enemy.lie,
  });
  if (move.trail) layTrail(den, enemy, move);
  if (move.leaves) layPuddles(den, enemy, move, aim);
  if (move.echo) landAgain(den, enemy, move, aim);
  if (move.spent) spend(den, enemy);
}

/** Hit each living body that `reaches` says this step of a running move meets, once. */
function strikeMet({ ctx }, enemy, move, from, reaches) {
  for (const { body } of ctx.game.contestants) {
    if (body.dead || enemy.struck.includes(body.id) || !reaches(body)) continue;
    enemy.struck.push(body.id);
    applyEffects(ctx, { source: enemy, target: body, record: move, from });
  }
}

/** Run on along a charge, hitting each body in the way once each way. True when it is over. */
function runCharge(den, enemy, move, step) {
  const { ctx } = den;
  const { charge } = enemy;
  const { shape } = move;
  const from = { x: enemy.x, z: enemy.z };
  const length = Math.min(charge.left, shape.speed * step);
  let direction = { x: charge.dirX, z: charge.dirZ };
  if (shape.kind === 'loop') {
    charge.angle += (enemy.circleDir * length) / charge.radius;
    const next = pointAhead(charge, charge.angle, charge.radius);
    const gap = Math.max(1e-6, gapBetween(from, next));
    direction = { x: (next.x - from.x) / gap, z: (next.z - from.z) / gap };
    enemy.facing = Math.atan2(direction.x, direction.z);
  }
  const path = travel(enemy, direction, length, { radius: enemy.radius, collision: ctx.collision, as: 'monster' });
  enemy.x = path.x;
  enemy.z = path.z;
  enemy.moveSpeed = path.distance / step;
  charge.left -= path.distance;
  strikeMet(den, enemy, move, from, (body) => (
    [from, path].some((point) => inCircle(point, shape.width / 2, body) && canReach(ctx.collision, point, body))));
  if (!path.blocked && charge.left > 1e-6) return false;
  if (path.blocked && shape.wallStun) ctx.combat.applyStatus(enemy, 'stunned', shape.wallStun);
  if (!shape.returns || charge.back) return true;
  const gone = shape.distance - Math.max(0, charge.left);
  Object.assign(charge, { dirX: -charge.dirX, dirZ: -charge.dirZ, left: gone, back: true });
  enemy.facing = Math.atan2(charge.dirX, charge.dirZ);
  enemy.struck = [];
  return false;
}

/** Go on round a whirl, a little wider all the time, hitting each body it meets once each time round. True when it is over, or it has met a wall: it is dizzy then. */
function runWhirl(den, enemy, move, step) {
  const { ctx } = den;
  const { charge } = enemy;
  const { least, most, speed, width, dizzy } = move.shape;
  const out = () => least + (most - least) * (1 - Math.max(0, charge.left) / charge.whole);
  const turn = Math.min(charge.left, (speed * step) / Math.max(1, out())); // Near its middle it is a matter of turning.
  charge.left -= turn;
  charge.angle += enemy.circleDir * turn;
  const round = Math.floor((charge.whole - charge.left) / (Math.PI * 2));
  if (round > charge.round) Object.assign(enemy, { struck: [] });
  charge.round = round;
  const next = pointAhead(charge, charge.angle, out());
  const from = { x: enemy.x, z: enemy.z };
  const length = gapBetween(from, next);
  const path = length > 1e-6 ? travel(enemy, { x: (next.x - from.x) / length, z: (next.z - from.z) / length }, length, { radius: enemy.radius, collision: ctx.collision, as: 'monster' }) : { ...from, distance: 0, blocked: false };
  Object.assign(enemy, { x: path.x, z: path.z, moveSpeed: path.distance / step, facing: Math.atan2(Math.sin(charge.angle), Math.cos(charge.angle)) });
  strikeMet(den, enemy, move, from, (body) => inCircle(enemy, width / 2, body) && canReach(ctx.collision, enemy, body));
  if (!path.blocked && charge.left > 1e-6) return false;
  ctx.combat.applyStatus(enemy, 'stunned', dizzy);
  enemy.attackCooldown = Math.max(enemy.attackCooldown, dizzy + LIVE_MONSTERS[enemy.kind].rest);
  return true;
}

/** Go on down the line of a dance. True when it is over. */
function runLegs(den, enemy, move, step) {
  return runDance(den, enemy, move, step, (from, reaches) => strikeMet(den, enemy, move, from, reaches));
}

/** Who runs a move that goes somewhere, by its shape. */
const RUNS = Object.freeze({ charge: runCharge, loop: runCharge, whirl: runWhirl, dance: runLegs });

/** Turn a sweep on, hitting each body its strips pass once each way. True when it is over. */
function runSweep(den, enemy, move, step) {
  const { sweep } = enemy;
  const { shape } = move;
  if (sweep.hold > 0) {
    sweep.hold -= step;
    return false;
  }
  sweep.left -= step;
  enemy.facing += sweep.dir * shape.turn * step;
  strikeMet(den, enemy, move, enemy, (body) => linesOf(shape, enemy, enemy.facing).some((strip) => inLine(strip, body))
    && canReach(den.ctx.collision, enemy, body));
  if (shape.reverses && enemy.phase >= ENRAGED_PHASE && !sweep.turned && sweep.left <= shape.seconds / 2) {
    Object.assign(sweep, { dir: -sweep.dir, hold: SWEEP_TURN_SECONDS, turned: true, left: shape.seconds });
    enemy.struck = [];
  }
  return sweep.left <= 1e-6;
}

/** What it walks at now: its own speed, quicker enraged, called or unwatched. */
function strideOf(den, enemy) {
  const { speed, enrage, shy } = LIVE_MONSTERS[enemy.kind];
  if (shy) enemy.watched = isWatched(enemy, den.contestants, (body) => canReach(den.ctx.collision, enemy, body));
  return speed * quickerBy(enemy) * secondPace(enemy) * (enemy.enraged ? enrage : 1) * (enemy.hastened > 0 ? HASTENED_PACE : 1)
    * (shy ? shy[enemy.watched ? 'watched' : 'unwatched'] : 1);
}

/** Stand between a foe and the nearest ally. False when there is nobody to stand before. */
function standBetween(den, enemy, target, pace, step) {
  const ward = wardOf(den, enemy) ?? alliesOf(den, enemy).reduce((best, other) => (
    best && gapBetween(best, target) <= gapBetween(other, target) ? best : other), null);
  if (!ward) return false;
  const spot = clampToRange(ward, target, Math.max(0, Math.min(1.6, gapBetween(ward, target) - 1)));
  if (gapBetween(enemy, spot) > 0.3) den.moveToward(enemy, spot.x, spot.z, pace, step, 0.15);
  else enemy.moveSpeed = 0;
  return true;
}

/** Stand on the far side of the nearest ally from a foe. False when there is nobody to stand behind. */
function standBehind(den, enemy, target, pace, step) {
  const cover = alliesOf(den, enemy).filter(({ kind }) => !LIVE_MONSTERS[kind]?.behind).reduce((best, other) => (
    best && gapBetween(best, enemy) <= gapBetween(other, enemy) ? best : other), null);
  if (!cover) return false;
  const spot = pointAhead(cover, facingTo(target, cover), cover.radius + enemy.radius + 0.7);
  if (gapBetween(enemy, spot) > 0.3 && den.ctx.collision.isFree(spot.x, spot.z, enemy.radius)) den.moveToward(enemy, spot.x, spot.z, pace, step, 0.15);
  else enemy.moveSpeed = 0;
  return true;
}

/**
 * Be somewhere else at once: as far from a foe as `far`, where it can still be seen, and on its own ground:
 * a river stops nobody's sight. False when there is nowhere.
 */
function slip(den, enemy, target, { again, far }) {
  const { collision, events } = den.ctx;
  const away = facingTo(target, enemy);
  const turn = den.rng.float(1.2, 2.4) * (den.rng.chance(0.5) ? 1 : -1);
  for (const by of [turn, -turn, turn + Math.PI, 0]) {
    const spot = lastInSight(collision, target, pointAhead(target, away + by, far));
    if (gapBetween(spot, target) < far * 0.6 || !collision.isFree(spot.x, spot.z, enemy.radius) || !isItsGround(den.ctx, enemy, spot)) continue;
    const from = { fromX: enemy.x, fromZ: enemy.z };
    Object.assign(enemy, { x: spot.x, z: spot.z, slipIn: again, facing: facingTo(spot, target), moveSpeed: 0 });
    events?.emit('slipped', { enemyId: enemy.id, ...from, x: spot.x, z: spot.z });
    return true;
  }
  return false;
}

/** Stand in line behind whoever is before it, or at its post, and look on. */
function waitItsTurn(den, enemy, target, step) {
  const { speed, queues } = LIVE_MONSTERS[enemy.kind];
  const ahead = aheadOf(den, enemy);
  const spot = ahead ? pointAhead(ahead, facingTo(target, ahead), ahead.radius + enemy.radius + queues.gap) : { x: enemy.homeX, z: enemy.homeZ };
  if (gapBetween(enemy, spot) > 0.3 && den.ctx.collision.isFree(spot.x, spot.z, enemy.radius)) den.moveToward(enemy, spot.x, spot.z, speed, step, 0.15);
  else enemy.moveSpeed = 0;
  turnTo(enemy, facingTo(enemy, target), step);
}

/** Go to whatever is alight, and round it. False when nothing is, and for whoever does not care. */
function goToLight(den, enemy, target, pace, step) {
  const { drawn } = LIVE_MONSTERS[enemy.kind];
  const light = drawn ? lightFor(den, enemy, target) : null;
  if (!light) return false;
  const spot = light === target ? target : pointAhead(light, facingTo(light, enemy) + enemy.circleDir * 0.5, 0.9);
  den.moveToward(enemy, spot.x, spot.z, pace * drawn.pace, step, light === target ? enemy.radius + target.radius + 0.3 : 0.15);
  return true;
}

/** Run for the cover it has picked, and keep still under it. False for whoever is not running from the Cook. */
function scuttle(den, enemy, target, step) {
  const refuge = den.ctx.cook?.refugeOf(enemy);
  if (!refuge) return false;
  if (gapBetween(enemy, refuge) > refuge.radius * 0.3) den.moveToward(enemy, refuge.x, refuge.z, refuge.pace, step, refuge.radius * 0.25);
  else {
    enemy.moveSpeed = 0;
    turnTo(enemy, facingTo(enemy, target), step);
  }
  return true;
}

/** Where a monster would rather be while it waits: circling, at its distance, or up against its target. */
function stand(den, enemy, target, distance, step) {
  const { orbit, between, behind, carries, ...live } = LIVE_MONSTERS[enemy.kind];
  const keep = enemy.load ? carries.keep : live.keep; // With something under its arm it would sooner be off.
  const pace = strideOf(den, enemy);
  const seen = canReach(den.ctx.collision, enemy, target);
  const away = facingTo(target, enemy);
  if (goToLight(den, enemy, target, pace, step) || (between && standBetween(den, enemy, target, pace, step)) || (behind && standBehind(den, enemy, target, pace, step))) {
    // It has somewhere to be.
  } else if (pace > 0 && orbit !== null && enemy.attackCooldown > 0.2 && distance < orbit + 1.5 && seen) {
    const spot = pointAhead(target, away + enemy.circleDir * 0.5, orbit);
    const was = { x: enemy.x, z: enemy.z };
    den.moveToward(enemy, spot.x, spot.z, pace, step, 0.15);
    if (gapBetween(was, enemy) < pace * step * 0.2) enemy.circleDir *= -1;
  } else if (pace > 0 && keep > 0 && distance < keep - 1 && seen) {
    const spot = pointAhead(enemy, away, 1.2);
    if (den.ctx.collision.isFree(spot.x, spot.z, enemy.radius)) den.moveToward(enemy, spot.x, spot.z, pace * 0.8, step, 0.1);
    else enemy.moveSpeed = 0;
  } else if (pace > 0 && (!seen || distance > Math.max(keep, enemy.radius + target.radius + 0.35))) {
    den.moveToward(enemy, target.x, target.z, pace, step, 0.2);
  } else {
    enemy.moveSpeed = 0;
  }
  if (seen) turnTo(enemy, facingTo(enemy, target), step);
}

/** Whether it is where a move is made from. If not, it goes there: to whoever needs help, or to a lamp. */
function isInPlace(den, enemy, move, step) {
  if (move.shape.kind === 'aid') return reachAlly(den, enemy, move, step);
  return !move.dims || reachLamp(den, enemy, move, strideOf(den, enemy) * 1.2, step);
}

/** Go to whoever needs help. True once near enough to give it. */
function reachAlly(den, enemy, move, step) {
  const ally = helped(den, enemy, move);
  if (!ally || gapBetween(enemy, ally) <= move.shape.range + ally.radius) return true;
  den.moveToward(enemy, ally.x, ally.z, LIVE_MONSTERS[enemy.kind].speed * 1.2, step, move.shape.range * 0.8);
  return false;
}

function checkRage({ ctx }, enemy) {
  const { enrage, name, signature, act } = LIVE_MONSTERS[enemy.kind];
  if (!enrage || act?.second || enemy.enraged || enemy.hp > enemy.maxHp / 2) return;
  enemy.enraged = true;
  enemy.phase = ENRAGED_PHASE;
  if (signature) enemy.queued = { move: signature, wait: 0, near: false };
  ctx.events?.emit('bossPhase', { enemyId: enemy.id, kind: enemy.kind, name, phase: 2, x: enemy.x, z: enemy.z });
}

/** Whether one that lies folded stays so this step. As it opens, it goes for whoever woke it. */
function staysFolded(den, enemy, distance, step) {
  const { folds } = LIVE_MONSTERS[enemy.kind];
  if (!enemy.folded) return false;
  enemy.moveSpeed = 0;
  enemy.foldedFor += step;
  const alone = !alliesOf(den, enemy).some(({ folded }) => !folded);
  if (enemy.hp >= enemy.maxHp && distance > folds.near && enemy.foldedFor < (alone ? 1.5 : folds.seconds)) return true;
  enemy.folded = false;
  enemy.queued = { move: folds.opens, wait: 0, near: true };
  enemy.attackCooldown = 0;
  den.ctx.events?.emit('monsterUnfolds', { enemyId: enemy.id, kind: enemy.kind, x: enemy.x, z: enemy.z });
  return false;
}

/** Someone has hurt it enough to stop what it was doing: it falls over instead. */
function breaksOff(den, enemy, move) {
  if (!move.breakable || enemy.hp > enemy.breakAt) return false;
  Object.assign(enemy, { attack: null, telegraph: 0, breakAt: null });
  setState(enemy, 'chase');
  den.ctx.combat.applyStatus(enemy, 'stunned', move.breakable.stun);
  den.ctx.events?.emit('bossBroken', { enemyId: enemy.id, kind: enemy.kind, attack: move.name, x: enemy.x, z: enemy.z });
  return true;
}

/** On its round: to each stop, a while there, and then out. It fights nobody, and nobody gets in its way. */
function runErrand(den, enemy, step) {
  const { errand } = enemy;
  if (errand.pause !== null) {
    enemy.moveSpeed = 0;
    errand.pause -= step * paceOf(enemy);
    if (errand.pause > 0) return;
    errand.pause = null;
    errand.stops.shift();
  }
  const [stop] = errand.stops;
  den.moveToward(enemy, stop.x, stop.z, LIVE_MONSTERS[enemy.kind].speed, step, AT_STOP * 0.8);
  if (gapBetween(enemy, stop) > AT_STOP) return;
  if (errand.stops.length === 1) den.leave(enemy);
  else errand.pause = LIVE_MONSTERS[enemy.kind].errand.pause;
}

/** Count down to whoever fell getting up again. */
function raiseFallen(den, enemy, step) {
  if (enemy.fallen.length === 0) return;
  for (const one of enemy.fallen) one.left -= step;
  for (const one of enemy.fallen.filter(({ left }) => left <= 0)) den.sendBack(enemy, one);
  enemy.fallen = enemy.fallen.filter(({ left }) => left > 0);
}

/** One that `counts` promises, at nothing, what its room is then for. */
function countToNothing({ ctx }, enemy, { counts = null }, step) {
  if (!counts || enemy.queued) return;
  const move = stepCount(enemy, counts, ctx.gravity.isLightRoom(enemy.roomId), step);
  if (move) enemy.queued = { move, wait: 0, near: false };
}

function countDown(enemy, step, haste) {
  const quick = haste * strikePaceOf(enemy) * (enemy.hastened > 0 ? HASTENED_PACE : 1);
  for (const id of Object.keys(enemy.cooldowns)) enemy.cooldowns[id] = Math.max(0, enemy.cooldowns[id] - step * quick);
  enemy.hastened = Math.max(0, enemy.hastened - step);
  enemy.hushed = Math.max(0, enemy.hushed - step);
  enemy.slipIn = Math.max(0, enemy.slipIn - step);
}

/** One step of an awake monster with someone to fight. */
export function updateMonster(den, enemy, target, distance, step) {
  const live = LIVE_MONSTERS[enemy.kind];
  const haste = enemy.enraged ? live.enrage : 1;
  checkRage(den, enemy);
  countDown(enemy, step, haste);
  raiseFallen(den, enemy, step);
  if (enemy.errand) {
    setState(enemy, 'chase');
    runErrand(den, enemy, step);
    return;
  }
  countToNothing(den, enemy, live, step);
  if (staysFolded(den, enemy, distance, step)) return;
  const move = moveNow(enemy);

  switch (enemy.state) {
    case 'windup': {
      if (breaksOff(den, enemy, move)) break;
      enemy.stateTime += step * haste * paceOf(enemy);
      enemy.telegraph = Math.min(1, enemy.stateTime / move.windup);
      takeAim(enemy, target, step, move);
      if (enemy.stateTime >= move.windup) release(den, enemy, move);
      break;
    }
    case 'swing': {
      enemy.stateTime += step;
      let over;
      if (enemy.charge) {
        over = RUNS[move.shape.kind](den, enemy, move, step);
        enemy.swingProgress = 1 - Math.max(0, enemy.charge.left) / (enemy.charge.whole ?? move.shape.distance);
      } else if (enemy.sweep) {
        over = runSweep(den, enemy, move, step);
        enemy.swingProgress = Math.min(1, 1 - enemy.sweep.left / move.shape.seconds);
      } else {
        enemy.swingProgress = Math.min(1, enemy.stateTime / 0.18);
        over = enemy.swingProgress >= 1;
      }
      if (!over) break;
      setState(enemy, 'recover');
      enemy.charge = null;
      enemy.sweep = null;
      enemy.moveSpeed = 0;
      if (move.then && !enemy.queued && enemy.phase >= (move.then.phase ?? 1)) enemy.queued = { move: move.then.move, wait: 0, near: false };
      break;
    }
    case 'recover':
      enemy.stateTime += step * haste;
      enemy.swingProgress = 0;
      if (enemy.stateTime < move.recovery) break;
      if (move.grows) sungOut(den, enemy);
      setState(enemy, 'chase');
      enemy.attackCooldown = Math.max(enemy.attackCooldown, live.rest * den.rng.float(0.8, 1.2) / haste);
      enemy.attack = null;
      break;
    default: {
      if (enemy.state !== 'chase') setState(enemy, 'chase');
      enemy.stateTime += step;
      enemy.telegraph = 0;
      enemy.charge = null;
      enemy.sweep = null;
      enemy.guarding = live.armoured && enemy.guardBrokenTimer <= 0 && !(live.floats && den.ctx.gravity.isLight(enemy));
      if (enemy.waiting) {
        waitItsTurn(den, enemy, target, step);
        break;
      }
      if (scuttle(den, enemy, target, step)) break;
      if (live.slips && enemy.slipIn <= 0 && distance < live.slips.near && slip(den, enemy, target, live.slips)) break;
      const opening = enemy.lastMove === null && enemy.queued !== null; // A boss's first move is the one it promised.
      const ready = enemy.attackCooldown <= 0 && enemy.hushed <= 0 && !opening && isOnBeat(den, enemy);
      const next = takeQueued(enemy, distance, step) ?? (ready ? pickMove(den, enemy, target, distance) : null);
      if (!next) stand(den, enemy, target, distance, step);
      else if (isInPlace(den, enemy, next, step)) startMove(den, enemy, next, target);
    }
  }
}
