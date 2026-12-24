// The shop: what a floor has for sale, and what things cost. Commands are safeRooms.js's.

import { GEAR, ITEMS, SHOPS, liveRecord } from './content/index.js';
import { FLOOR_GEAR } from './content/live/floorGear.js';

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

/** What this contestant pays for a record. */
export function priceFor({ derived }, { price }) {
  return buyPrice(price, derived.stats.charm, derived.priceMult);
}

/** What is for sale on a floor, as { items: [id], gear: [id] }: what is live and has a price. */
export function shopStock(floorNumber) {
  const { items, gear } = SHOPS[floorNumber] ?? SHOPS[1];
  const sold = (table) => (id) => Number.isFinite(liveRecord(table, id)?.price);
  return {
    items: [...new Set([...items, ...ALWAYS])].filter(sold(ITEMS)),
    gear: [...gear, ...(FLOOR_GEAR[floorNumber]?.shop ?? [])].filter(sold(GEAR)),
  };
}
