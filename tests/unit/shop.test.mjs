import test from 'node:test';
import assert from 'node:assert/strict';

import { GEAR, ITEMS } from '../../src/game/content/index.js';
import { TURF_TUNING } from '../../src/game/content/live/gangs.js';
import { buyPrice, priceFor, sellPrice, shopStock } from '../../src/game/shop.js';
import { FLOORS } from '../../src/world/floors/index.js';

test('Charm haggles a price down to 70% or up to 110%, and it is a whole number from 1', () => {
  assert.deepEqual([buyPrice(10, 5), buyPrice(120, 8), buyPrice(14, 1), buyPrice(100, 60)], [10, 117, 15, 70]);
  assert.equal(buyPrice(120, 7, 0.85), 100);
  assert.equal(buyPrice(1, 60, 0.1), 1);
  assert.deepEqual([sellPrice(10), sellPrice(32), sellPrice(1)], [4, 12, 0]);
});

test('each floor sells what is live and priced, and Floor 1 three pieces of gear', () => {
  assert.deepEqual(shopStock(1), {
    items: ['stale_bagel', 'energy_drink', 'vigor_tonic', 'smelling_salts', 'video_localized_weather', 'video_phase_step'],
    gear: ['support_rock', 'preheated_gauntlets', 'spare_battery'],
  });
  for (const floor of [2, 3]) {
    const { items, gear } = shopStock(floor);
    assert.ok(items.length > 10 && gear.length > 10);
    for (const record of [...items.map((id) => ITEMS[id]), ...gear.map((id) => GEAR[id])]) assert.ok(record.live && record.price > 0, record.id);
    assert.equal(new Set([...items, ...gear]).size, items.length + gear.length);
  }
  assert.deepEqual(shopStock(99), { ...shopStock(1), gear: [] });
});

test('nothing sells back for what it cost, however charming the buyer', () => {
  for (const { price } of [...Object.values(ITEMS), ...Object.values(GEAR)].filter((record) => record.price)) {
    assert.ok(sellPrice(price) < buyPrice(price, 99, 0.7), String(price));
  }
});

test('no discount of any stall takes a price below what the same thing sells for', () => {
  const buyer = { derived: { stats: { charm: 99 }, priceMult: 0.5 } };
  for (const record of [...Object.values(ITEMS), ...Object.values(GEAR)].filter(({ price }) => price)) {
    for (const off of [0, TURF_TUNING.off]) assert.ok(priceFor(buyer, record, off) >= sellPrice(record.price), `${record.id}, ${off} off`);
  }
});

test('gear of Floors 2 and 3 is asked more for than its price; Floor 1\'s and what is not gear is not', () => {
  const buyer = { derived: { stats: { charm: 5 }, priceMult: 1 } };
  const asked = (record) => priceFor(buyer, record);
  assert.deepEqual([asked(GEAR.loud_crown), asked(GEAR.storm_mantle)], [396, 704]);
  assert.equal(asked(GEAR.spare_battery), GEAR.spare_battery.price);
  assert.equal(asked(ITEMS.vigor_tonic), ITEMS.vigor_tonic.price);
});

test('gear from Floor 2 on costs about twice its price, whichever floor it is of', () => {
  const buyer = { derived: { stats: { charm: 0 }, priceMult: 1 } };
  for (const floor of Object.keys(FLOORS).map(Number).filter((number) => number > 1)) {
    const pieces = Object.values(GEAR).filter((gear) => gear.floor === floor && gear.price > 0);
    // Floor 15's come with night/db-people. This fails once they are there, and the 15 is taken out then.
    assert.equal(pieces.length > 0, floor !== 15, `Floor ${floor}`);
    for (const { id, price } of pieces) assert.ok(priceFor(buyer, { id, price }) >= price * 1.9, id);
  }
});
