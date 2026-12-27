// What falls: the pay of a room, once it is cleared, and what a crate holds.

import { houseOf } from './house.js';
import { RNG, deriveSeed } from '../core/rng.js';
import { GEAR, ITEMS, hasId, liveRecord } from './content/index.js';
import { crateGear, gainGear } from './gearDrops.js';
import { createPay, earn, payOut } from './roomPay.js';
import { RIDER_TUNING } from './content/live/riders.js';
import { riderPay } from './riders.js';

/** What a crate holds on a floor that does not say. */
export const CHEST_LOOT = Object.freeze({ goldMin: 9, goldMax: 14, beltItems: 2, placedItems: 1 });

const FOR_THE_BELT = Object.freeze(['restorative', 'gadget']);
const liveItems = (uses) => Object.values(ITEMS).filter(({ live, use }) => live && uses.includes(use)).map(({ id }) => id);

export class LootSystem {
  constructor({ events = null, pickups = null, ctx = null, seed = 'loot' } = {}) {
    this.events = events;
    this.pickups = pickups;
    this.ctx = ctx;
    this.rng = new RNG(seed);
    this.eventCounts = { roomsPaid: 0, itemsDropped: 0, chestsLooted: 0, chestCoins: 0 };
    this.lastDrop = null;
    this.drop = {
      gold: (x, z, amount) => this.#spillGold(x, z, amount, { most: 8, spread: 2.4 }),
      item: (x, z, itemId) => this.#dropItem(x, z, itemId),
      key: (x, z) => {
        if (!ctx.game.hasKey && !pickups.key) pickups.spawnKey(x, z);
      },
    };
    if (!events) return;
    events.on('kill', (kill) => this.#onKill(kill));
    events.on('keyDropped', ({ x, z, enemyId }) => {
      const room = this.#liveRoomOf(enemyId);
      if (room) room.pay.key = { x, z };
      else this.drop.key(x, z);
    });
    events.on('roomCleared', ({ roomId }) => {
      this.eventCounts.roomsPaid += 1;
      payOut(ctx, ctx.rooms.byId(roomId), ctx.game.contestants, this.drop);
    });
    events.on('chestOpened', (chest) => this.#onChest(chest));
    // Gold taken off a monster is the thief's: nobody else can pick it up.
    events.on('stolen', ({ id, gold, x, z }) => this.#spillGold(x, z, gold, { most: 4, spread: 1.6, ownerId: id }));
  }

  /** The live room a monster belongs to, or null. */
  #liveRoomOf(enemyId) {
    const room = this.ctx?.rooms?.byId(this.ctx.combat.byId(enemyId)?.roomId);
    return room?.state === 'live' ? room : null;
  }

  /** Throw down this much gold, in `most` coins or fewer. */
  #spillGold(x, z, gold, { most, spread, ownerId = null }) {
    const each = Math.floor(gold / most);
    const odd = gold - each * most;
    return [
      ...(each > 0 ? this.pickups.spawnCoins(x, z, most - odd, { value: each, spread, ownerId }) : []),
      ...this.pickups.spawnCoins(x, z, odd, { value: each + 1, spread, ownerId }),
    ];
  }

  #dropItem(x, z, itemId) {
    this.pickups.spawnItem(x, z, itemId);
    this.eventCounts.itemsDropped += 1;
    this.lastDrop = { itemId, x, z };
  }

  /** A kill in a live room waits for the clear. One that is in no room, as in the practice room, pays its gold and items now. */
  #onKill(kill) {
    if (!this.pickups || kill.kind === 'dummy') return;
    // What it was carrying off is somebody's, and does not wait for the clear.
    const { load } = this.ctx?.combat.byId(kill.targetId) ?? {};
    if (load?.itemId) this.drop.item(kill.x, kill.z, load.itemId);
    if (kill.unpaid) return;
    if (!houseOf(this.ctx?.game).pays) return;
    const killer = this.ctx?.game?.contestants.find(({ id }) => id === kill.sourceId);
    const goldMult = killer?.derived.goldMult ?? 1;
    const room = this.#liveRoomOf(kill.targetId);
    const pay = room?.pay ?? createPay();
    const enemy = this.ctx?.combat.byId(kill.targetId);
    earn(pay, kill, { rng: this.rng, goldMult, ...(enemy?.rider && { times: RIDER_TUNING }) });
    if (enemy?.rider) {
      const { gold, itemId } = riderPay(enemy, { rng: this.rng, items: liveItems(FOR_THE_BELT) });
      if (gold > 0) pay.gold.push({ x: kill.x, z: kill.z, amount: gold });
      pay.items.push({ x: kill.x, z: kill.z, itemId });
    }
    if (enemy?.taken > 0 && !enemy.rider) pay.gold.push({ x: kill.x, z: kill.z, amount: enemy.taken }); // A toll is paid back.
    if (room) return;
    for (const { x, z, amount } of pay.gold) this.drop.gold(x, z, amount);
    for (const { x, z, itemId } of pay.items) this.drop.item(x, z, itemId);
  }

  /** What a crate with nothing named in it holds, drawn anew. */
  #drawLoot() {
    const { goldMin, goldMax, beltItems, placedItems } = CHEST_LOOT;
    const draw = (count, uses) => Array.from({ length: count }, () => this.rng.pick(liveItems(uses)));
    return {
      gold: this.rng.int(goldMin, goldMax),
      items: [...draw(beltItems, FOR_THE_BELT), ...draw(placedItems, ['placed'])],
    };
  }

  #onChest({ chestId, roomId, x, z, loot }) {
    if (!this.pickups) return;
    const { gold, items, gear = [] } = loot
      ? {
        gold: loot.gold,
        gear: (loot.gear ?? []).filter((id) => hasId(GEAR, id)),
        // What Live cannot use yet does not drop.
        items: Object.entries(loot.items).filter(([id]) => liveRecord(ITEMS, id)).flatMap(([id, count]) => Array(count).fill(id)),
      }
      : this.#drawLoot();
    const coins = this.#spillGold(x, z, gold, { most: 14, spread: 2.8 });
    for (const itemId of items) this.#dropItem(x, z, itemId);
    // As with XP, everyone gets the gear, whoever opened the crate.
    const { game } = this.ctx ?? {};
    for (const contestant of gear.length > 0 ? game.contestants : []) {
      const rng = new RNG(deriveSeed(game.runSeed, 'crate', game.floorNumber, chestId, contestant.id));
      for (const gearId of gear) {
        const { id, wear } = crateGear(rng, contestant.sheet, gearId, game.floorNumber);
        gainGear(this.ctx, contestant, id, { from: 'crate', wear });
      }
    }
    this.eventCounts.chestsLooted += 1;
    this.eventCounts.chestCoins += coins.length;
    this.events?.emit('chestLooted', { chestId, roomId, x, z, gold, items, gear });
  }

  /** The drop generator and counts as plain data. */
  snapshot() {
    const { events, pickups, ctx, drop, rng, ...state } = this;
    return structuredClone({ ...state, rng: rng.snapshot() });
  }

  getInfo() {
    return {
      eventCounts: { ...this.eventCounts },
      lastDrop: this.lastDrop ? { ...this.lastDrop } : null,
      chestLoot: { ...CHEST_LOOT },
    };
  }
}
