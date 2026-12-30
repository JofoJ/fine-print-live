// What No Strings' crew of Floor 15 do besides their moves, as content/live/monsters.js lists it: `sentBack`, `holds`,
// `keepsTime`, `wards`, `gives`, `louder` and the shape `dance`. Each is data there and one rule here, and what a monster
// keeps for it is plain data on the monster:
//   parcels   what it has given out that lies there, each { id, x, z, left }: the zones of its own that can be sent back
//   holding   whom it has its arms round, { id, left, next }, or null
//   beat      the seconds until it counts again
//   ward      the id of whom it stands before
//   balloon   the seconds somebody still has a balloon for
//   loud      how many notes it has got through since anybody stopped one
// The Warm-Up Act has a file of its own, doubleAct.js, and so has the Other Host, otherHost.js.

import { LIVE_MONSTERS, moveOf } from './content/live/monsters.js';
import { BALLOON } from './content/live/monsterTuning.js';
import { resolveAttack } from './attacks.js';
import { hasStatus } from './statuses.js';
import { carry, travel } from './shapes.js';

/** Seconds that a parcel is in the air first, when nobody can knock it anywhere, and those it takes to go back. */
export const PARCEL_LANDS = 0.6;
const BACK_SECONDS = 0.55;
export const PARCEL_RADIUS = 0.55;
/** What a parcel that has been sent back is drawn by. It is nobody's warning. */
export const SENT_BACK = 'sent_back';
/** How far whoever is held stands from whoever holds them, from edge to edge. */
const HELD_GAP = 0.05;
/** How far to one side of its foe each leg of a dance after the first is aimed, and how far round it goes, in radians. */
const DANCE = Object.freeze({ aside: 1, round: 2.3 });
const EPSILON = 1e-6;

const liveOf = ({ kind }) => LIVE_MONSTERS[kind];
const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const roomMates = (enemies, enemy) => [...enemies.values()].filter((other) => other !== enemy && other.alive && !other.held && other.roomId === enemy.roomId);

/** What a new one of a kind keeps for its traits, or nothing for a kind that has none. */
export function propsOf({ moves, holds, keepsTime, wards, louder }) {
  return {
    ...(moves.some(({ sentBack }) => sentBack) && { parcels: [] }),
    ...(holds && { holding: null }),
    ...(keepsTime && { beat: keepsTime.every }),
    ...(wards && { ward: null }),
    ...(louder && { loud: 0 }),
  };
}

function tell({ events }, name, { id, kind, roomId, x, z }, more) {
  events?.emit(name, { enemyId: id, kind, roomId, x, z, ...more });
}

// ---- The parcel ----------------------------------------------------------------

/** What of a monster's lies there to be sent back. It is the zone that counts down, which nobody else needs to know of. */
function stepParcels({ ctx: { fields } }, enemy) {
  if (enemy.parcels.length === 0 && fields.zones.length === 0) return;
  enemy.parcels = fields.zones
    .filter((zone) => zone.sourceId === enemy.id && zone.side === enemy.side && !zone.harmless && zone.time >= PARCEL_LANDS && moveOf(enemy.kind, zone.skillId)?.sentBack)
    .map(({ id, x, z, delay, time }) => ({ id, x, z, left: delay - time }));
}

/** End a parcel where it lies, with no harm to anybody. */
function putOut({ fields }, id) {
  const zone = fields.zones.find((each) => each.id === id);
  if (!zone) return null;
  Object.assign(zone, { harmless: true, delay: Math.min(zone.delay, zone.time) }); // It is over on its next step.
  return zone;
}

