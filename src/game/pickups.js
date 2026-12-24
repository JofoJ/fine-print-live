// Gold coins, items and the key: scatter physics, floor rest, magnet pull, and pickup.
// What lies on the floor stays there until somebody takes it or the floor goes.

import { RNG } from '../core/rng.js';
import { changeSheet } from './contestants.js';
import { ITEMS, hasId } from './content/index.js';
import { addItem, changeGold } from './pack.js';
import { pickTarget } from './targeting.js';

const TAU = Math.PI * 2;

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
   * Throw down coins, for anyone, or for the contestant `ownerId` alone. With no place
   * left for another, its worth goes onto the last that lies there: no gold is lost.
   */
  spawnCoins(x, z, count = 4, { value = 1, spread = 2.4, scatter = true, ownerId = null } = {}) {
    const spawned = [];
    const px = Number(x);
    const pz = Number(z);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('Coin position must be finite');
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
      const coin = {
        id: `coin-${this.nextId}`,
        type: 'coin',
        x: px + (scatter ? this.rng.float(-0.12, 0.12) : 0),
        z: pz + (scatter ? this.rng.float(-0.12, 0.12) : 0),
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
      x: px,
      z: pz,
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
    this.events?.emit('itemDropped', { itemId, x: px, z: pz });
    return { id: item.id, itemId, x: px, z: pz };
  }

  spawnKey(x, z) {
    const px = Number(x);
    const pz = Number(z);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('Key position must be finite');
    this.key = {
      id: `key-${this.nextId}`,
      type: 'key',
      x: px,
      z: pz,
      y: 0.28,
      age: 0,
      spin: 0,
      bob: this.rng.float(0, TAU),
    };
    this.nextId += 1;
    this.events?.emit('keySpawned', { x: px, z: pz });
    return { x: px, z: pz };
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
    coin.x += coin.vx * step;
    coin.z += coin.vz * step;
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
    item.x += item.vx * step;
    item.z += item.vz * step;
  }

  /** Each pickup goes to the nearest living contestant that can take it. */
  update(dt, time, contestants) {
    const step = clampStep(dt);
    if (step <= 0) return this.getInfo();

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
        if (distance > 1e-6) {
          coin.x += (dx / distance) * travel;
          coin.z += (dz / distance) * travel;
        }
        coin.y += (0.62 - coin.y) * Math.min(1, step * 14);
      }

      if (taker && Math.hypot(taker.x - coin.x, taker.z - coin.z) < 0.5) {
        this.coins.splice(i, 1);
        this.coinsCollected += 1;
        this.goldCollected += coin.value;
        const contestant = contestants.find(({ body }) => body === taker);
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
        if (distance > 1e-6) {
          item.x += (dx / distance) * travel;
          item.z += (dz / distance) * travel;
        }
        item.y += (0.6 - item.y) * Math.min(1, step * 12);
      }

      if (taker && Math.hypot(taker.x - item.x, taker.z - item.z) < 0.55) {
        this.items.splice(i, 1);
        this.itemsCollected += 1;
        this.#give(contestants.find(({ body }) => body === taker), item);
      }
    }

    return this.getInfo();
  }

  /** Put an item in a contestant's pack, or in its locker when the pack is full of them. */
  #give(contestant, { itemId, x, z }) {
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
