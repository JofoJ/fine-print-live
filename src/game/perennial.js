// The rule of the Perennial, the last boss of Floor 13: beaten in one bed, it comes up in another.
// `perennial` of its kind says how:
//   share    how much of its Health it comes up with
//   times    how often it does at the most
//   after    the seconds it is under in between
// The beds are the lamps of its room that have a `bed`, as gardeners.js reads them. It stands in the middle
// of the bed, which the floor's own `beds` give, and not at the lamp beside it. It only ever comes up
// in one whose lamp is not lit, and never in the one it was just beaten in. Which bed is next is known, and
// shown, as it goes under: light that one and it has to take another. With none left it is dead. So that
// everybody sees it happen it comes up at least once: with every other bed lit, it puts one out for that,
// the first time and no other.
//
// While it is under it is `ebbed` and `held`, as a boss is that is out with the tide: nothing reaches it, it
// does nothing, and as it is alive its room cannot clear. No wait is without an end: a bed that is lit in
// time buys that bed's worth of seconds, and none once it has been under for LONGEST. All of it is plain
// data on the boss: `sown`, the post it was made at, `bed` and `nextBed`, the ids of two lamps, `nextAt`, where the next one is, `under` and `sunk`, the seconds still to go
// and those gone, `ups`, how often it has come up, and `wilts`, that the next end is its last.
//
// It is one monster all along. So it is paid for once, and its `kill` is told once, where it really ends.

import { LIVE_MONSTERS } from './content/live/monsters.js';
import { lampsIn, putOutLamp } from './gardeners.js';
import { carry } from './shapes.js';

/** A bed that is chosen late is seen for this long before anything comes up in it. */
const SHOWN = 1.2;
/** The most seconds under, however many beds are lit meanwhile. */
const LONGEST = 9;
/** Seconds after it is up before it does anything: it is seen first. */
const UP_SECONDS = 1.1;

const ruleOf = ({ kind }) => LIVE_MONSTERS[kind].perennial;
const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** What a new one of a kind keeps for this, or nothing for a kind that dies when it is beaten. */
export function rootsOf({ perennial }, { x, z }) {
  return perennial ? { sown: { x, z }, ebbed: false, bed: null, nextBed: null, nextAt: null, under: 0, sunk: 0, ups: 0, wilts: false } : {};
}

/** The beds of the room a monster is in, each a lamp. */
export const bedsOf = (ctx, { roomId }) => lampsIn(ctx, roomId).filter(({ bed }) => bed);

function tell({ events }, name, { id, kind, roomId }, more) {
  events?.emit(name, { enemyId: id, kind, roomId, ...more });
}

/** The middle of the bed that a lamp is for: the lamp itself, where no floor has drawn one. */
function middleOf({ beds }, { bed, roomId, x, z }) {
  const drawn = beds().find((each) => each.bed === bed && each.roomId === roomId);
  return drawn ? { x: drawn.x, z: drawn.z } : { x, z };
}

/** Put it in a bed, with its foot on ground that is free. */
function plantIn(den, enemy, bed) {
  const middle = middleOf(den, bed);
  const { x, z } = den.ctx.collision.resolveCircle(middle.x, middle.z, enemy.radius, { as: 'monster' });
  Object.assign(enemy, { bed: bed.id, x, z, homeX: x, homeZ: z, vx: 0, vz: 0, footing: null, strayed: 0 });
}

/**
 * Until its room is opened it waits in the bed nearest to its post that is not lit, or in the nearest of all
 * if they all are. It is always its post that counts, and not the bed it is in: which bed it is then hangs only
 * on which are lit, and a world that is loaded has it where the one that was played had it.
 */
export function waitInBed(den, enemy) {
  const beds = bedsOf(den.ctx, enemy);
  const dark = beds.filter(({ lit }) => !lit);
  if (beds.length === 0) return;
  const nearest = (dark.length > 0 ? dark : beds).reduce((best, bed) => (gapBetween(bed, enemy.sown) < gapBetween(best, enemy.sown) ? bed : best));
  if (nearest.id !== enemy.bed) plantIn(den, enemy, nearest);
}

/** The bed it is to come up in, or null if there is none for it. */
function chooseBed({ ctx, rng }, enemy) {
  const others = bedsOf(ctx, enemy).filter(({ id }) => id !== enemy.bed);
  const dark = others.filter(({ lit }) => !lit);
  if (dark.length > 0) return rng.pick(dark);
  if (enemy.ups > 0 || others.length === 0) return null;
  const bed = rng.pick(others);
  putOutLamp(ctx, bed.id, enemy.kind);
  return bed;
}

