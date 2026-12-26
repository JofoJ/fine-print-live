// What contestants lob through the Curtain: eight things that lie in a room on hold and
// go to work once it is live. Each is plain data; its line of chalk is a collider.
// Nothing runs down while the room is on hold, and a clear or a reset takes all of it away.

import { ITEMS, liveRecord } from './content/index.js';
import { applySheet } from './contestants.js';
import { restore } from './effects.js';
import { interruptWindup } from './enemies.js';
import { slow } from './pace.js';
import { addItem, countOf } from './pack.js';
import { isOnRevolve } from './revolve.js';
import { nearestOn } from './rooms.js';
import { travel } from './shapes.js';

/** How far an item can land from the doorway's centre, or from the nearest of an edge to whoever throws it. */
export const LOB_REACH = 4;
const NEEDS_FREE = 0.4;
const NEEDS_APART = 0.8;
const OFF_REVOLVE = 1.6; // Further off than half a line of chalk: what turns would sweep through one.
const STEP_ON = 0.4; // How near a body's edge comes to have stepped on something.
const EPSILON = 1e-6;

/** What each does. `seconds` is how long it lasts once live, `charges` how many it serves. */
export const PLACED = Object.freeze({
  explosive_rune: { trigger: 1, fuse: 0.4, radius: 2, amount: 40 },
  stasis_plate: { stun: 3 },
  bottled_puddle: { charges: 3, soaked: 9, slowed: 2 },
  decoy_hologram: { seconds: 20, radius: 6 },
  warding_chalk: { seconds: 30, length: 3, thickness: 0.16, stops: ['monster'] },
  summoning_circle: { radius: 8, to: 1, speed: 16 },
  fruit_basket: { charges: 3, hp: 25 },
  washing_line: { seconds: 30, length: 3.4, thickness: 0.3, stops: ['monster', 'effect'] }, // Nobody lobs one: the Big Crane sets it down (machines.js).
  war_banner: { seconds: 60, radius: 3, shielded: 6, every: 0.5 },
});

/** Whether it stands across the way. */
const isLine = ({ itemId }) => PLACED[itemId].length !== undefined;
const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Why this contestant cannot lob this item there, or null. */
export function lobProblem(ctx, contestant, { itemId, x, z }) {
  const { sheet, body } = contestant;
  if (typeof itemId !== 'string' || countOf(sheet.items, itemId) === 0) return 'none';
  if (liveRecord(ITEMS, itemId)?.use !== 'placed') return 'not_placed';
  const near = body.alive ? ctx.rooms.onHoldNear(body) : null;
  if (!near) return 'no_door';
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 'outside';
  if (gapBetween(nearestOn(near.door, body), { x, z }) > LOB_REACH) return 'too_far';
  if (ctx.rooms.roomAt({ x, z }) !== near.room) return 'outside';
  const free = ctx.collision.isFree(x, z, NEEDS_FREE, { as: 'monster' })
    && !ctx.game.revolves.some((revolve) => isOnRevolve(revolve, { x, z }, OFF_REVOLVE))
    && ctx.placed.items.every((item) => gapBetween(item, { x, z }) >= NEEDS_APART);
  return free ? null : 'blocked';
}

export class PlacedSystem {
  /** `getNavGrid` gives the navigation grid of the floor that is loaded. */
  constructor({ ctx, events, collision, getNavGrid }) {
    Object.assign(this, { ctx, events, collision, getNavGrid });
    this.items = [];
    this.nextId = 1;
    for (const type of ['roomCleared', 'roomReset']) events.on(type, ({ roomId }) => this.clearRoom(roomId));
  }

  /** Put an item down. `along` is the way a line of chalk runs: 'x' or 'z'. */
  place({ itemId, roomId, ownerId = null, x, z, along = 'x' }) {
    const { seconds = null, charges = null } = PLACED[itemId];
    const item = {
      id: `placed-${this.nextId}`, itemId, roomId, ownerId, x, z, along, charges, timeLeft: seconds,
      fuse: null, // seconds until a rune goes off
      pulled: null, // the monsters on their way to a summoning circle, by id
      inside: [], // who stands on it, by id
      pulse: 0,
      cells: [], // the navigation cells a line of chalk blocks
    };
    this.nextId += 1;
    this.items.push(item);
    if (isLine(item)) this.#drawLine(item);
    this.events.emit('itemPlaced', { id: item.id, itemId, roomId, ownerId, x, z });
    return item;
  }

