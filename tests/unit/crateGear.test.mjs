import test from 'node:test';
import assert from 'node:assert/strict';

import { ITEMS } from '../../src/game/content/index.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { GEAR } from '../../src/game/content/index.js';
import { floorSim, joinAt, local } from './helpers.mjs';

const [first, second] = ['ember_charm', 'rental_helm'];

/** Open a crate that holds this. */
function open(sim, loot) {
  const looted = [];
  sim.game.events.on('chestLooted', (payload) => looted.push(payload));
  sim.game.events.emit('chestOpened', { chestId: 'crate', roomId: 1, x: 0, z: 0, loot });
  return looted;
}

test('the gear in a crate is on the sheet of every contestant, and goes on where nothing is worn', () => {
  const sim = floorSim();
  const me = local(sim);
  const friend = joinAt(sim, 'c2', 0, 0);
  const gained = [];
  sim.game.events.on('gearGained', ({ id, gearId, worn, from }) => gained.push([id, gearId, worn, from]));
  const looted = open(sim, { gold: 5, items: { stale_bagel: 1 }, gear: [first, second] });
  for (const { sheet } of [me, friend]) {
    assert.deepEqual(sheet.gear, { [first]: 1, [second]: 1 });
    assert.deepEqual([sheet.equipped.trinket1, sheet.equipped.head], [first, second]);
  }
  assert.deepEqual(gained, ['c1', 'c2'].flatMap((id) => [[id, first, true, 'crate'], [id, second, true, 'crate']]));
  assert.deepEqual(looted.map(({ gold, items, gear }) => [gold, items, gear]), [[5, ['stale_bagel'], [first, second]]]);
});

test('a crate never holds what somebody has: another as rare comes in its place', () => {
  const sim = floorSim();
  open(sim, { gold: 0, items: {}, gear: [first] });
  open(sim, { gold: 0, items: {}, gear: [first] });
  const { gear } = local(sim).sheet;
  assert.equal(Object.keys(gear).length, 2);
  assert.ok(Object.entries(gear).every(([id, count]) => count === 1 && GEAR[id].rarity === GEAR[first].rarity && GEAR[id].live));
});

test('what a crate of any floor holds can be used', () => {
  for (const { number, build } of Object.values(FLOORS)) {
    const crates = [...build({ seed: 'crates' }).plans.values()].flatMap(({ chestSlots }) => chestSlots);
    assert.ok(crates.length >= 3, `Floor ${number}`);
    for (const { loot } of crates) {
      for (const id of Object.keys(loot.items)) assert.ok(ITEMS[id].live, `Floor ${number}: ${id}`);
      for (const id of loot.gear ?? []) assert.ok(GEAR[id].live, `Floor ${number}: ${id}`);
    }
  }
});

test('from Floor 10 on, five crates or more of a floor hold gear of that floor, and no two the same', () => {
  for (const { number, build } of Object.values(FLOORS).filter((floor) => floor.number >= 10)) {
    if (number === 15) continue; // Its gear comes with night/db-people, and this line goes then.
    const crates = [...build({ seed: 'crates' }).plans.values()].flatMap(({ chestSlots }) => chestSlots);
    const held = crates.flatMap(({ loot }) => loot?.gear ?? []);
    assert.ok(held.length >= 5, `Floor ${number} has ${held.length}`);
    assert.equal(new Set(held).size, held.length, `Floor ${number}`);
    for (const id of held) assert.equal(GEAR[id].floor, number, `Floor ${number}: ${id}`);
  }
});

test('an item that does nothing yet does not come out of a crate', () => {
  const sim = floorSim();
  assert.equal(ITEMS.toner_cartridge.live, false);
  const [looted] = open(sim, { gold: 0, items: { toner_cartridge: 1, stale_bagel: 1 } });
  assert.deepEqual(looted.items, ['stale_bagel']);
});

test('a crate with no gear, or gear nobody has heard of, leaves the sheet as it is', () => {
  const sim = floorSim();
  const { sheet } = local(sim);
  open(sim, { gold: 5, items: {} });
  open(sim, { gold: 5, items: {}, gear: ['no_such_gear'] });
  open(sim, undefined);
  assert.deepEqual(local(sim).sheet.gear, sheet.gear);
});
