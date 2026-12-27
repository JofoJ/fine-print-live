// The rule of the Receiver, the last boss of Floor 12: it takes possession of the room it is in, a lot
// at a time. `possesses` of its kind says how:
//   claim    the move that takes one, made `every` so many seconds while it may hold another
//   most     how many lots it may hold: as many as this at first, then below each of `below`, a share of its Health
//   minder   the kind that minds each lot it takes, with `health` times the Health that one has elsewhere
//   share    what whoever stands on a lot of its is billed a second: this share of their Health, but never
//            the last of it, and `gold` pieces, which are paid back when it is beaten
// A lot is held for as long as whoever minds it lives, and no more than half the floor is ever held. What
// is held is plain data on the boss: `lots`, each { x, z, width, depth, share, post, held, since }.

import { LIVE_MONSTERS } from './content/live/monsters.js';
import { applyEffects } from './effects.js';
import { levy } from './levy.js';
import { healthFactor } from './party.js';
import { inLine, inRect, stripOf } from './shapes.js';

const LONG_WAY = 3; // Lots along the longer side of a room, and
const SHORT_WAY = 2; // along the shorter.
export const HALF = 0.5;
const CELL = 1;
const FITS = 0.4;
const BILLED_EVERY = 1;
const ARRIVES = 0.2; // Seconds in which whoever is to mind a lot has to have come.

/** The room a boss is in, or the whole of the practice room, as { minX, maxX, minZ, maxZ }. */
function groundOf({ rooms, collision }, { roomId }) {
  const room = rooms?.dungeon?.rooms[roomId];
  return room ? { minX: room.x, maxX: room.x + room.width, minZ: room.z, maxZ: room.z + room.depth } : collision.bounds;
}

/** A room divided into lots, each with its `share` of the floor there is to stand on, and a `post` near its middle. */
export function lotsOf(ctx, enemy) {
  const { minX, maxX, minZ, maxZ } = groundOf(ctx, enemy);
  const wide = maxX - minX >= maxZ - minZ;
  const across = wide ? LONG_WAY : SHORT_WAY;
  const down = wide ? SHORT_WAY : LONG_WAY;
  const width = (maxX - minX) / across;
  const depth = (maxZ - minZ) / down;
  const lots = Array.from({ length: across * down }, (_, i) => {
    const lot = { x: minX + (i % across) * width, z: minZ + Math.floor(i / across) * depth, width, depth };
    const middle = { x: lot.x + width / 2, z: lot.z + depth / 2 };
    let cells = 0;
    let post = null;
    for (let x = lot.x + CELL / 2; x < lot.x + width; x += CELL) {
      for (let z = lot.z + CELL / 2; z < lot.z + depth; z += CELL) {
        if (!ctx.collision.hasFloor(x, z) || !ctx.collision.isFree(x, z, FITS, { as: 'monster' })) continue;
        cells += 1;
        const off = Math.hypot(x - middle.x, z - middle.z);
        if (!post || off < post.off) post = { x, z, off };
      }
    }
    return { ...lot, cells, post: post && { x: post.x, z: post.z } };
  });
  const all = lots.reduce((sum, { cells }) => sum + cells, 0);
  return lots.map(({ cells, ...lot }) => ({ ...lot, share: all > 0 ? cells / all : 0, held: false, since: 0 }));
}

/** The share of the floor that is held. */
export const heldShare = (lots) => (lots ?? []).filter(({ held }) => held).reduce((sum, { share }) => sum + share, 0);

/** How many lots a boss may hold at its Health now. */
function allowed({ hp, maxHp }, { most, below }) {
  return most[below.filter((share) => hp <= maxHp * share).length];
}

/** Whether it may take each of its lots now: one that is free, while it holds fewer than it may, and never past half the floor. */
function open(enemy, possesses) {
  const { lots } = enemy;
  const more = lots.filter(({ held }) => held).length < allowed(enemy, possesses);
  const room = HALF - heldShare(lots) + 1e-9;
  return lots.map((lot) => more && !lot.held && lot.post !== null && lot.share <= room);
}