function stirIn(den, enemy, bed) {
  Object.assign(enemy, { nextBed: bed.id, nextAt: middleOf(den, bed) });
  tell(den.ctx, 'bossStirs', enemy, { lampId: bed.id, ...enemy.nextAt });
}

/** Put a boss under for so many seconds, in place of its death: out of reach, and done with whatever it was at. */
export function putUnder({ ctx }, enemy, seconds) {
  ctx.combat.clearStatuses(enemy);
  Object.assign(enemy, {
    ebbed: true, held: true, under: seconds, state: 'chase', stateTime: 0, move: null, attack: null, telegraph: 0, telegraphRadius: 0,
    swingProgress: 0, charge: null, sweep: null, queued: null, braced: false, breakAt: null, guarding: false, moveSpeed: 0, vx: 0, vz: 0, stagger: 0,
  });
}

/** And have it up again with a share of its Health. It does nothing for so many seconds: it is seen first. */
export function bringUp({ ctx }, enemy, share, wait) {
  ctx.combat.clearStatuses(enemy); // What was on the blow that beat it.
  Object.assign(enemy, { ebbed: false, held: false, under: 0, hp: Math.max(1, Math.round(enemy.maxHp * share)), attackCooldown: wait, stagger: 0, slowed: 0 });
}

/** Go under in place of dying. False for one that has nowhere to come up, or has done so as often as it may. */
export function goUnder(den, enemy) {
  const { times, after } = ruleOf(enemy);
  if (enemy.wilts || enemy.ups >= times) return false;
  const bed = chooseBed(den, enemy);
  if (!bed) return false;
  putUnder(den, enemy, after);
  enemy.sunk = 0;
  tell(den.ctx, 'bossWilted', enemy, { x: enemy.x, z: enemy.z, seconds: after, ups: enemy.ups });
  stirIn(den, enemy, bed);
  return true;
}

/** There is no bed left for it, so that was the end of it: whoever beat it last has beaten it. */
function wither({ ctx }, enemy) {
  Object.assign(enemy, { ebbed: false, held: false, wilts: true, nextBed: null, nextAt: null, under: 0, hp: 1 });
  ctx.combat.hurt(enemy, {
    amount: enemy.maxHp * 10, type: 'blunt', source: ctx.combat.byId(enemy.lastHitBy) ?? null, x: enemy.x, z: enemy.z, dot: true,
  });
}

function comeUp(den, enemy, bed) {
  const { ctx } = den;
  const { share, times } = ruleOf(enemy);
  plantIn(den, enemy, bed);
  bringUp(den, enemy, share, UP_SECONDS);
  Object.assign(enemy, { nextBed: null, nextAt: null, ups: enemy.ups + 1 });
  tell(ctx, 'bossRegrown', enemy, { lampId: bed.id, x: enemy.x, z: enemy.z, ups: enemy.ups, left: times - enemy.ups });
}

/** One step of being under. What it is to come up with comes back meanwhile, for the bar to show. */
export function stepUnder(den, enemy, step) {
  const { share, after } = ruleOf(enemy);
  enemy.sunk += step;
  enemy.under -= step;
  let bed = bedsOf(den.ctx, enemy).find(({ id }) => id === enemy.nextBed);
  if (!bed || bed.lit) {
    bed = chooseBed(den, enemy);
    if (!bed) {
      wither(den, enemy);
      return;
    }
    stirIn(den, enemy, bed);
    if (enemy.sunk < LONGEST) enemy.under = Math.max(enemy.under, SHOWN);
  }
  enemy.hp = Math.max(1, Math.round(enemy.maxHp * share * Math.max(0, Math.min(1, 1 - enemy.under / after))));
  if (enemy.under <= 1e-6) comeUp(den, enemy, bed);
}

/** It has roots: whatever pushes it, it stands where it came up. */
export function holdFast(enemy) {
  Object.assign(enemy, { x: enemy.homeX, z: enemy.homeZ, vx: 0, vz: 0 });
}

/** And whoever stands in it is put out of it, as it does not give way. */
export function makeRoom({ collision }, enemy, contestants) {
  for (const { body } of contestants) {
    if (body.dead || (body.dodge && body.haunts)) continue;
    const gap = gapBetween(body, enemy);
    const over = enemy.radius + body.radius - gap;
    if (over <= 0) continue;
    const way = gap < 1e-6 ? { x: 0, z: 1 } : { x: (body.x - enemy.x) / gap, z: (body.z - enemy.z) / gap };
    carry(body, way.x * (over + 0.001), way.z * (over + 0.001), collision);
  }
}