/** Somebody has hit a parcel: back it goes to whoever gave it, and goes off there. */
export function sendBack(ctx, enemy, parcelId, by) {
  const zone = putOut(ctx, parcelId);
  if (!zone) return;
  enemy.parcels = enemy.parcels.filter(({ id }) => id !== parcelId);
  const { share, radius } = moveOf(enemy.kind, zone.skillId).sentBack;
  ctx.fields.spawnZone({
    source: { id: by.id, side: by.side, x: zone.x, z: zone.z },
    record: {
      id: SENT_BACK, name: 'Sent Back', hits: 'foes', heavy: false, hitPause: 0.05, shake: 0.2,
      shape: { kind: 'circle', range: 0, radius, delay: BACK_SECONDS, lobbed: true },
      effects: [{ kind: 'damage', type: 'blunt', amount: Math.round(enemy.maxHp * share), flat: true }, { kind: 'knockback', force: 6 }],
    },
    x: enemy.x, z: enemy.z,
  });
  ctx.events?.emit('parcelBack', { enemyId: enemy.id, kind: enemy.kind, by: by.id, x: zone.x, z: zone.z });
}

// ---- The hug --------------------------------------------------------------------

/** It has reached somebody: it stops there, and has them. */
function takeHold({ ctx, enemies }, enemy, id) {
  const { holds } = liveOf(enemy);
  if (enemy.holding || enemy.move !== holds.by || enemy.state !== 'swing') return;
  if ([...enemies.values()].some(({ alive, holding }) => alive && holding?.id === id)) return; // One at a time.
  enemy.holding = { id, left: holds.seconds, next: holds.every };
  tell(ctx, 'hugged', enemy, { id });
}

/** Let go. One that was made to stands there a moment with its arms empty. */
function letGo({ ctx }, enemy, isBroken) {
  const { id } = enemy.holding;
  enemy.holding = null;
  if (isBroken) ctx.combat.applyStatus(enemy, 'stunned', liveOf(enemy).holds.let);
  tell(ctx, 'hugEnds', enemy, { id, broken: isBroken });
}

function stepHug(den, enemy, step) {
  const { holding } = enemy;
  if (!holding) return;
  const { ctx } = den;
  const { holds } = liveOf(enemy);
  const body = ctx.combat.byId(holding.id);
  holding.left -= step;
  if (!body?.alive || holding.left <= EPSILON || hasStatus(enemy, 'stunned')) {
    letGo(den, enemy, false);
    return;
  }
  // It does nothing else, and they go nowhere.
  Object.assign(enemy, { state: 'recover', stateTime: 0, charge: null, moveSpeed: 0, queued: null, swingProgress: 0 });
  const gap = gapBetween(body, enemy);
  const wish = enemy.radius + body.radius + HELD_GAP;
  if (gap > wish) carry(body, ((enemy.x - body.x) * (gap - wish)) / gap, ((enemy.z - body.z) * (gap - wish)) / gap, ctx.collision);
  holding.next -= step;
  if (holding.next > EPSILON) return;
  holding.next += holds.every;
  const record = moveOf(enemy.kind, holds.squeeze);
  resolveAttack(ctx, { source: enemy, record, origin: { x: enemy.x, z: enemy.z }, facing: enemy.facing });
}

/** Who has a contestant in its arms, or null. */
export const holderOf = (enemies, id) => [...enemies.values()].find(({ alive, holding }) => alive && holding?.id === id) ?? null;

// ---- The count ------------------------------------------------------------------

function stepBeat({ ctx }, enemy, step) {
  if (hasStatus(enemy, 'stunned') || enemy.stagger > 0) return; // It has lost count, and so has everybody.
  enemy.beat -= step;
  if (enemy.beat > EPSILON) return;
  enemy.beat += liveOf(enemy).keepsTime.every;
  tell(ctx, 'beat', enemy, { every: liveOf(enemy).keepsTime.every });
}

/** Whether a monster may begin a move of its own now: at any time, but in a room where somebody counts only as they do. */
export function isOnBeat({ enemies }, enemy) {
  for (const other of enemies.values()) {
    if (other.beat === undefined || !other.alive || other.held || other.roomId !== enemy.roomId || other === enemy) continue;
    const { every, open } = liveOf(other).keepsTime;
    return other.beat > every - open;
  }
  return true;
}

