// A floor that the Cook looks into, for the tests of cook.js: Low Orbit, given a board in the middle of each room that
// is fought in and four things to be under round it. What the rule does on the floor it was made for is that floor's to test.

import { CookSystem } from '../../src/game/cook.js';
import { newWorld } from '../../src/game/worldSave.js';
import { MEMBERS, clearRoom, enterRoom, local, monstersIn, worldSim } from './helpers.mjs';

export const BAY = 'The Reheating Bay';
export const TOMATO = 'The Tomato Module';
export const GYM = 'The Mandatory Gym';
export const WINDOW = 'The Big Window';
export const LIFE_SUPPORT = 'The Breathing Room';
export const BOARD = 'The Big Board';
const RADIUS = 1.15;

/** The nearest place to a point where somebody can stand well clear of everything. */
function clearOf(collision, x, z) {
  for (let out = 0; out < 5; out += 0.25) {
    for (let i = 0; i < 16; i += 1) {
      const spot = { x: x + Math.sin((i * Math.PI) / 8) * out, z: z + Math.cos((i * Math.PI) / 8) * out };
      if (collision.isFree(spot.x, spot.z, 0.7)) return spot;
    }
  }
  return { x, z };
}

/** The boards and the covers. */
export function lay(dungeon, collision) {
  const rooms = dungeon.rooms.filter(({ kind }) => kind === 'sealed');
  dungeon.boards = rooms.map(({ id, cx, cz }) => ({ roomId: id, x: cx, z: cz, radius: 1.9 }));
  dungeon.covers = rooms.flatMap(({ id, name, x, z, width, depth }) => [[0.22, 0.25], [0.78, 0.25], [0.22, 0.75], [0.78, 0.75]].map(([across, down], i) => (
    { id: `${name}:${i}`, roomId: id, ...clearOf(collision, x + width * across, z + depth * down), radius: RADIUS })));
  return dungeon;
}

/** Have a sim lay each floor it builds, and build the one it is on again. */
export function relay(sim, world = null) {
  sim.cook.load = (dungeon) => CookSystem.prototype.load.call(sim.cook, lay(dungeon, sim.collision));
  sim.loadFloor(world);
  return sim;
}

/** Low Orbit with the Cook in it, as a saved world of so many. */
export function kitchen(count = 1, more = {}) {
  const world = { ...newWorld('kitchen'), floor: 11, ...more };
  return relay(worldSim({ world, members: MEMBERS.slice(0, count) }), world);
}

export const roomNamed = (sim, name) => sim.floor.dungeon.rooms.find((room) => room.name === name);
export const heard = (sim, ...names) => {
  const list = [];
  for (const name of names) sim.game.events.on(name, (event) => list.push({ name, ...event }));
  return list;
};

/** Walk into a room by its name, and have nobody in it do or suffer anything until the test says so. Gives { room, monsters }. */
export function fightIn(sim, name, { still = true } = {}) {
  const room = roomNamed(sim, name);
  enterRoom(sim, room.id);
  for (const { body } of sim.game.contestants) Object.assign(body, { maxHp: 1e6, hp: 1e6 });
  const monsters = monstersIn(sim, room.id).map(({ id }) => sim.combat.byId(id));
  if (still) for (const monster of monsters) Object.assign(monster, { attackCooldown: 999, maxHp: 1e6, hp: 1e6 });
  sim.game.step();
  return { room, monsters };
}

export { clearRoom, local };
/** Go to so many seconds before she looks in. */
export const setClock = (sim, left) => { sim.game.cook.fight.left = left; };
