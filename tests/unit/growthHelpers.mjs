// A floor with lamps, for the tests of growth.js: Low Orbit, given two lamps in each room that is fought in, two in its
// halls and two beds in its last room. What the rule does on the floor it was made for is that floor's to test.

import { GrowthSystem } from '../../src/game/growth.js';
import { newWorld } from '../../src/game/worldSave.js';
import { MEMBERS, worldSim } from './helpers.mjs';

export const BAY = 'The Reheating Bay';
export const TOMATO = 'The Tomato Module';
export const WINDOW = 'The Big Window';
export const BOARD = 'The Big Board';
export const HALL_LAMP = 'the_spoke';
/** The hall from the Bay to the Spindle, which that lamp hangs in, and a long one that has none. */
export const LIT_HALL = 16;
export const DARK_HALL = 5;

/** The lamps, and the two rooms that have a bed. */
export function plant(dungeon) {
  for (const room of dungeon.rooms) if ([TOMATO, WINDOW].includes(room.name)) room.bed = room.name === TOMATO ? 'orchard' : 'border';
  dungeon.lamps = dungeon.rooms.flatMap(({ id, name, x, width, cz }) => [
    { id: `${name}:west`, roomId: id, x: x + 4.5, z: cz, reach: 4.5 },
    { id: `${name}:east`, roomId: id, x: x + width - 4.5, z: cz, reach: 4.5 },
    ...(name === BOARD ? [{ id: 'bed:orchard', roomId: id, x: x + 8, z: cz - 6, reach: 4.5, bed: 'orchard' }, { id: 'bed:border', roomId: id, x: x + 16, z: cz - 6, reach: 4.5, bed: 'border' }] : []),
  ]);
  dungeon.lamps.push({ id: HALL_LAMP, roomId: null, x: 33, z: 57, reach: 4.5 }, { id: 'the_rim', roomId: null, x: 17, z: 18, reach: 4.5 });
  return dungeon;
}

/** Have a sim plant each floor it builds, and build the one it is on again, with what this world says was done there. */
export function replant(sim, world = null) {
  sim.growth.load = (dungeon) => GrowthSystem.prototype.load.call(sim.growth, plant(dungeon));
  sim.loadFloor(world);
  return sim;
}

/** Low Orbit with lamps in it, as a saved world of so many. */
export function garden(count = 1, more = {}) {
  const world = { ...newWorld('garden'), floor: 11, ...more };
  return replant(worldSim({ world, members: MEMBERS.slice(0, count) }), world);
}

export const roomIdOf = (sim, name) => sim.floor.dungeon.rooms.find((room) => room.name === name).id;
export const lampOf = (sim, id) => sim.game.growth.lamps.find((lamp) => lamp.id === id);
export const isLit = (sim, id) => lampOf(sim, id).lit;
export const hallOf = (sim, id) => sim.game.growth.halls.find((hall) => hall.id === id);
export const heard = (sim, ...names) => {
  const list = [];
  for (const name of names) sim.game.events.on(name, (event) => list.push({ name, ...event }));
  return list;
};