/** Whoever counted is beaten: the rest are out of step, and stand there. */
function loseStep({ ctx, enemies }, enemy) {
  const lost = roomMates(enemies, enemy).filter(({ boss }) => !boss);
  for (const other of lost) ctx.combat.applyStatus(other, 'stunned', liveOf(enemy).keepsTime.out);
  tell(ctx, 'outOfStep', enemy, { ids: lost.map(({ id }) => id) });
}

// ---- The letter -----------------------------------------------------------------

/** Whom a letter stands before: whoever was hit last, as long as they stand. Null for one with nobody in particular. */
export function wardOf({ enemies }, enemy) {
  if (!enemy.ward) return null;
  const ward = enemies.get(enemy.ward);
  return ward?.alive && !ward.held && ward.roomId === enemy.roomId ? ward : null;
}

// ---- Balloons -------------------------------------------------------------------

/** Give an ally a balloon. */
export function handOut({ ctx }, enemy, ally, seconds) {
  ally.balloon = seconds;
  tell(ctx, 'balloonGiven', enemy, { to: ally.id });
}

/** Whoever handed them out is beaten: up they all go. */
function letFly({ ctx, enemies }, enemy) {
  const had = roomMates(enemies, enemy).filter(({ balloon }) => balloon > 0);
  for (const other of had) other.balloon = 0;
  if (had.length > 0) tell(ctx, 'balloonsUp', enemy, { ids: had.map(({ id }) => id) });
}

// ---- The note --------------------------------------------------------------------

/** The shape of a move that `grows`, for as loud as its singer is by now, or null for one that is as it is written. */
export function grownShape(enemy, move) {
  const { louder } = liveOf(enemy);
  if (!louder || !move.grows || !(enemy.loud > 0)) return null;
  const by = 1 + louder.wider * enemy.loud;
  const { shape } = move;
  return { ...shape, ...(shape.radius && { radius: shape.radius * by }), ...(shape.kind === 'cone' && { range: shape.range * by }) };
}

/** She has got through one. */
export function sungOut({ ctx }, enemy) {
  const { louder } = liveOf(enemy);
  if (!louder || enemy.loud >= louder.most) return;
  enemy.loud += 1;
  tell(ctx, 'louder', enemy, { loud: enemy.loud });
}

function stepNote({ ctx }, enemy) {
  if (enemy.loud === 0 || !(hasStatus(enemy, 'stunned') || enemy.hushed > 0)) return;
  enemy.loud = 0;
  tell(ctx, 'quietAgain', enemy, {});
}

// ---- The dance --------------------------------------------------------------------

/** Every leg of a dance, before the first step: the points it goes from and to, on ground that can be walked. */
export function danceFrom({ ctx: { collision } }, enemy, target, { legs, length }) {
  const points = [{ x: enemy.x, z: enemy.z }];
  const first = Math.atan2(target.x - enemy.x, target.z - enemy.z);
  for (let leg = 0; leg < legs; leg += 1) {
    const from = points.at(-1);
    const round = first + enemy.circleDir * DANCE.round * leg;
    const aim = leg === 0 ? target : { x: target.x + Math.sin(round) * DANCE.aside, z: target.z + Math.cos(round) * DANCE.aside };
    const gap = gapBetween(from, aim);
    const way = gap > EPSILON ? { x: (aim.x - from.x) / gap, z: (aim.z - from.z) / gap } : { x: Math.sin(round), z: Math.cos(round) };
    const { x, z } = travel(from, way, length, { radius: enemy.radius, collision, as: 'monster' });
    points.push({ x, z });
  }
  return points;
}

/** The strips of a dance from this leg on. */
export const legsOf = ({ width }, points, from = 0) => points.slice(from, -1).map((point, i) => {
  const next = points[from + i + 1];
  return { x: point.x, z: point.z, facing: Math.atan2(next.x - point.x, next.z - point.z), length: gapBetween(point, next) + width / 2, width };
});

