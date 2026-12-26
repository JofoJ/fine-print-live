// The shop: what a floor has for sale, and what things cost. Commands are safeRooms.js's.

import { GEAR, ITEMS, SHOPS, hasId, liveRecord } from './content/index.js';
import { RNG, deriveSeed } from '../core/rng.js';
import { BUILD_GEAR } from './content/live/buildGear.js';
import { FLOOR_GEAR } from './content/live/floorGear.js';
import { suitsClass } from './gearFit.js';

/** On sale on the first floor too, so that a skill can be bought before any gear is. */
const ALWAYS = Object.freeze(['video_localized_weather', 'video_phase_step']);
const SELL_SHARE = 0.4;
/** Off or onto a price for each point of Charm from 5, and the least and most of it that is left. */
const CHARM = Object.freeze({ even: 5, each: 0.01, least: 0.7, most: 1.1 });

/** What a buyer of this Charm pays. `priceMult` is its perks'. Never less than 1. */
export function buyPrice(base, charm, priceMult = 1) {
  const haggled = Math.min(CHARM.most, Math.max(CHARM.least, 1 - CHARM.each * (charm - CHARM.even)));
  // Rounded first, so that a product a hair over a whole number is that number.
  return Math.max(1, Math.ceil(Number((base * haggled * priceMult).toFixed(6))));
}

/** What the shop pays, whoever sells. */
export function sellPrice(base) {
  return Math.floor(base * SELL_SHARE);
}

/**
 * How much more than its price a shop asks for gear of a floor, where rooms pay more than
 * one good piece costs: enough for one a floor, and to want the second. It buys at the plain price.
 */
const ASKS = Object.freeze({ 2: 2.2, 3: 2.2 });

/** What this contestant pays for a record. */
export function priceFor({ derived }, { id, price }) {
  const asks = hasId(GEAR, id) ? ASKS[GEAR[id].floor] ?? 1 : 1;
  return buyPrice(price * asks, derived.stats.charm, derived.priceMult);
}

/** What the shop on each floor of a season has: enough to mend with, and anything of that floor's but the best. */
const SEASON_STOCK = Object.freeze({
  items: Object.freeze(['stale_bagel', 'healing_potion', 'focus_tonic', 'warding_chalk', 'decoy_hologram']),
  gear: Object.freeze(Object.fromEntries([1, 2, 3].map((number) => [number, Object.freeze(Object.values(GEAR)
    .filter(({ live, floor, rarity, price }) => live && floor === number && rarity !== 'epic' && Number.isFinite(price)).map(({ id }) => id))]))),
});

/** What the shop puts out for one who signed for a class: so many pieces that suit it, and so many that do not. */
const PUT_OUT = Object.freeze({ suited: 4, other: 2 });

/**
 * What is for sale on a floor, as { items: [id], gear: [id] }: what is live and has a price.
 * For a contestant with a class, given with the run's seed, the gear is a few pieces it
 * does not own, none of them common, most of them made for it. What it buys makes room for the next.
 * `season` is the run of The Season that the shop is in, if it is in one.
 */
export function shopStock(floorNumber, { runSeed = null, contestant = null, season = null } = {}) {
  const stock = season ? { items: SEASON_STOCK.items, gear: SEASON_STOCK.gear[floorNumber] } : allOf(floorNumber);
  const { sheet, id: buyer } = contestant ?? {};
  if (!sheet?.cls || (floorNumber < 2 && !season)) return stock;
  const order = new Map(stock.gear.map((id) => [id, new RNG(deriveSeed(runSeed, 'shop', season ? `season ${season.run} ${floorNumber}` : floorNumber, buyer, id)).next()]));
  const fresh = stock.gear.filter((id) => !(sheet.gear[id] > 0) && GEAR[id].rarity !== 'common').sort((a, b) => order.get(a) - order.get(b));
  const suited = fresh.filter((id) => suitsClass(id, sheet.cls));
  // A piece that makes a way of playing is always out, while there is one it does not have.
  const build = suited.find((id) => Object.hasOwn(BUILD_GEAR, id));
  const first = [...new Set([build, ...suited].filter(Boolean))].slice(0, PUT_OUT.suited);
  const others = fresh.filter((id) => !suited.includes(id)).slice(0, PUT_OUT.other);
  const gear = [...first, ...others].sort((a, b) => GEAR[a].price - GEAR[b].price || order.get(a) - order.get(b));
  return { items: stock.items, gear };
}

/** Everything a floor's shop may have. */
function allOf(floorNumber) {
  const { items, gear } = SHOPS[floorNumber] ?? SHOPS[1];
  const sold = (table) => (id) => Number.isFinite(liveRecord(table, id)?.price);
  return {
    items: [...new Set([...items, ...ALWAYS])].filter(sold(ITEMS)),
    gear: [
      ...gear, ...(FLOOR_GEAR[floorNumber]?.shop ?? []),
      // An epic is a boss's to give.
      ...Object.values(BUILD_GEAR).filter(({ floor, rarity }) => floor === floorNumber && rarity !== 'epic').map(({ id }) => id),
    ].filter(sold(GEAR)),
  };
}