  inRoom(roomId) {
    return this.items.filter((item) => item.roomId === roomId);
  }

  /** What a monster of this room may take for a contestant. */
  decoysIn(roomId) {
    return this.items.filter((item) => item.roomId === roomId && item.itemId === 'decoy_hologram')
      .map(({ id, x, z }) => ({ id, x, z, radius: 0.3, reach: PLACED.decoy_hologram.radius, alive: true, dead: false }));
  }

  // ---- A line, of chalk or of washing -------------------------------------------

  #lineOf({ itemId, x, z, along }) {
    const { length, thickness } = PLACED[itemId];
    return {
      type: 'box', x, z, halfX: (along === 'x' ? length : thickness) / 2, halfZ: (along === 'x' ? thickness : length) / 2,
    };
  }

  #drawLine(item) {
    const line = this.#lineOf(item);
    this.collision.add({ ...line, tag: item.id, stops: [...PLACED[item.itemId].stops] });
    this.#blockCells(item);
  }

  #blockCells(item) {
    const grid = this.getNavGrid();
    if (!grid) return;
    const { x, z, halfX, halfZ } = this.#lineOf(item);
    const from = grid.worldToCell(x - halfX - grid.clearance, z - halfZ - grid.clearance);
    const to = grid.worldToCell(x + halfX + grid.clearance, z + halfZ + grid.clearance);
    for (let iz = from.iz; iz <= to.iz; iz += 1) {
      for (let ix = from.ix; ix <= to.ix; ix += 1) {
        if (!grid.inBounds(ix, iz) || grid.isBlocked(ix, iz)) continue;
        grid.setBlocked(ix, iz, true);
        item.cells.push({ ix, iz });
      }
    }
  }

  #rubOut(item) {
    this.collision.remove(this.collision.colliders.find(({ tag }) => tag === item.id));
    const grid = this.getNavGrid();
    for (const { ix, iz } of item.cells) grid?.setBlocked(ix, iz, false);
    // Another line may have found some of those cells taken.
    for (const other of this.items) if (isLine(other)) this.#blockCells(other);
  }

  // ---- Going to work -----------------------------------------------------------

  #end(item, quietly = false) {
    this.items = this.items.filter((other) => other !== item);
    if (isLine(item)) this.#rubOut(item);
    if (!quietly) this.events.emit('placedEnded', { id: item.id, itemId: item.itemId, roomId: item.roomId, x: item.x, z: item.z });
  }

  #trigger(item, target) {
    const { id, itemId, roomId, x, z } = item;
    this.events.emit('placedTriggered', { id, itemId, roomId, x, z, targetId: target.id });
  }

  /** Those who have stepped on an item this step, not having stood on it the last. */
  #steppedOn(item, bodies) {
    const on = bodies.filter((body) => gapBetween(item, body) <= body.radius + STEP_ON);
    const fresh = on.filter(({ id }) => !item.inside.includes(id));
    item.inside = on.map(({ id }) => id);
    return fresh;
  }

  #serve(item, target) {
    this.#trigger(item, target);
    item.charges -= 1;
    if (item.charges <= 0) this.#end(item);
  }

  /** One step for every item in a live room. */
  update(dt) {
    const { game, combat, rooms } = this.ctx;
    for (const item of [...this.items]) {
      const room = rooms.byId(item.roomId);
      if (room?.state !== 'live') continue;
      const contestants = game.contestants.map(({ body }) => body).filter((body) => body.alive && rooms.fightOf(body) === room);
      const monsters = combat.combatants().filter((target) => target.isEnemy && target.alive && target.roomId === room.id);
      this.#work(item, { dt, contestants, monsters });
      if (item.timeLeft === null) continue;
      item.timeLeft -= dt;
      if (item.timeLeft <= EPSILON && this.items.includes(item)) this.#end(item);
    }
  }

  #work(item, { dt, contestants, monsters }) {
    const { combat, events } = this.ctx;
    const does = PLACED[item.itemId];
    switch (item.itemId) {
      case 'explosive_rune': {
        if (item.fuse === null) {
          const near = monsters.find((monster) => gapBetween(item, monster) <= does.trigger);
          if (!near) return;
          item.fuse = does.fuse;
          this.#trigger(item, near);
          return;
        }
        item.fuse -= dt;
        if (item.fuse > EPSILON) return;
        this.#end(item);
        this.#explode(item, does, [...contestants, ...monsters]);
        return;
      }
      case 'stasis_plate': {
        const [first] = this.#steppedOn(item, [...contestants, ...monsters]);
        if (!first) return;
        this.#trigger(item, first);
        combat.applyStatus(first, 'stunned', does.stun);
        this.#end(item);
        return;
      }
      case 'bottled_puddle':
        for (const target of this.#steppedOn(item, [...contestants, ...monsters]).slice(0, item.charges)) {
          combat.applyStatus(target, 'soaked', does.soaked);
          slow(target, does.slowed);
          events.emit('slowed', { targetId: target.id, seconds: does.slowed });
          this.#serve(item, target);
        }
        return;
      case 'summoning_circle':
        this.#summon(item, does, monsters, dt);
        return;
      case 'fruit_basket': {
        // Whoever is whole stands there and leaves it; it is for the next blow.
        const hungry = contestants.filter(({ hp, maxHp }) => hp < maxHp);
        for (const target of this.#steppedOn(item, hungry).slice(0, item.charges)) {
          restore(this.ctx, { source: target, target, effect: { kind: 'restore', hp: does.hp, mp: 0, sp: 0 } });
          this.#serve(item, target);
        }
        return;
      }
      case 'war_banner':
        item.pulse -= dt;
        if (item.pulse > EPSILON) return;
        item.pulse += does.every;
        for (const body of contestants) if (gapBetween(item, body) <= does.radius) combat.applyStatus(body, 'shielded', does.shielded);
        return;
      default: // A decoy and a line of chalk only have to be there.
    }
  }

  /** Everyone near is burned, whoever threw it included. The monsters are the thrower's to answer for. */
  #explode({ x, z, ownerId }, { radius, amount }, bodies) {
    const { game, combat } = this.ctx;
    const owner = game.contestants.find(({ id }) => id === ownerId)?.body ?? null;
    game.triggerHitPause(0.05);
    for (const target of bodies) {
      if (gapBetween({ x, z }, target) > radius) continue;
      combat.hurt(target, { amount, type: 'fire', source: target.isEnemy ? owner : null, x, z, heavy: true, shake: 0.5 });
    }
  }

  /** The first monster on it calls the others: they slide to it, their attacks lost. */
  #summon(item, { radius, to, speed }, monsters, dt) {
    if (item.pulled === null) {
      const [first] = this.#steppedOn(item, monsters);
      if (!first) return;
      this.#trigger(item, first);
      item.pulled = monsters.filter((monster) => monster !== first && gapBetween(item, monster) <= radius).map(({ id }) => id);
      item.timeLeft = radius / speed;
    }
    const sliding = monsters.filter(({ id }) => item.pulled.includes(id));
    for (const monster of sliding) {
      interruptWindup(monster);
      monster.charge = null;
      const left = gapBetween(item, monster) - to;
      if (left <= EPSILON) continue;
      const length = left + to;
      const way = { x: (item.x - monster.x) / length, z: (item.z - monster.z) / length };
      const { x, z } = travel(monster, way, Math.min(left, speed * dt), {
        radius: monster.radius, collision: this.collision, as: 'monster',
      });
      Object.assign(monster, { x, z });
    }
  }

  // ---- Tidying up --------------------------------------------------------------

  /** Take away everything in a room, with no word of it. */
  clearRoom(roomId) {
    for (const item of this.inRoom(roomId)) this.#end(item, true);
  }

  /** Take away everything in a room that nobody fought in after all: whoever lobbed a thing has it back, if they are here still. */
  giveBack(roomId) {
    for (const { ownerId, itemId } of this.inRoom(roomId)) {
      const owner = this.ctx.game.contestants.find(({ id }) => id === ownerId);
      if (owner && !this.ctx.game.sandbox) applySheet(this.ctx, owner, addItem(owner.sheet, itemId).sheet);
    }
    this.clearRoom(roomId);
  }

  /** Take away everything, as a floor is unloaded. Call it while the floor's colliders are still there. */
  clear() {
    for (const item of [...this.items]) this.#end(item, true);
  }

  snapshot() {
    return structuredClone({ items: this.items, nextId: this.nextId });
  }
}
