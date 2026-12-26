// Parcels: sealed until a contestant opens them at a mail slot. The sheet holds only
// { id, tier, from }. What is inside is rolled as it opens, from the run's seed and the
// Parcel's own number, so neither the order they open in nor anything else changes it.
// `from` is a sponsor's id, 'mini_boss', 'boss', 'rated' or 'contract', for a door of a season.

import { RNG, deriveSeed } from '../core/rng.js';
import { thirdOfAKind } from './arms.js';
import { changeSheet } from './contestants.js';
import { GEAR, ITEMS, PARCELS, hasId, liveRecord } from './content/index.js';
import { PARCEL_GEAR } from './content/live/parcelGear.js';
import { suitsSheet } from './gearFit.js';
import { shelfOf } from './sponsorShelf.js';
import { addItem } from './pack.js';
import { addGear, wearNew } from './sheet.js';

export const MAX_PARCELS = 30;
export const PARCEL_TIERS = Object.freeze(Object.keys(PARCELS));
const RARITIES = Object.freeze(['common', 'uncommon', 'rare', 'epic']);

/** Give a contestant a sealed Parcel. Returns its id, or null when it holds as many as it can. */
export function grantParcel(ctx, contestant, tier, from) {
  if (!hasId(PARCELS, tier)) throw new TypeError(`No such Parcel: ${tier}`);
  const { id, sheet } = contestant;
  if (ctx.game?.season && from !== 'contract') return null; // A season's come from its doors alone.
  if (sheet.parcels.length >= MAX_PARCELS) {
    ctx.events.emit('parcelRefused', { id, tier, from });
    return null;
  }
  const parcelsGiven = sheet.parcelsGiven + 1;
  const parcelId = `p${parcelsGiven}`;
  changeSheet(ctx, contestant, { ...sheet, parcelsGiven, parcels: [...sheet.parcels, { id: parcelId, tier, from }] });
  ctx.events.emit('parcelGranted', { id, parcelId, tier, from });
  return parcelId;
}

/** Take one of [value, weight] entries. */
function pickWeighted(rng, entries) {
  let left = rng.float(0, entries.reduce((sum, [, weight]) => sum + weight, 0));
  for (const [value, weight] of entries) {
    left -= weight;
    if (left < 0) return value;
  }
  return entries.at(-1)[0];
}

/** How many pieces in three suit the class of whoever opens the Parcel. */
const LEAN = 2 / 3;

/**
 * Gear of the rolled rarity, or of the nearest there is, from this floor or one above it.
 * What the contestant has none of comes first, and no weapon is the third of its kind running.
 * Floor 1 sends trinkets only.
 */
function rollGear(rng, tier, floor, owned, { cls, second }) {
  const odds = PARCEL_GEAR[tier];
  if (!rng.chance(odds.chance)) return null;
  const rolled = RARITIES.indexOf(pickWeighted(rng, Object.entries(odds.rarity)));
  const pool = Object.values(GEAR)
    .filter((gear) => gear.live && !gear.keepsake && gear.floor <= floor && (floor > 1 || gear.kind === 'trinket') && !thirdOfAKind(owned, gear.id));
  const nearest = [...RARITIES.keys()].sort((a, b) => Math.abs(a - rolled) - Math.abs(b - rolled) || b - a);
  for (const fresh of [true, false]) {
    for (const rarity of nearest) {
      const choices = pool.filter((gear) => gear.rarity === RARITIES[rarity] && (!fresh || !owned[gear.id]));
      if (!choices.length) continue;
      const suited = cls && rng.chance(LEAN) ? choices.filter(({ id }) => suitsSheet(id, { cls, second })) : [];
      return rng.pick(suited.length ? suited : choices).id;
    }
  }
  return null;
}

/**
 * What a Parcel holds, in the order to show it, best last: gold, then the items from the
 * commonest to the rarest, then what its sponsor put in, then gear. Pure.
 */
