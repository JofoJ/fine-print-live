// What a safe room is for. `stationNear` is how a command asks whether the contestant
// stands at what it needs. Each command gives the first reason it has to refuse.

import { applySheet } from './contestants.js';
import { GEAR, ITEMS, hasId, liveRecord } from './content/index.js';
import { gainGear } from './gearDrops.js';
import { addItem, changeGold, countOf, spendItem, stowItem, takeItem } from './pack.js';
import { REST } from './season.js';
import { addGear, allocateStats, teachSkill } from './sheet.js';
import { priceFor, sellPrice, shopStock } from './shop.js';

/** How far off a station can be used: as far as Interact works on it. */
export const STATION_REACH = 2;

/** Whether a contestant is within reach of a station of this kind, in the same room as it. */
export function stationNear({ rooms }, { body }, kind) {
  const room = rooms.roomAt(body);
  if (!room || !body.alive) return false;
  return rooms.interactables.stations.some(({ station, roomId, x, z }) => (
    station === kind && roomId === room.id && Math.hypot(body.x - x, body.z - z) < STATION_REACH));
}

/**
 * What Interact does at a station, besides saying that it was used: a cot fills the three bars. In a season it
 * gives back a share of Health and fills the other two, once each.
 */
export function useStation({ events, game, combat }, { id, body }, station) {
  if (station !== 'cot') return;
  if (game.season) {
    if (game.season.rested.includes(id)) {
      events.emit('restRefused', { id });
      return;
    }
    game.season.rested.push(id);
    const before = body.hp;
    combat.heal(body, body.maxHp * REST);
    Object.assign(body, { mp: body.maxMp, stamina: body.maxStamina });
    events.emit('rested', { id, amount: body.hp - before });
    return;
  }
  body.refreshBars({ fill: true });
  events.emit('rested', { id });
}

/** Whether a contestant has the skill a video teaches, or holds the video already. */
function hasSeen({ sheet, derived }, { id, teaches }) {
  return derived.known.includes(teaches) || Object.hasOwn(sheet.skills, teaches)
    || countOf(sheet.items, id) + countOf(sheet.locker, id) > 0;
}

/** Move a whole amount of gold from the purse into the bank, or with `way` -1 back out. */
function bank(ctx, contestant, amount, way) {
  if (!stationNear(ctx, contestant, 'bank')) return 'away';
  if (!Number.isInteger(amount) || amount < 1) return 'amount';
  const { sheet } = contestant;
  const paid = changeGold(sheet, -amount * way);
  const banked = sheet.banked + amount * way;
  if (!paid || banked < 0) return 'amount';
  applySheet(ctx, contestant, { ...paid, banked });
  return null;
}

/** How many of a piece of gear a contestant owns and does not wear. */
function spareGear({ gear, equipped }, gearId) {
  return countOf(gear, gearId) - Object.values(equipped).filter((id) => id === gearId).length;
}

export const SAFE_ROOM_COMMANDS = {
  /** At a cot, or anywhere in a sandbox. */
  spendPoints: (ctx, contestant, { points }) => {
    if (!ctx.game.sandbox && !stationNear(ctx, contestant, 'cot')) return 'away';
    const done = allocateStats(contestant.sheet, points);
    if (!done) return 'points';
    applySheet(ctx, contestant, done.sheet, { learned: done.learned });
    return null;
  },
  /** At the bank, a whole number above 0. What is banked is safe from a death. */
  deposit: (ctx, contestant, { amount }) => bank(ctx, contestant, amount, 1),
  withdraw: (ctx, contestant, { amount }) => bank(ctx, contestant, amount, -1),
  /** At the shop, `itemId` or `gearId`, with the gold it carries. */
  buy: (ctx, contestant, { itemId = null, gearId = null }) => {
    if (!stationNear(ctx, contestant, 'shop')) return 'away';
    const stock = shopStock(ctx.game.floorNumber, { runSeed: ctx.game.runSeed, contestant, season: ctx.game.season });
    const record = itemId !== null
      ? stock.items.includes(itemId) && ITEMS[itemId]
      : stock.gear.includes(gearId) && GEAR[gearId];
    if (!record) return 'not_sold';
    if (record.teaches && hasSeen(contestant, record)) return 'known';
    const paid = changeGold(contestant.sheet, -priceFor(contestant, record));
    if (!paid) return 'gold';
    if (itemId !== null) applySheet(ctx, contestant, addItem(paid, itemId).sheet);
    else gainGear(ctx, contestant, gearId, { from: 'shop', sheet: paid });
    return null;
  },
  /** At the shop, a `kind` 'item' from the pack, or 'gear' that is not worn. */
  sell: (ctx, contestant, { kind, id }) => {
    if (!stationNear(ctx, contestant, 'shop')) return 'away';
    const { sheet } = contestant;
    const isGear = kind === 'gear';
    const table = isGear ? GEAR : ITEMS;
    if ((!isGear && kind !== 'item') || !hasId(table, id) || countOf(isGear ? sheet.gear : sheet.items, id) === 0) return 'none';
    if (isGear && spareGear(sheet, id) < 1) return 'worn';
    const { price } = table[id];
    if (!Number.isFinite(price)) return 'no_price';
    applySheet(ctx, contestant, changeGold(isGear ? addGear(sheet, id, -1) : spendItem(sheet, id), sellPrice(price)));
    return null;
  },
  /** At the locker: one of an item from the pack into it, or out of it. */
  stow: (ctx, contestant, { itemId }) => {
    if (!stationNear(ctx, contestant, 'locker')) return 'away';
    const sheet = stowItem(contestant.sheet, itemId);
    if (!sheet) return 'none';
    applySheet(ctx, contestant, sheet);
    return null;
  },
  take: (ctx, contestant, { itemId }) => {
    if (!stationNear(ctx, contestant, 'locker')) return 'away';
    if (!hasId(ITEMS, itemId) || countOf(contestant.sheet.locker, itemId) === 0) return 'none';
    const sheet = takeItem(contestant.sheet, itemId);
    if (!sheet) return 'pack_full';
    applySheet(ctx, contestant, sheet);
    return null;
  },
  /** Anywhere in a safe room: use a video up, and learn its skill. */
  watch: (ctx, contestant, { itemId }) => {
    if (ctx.rooms.roomAt(contestant.body)?.kind !== 'safe') return 'away';
    const spent = spendItem(contestant.sheet, itemId);
    if (!spent) return 'none';
    const teaches = liveRecord(ITEMS, itemId)?.teaches;
    if (!teaches) return 'not_video';
    const { sheet, learned } = teachSkill(spent, teaches);
    if (learned.length === 0) return 'known';
    applySheet(ctx, contestant, sheet, { learned });
    return null;
  },
};
