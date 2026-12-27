// Gold coins, items and the key: scatter physics, floor rest, magnet pull, and pickup.
// What lies on the floor stays there until somebody takes it or the floor goes, and
// nothing that falls leaves the room or corridor it was dropped in.

import { RNG } from '../core/rng.js';
import { floorAtWorld } from '../world/dungeon.js';
import { changeSheet } from './contestants.js';
import { ITEMS, hasId } from './content/index.js';
import { addItem, changeGold } from './pack.js';
import { pickTarget } from './targeting.js';

const TAU = Math.PI * 2;
/** How near to a wall a thing flies, and how much of its speed the wall gives back. */
const OFF_THE_WALL = 0.3;
const WALL_BOUNCE = 0.35;
/** The room a contestant needs to stand where the key lies, and how far from the drop to look for it. */
const KEY_ROOM = 0.3;
const KEY_SEARCH = 8;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function clampStep(dt) {
  return Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.1));
}

export class PickupSystem {
  constructor({
    events = null,
    ctx = null,
    seed = 'pickups',
    coinCapacity = 48,
    magnetRadius = 3.2,
    itemMagnetRadius = 2.4,
  } = {}) {
    this.events = events;
    this.ctx = ctx; // what a change of a sheet needs
    this.rng = new RNG(seed);
    this.coins = [];
    this.items = [];
    this.nextId = 1;
    this.coinCapacity = coinCapacity;
    this.magnetRadius = magnetRadius;
    this.itemMagnetRadius = itemMagnetRadius;
    this.coinsCollected = 0;
    this.itemsCollected = 0;
    this.goldCollected = 0;
    this.key = null;
    this.keysCollected = 0;
    // Gold kept for one who has left is anyone's.
    events?.on('contestantLeft', ({ id }) => {
      for (const coin of this.coins) if (coin.ownerId === id) coin.ownerId = null;
    });
  }

  get coinCount() {
    return this.coins.length;
  }

  get itemCount() {
    return this.items.length;
  }