export function rollParcel({ id, tier, from }, { runSeed, contestantId, floor, extraItems = 0, owned = {}, cls = null, second = null, run = 1 }) {
  const rng = new RNG(deriveSeed(runSeed, 'parcel', contestantId, id, ...(run > 1 ? [run] : [])));
  const { gold, rolls, table } = PARCELS[tier];
  const contents = [{ kind: 'gold', amount: rng.int(gold[0], gold[1]) }];
  let left = table.filter(({ item }) => liveRecord(ITEMS, item)).map(({ item, weight }) => [item, weight]);
  const weightOf = Object.fromEntries(left);
  const items = [];
  while (items.length < rolls + extraItems && left.length) {
    const picked = pickWeighted(rng, left);
    items.push(picked);
    left = left.filter(([item]) => item !== picked);
  }
  items.sort((a, b) => weightOf[b] - weightOf[a]);
  contents.push(...items.map((itemId) => ({ kind: 'item', itemId })));
  contents.push(...shelfOf(rng, from));
  const gearId = rollGear(rng, tier, floor, owned, { cls, second });
  if (gearId) contents.push({ kind: 'gear', gearId });
  return contents.sort((a, b) => (a.kind === 'gear') - (b.kind === 'gear'));
}

/** The sheet with one entry added, and the entry with what to say of it. */
function unpack(sheet, entry) {
  if (entry.kind === 'gold') return { sheet: { ...sheet, gold: sheet.gold + entry.amount }, entry };
  if (entry.kind === 'gear') {
    const { sheet: next, slot } = wearNew(addGear(sheet, entry.gearId), entry.gearId);
    return { sheet: next, entry: { ...entry, rarity: GEAR[entry.gearId].rarity, worn: slot !== null } };
  }
  const { sheet: next, to } = addItem(sheet, entry.itemId);
  return { sheet: next, entry: { ...entry, to } };
}

/** Take every line of a gift: { sheet, contents }. */
export function unpackAll(sheet, entries) {
  const contents = [];
  let next = sheet;
  for (const each of entries) {
    const done = unpack(next, each);
    next = done.sheet;
    contents.push(done.entry);
  }
  return { sheet: next, contents };
}

/** Open a Parcel and take what it holds: { sheet, parcel, contents }, or null for one that is not held. */
export function openParcel(ctx, contestant, parcelId) {
  const { sheet, derived } = contestant;
  const parcel = sheet.parcels.find(({ id }) => id === parcelId);
  if (!parcel) return null;
  const rolled = rollParcel(parcel, {
    runSeed: ctx.game.runSeed,
    contestantId: contestant.id,
    floor: ctx.game.floorNumber,
    extraItems: derived.parcelItems,
    owned: sheet.gear,
    cls: sheet.cls,
    second: sheet.second,
    run: ctx.game.season?.run,
  });
  const rest = { ...sheet, parcels: sheet.parcels.filter(({ id }) => id !== parcelId) };
  return { ...unpackAll(rest, rolled), parcel };
}

/** What a cleared room's own Parcel is, or null: the mini-boss's, the boss's, or a rated room's. */
export function prizeOf(room) {
  if (room?.role === 'key' || room?.role === 'home') return { tier: 'priority', from: 'mini_boss' };
  if (room?.role === 'exit') return { tier: 'express', from: 'boss' };
  if (!room?.rank) return null;
  return { tier: ['priority', 'certified'][room.rank - 1] ?? 'notarized', from: 'rated' };
}

/** Pay a cleared room's Parcel to every contestant still standing. */
export function installParcelPrizes(ctx) {
  ctx.events.on('roomCleared', ({ roomId }) => {
    const prize = prizeOf(ctx.rooms.dungeon.rooms[roomId]);
    if (!prize || ctx.rooms.byId(roomId).clears > 1) return;
    for (const contestant of ctx.game.contestants) {
      if (contestant.body.alive) grantParcel(ctx, contestant, prize.tier, prize.from);
    }
  });
}