/** What a dance that has begun keeps: which leg it is on, and how far it has to go. */
export function startDance(points) {
  let whole = 0;
  for (let i = 1; i < points.length; i += 1) whole += gapBetween(points[i - 1], points[i]);
  return { leg: 0, left: whole, whole: Math.max(EPSILON, whole) };
}

/** Go on along the line. `strike(from, reaches)` is told of each step. True when it is over. */
export function runDance({ ctx }, enemy, { shape }, step, strike) {
  const { charge, fit } = enemy;
  const from = { x: enemy.x, z: enemy.z };
  let far = shape.speed * step;
  while (far > EPSILON && charge.leg < fit.length - 1) {
    const to = fit[charge.leg + 1];
    const gap = gapBetween(enemy, to);
    const by = Math.min(gap, far);
    if (gap > EPSILON) {
      const [dirX, dirZ] = [(to.x - enemy.x) / gap, (to.z - enemy.z) / gap];
      Object.assign(enemy, { x: enemy.x + dirX * by, z: enemy.z + dirZ * by, facing: Math.atan2(dirX, dirZ) });
    }
    far -= by;
    charge.left -= by;
    if (gap - by > EPSILON) break;
    charge.leg += 1;
    enemy.struck = []; // Each leg is a chance of its own to be out of the way.
    far -= EPSILON;
  }
  enemy.moveSpeed = gapBetween(from, enemy) / step;
  strike(from, (body) => gapBetween(body, enemy) <= shape.width / 2 + body.radius);
  if (charge.leg < fit.length - 1) return false;
  tell(ctx, 'danceEnds', enemy, {});
  return true;
}

// ---- One step ---------------------------------------------------------------------

/** One step of the traits of an awake monster, whatever else it is doing. */
export function stepCrew(den, enemy, step) {
  if (enemy.balloon > 0) enemy.balloon = Math.max(0, enemy.balloon - step);
  if (enemy.parcels) stepParcels(den, enemy);
  if (enemy.holding) stepHug(den, enemy, step);
  if (enemy.beat !== undefined) stepBeat(den, enemy, step);
  if (enemy.loud) stepNote(den, enemy);
}

// ---- What a blow does ----------------------------------------------------------------

/** What a blow is multiplied by for who strikes it: more with a balloon, and more the louder she is. What a field deals is theirs who sent it. */
export function crewFactor(combat, source) {
  const from = source?.side === 'monster' ? combat.byId(source.id) : null;
  let factor = 1;
  if (from?.balloon > 0) factor *= BALLOON.hits;
  if (from?.loud > 0) factor *= 1 + liveOf(from).louder.harder * from.loud;
  return factor;
}

/** What the traits hear of what happens, for installTraits. */
export function hearCrew({ ctx, enemies }) {
  const den = { ctx, enemies };
  return {
    contestantHit({ id, sourceId, dot }) {
      const enemy = enemies.get(sourceId);
      if (enemy?.alive && enemy.holding === null && !dot) takeHold(den, enemy, id);
    },
    dodge({ id }) {
      const enemy = holderOf(enemies, id);
      if (enemy) letGo(den, enemy, true);
    },
    hit({ targetId, sourceId, side, dot }) {
      const struck = enemies.get(targetId);
      if (!struck || side !== 'contestant') return;
      if (struck.holding && !dot && struck.holding.id !== sourceId && struck.alive) letGo(den, struck, true);
      for (const other of enemies.values()) if (other.ward !== undefined && other !== struck && other.alive && struck.alive && other.roomId === struck.roomId) other.ward = targetId;
    },
    kill({ targetId }) {
      const enemy = enemies.get(targetId);
      if (!enemy || !liveOf(enemy)) return;
      for (const { id } of enemy.parcels ?? []) putOut(ctx, id); // There is nobody left it is from.
      if (enemy.holding) enemy.holding = null;
      if (enemy.beat !== undefined) loseStep(den, enemy);
      if (liveOf(enemy).moves.some(({ gives }) => gives)) letFly(den, enemy);
    },
  };
}
