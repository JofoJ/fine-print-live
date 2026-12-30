// A country that two shows have booked, for the tests of billing.js: the ground of Holding Over with its greens taken back to
// what they were, eight of its nine places given an act and the ninth left out of it. What the rule does on the
// floor it was made for is that floor's to test.

import { BillingSystem } from '../../src/game/billing.js';
import { newWorld, readSave, readSheet, saveOf } from '../../src/game/worldSave.js';
import { MEMBERS, worldSim } from './helpers.mjs';

export const FLOCK = 'The Lost Flock';
export const MILL = 'The Revolving Mill';
export const BEANS = 'The Lit Beans';
export const LOWER = 'The Lower Green';
export const KEEPSIDE = 'Keepside Green';
export const MAKESHIFT = 'Makeshift Green';
export const BARN = 'The Turnip Barn';
export const CASTLE = 'The Show Castle, Let';
/** One that nobody has booked. */
export const YARD = 'The Rigging Yard';
export const KEY = 'The Toll House';
export const STAGE = 'The Deed Hall';

export const ACTS = {
  [LOWER]: { id: 'baker', headliner: false }, [KEEPSIDE]: { id: 'choir', headliner: false }, [MAKESHIFT]: { id: 'candle', headliner: false }, [BARN]: { id: 'turnip', headliner: false },
  [MILL]: { id: 'mill', headliner: true }, [FLOCK]: { id: 'flock', headliner: true }, [BEANS]: { id: 'bean', headliner: true }, [CASTLE]: { id: 'candelabra', headliner: false },
};

/** Book the places of a drawing. With `permit` off, the key room is open ground from the start, and only the last door asks how many are won. */
export function book(dungeon, { permit = true } = {}) {
  for (const room of dungeon.rooms) {
    delete room.holds;
    delete room.helps;
    if (ACTS[room.name]) room.act = { ...ACTS[room.name] };
  }
  const places = dungeon.rooms.filter(({ act }) => act).map(({ id }) => id);
  const [round] = dungeon.shortcuts;
  delete round.among;
  round.opensWith = places;
  if (!permit) dungeon.shortcuts = [];
  return dungeon;
}

/** Have a sim book each floor it builds, and build the one it is on again, with what this world says was done there. */
export function rebook(sim, world = null, options = {}) {
  sim.turf.load = (dungeon) => {
    book(dungeon, options);
    sim.game.turf = null;
  };
  sim.loadFloor(world);
  return sim;
}

/** The country as a saved world of so many has it. */
export function country(count = 1, options = {}, more = {}) {
  const world = { ...newWorld('booked'), floor: 12, ...more };
  return rebook(worldSim({ world, members: MEMBERS.slice(0, count) }), world, options);
}

/** The same game out of its own save, or out of another. */
export function backAgain(sim, save = saveOf(sim), options = {}) {
  const { world, members } = JSON.parse(JSON.stringify(save));
  const read = readSave(world);
  return rebook(worldSim({
    world: read,
    members: members.map(({ number, sheet }, i) => ({ number, name: MEMBERS[i].name, race: sheet.race, look: MEMBERS[i].look, sheet: readSheet(sheet, sheet.race) })),
  }), read, options);
}

export const roomIdOf = (sim, name) => sim.floor.dungeon.rooms.find((room) => room.name === name).id;
export const nameOf = (sim, roomId) => (roomId === null ? null : sim.floor.dungeon.rooms[roomId].name);
export const whose = (sim, name) => sim.game.billing.places.find(({ roomId }) => roomId === roomIdOf(sim, name)).by;
export const vanOf = (sim) => ({ at: nameOf(sim, sim.game.billing.van.at), to: nameOf(sim, sim.game.billing.van.to) });
export const placesBy = (sim, by) => sim.game.billing.places.filter((place) => place.by === by).map(({ roomId }) => nameOf(sim, roomId));

/** Everything these say from now on, in order. */
export function heard(sim, ...names) {
  const list = [];
  for (const name of names) sim.game.events.on(name, (event) => list.push({ name, ...event }));
  return list;
}

/** Put the floor as it is with these places won and lost: [[name, by]], and the van and the crew as given. */
export function stand(sim, places, { van = { at: null, to: null }, out = 0, turn = 0 } = {}) {
  BillingSystem.prototype.restore.call(sim.billing, { places: places.map(([room, by]) => ({ room, by })), van, out, turn });
}
