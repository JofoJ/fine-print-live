// What runs a monster of the live content: it stands off or closes in, picks one of
// its moves, warns, attacks and recovers. The moves are data, in content/live/monsters.js.
//
// `den` is what the EnemySystem lends it: { ctx, rng, enemies, moveToward, sendIn }.

import { resolveAttack } from './attacks.js';
import { LIVE_MONSTERS, moveOf } from './content/live/monsters.js';
import { applyEffects } from './effects.js';
import { paceOf } from './pace.js';
import { canReach, clampToRange, inCircle, pointAhead, travel } from './shapes.js';

/** The seconds before a move lands in which it no longer follows its target. */
const SETTLED = 0.35;
const TURN_RATE = 9;
const HURT_SHARE = 0.75; // An ally below this share of its Health is worth helping.
const TRAIL_STEP = 1.1;

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const facingTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

function setState(enemy, state) {
  enemy.state = state;
  enemy.stateTime = 0;
}

function turnTo(enemy, facing, step) {
  const off = Math.atan2(Math.sin(facing - enemy.facing), Math.cos(facing - enemy.facing));
  const turned = enemy.facing + off * (1 - Math.exp(-TURN_RATE * step));
  enemy.facing = Math.atan2(Math.sin(turned), Math.cos(turned));
}

/** The other monsters of its room, or of the practice room. */
function alliesOf({ enemies }, enemy) {
  return [...enemies.values()].filter((other) => other !== enemy && other.alive && !other.held && other.roomId === enemy.roomId);
}

/** Who a helping move would help now, or null: the worst off of those it may. */
function helped(den, enemy, { shape }) {
  return alliesOf(den, enemy)
    .filter(({ kind, hp, maxHp }) => (!shape.only || kind === shape.only) && hp < maxHp * HURT_SHARE)
    .reduce((worst, other) => (worst && worst.hp / worst.maxHp <= other.hp / other.maxHp ? worst : other), null);
}

/** Whether a move that would help nobody sends others in instead. */
function maySendIn(den, enemy, { shape }) {
  return Boolean(shape.sendsIn) && enemy.sentIn < shape.sendsIn.times
    && !alliesOf(den, enemy).some(({ kind }) => kind === shape.only);
}

function isUsable(den, enemy, target, distance, move) {
  if ((enemy.cooldowns[move.id] ?? 0) > 0) return false;
  if (move.shape.kind === 'aid') return helped(den, enemy, move) !== null || maySendIn(den, enemy, move);
  if (move.hits === 'allies') return alliesOf(den, enemy).length > 0 || enemy.hp < enemy.maxHp;
  return distance >= move.from && distance <= move.to && canReach(den.ctx.collision, enemy, target);
}

/** The next move: help comes first, and the same attack twice only when there is no other. */
function pickMove(den, enemy, target, distance) {
  const usable = LIVE_MONSTERS[enemy.kind].moves.filter((move) => isUsable(den, enemy, target, distance, move));
  const help = usable.find((move) => move.shape.kind === 'aid' || move.hits === 'allies');
  if (help) return help;
  const fresh = usable.filter(({ id }) => id !== enemy.lastMove);
  const pool = fresh.length > 0 ? fresh : usable;
  return pool.length > 0 ? den.rng.pick(pool) : null;
}

function startMove(den, enemy, move, target) {
  setState(enemy, 'windup');
  const ally = move.shape.kind === 'aid' ? helped(den, enemy, move) : null;
  Object.assign(enemy, {
    move: move.id,
    lastMove: move.id,
    attack: { name: move.name, type: move.shape.kind },
    allyId: ally?.id ?? null,
    aimX: target.x,
    aimZ: target.z,
    telegraph: 0,
    windupDuration: move.windup,
    lie: move.lies ? den.rng.int(0, move.shape.marks - 1) : null,
    struck: [],
    guarding: false,
    moveSpeed: 0,
  });
  enemy.cooldowns[move.id] = move.cooldown;
  den.ctx.events?.emit(enemy.boss ? 'bossWindup' : 'enemyWindup', {
    enemyId: enemy.id, kind: enemy.kind, attack: move.name, x: enemy.x, z: enemy.z, duration: move.windup,
  });
}

