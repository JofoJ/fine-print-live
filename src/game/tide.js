// The tide: one water for the whole floor, on one clock. A floor has it if its drawing gives
// `tidal`, the low ground that the water comes to; on any other `game.tide` is null and nothing
// here does anything.
//
// `game.tide` is plain data: { phase, clock }, the phase 'low', 'rising', 'high' or 'falling' and
// the seconds left of it. It runs whenever the floor is played, in a fight or out of one.
//
// A stretch of `tidal` is { id, roomId, x, z, width, depth, flow }, its middle and its size in metres:
//   a causeway   roomId null, `flow` { x, z } in metres a second. At high water it is a current that
//                carries every contestant in it to its dry end, the one by the entrance. It is no wall:
//                no collider moves, so nobody can be shut in, and there is always a dry way round.
//   a pool       in a room, `flow` null. At high water whoever is in it is Soaked, on either side.
//                With a `spring`, that is how wide it is once the boss of its room is at half Health.
//
// The bot's grid has a causeway shut from the moment the water starts to rise.
//
// A floor with no tide may have `pools`, { roomId, x, z, width, depth, leaves }: water that is always in. Whoever
// is in one and on none of its `leaves`, { x, z, radius }, is Soaked. `game.tide` stays null for them.
//
// Then there is a boss that `ebbs`, who comes and goes with the water: { low, high, most, share, leaves }.
// While her room is live the tide keeps her times, `low` and `high`, and unless the water is high she is
// out: `ebbed`, and `held` as in a room that nobody has opened, so she does nothing and nothing reaches
// her. She leaves some of the floor's own behind, those of `leaves` that it is the time for. Once nobody
// but her is left there the water starts to rise at once, and whoever is still up as she comes in goes
// out: they are for low water, and one who is slow with them has her alone at high. So she is never out
// for longer than one low water, and as she is alive all the while her room cannot clear without her.
//
// Quick and slow alike meet her about as often:
//   the first thing in a fight is her. Until she has been in, low water is over as it starts, and she
//   leaves nobody.
//   with `share` of her Health gone since she came in, the water falls early and takes her along.
//   she goes out `most` times. After that the water leaves without her, and she stays to the end.

import { LIVE_MONSTERS } from './content/live/monsters.js';
import { carry } from './shapes.js';

/** The seconds of each phase. */
export const TIDE = Object.freeze({ low: 24, rising: 4, high: 18, falling: 2 });
const NEXT = Object.freeze({ low: 'rising', rising: 'high', high: 'falling', falling: 'low' });
/** How fast a causeway runs, in metres a second: more than anybody walks or rolls. */
export const CURRENT = 11;
const SOAK_SECONDS = 3;
const SOAK_AGAIN = 1;
/** The most monsters that stand in for a boss who is out. */
const LEFT_MOST = 3;
/** Seconds after she is back before she does anything: she is seen first. */
const BACK_SECONDS = 1.2;
const EPSILON = 1e-6;

/** How high the water is, from 0 to 1. For pictures alone: no rule asks. */
export function waterOf(tide) {
  if (!tide || tide.phase === 'low') return 0;
  if (tide.phase === 'high') return 1;
  const left = Math.max(0, Math.min(1, tide.clock / TIDE[tide.phase]));
  return tide.phase === 'rising' ? 1 - left : left;
}

const ebbsOf = ({ kind }) => LIVE_MONSTERS[kind]?.ebbs ?? null;

/** What a stretch of low ground covers now, as { x, z, width, depth }: more, with the boss of its room at half Health. */
export function lowGroundOf({ x, z, width, depth, roomId, spring = null }, monsters) {
  const isSpring = spring && [...monsters].some((monster) => monster.roomId === roomId && monster.alive && monster.enraged && ebbsOf(monster));
  return isSpring ? spring : { x, z, width, depth };
}

const isIn = ({ x, z, width, depth }, point) => Math.abs(point.x - x) <= width / 2 && Math.abs(point.z - z) <= depth / 2;
const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Whether the causeways are no way to set out by: the water is up or coming. */
const isShutAt = (tide) => tide?.phase === 'rising' || tide?.phase === 'high';

/** The causeway a body stands in that is no way to go on by now, or null. For the bot, who is to let it carry them. */
export function shutUnder(tide, tidal, body) {
  return isShutAt(tide) ? tidal.find((area) => area.flow && isIn(area, body)) ?? null : null;
}

export class TideSystem {
  constructor(ctx) {
    this.ctx = ctx;
    this.tidal = [];
    this.pools = []; // the water that is always in
    this.navGrid = null;
    this.riding = []; // who is being carried, so that the start of a ride is news and the rest of it is not
  }

  /** Start on a floor, at low water with all of it to come. */
  load(dungeon) {
    this.tidal = dungeon?.tidal ?? [];
    this.pools = dungeon?.pools ?? [];
    this.navGrid = null;
    this.riding = [];
    this.ctx.game.tide = this.tidal.length > 0 ? { phase: 'low', clock: TIDE.low } : null;
  }

