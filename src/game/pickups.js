// Gold coins and potions: scatter physics, floor rest, magnet pull, and pickup.
// Pure simulation state so tests can advance it with fixed steps.

import { RNG } from '../core/rng.js';
import { changeSheet } from './contestants.js';
import { changeGold } from './pack.js';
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
    potionCapacity = 12,
    magnetRadius = 3.2,
    potionMagnetRadius = 2.4,
    maxPotions = 3,
  } = {}) {
    this.events = events;
    this.ctx = ctx; // what a change of a sheet needs
    this.rng = new RNG(seed);
    this.coins = [];
    this.potions = [];
    this.nextId = 1;
    this.coinCapacity = coinCapacity;
    this.potionCapacity = potionCapacity;
    this.magnetRadius = magnetRadius;
    this.potionMagnetRadius = potionMagnetRadius;
    this.maxPotions = maxPotions;
    this.coinsCollected = 0;
    this.potionsCollected = 0;
    this.goldCollected = 0;
    this.key = null;
    this.keysCollected = 0;
  }

  get coinCount() {
    return this.coins.length;
  }

  get potionCount() {
    return this.potions.length;
  }

  spawnCoins(x, z, count = 4, { value = 1, spread = 2.4, scatter = true } = {}) {
    const spawned = [];
    const px = Number(x);
    const pz = Number(z);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('Coin position must be finite');
    const amount = Math.max(0, Math.floor(Number(count) || 0));
    for (let i = 0; i < amount && this.coins.length < this.coinCapacity; i += 1) {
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
        age: 0,
        life: 30,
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

  spawnPotion(x, z, { vx = 0, vz = 0, vy = 3.0 } = {}) {
    const px = Number(x);
    const pz = Number(z);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('Potion position must be finite');
    if (this.potions.length >= this.potionCapacity) return null;
    const potion = {
      id: `potion-${this.nextId}`,
      type: 'potion',
      x: px,
      z: pz,
      y: 0.65,
      vx: Number(vx) || 0,
      vz: Number(vz) || 0,
      vy: Number(vy) || 0,
      age: 0,
      life: 45,
      magnet: false,
      grounded: false,
      bob: this.rng.float(0, TAU),
    };
    this.nextId += 1;
    this.potions.push(potion);
    this.events?.emit('potionSpawned', { id: potion.id, x: px, z: pz });
    return { id: potion.id, x: px, z: pz };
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

  #movePotion(potion, step) {
    potion.age += step;
    if (potion.magnet) return;
    if (!potion.grounded) {
      potion.vy -= 13 * step;
      potion.y += potion.vy * step;
      if (potion.y <= 0.14) {
        potion.y = 0.14;
        if (Math.abs(potion.vy) > 0.9) {
          potion.vy = -potion.vy * 0.3;
          potion.vx *= 0.6;
          potion.vz *= 0.6;
        } else {
          potion.vy = 0;
          potion.grounded = true;
        }
      }
    } else {
      const damping = Math.exp(-5 * step);
      potion.vx *= damping;
      potion.vz *= damping;
      if (Math.hypot(potion.vx, potion.vz) < 0.02) {
        potion.vx = 0;
        potion.vz = 0;
      }
    }
    potion.x += potion.vx * step;
    potion.z += potion.vz * step;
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

      const taker = pickTarget(coin, contestants);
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
        continue;
      }
      if (coin.age > coin.life) this.coins.splice(i, 1);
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

    // ---- Potions -----------------------------------------------------------
    const hasRoom = ({ body }) => body.potions < this.maxPotions;
    for (let i = this.potions.length - 1; i >= 0; i -= 1) {
      const potion = this.potions[i];
      this.#movePotion(potion, step);

      const taker = pickTarget(potion, contestants.filter(hasRoom));
      const dx = taker ? taker.x - potion.x : 0;
      const dz = taker ? taker.z - potion.z : 0;
      const distance = taker ? Math.hypot(dx, dz) : Infinity;
      if (potion.age > 0.25 && distance < this.potionMagnetRadius) {
        potion.magnet = true;
        const speed = 4.5 + (1 - Math.min(1, distance / this.potionMagnetRadius)) * 9;
        const travel = Math.min(distance, speed * step);
        if (distance > 1e-6) {
          potion.x += (dx / distance) * travel;
          potion.z += (dz / distance) * travel;
        }
        potion.y += (0.6 - potion.y) * Math.min(1, step * 12);
      }

      if (taker && Math.hypot(taker.x - potion.x, taker.z - potion.z) < 0.55) {
        this.potions.splice(i, 1);
        this.potionsCollected += 1;
        taker.potions += 1;
        this.events?.emit('potionCollected', {
          id: potion.id,
          x: potion.x,
          z: potion.z,
          potions: taker.potions,
        });
        continue;
      }
      if (potion.age > potion.life) this.potions.splice(i, 1);
    }

    return this.getInfo();
  }

  clear() {
    this.coins.length = 0;
    this.potions.length = 0;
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
      potions: this.potions.map((potion) => ({
        id: potion.id,
        x: Number(potion.x.toFixed(3)),
        z: Number(potion.z.toFixed(3)),
        y: Number(potion.y.toFixed(3)),
        age: Number(potion.age.toFixed(3)),
        magnet: potion.magnet,
      })),
      coinCount: this.coins.length,
      potionCount: this.potions.length,
      magnetRadius: this.magnetRadius,
      potionMagnetRadius: this.potionMagnetRadius,
      key: this.key ? { x: Number(this.key.x.toFixed(3)), z: Number(this.key.z.toFixed(3)), age: Number(this.key.age.toFixed(3)) } : null,
      keyPresent: Boolean(this.key),
      keysCollected: this.keysCollected,
      coinsCollected: this.coinsCollected,
      potionsCollected: this.potionsCollected,
      goldCollected: this.goldCollected,
    };
  }
}