  /**
   * Whether (x, z) is floor of the room or corridor `from` is in. Asked tile by tile, as a room need
   * not be square. Where there are no rooms, as in the practice room, everything is.
   */
  #isSamePlace(from, x, z) {
    const dungeon = this.ctx?.rooms?.dungeon;
    if (!dungeon) return true;
    const here = floorAtWorld(dungeon, from.x, from.z);
    const there = floorAtWorld(dungeon, x, z);
    return here !== null && there !== null && here.type === there.type && here.id === there.id;
  }

  /** Where a thing dropped at (x, z) starts: there, or on the nearest floor to one that is in a wall. */
  #dropSpot(x, z) {
    const dungeon = this.ctx?.rooms?.dungeon;
    if (!dungeon || floorAtWorld(dungeon, x, z)) return { x, z };
    let nearest = { x, z };
    let least = Infinity;
    for (const key of dungeon.floorMap.keys()) {
      const [tileX, tileZ] = key.split(',').map(Number);
      const spot = {
        x: clamp(x, tileX + OFF_THE_WALL, tileX + 1 - OFF_THE_WALL),
        z: clamp(z, tileZ + OFF_THE_WALL, tileZ + 1 - OFF_THE_WALL),
      };
      const distance = Math.hypot(spot.x - x, spot.z - z);
      if (distance < least) [nearest, least] = [spot, distance];
    }
    return nearest;
  }

  /** The nearest spot to a drop where a contestant can stand, looked for in rings: a floor cannot be finished without its key. */
  keySpot(x, z) {
    const drop = this.#dropSpot(x, z);
    const collision = this.ctx?.collision;
    // For a contestant, whom a pool or a table stops too: what is low is nothing to anything else.
    const isFree = (spot) => collision.isFree(spot.x, spot.z, KEY_ROOM, { as: 'contestant' });
    if (!collision || isFree(drop)) return drop;
    for (let away = 0.25; away <= KEY_SEARCH; away += 0.25) {
      for (let turn = 0; turn < 16; turn += 1) {
        const angle = (turn / 16) * TAU;
        const spot = { x: drop.x + Math.cos(angle) * away, z: drop.z + Math.sin(angle) * away };
        if (this.#isSamePlace(drop, spot.x, spot.z) && isFree(spot)) return spot;
      }
    }
    return drop;
  }

  /** Carry a thrown thing on by its speed. The walls of the place it is in throw it back, and so does a doorway. */
  #fly(thing, step) {
    if (thing.vx !== 0) {
      const x = thing.x + thing.vx * step;
      if (this.#isSamePlace(thing, x + Math.sign(thing.vx) * OFF_THE_WALL, thing.z)) thing.x = x;
      else thing.vx *= -WALL_BOUNCE;
    }
    if (thing.vz !== 0) {
      const z = thing.z + thing.vz * step;
      if (this.#isSamePlace(thing, thing.x, z + Math.sign(thing.vz) * OFF_THE_WALL)) thing.z = z;
      else thing.vz *= -WALL_BOUNCE;
    }
  }

  /** Pull a thing towards one who can take it, through doors but not through walls: there it slides along. */
  #pull(thing, dx, dz) {
    const dungeon = this.ctx?.rooms?.dungeon;
    const isFloor = (x, z) => !dungeon || floorAtWorld(dungeon, x, z) !== null;
    if (isFloor(thing.x + dx, thing.z)) thing.x += dx;
    if (isFloor(thing.x, thing.z + dz)) thing.z += dz;
  }

  /**
   * Throw down coins, for anyone, or for the contestant `ownerId` alone. With no place
   * left for another, its worth goes onto the last that lies there: no gold is lost.
   */
  spawnCoins(x, z, count = 4, { value = 1, spread = 2.4, scatter = true, ownerId = null } = {}) {
    const spawned = [];
    const px = Number(x);
    const pz = Number(z);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('Coin position must be finite');
    const from = this.#dropSpot(px, pz);
    const amount = Math.max(0, Math.floor(Number(count) || 0));
    for (let i = 0; i < amount; i += 1) {
      if (this.coins.length >= this.coinCapacity) {
        const last = this.coins.findLast((coin) => coin.ownerId === ownerId);
        if (last) {
          last.value += Math.max(1, Math.floor(Number(value) || 1));
          continue;
        }
      }
      const angle = scatter ? this.rng.float(0, TAU) : 0;
      const speed = scatter ? this.rng.float(0.8, spread) : 0;
      const x = from.x + (scatter ? this.rng.float(-0.12, 0.12) : 0);
      const z = from.z + (scatter ? this.rng.float(-0.12, 0.12) : 0);
      const coin = {
        id: `coin-${this.nextId}`,
        type: 'coin',
        ...(this.#isSamePlace(from, x, z) ? { x, z } : from),
        y: 0.7,
        vx: Math.cos(angle) * speed,
        vz: Math.sin(angle) * speed,
        vy: scatter ? this.rng.float(2.2, 4.2) : 1.2,
        value: Math.max(1, Math.floor(Number(value) || 1)),
        ownerId,
        age: 0,
        spin: this.rng.float(0, TAU),
        spinSpeed: this.rng.float(5, 9),
        magnet: false,
        grounded: false,
      };
      this.nextId += 1;
      this.coins.push(coin);
      spawned.push({ id: coin.id, x: coin.x, z: coin.z, value: coin.value });
    }
    if (spawned.length > 0) this.events?.emit('coinsSpawned', { count: spawned.length, x: px, z: pz });
    return spawned;
  }

  /** Throw an item down. */
  spawnItem(x, z, itemId) {
    const px = Number(x);
    const pz = Number(z);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('Item position must be finite');
    if (!hasId(ITEMS, itemId)) throw new TypeError(`No such item: ${itemId}`);
    const angle = this.rng.float(0, TAU);
    const item = {
      id: `item-${this.nextId}`,
      type: 'item',
      itemId,
      ...this.#dropSpot(px, pz),
      y: 0.65,
      vx: Math.cos(angle) * 1.5,
      vz: Math.sin(angle) * 1.5,
      vy: 3.5,
      age: 0,
      magnet: false,
      grounded: false,
      bob: this.rng.float(0, TAU),
    };
    this.nextId += 1;
    this.items.push(item);
    this.events?.emit('itemDropped', { itemId, x: item.x, z: item.z });
    return { id: item.id, itemId, x: item.x, z: item.z };
  }

  /** The key does not fly: it lies where it is dropped, or beside that if nobody could get there. */
  spawnKey(atX, atZ) {
    if (!Number.isFinite(Number(atX)) || !Number.isFinite(Number(atZ))) throw new TypeError('Key position must be finite');
    const { x, z } = this.keySpot(Number(atX), Number(atZ));
    this.key = {
      id: `key-${this.nextId}`,
      type: 'key',
      x,
      z,
      y: 0.28,
      age: 0,
      spin: 0,
      bob: this.rng.float(0, TAU),
    };
    this.nextId += 1;
    this.events?.emit('keySpawned', { x, z });
    return { x, z };
  }

  /**
   * Put things down where a save has them, as { gold: [{ x, z, value, ownerId }], items: [{ x, z,
   * itemId }], key: { x, z } | null }. They lie at rest, and draw nothing from the generator.
   */
  lay({ gold = [], items = [], key = null }) {
    const atRest = { vx: 0, vz: 0, vy: 0, age: 0, magnet: false, grounded: true };
    const nextId = (type) => {
      this.nextId += 1;
      return `${type}-${this.nextId - 1}`;
    };
    for (const { x, z, value, ownerId } of gold) {
      this.coins.push({ id: nextId('coin'), type: 'coin', x, z, y: 0.12, ...atRest, value, ownerId, spin: 0, spinSpeed: 7 });
    }
    for (const { x, z, itemId } of items) {
      this.items.push({ id: nextId('item'), type: 'item', itemId, x, z, y: 0.14, ...atRest, bob: 0 });
    }
    if (key) this.key = { id: nextId('key'), type: 'key', x: key.x, z: key.z, y: 0.28, age: 0, spin: 0, bob: 0 };
  }

  #moveCoin(coin, step) {
    coin.age += step;
    if (coin.magnet) {
      return;
    }
    if (!coin.grounded) {
      coin.vy -= 13 * step;
      coin.y += coin.vy * step;
      if (coin.y <= 0.12) {
        coin.y = 0.12;
        if (Math.abs(coin.vy) > 0.9) {
          coin.vy = -coin.vy * 0.35;
          coin.vx *= 0.65;
          coin.vz *= 0.65;
        } else {
          coin.vy = 0;
          coin.grounded = true;
        }
      }
    } else {
      const damping = Math.exp(-4.5 * step);
      coin.vx *= damping;
      coin.vz *= damping;
      if (Math.hypot(coin.vx, coin.vz) < 0.03) {
        coin.vx = 0;
        coin.vz = 0;
      }
    }
    this.#fly(coin, step);
  }

  #moveItem(item, step) {
    item.age += step;
    if (item.magnet) return;
    if (!item.grounded) {
      item.vy -= 13 * step;
      item.y += item.vy * step;
      if (item.y <= 0.14) {
        item.y = 0.14;
        if (Math.abs(item.vy) > 0.9) {
          item.vy = -item.vy * 0.3;
          item.vx *= 0.6;
          item.vz *= 0.6;
        } else {
          item.vy = 0;
          item.grounded = true;
        }
      }
    } else {
      const damping = Math.exp(-5 * step);
      item.vx *= damping;
      item.vz *= damping;
      if (Math.hypot(item.vx, item.vz) < 0.02) {
        item.vx = 0;
        item.vz = 0;
      }
    }
    this.#fly(item, step);
  }

  /** Each pickup goes to the nearest living contestant that can take it. */
  update(dt, time, contestants) {
    const step = clampStep(dt);
    if (step <= 0) return;

    // ---- Coins -------------------------------------------------------------
    for (let i = this.coins.length - 1; i >= 0; i -= 1) {
      const coin = this.coins[i];
      coin.spin += coin.spinSpeed * step;
      this.#moveCoin(coin, step);

      const taker = pickTarget(coin, coin.ownerId === null ? contestants : contestants.filter(({ id }) => id === coin.ownerId));
      const dx = taker ? taker.x - coin.x : 0;
      const dz = taker ? taker.z - coin.z : 0;
      const distance = taker ? Math.hypot(dx, dz) : Infinity;
      if (coin.age > 0.2 && distance < this.magnetRadius) {
        coin.magnet = true;
        const speed = 5.5 + (1 - Math.min(1, distance / this.magnetRadius)) * 12;
        const travel = Math.min(distance, speed * step);
        if (distance > 1e-6) this.#pull(coin, (dx / distance) * travel, (dz / distance) * travel);
        coin.y += (0.62 - coin.y) * Math.min(1, step * 14);
      }

      if (taker && Math.hypot(taker.x - coin.x, taker.z - coin.z) < 0.5) {
        this.coins.splice(i, 1);
        this.#takeCoin(contestants.find(({ body }) => body === taker), coin);
      }
    }

    // ---- Key ---------------------------------------------------------------
    if (this.key) {
      this.key.age += step;
      this.key.spin += step * 3.2;
      const taker = pickTarget(this.key, contestants);
      if (taker && Math.hypot(taker.x - this.key.x, taker.z - this.key.z) < 1.15) {
        const collected = this.key;
        this.key = null;
        this.keysCollected += 1;
        if (this.ctx?.game) this.ctx.game.hasKey = true;
        this.events?.emit('keyCollected', { id: contestants.find(({ body }) => body === taker).id, x: collected.x, z: collected.z, hasKey: true });
      }
    }

    // ---- Items -------------------------------------------------------------
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const item = this.items[i];
      this.#moveItem(item, step);

      const taker = pickTarget(item, contestants);
      const dx = taker ? taker.x - item.x : 0;
      const dz = taker ? taker.z - item.z : 0;
      const distance = taker ? Math.hypot(dx, dz) : Infinity;
      if (item.age > 0.25 && distance < this.itemMagnetRadius) {
        item.magnet = true;
        const speed = 4.5 + (1 - Math.min(1, distance / this.itemMagnetRadius)) * 9;
        const travel = Math.min(distance, speed * step);
        if (distance > 1e-6) this.#pull(item, (dx / distance) * travel, (dz / distance) * travel);
        item.y += (0.6 - item.y) * Math.min(1, step * 12);
      }

      if (taker && Math.hypot(taker.x - item.x, taker.z - item.z) < 0.55) {
        this.items.splice(i, 1);
        this.#give(contestants.find(({ body }) => body === taker), item);
      }
    }
  }

  #takeCoin(contestant, coin) {
    this.coinsCollected += 1;
    this.goldCollected += coin.value;
    changeSheet(this.ctx, contestant, changeGold(contestant.sheet, coin.value));
    this.events?.emit('coinCollected', {
      id: contestant.id,
      coinId: coin.id,
      value: coin.value,
      x: coin.x,
      z: coin.z,
      gold: contestant.sheet.gold,
    });
  }

  /** Put all that lies about in somebody's hands at once, as they leave it behind: whoever is nearest. */
  takeAll(contestants) {
    const takerOf = (thing, among) => among.find(({ body }) => body === pickTarget(thing, among));
    for (const coin of this.coins.splice(0)) {
      const taker = takerOf(coin, coin.ownerId === null ? contestants : contestants.filter(({ id }) => id === coin.ownerId));
      if (taker) this.#takeCoin(taker, coin);
    }
    for (const item of this.items.splice(0)) {
      const taker = takerOf(item, contestants);
      if (taker) this.#give(taker, item);
    }
  }

  /** Put an item in a contestant's pack, or in its locker when the pack is full of them. */
  #give(contestant, { itemId, x, z }) {
    this.itemsCollected += 1;
    const { id } = contestant;
    const { sheet, to } = addItem(contestant.sheet, itemId);
    changeSheet(this.ctx, contestant, sheet);
    this.events?.emit('itemPicked', { id, itemId, to, x, z });
    if (to === 'locker') this.events?.emit('itemStowed', { id, itemId });
  }

  clear() {
    this.coins.length = 0;
    this.items.length = 0;
    this.key = null;
  }

  /** Everything lying on the floor and the counts so far, as plain data. */
  snapshot() {
    const { events, ctx, rng, ...state } = this;
    return structuredClone({ ...state, rng: rng.snapshot() });
  }

  getInfo() {
    return {
      coins: this.coins.map((coin) => ({
        id: coin.id,
        x: Number(coin.x.toFixed(3)),
        z: Number(coin.z.toFixed(3)),
        y: Number(coin.y.toFixed(3)),
        value: coin.value,
        age: Number(coin.age.toFixed(3)),
        magnet: coin.magnet,
      })),
      items: this.items.map((item) => ({
        id: item.id,
        itemId: item.itemId,
        x: Number(item.x.toFixed(3)),
        z: Number(item.z.toFixed(3)),
        y: Number(item.y.toFixed(3)),
        age: Number(item.age.toFixed(3)),
        magnet: item.magnet,
      })),
      coinCount: this.coins.length,
      itemCount: this.items.length,
      magnetRadius: this.magnetRadius,
      itemMagnetRadius: this.itemMagnetRadius,
      key: this.key ? { x: Number(this.key.x.toFixed(3)), z: Number(this.key.z.toFixed(3)), age: Number(this.key.age.toFixed(3)) } : null,
      keyPresent: Boolean(this.key),
      keysCollected: this.keysCollected,
      coinsCollected: this.coinsCollected,
      itemsCollected: this.itemsCollected,
      goldCollected: this.goldCollected,
    };
  }
}
