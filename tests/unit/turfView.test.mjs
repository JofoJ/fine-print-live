// How a turf war and the weather are drawn, as far as it can be checked without a browser.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSim } from '../../src/game/sim.js';
import { TURF_COLORS } from '../../src/render/turfColors.js';
import { TurfView } from '../../src/render/turfView.js';
import { WeatherView, roofsOf } from '../../src/render/weatherView.js';
import { FLOORS } from '../../src/world/floors/index.js';

const viewOf = (sim) => {
  const { dungeon, interactables } = sim.floor;
  const stations = interactables.stations.map((station) => ({ ...station, facing: 0 }));
  return new TurfView({ scene: new THREE.Scene(), turf: sim.game.turf, dungeon, doors: interactables.doors, stations });
};

test('each block is in its holder\'s colour, in light, over each of its doors and on its stall, and changes hands with it', () => {
  const sim = createSim({ seed: 'view', floor: 7 });
  const { turf, rooms } = sim.game;
  const view = viewOf(sim);
  const [block] = turf.blocks;
  const drawn = () => {
    view.sync(turf, rooms, 0);
    const { line, emblems } = view.blocks.find(({ roomId }) => roomId === block.roomId);
    const { root } = view.shutters.find(({ station }) => station.roomId === block.roomId);
    return { colors: [line, ...emblems].map(({ material }) => material.color.getHex()), line: line.visible, shut: root.visible };
  };
  const doors = sim.floor.interactables.doors.filter(({ roomId }) => roomId === block.roomId).length;
  assert.deepEqual(drawn(), { colors: Array(doors + 1).fill(TURF_COLORS[block.gang]), line: false, shut: false }, 'nobody has seen inside');
  rooms[block.roomId].seen = true;
  assert.deepEqual([drawn().line, drawn().shut], [true, true]);
  // As it would be put back from a save: with no event.
  block.holder = 'contestants';
  assert.deepEqual(drawn(), { colors: Array(doors + 1).fill(TURF_COLORS.contestants), line: true, shut: false });
  turf.raid = { gang: 'choir', roomId: block.roomId, left: 9 };
  assert.equal(drawn().shut, true, 'a disputed stall is shut');
  view.dispose();
  assert.equal(view.group.children.length > 0 && view.group.parent, null);
});

test('a floor that no gangs hold has none of it', () => {
  const sim = createSim({ seed: 'view', floor: 6 });
  const view = viewOf(sim);
  view.sync(sim.game.turf, sim.game.rooms, 1);
  assert.equal(view.group.children.length, 0);
  view.dispose();
});

test('it rains on The Blocks and on no other floor, and not on whoever has a roof', () => {
  for (const { number, build } of Object.values(FLOORS)) {
    const dungeon = build({ seed: 'rain' });
    const view = new WeatherView({ scene: new THREE.Scene(), dungeon });
    assert.equal(view.group.children.length > 0, number === 7, `Floor ${number}`);
    view.sync({ x: 4, z: 5 }, 2, 30);
    view.dispose();
  }
  const dungeon = FLOORS[7].build({ seed: 'rain' });
  const roofs = roofsOf(dungeon);
  const isDry = ({ cx, cz }) => roofs.some(([west, north, east, south]) => cx > west && cx < east && cz > north && cz < south);
  assert.deepEqual(dungeon.rooms.filter((room) => !isDry(room)).map(({ name }) => name).sort(), ['The Antenna Farm', 'The Strip']);
});
