// Loot tables: coins and the odd potion from kills, and the guaranteed coin +
// potion burst from chests.

import { RNG } from '../core/rng.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';

const TAU = Math.PI * 2;

export const POTION_DROP_CHANCE = Object.freeze({
  dummy: 0,
  rat: 0.05,
  slime: 0.12,
  skeleton: 0.14,
  'bone-colossus': 1,
  'flood-warden': 1,
  'forge-tyrant': 1,
});

/** Coins from a kill; any kind not listed drops COINS_PER_KILL. */
export const COINS_PER_KILL = 4;
export const COIN_DROPS = Object.freeze({
  slime: 2,
  'bone-colossus': 8,
  'flood-warden': 8,
  'forge-tyrant': 8,
});

export const CHEST_LOOT = Object.freeze({
  coinsMin: 9,
  coinsMax: 14,
  potions: 1,
});

export class LootSystem {
  constructor({ events = null, pickups = null, seed = 'loot' } = {}) {
    this.events = events;
    this.pickups = pickups;
    this.rng = new RNG(seed);
    this.eventCounts = {
      potionsDropped: 0,
      chestsLooted: 0,
      chestCoins: 0,
      killsWithPotion: 0,
    };
    this.lastDrop = null;

    if (events) {
      events.on('kill', (kill) => this.#onKill(kill));
      events.on('chestOpened', (chest) => this.#onChest(chest));
    }
  }

  /** Throw down this much gold, in `most` coins or fewer. */
  #spillGold(x, z, gold, { most, spread }) {
    const each = Math.floor(gold / most);
    const odd = gold - each * most;
    return [
      ...(each > 0 ? this.pickups.spawnCoins(x, z, most - odd, { value: each, spread }) : []),
      ...this.pickups.spawnCoins(x, z, odd, { value: each + 1, spread }),
    ];
  }

  #onKill(kill) {
    if (!this.pickups || !kill || kill.unpaid) return;
    const record = LIVE_MONSTERS[kill.kind];
    if (record) {
      this.#dropPotion(kill);
      this.#spillGold(kill.x, kill.z, this.rng.int(...record.gold), { most: 8, spread: 2.4 });
      return;
    }
    this.#dropPotion(kill);
    this.pickups.spawnCoins(kill.x, kill.z, COIN_DROPS[kill.kind] ?? COINS_PER_KILL);
  }

  #dropPotion(kill) {
    const chance = LIVE_MONSTERS[kill.kind]?.potionChance ?? POTION_DROP_CHANCE[kill.kind] ?? 0.08;
    if (chance <= 0) return;
    if (!this.rng.chance(chance)) return;
    const angle = this.rng.float(0, TAU);
    const potion = this.pickups.spawnPotion(kill.x, kill.z, {
      vx: Math.cos(angle) * 1.2,
      vz: Math.sin(angle) * 1.2,
      vy: 3.4,
    });
    if (potion) {
      this.eventCounts.potionsDropped += 1;
      this.eventCounts.killsWithPotion += 1;
      this.lastDrop = { source: 'kill', kind: kill.kind, x: kill.x, z: kill.z, id: potion.id };
      this.events?.emit('potionDropped', { source: 'kill', kind: kill.kind, x: kill.x, z: kill.z });
    }
  }

  #onChest(chest) {
    if (!this.pickups || !chest) return;
    const { loot } = chest;
    const coins = loot ? this.#spillGold(chest.x, chest.z, loot.gold, { most: 14, spread: 2.8 })
      : this.pickups.spawnCoins(
        chest.x, chest.z, this.rng.int(CHEST_LOOT.coinsMin, CHEST_LOOT.coinsMax), { value: 1, spread: 2.8 },
      );
    // Its other items wait for a pack to go in.
    const potions = loot ? loot.items.healing_potion ?? 0 : CHEST_LOOT.potions;
    for (let i = 0; i < potions; i += 1) {
      const angle = this.rng.float(0, TAU);
      const potion = this.pickups.spawnPotion(chest.x, chest.z, {
        vx: Math.cos(angle) * 1.1,
        vz: Math.sin(angle) * 1.1,
        vy: 3.6,
      });
      if (potion) this.eventCounts.potionsDropped += 1;
    }
    this.eventCounts.chestsLooted += 1;
    this.eventCounts.chestCoins += coins.length;
    this.lastDrop = { source: 'chest', chestId: chest.chestId, roomId: chest.roomId, x: chest.x, z: chest.z, coins: coins.length };
    this.events?.emit('chestLooted', {
      chestId: chest.chestId,
      roomId: chest.roomId,
      x: chest.x,
      z: chest.z,
      coins: coins.length,
    });
  }

  /** The drop generator and counts as plain data. */
  snapshot() {
    const { events, pickups, rng, ...state } = this;
    return structuredClone({ ...state, rng: rng.snapshot() });
  }

  getInfo() {
    return {
      eventCounts: { ...this.eventCounts },
      lastDrop: this.lastDrop ? { ...this.lastDrop } : null,
      potionDropChance: { ...POTION_DROP_CHANCE },
      chestLoot: { ...CHEST_LOOT },
    };
  }
}