/** Follow the target with the aim until the move has settled. */
function takeAim(enemy, target, step, move) {
  if ((1 - enemy.telegraph) * move.windup <= SETTLED) return;
  turnTo(enemy, facingTo(enemy, target), step * 2);
  const aim = move.shape.range > 0 ? clampToRange(enemy, target, move.shape.range) : target;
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

function giveAid(den, enemy, move) {
  const ally = den.enemies.get(enemy.allyId);
  if (ally?.alive) {
    applyEffects(den.ctx, { source: enemy, target: ally, record: move, from: enemy });
    return;
  }
  if (!maySendIn(den, enemy, move)) return;
  enemy.sentIn += 1;
  for (let i = 0; i < move.shape.sendsIn.count; i += 1) den.sendIn(enemy, move.shape.sendsIn.kind, i === 0 ? -1 : 1);
}

function release(den, enemy, move) {
  setState(enemy, 'swing');
  enemy.telegraph = 0;
  enemy.swingProgress = 0;
  const { ctx } = den;
  const aim = { x: enemy.aimX, z: enemy.aimZ };
  ctx.events?.emit('enemySwing', {
    enemyId: enemy.id, kind: enemy.kind, attack: move.name, x: enemy.x, z: enemy.z, facing: enemy.facing,
  });
  if (move.shape.kind === 'charge') {
    enemy.charge = { dirX: Math.sin(enemy.facing), dirZ: Math.cos(enemy.facing), left: move.shape.distance, back: false };
    return;
  }
  if (move.shape.kind === 'aid') {
    giveAid(den, enemy, move);
    return;
  }
  if (move.leaps) {
    const landing = travel(enemy, { x: Math.sin(facingTo(enemy, aim)), z: Math.cos(facingTo(enemy, aim)) }, gapBetween(enemy, aim), {
      radius: enemy.radius, collision: ctx.collision, as: 'monster',
    });
    Object.assign(enemy, { x: landing.x, z: landing.z });
  }
  resolveAttack(ctx, {
    source: enemy, record: move, origin: { x: enemy.x, z: enemy.z }, facing: enemy.facing, aim, harmless: enemy.lie,
  });
  if (move.trail) layTrail(den, enemy, move);
}

/** Run on along a charge, hitting each body in the way once each way. True when it is over. */
function runCharge({ ctx }, enemy, move, step) {
  const { charge } = enemy;
  const { shape } = move;
  const from = { x: enemy.x, z: enemy.z };
  const path = travel(enemy, { x: charge.dirX, z: charge.dirZ }, Math.min(charge.left, shape.speed * step), {
    radius: enemy.radius, collision: ctx.collision, as: 'monster',
  });
  enemy.x = path.x;
  enemy.z = path.z;
  enemy.moveSpeed = path.distance / step;
  charge.left -= path.distance;
  for (const { body } of ctx.game.contestants) {
    if (body.dead || enemy.struck.includes(body.id)) continue;
    const within = [from, path].some((point) => inCircle(point, shape.width / 2, body) && canReach(ctx.collision, point, body));
    if (!within) continue;
    enemy.struck.push(body.id);
    applyEffects(ctx, { source: enemy, target: body, record: move, from });
  }
  if (!path.blocked && charge.left > 1e-6) return false;
  if (path.blocked && shape.wallStun) ctx.combat.applyStatus(enemy, 'stunned', shape.wallStun);
  if (!shape.returns || charge.back) return true;
  const gone = shape.distance - Math.max(0, charge.left);
  Object.assign(charge, { dirX: -charge.dirX, dirZ: -charge.dirZ, left: gone, back: true });
  enemy.facing = Math.atan2(charge.dirX, charge.dirZ);
  enemy.struck = [];
  return false;
}

/** Where a monster would rather be while it waits: circling, at its distance, or up against its target. */
function stand(den, enemy, target, distance, step) {
  const { keep, orbit, speed } = LIVE_MONSTERS[enemy.kind];
  const pace = speed * paceOf(enemy) * (enemy.enraged ? LIVE_MONSTERS[enemy.kind].enrage : 1);
  const seen = canReach(den.ctx.collision, enemy, target);
  const away = facingTo(target, enemy);
  if (pace > 0 && orbit !== null && enemy.attackCooldown > 0.2 && distance < orbit + 1.5 && seen) {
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

/** Go to whoever needs help. True once near enough to give it. */
function reachAlly(den, enemy, move, step) {
  const ally = helped(den, enemy, move);
  if (!ally || gapBetween(enemy, ally) <= move.shape.range + ally.radius) return true;
  den.moveToward(enemy, ally.x, ally.z, LIVE_MONSTERS[enemy.kind].speed * 1.2 * paceOf(enemy), step, move.shape.range * 0.8);
  return false;
}

function checkRage({ ctx }, enemy) {
  const { enrage, name } = LIVE_MONSTERS[enemy.kind];
  if (!enrage || enemy.enraged || enemy.hp > enemy.maxHp / 2) return;
  enemy.enraged = true;
  enemy.phase = 2;
  ctx.events?.emit('bossPhase', { enemyId: enemy.id, kind: enemy.kind, name, phase: 2, x: enemy.x, z: enemy.z });
}

/** One step of an awake monster with someone to fight. */
export function updateMonster(den, enemy, target, distance, step) {
  const live = LIVE_MONSTERS[enemy.kind];
  const haste = enemy.enraged ? live.enrage : 1;
  checkRage(den, enemy);
  for (const id of Object.keys(enemy.cooldowns)) enemy.cooldowns[id] = Math.max(0, enemy.cooldowns[id] - step * haste);
  const move = moveOf(enemy.kind, enemy.move);

  switch (enemy.state) {
    case 'windup': {
      enemy.stateTime += step * haste * paceOf(enemy);
      enemy.telegraph = Math.min(1, enemy.stateTime / move.windup);
      takeAim(enemy, target, step, move);
      if (enemy.stateTime >= move.windup) release(den, enemy, move);
      break;
    }
    case 'swing': {
      enemy.stateTime += step;
      const running = move.shape.kind === 'charge';
      enemy.swingProgress = running ? 1 - enemy.charge.left / move.shape.distance : Math.min(1, enemy.stateTime / 0.18);
      if (running ? !runCharge(den, enemy, move, step) : enemy.swingProgress < 1) break;
      setState(enemy, 'recover');
      enemy.charge = null;
      enemy.moveSpeed = 0;
      break;
    }
    case 'recover':
      enemy.stateTime += step * haste;
      enemy.swingProgress = 0;
      if (enemy.stateTime < move.recovery) break;
      setState(enemy, 'chase');
      enemy.attackCooldown = Math.max(enemy.attackCooldown, live.rest * den.rng.float(0.8, 1.2) / haste);
      enemy.attack = null;
      break;
    default: {
      if (enemy.state !== 'chase') setState(enemy, 'chase');
      enemy.stateTime += step;
      enemy.telegraph = 0;
      enemy.charge = null;
      enemy.guarding = live.armoured && enemy.guardBrokenTimer <= 0;
      const next = enemy.attackCooldown > 0 ? null : pickMove(den, enemy, target, distance);
      if (!next) stand(den, enemy, target, distance, step);
      else if (next.shape.kind !== 'aid' || reachAlly(den, enemy, next, step)) startMove(den, enemy, next, target);
    }
  }
}