  /** The grid that the floor's bot walks by. */
  useFloor(navGrid) {
    this.navGrid = navGrid;
  }

  get causeways() {
    return this.tidal.filter(({ flow }) => flow);
  }

  get #monsters() {
    return this.ctx.rooms.enemies?.enemies ?? new Map();
  }

  /** What a save holds of it, to a hundredth of a second, or null on a floor with none. */
  record() {
    const { tide } = this.ctx.game;
    return tide && { phase: tide.phase, clock: Math.round(Math.min(tide.clock, TIDE[tide.phase]) * 100) / 100 };
  }

  /** Put it back as `record` gave it, with no event. What no tide can be, or a save that has none, is low water. */
  restore(record) {
    const { tide } = this.ctx.game;
    if (!tide || !record || !Object.hasOwn(TIDE, record.phase) || !(record.clock >= 0 && record.clock <= TIDE[record.phase])) return;
    Object.assign(tide, { phase: record.phase, clock: record.clock });
    this.#grid();
  }

  /** Start the water toward 'high' or 'low' now, if it is at rest at the other. */
  cue(to) {
    const { tide } = this.ctx.game;
    if (tide?.phase === (to === 'high' ? 'low' : 'high')) this.#turn();
  }

  update(dt) {
    const { tide } = this.ctx.game;
    if (this.pools.length > 0) this.#soakIn((target) => this.pools.some((pool) => isIn(pool, target) && !pool.leaves.some((leaf) => gapBetween(leaf, target) <= leaf.radius)));
    if (!tide) return;
    const boss = this.#bossOfTheTide();
    const seconds = boss ? { ...TIDE, low: ebbsOf(boss).low, high: ebbsOf(boss).high } : TIDE;
    tide.clock = Math.min(tide.clock, seconds[tide.phase]) - dt;
    if (tide.clock <= EPSILON) this.#turn(seconds);
    if (boss) this.#ebb(boss);
    const isHigh = tide.phase === 'high';
    this.#carryAll(isHigh ? dt : 0);
    if (isHigh) this.#soakAll();
  }

  /** On to the next phase. */
  #turn(seconds = TIDE) {
    const { game, events } = this.ctx;
    const phase = NEXT[game.tide.phase];
    Object.assign(game.tide, { phase, clock: seconds[phase] });
    this.#grid();
    if (phase === 'rising' || phase === 'falling') events?.emit('tideTurning', { to: phase === 'rising' ? 'high' : 'low', seconds: seconds[phase] });
    else events?.emit('tideTurned', { to: phase });
  }

  /** Shut and open the cells of the causeways. One that something solid stands in stays shut. */
  #grid() {
    const { navGrid } = this;
    if (!navGrid) return;
    const isShut = isShutAt(this.ctx.game.tide);
    for (const { x, z, width, depth } of this.causeways) {
      const from = navGrid.worldToCell(x - width / 2, z - depth / 2);
      const to = navGrid.worldToCell(x + width / 2, z + depth / 2);
      // Picked out once for all its cells: what can touch one. A hair to spare for rounding.
      const near = isShut ? null : this.ctx.collision.around(x, z, Math.hypot(width, depth) / 2 + navGrid.clearance + 0.01);
      for (let iz = from.iz; iz <= to.iz; iz += 1) {
        for (let ix = from.ix; ix <= to.ix; ix += 1) {
          const middle = navGrid.cellToWorld(ix, iz);
          if (!isIn({ x, z, width, depth }, middle)) continue;
          navGrid.setBlocked(ix, iz, isShut || !near.isFree(middle.x, middle.z, navGrid.clearance, { as: 'monster' }));
        }
      }
    }
  }

  /** The current takes every contestant who stands in it along, whatever they are doing. */
  #carryAll(dt) {
    const { game: { contestants }, collision, events } = this.ctx;
    const carried = [];
    for (const { id, body } of dt > 0 ? contestants : []) {
      const under = body.dead ? null : this.causeways.find((causeway) => isIn(causeway, body));
      if (!under) continue;
      carry(body, under.flow.x * dt, under.flow.z * dt, collision);
      carried.push(id);
      if (!this.riding.includes(id)) events?.emit('causewayRidden', { id, causewayId: under.id });
    }
    this.riding = carried;
  }

  /** Whoever stands in a pool is Soaked, and again a second later. */
  #soakAll() {
    const pools = this.tidal.filter(({ flow }) => !flow).map((pool) => lowGroundOf(pool, this.#monsters.values()));
    this.#soakIn((target) => pools.some((pool) => isIn(pool, target)));
  }

  #soakIn(isWet) {
    const { combat } = this.ctx;
    for (const target of combat.combatants()) {
      if (target.held || !isWet(target)) continue;
      if (!(target.statuses.soaked?.time > SOAK_SECONDS - SOAK_AGAIN)) combat.applyStatus(target, 'soaked', SOAK_SECONDS);
    }
  }

  // ---- A boss that ebbs --------------------------------------------------------

  /** The living boss that keeps the time of the tide: one that ebbs, in a live room. */
  #bossOfTheTide() {
    const { rooms } = this.ctx;
    return [...this.#monsters.values()]
      .find((enemy) => enemy.alive && ebbsOf(enemy) && rooms.byId(enemy.roomId)?.state === 'live') ?? null;
  }

  /** Have her out unless the water is high, and the water rise as soon as nobody else is left. */
  #ebb(boss) {
    const { phase } = this.ctx.game.tide;
    if (phase === 'high') {
      if (boss.ebbed) this.#comeBack(boss);
      const { most, share } = ebbsOf(boss);
      if (!boss.met) Object.assign(boss, { met: true, cameIn: boss.hp });
      if (boss.outs < most && boss.hp <= boss.cameIn - boss.maxHp * share) this.cue('low');
      return;
    }
    if (!boss.ebbed) {
      if (boss.outs >= ebbsOf(boss).most) {
        this.#stay(boss);
        return;
      }
      this.#goOut(boss);
    }
    if (phase === 'low' && (!boss.met || this.#othersIn(boss) === 0)) this.cue('high');
  }

  /** She has been out as often as she may: the water goes, and she does not. Said the first time. */
  #stay(boss) {
    if (boss.stays) return;
    boss.stays = true;
    this.ctx.events?.emit('bossStayed', { enemyId: boss.id, kind: boss.kind, roomId: boss.roomId, x: boss.x, z: boss.z });
  }

  /** How many are to be beaten in her room besides her, those about to appear with them. */
  #othersIn({ id, roomId }) {
    const { pendingSpawns } = this.ctx.rooms.enemies;
    return [...this.#monsters.values()].filter((enemy) => enemy.alive && enemy.id !== id && enemy.roomId === roomId).length
      + pendingSpawns.filter(({ opts }) => opts.roomId === roomId).length;
  }

  /** Out she goes, and whatever she was at is dropped. It is no news of one whom nobody has seen yet. A wind-up that this cuts short she makes when she is back. */
  #goOut(boss) {
    const { combat, events, game } = this.ctx;
    if (boss.state === 'windup' && boss.move) boss.queued ??= { move: boss.move, wait: BACK_SECONDS, near: false };
    combat.clearStatuses(boss);
    Object.assign(boss, {
      ebbed: true, held: true, state: 'chase', stateTime: 0, attack: null, telegraph: 0, telegraphRadius: 0, swingProgress: 0,
      charge: null, sweep: null, braced: false, breakAt: null, guarding: false, moveSpeed: 0, vx: 0, vz: 0, stagger: 0,
    });
    if (boss.met) events?.emit('bossEbbed', { enemyId: boss.id, kind: boss.kind, roomId: boss.roomId, x: boss.x, z: boss.z });
    // With the water on its way back, as it is for one who has not met her yet, there is no time for anybody else.
    if (game.tide.phase === 'rising' || !boss.met) return;
    const { leaves } = ebbsOf(boss);
    const kinds = (leaves[boss.outs % leaves.length] ?? []).slice(0, Math.max(0, LEFT_MOST - this.#othersIn(boss)));
    boss.outs += 1;
    const taken = [];
    for (const kind of kinds) taken.push({ kind, ...this.#freePost(boss, taken) });
    const { enemies } = this.ctx.rooms;
    enemies.walkIn(boss.roomId, taken, enemies.rng);
  }

  #comeBack(boss) {
    const { enemies } = this.ctx.rooms;
    for (const { id, roomId, unpaid } of [...this.#monsters.values()]) if (unpaid && roomId === boss.roomId) enemies.remove(id);
    const { x, z } = this.#freePost(boss);
    Object.assign(boss, { x, z, ebbed: false, held: false, cameIn: boss.hp, attackCooldown: Math.max(boss.attackCooldown, BACK_SECONDS) });
    if (boss.queued) boss.queued.wait = Math.max(boss.queued.wait, BACK_SECONDS);
    this.ctx.events?.emit('bossReturned', { enemyId: boss.id, kind: boss.kind, roomId: boss.roomId, x, z, first: !boss.met });
  }

  /** The post of her room that has the most room round it: furthest from whoever is nearest to it. */
  #freePost({ id, roomId, x, z }, taken = []) {
    const { game, rooms } = this.ctx;
    const others = [
      ...game.contestants.map(({ body }) => body),
      ...[...this.#monsters.values()].filter((enemy) => enemy.id !== id && enemy.roomId === roomId),
    ].filter(({ alive }) => alive).concat(taken);
    const roomAt = (post) => Math.min(...others.map((other) => gapBetween(other, post)));
    const posts = rooms.enemies.plans?.get(roomId)?.spawnSlots ?? [];
    const best = posts.reduce((most, post) => (most && roomAt(most) >= roomAt(post) ? most : post), null);
    return best ? { x: best.x, z: best.z } : { x, z };
  }
}