/** The lot it would take next: the one its foe is on if it may, or else the one nearest to them. The index, or null for none. */
export function lotToTake({ ctx }, enemy, target) {
  const { possesses } = LIVE_MONSTERS[enemy.kind];
  if (!possesses) return null;
  enemy.lots ??= lotsOf(ctx, enemy);
  const { lots } = enemy;
  const free = open(enemy, possesses);
  const off = (lot) => Math.hypot(
    Math.max(lot.x - target.x, 0, target.x - lot.x - lot.width), Math.max(lot.z - target.z, 0, target.z - lot.z - lot.depth),
  );
  return lots.reduce((best, lot, i) => {
    if (!free[i]) return best;
    return best === null || off(lot) < off(lots[best]) ? i : best;
  }, null);
}

/** The lot is taken: whoever has not left it is seen off it, and somebody comes to mind it. */
export function takeLot(den, enemy, move) {
  const { ctx } = den;
  const { minder, health, every } = LIVE_MONSTERS[enemy.kind].possesses;
  const lot = enemy.lots[enemy.fit];
  if (!lot || lot.held) return;
  Object.assign(lot, { held: true, since: 0 });
  enemy.claimIn = every;
  for (const { body } of ctx.game.contestants) {
    if (!body.dead && inLine(stripOf(lot), body)) applyEffects(ctx, { source: enemy, target: body, record: move, from: lot.post });
  }
  const { x, z, width, depth } = lot;
  den.sendTo(enemy, minder, lot.post, {
    hp: Math.round(LIVE_MONSTERS[minder].hp * health * healthFactor(ctx.game.contestants.length)),
    post: { keeperId: enemy.id, index: enemy.fit, lot: { x, z, width, depth } },
  });
  ctx.events?.emit('lotTaken', { enemyId: enemy.id, lot: enemy.fit, x: x + width / 2, z: z + depth / 2, held: heldShare(enemy.lots) });
}

function bill({ ctx }, enemy, { share, gold }) {
  for (const contestant of ctx.game.contestants) {
    const { body } = contestant;
    if (body.dead || !enemy.lots.some((lot) => lot.held && inRect(lot, body))) continue;
    const amount = Math.min(Math.max(1, Math.round(body.maxHp * share)), Math.floor((body.hp - 1) / 2)); // Half, as a weakness may count it more.
    if (amount > 0) ctx.combat.hurt(body, { amount, type: 'emotional', source: enemy, x: enemy.x, z: enemy.z, dot: true });
    levy(ctx, enemy, contestant, { share: 0, least: gold, as: 'lotBilled' });
  }
}

/** With nothing else promised, it promises to take another once it may and has waited long enough. One that came to nothing it promises again. */
function claimAnother(enemy, possesses, step) {
  const { claim } = possesses;
  if (!open(enemy, possesses).includes(true)) return;
  enemy.claimIn -= step;
  if (enemy.claimIn > 0 || enemy.queued || (enemy.move === claim && enemy.state === 'windup')) return;
  enemy.queued = { move: claim, wait: 0, near: false };
}

/** One step of what a boss holds: a lot that nobody minds any more is given up, another is taken in time, and who stands on them is billed. */
export function stepPossession(den, enemy, step) {
  if (enemy.held) return;
  enemy.lots ??= lotsOf(den.ctx, enemy);
  claimAnother(enemy, LIVE_MONSTERS[enemy.kind].possesses, step);
  const minded = new Set([...den.enemies.values()].filter(({ alive, post }) => alive && post?.keeperId === enemy.id).map(({ post }) => post.index));
  enemy.lots.forEach((lot, i) => {
    if (!lot.held) return;
    lot.since += step;
    if (lot.since < ARRIVES || minded.has(i)) return;
    Object.assign(lot, { held: false, since: 0 });
    den.ctx.events?.emit('lotRetaken', { enemyId: enemy.id, lot: i, x: lot.x + lot.width / 2, z: lot.z + lot.depth / 2, held: heldShare(enemy.lots) });
  });
  enemy.billIn -= step;
  if (enemy.billIn > 0) return;
  enemy.billIn += BILLED_EVERY;
  bill(den, enemy, LIVE_MONSTERS[enemy.kind].possesses);
}

/** Whoever minds a lot for somebody who has been beaten goes home. True if it has. */
export function goesHome({ ctx, enemies }, enemy) {
  if (!enemy.post || enemies.get(enemy.post.keeperId)?.alive) return false;
  Object.assign(enemy, { unpaid: true, spent: true });
  ctx.combat.hurt(enemy, { amount: enemy.maxHp * 10, type: 'blunt', x: enemy.x, z: enemy.z, dot: true });
  return true;
}
