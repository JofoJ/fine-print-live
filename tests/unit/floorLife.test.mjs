// What makes a floor one place: glass to see rooms through, halls with things in them, rooms that
// change once they are won, and the life that is drawn and is no part of the rules.

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSim } from '../../src/game/sim.js';
import { snapshotSim } from '../../src/game/stateHash.js';
import { isWon, milestoneOf, tallyOf } from '../../src/render/boardView.js';
import { FloorLife, beatsOf, perchesOf, roundOf, takenTiles } from '../../src/render/floorLife.js';
import { GateView } from '../../src/render/gateView.js';
import { GLIMPSE_RANGE, Glimpses, lookOfRoom } from '../../src/render/glimpse.js';
import { hallLightsOf } from '../../src/render/hallLights.js';
import { FURNITURE, furnish } from '../../src/render/furniture.js';
import { RETURNING, returnsOf, tracesOf } from '../../src/render/traces.js';
import { gateHint } from '../../src/render/hud/stationSigns.js';
import { placeScene } from '../../src/audio/scene.js';
import { CLAUSE_LINES } from '../../src/shell/clauseLines.js';
import { tileKey } from '../../src/world/dungeon.js';
import { FLOORS } from '../../src/world/floors/index.js';

const simOn = (floor) => createSim({ seed: 'life', floor });
const LIVING = [1, 2];

test('every hall is furnished, and what stands in it leaves the way through it clear', () => {
  for (const floor of LIVING) {
    const sim = simOn(floor);
    const { dungeon, navGrid, interactables } = sim.floor;
    assert.ok(dungeon.halls.props.length >= 30, `Floor ${floor}`);
    interactables.openAllDoors();
    for (const { opensWith } of sim.shortcuts.shortcuts) for (const id of opensWith) sim.rooms.byId(id).state = 'cleared';
    sim.shortcuts.update(1 / 60);
    // From every doorway to every other in the same hall it is hardly further than with nothing in the way.
    for (const { id, rooms } of dungeon.corridors.filter(({ gate }) => !gate)) {
      const doors = dungeon.doors.filter(({ corridorId, roomId }) => corridorId === id && rooms.includes(roomId));
      for (const from of doors) {
        for (const to of doors) {
          const { reached, points } = navGrid.findPath(from, to);
          assert.ok(reached, `Floor ${floor}, hall ${id}`);
          const far = points.slice(1).reduce((sum, at, i) => sum + Math.hypot(at.x - points[i].x, at.z - points[i].z), 0);
          assert.ok(far <= (Math.abs(from.x - to.x) + Math.abs(from.z - to.z)) * 1.1 + 2, `Floor ${floor}, hall ${id}: ${far}`);
        }
      }
    }
    // Nothing stands within a step of a door.
    for (const door of dungeon.doors) assert.ok(sim.collision.isFree(door.x, door.z, 0.45), `Floor ${floor}, door ${door.id}`);
  }
});

test('every piece in a hall is drawn, on the tiles it covers', () => {
  for (const floor of LIVING) {
    for (const prop of FLOORS[floor].build({ seed: 'life' }).halls.props) {
      assert.ok(FURNITURE.includes(prop.type), prop.type);
      const box = new THREE.Box3();
      for (const geometry of Object.values(furnish([{ ...prop, x: 0, z: 0, runs: 'x' }])).filter(Boolean)) {
        geometry.computeBoundingBox();
        box.union(geometry.boundingBox);
      }
      const [halfX, halfZ] = [(prop.width ?? 1) / 2 + 0.35, (prop.depth ?? 1) / 2 + 0.35];
      assert.ok(box.min.x >= -halfX && box.max.x <= halfX && box.min.z >= -halfZ && box.max.z <= halfZ, `${prop.type} is too big`);
      assert.ok(box.max.y < 3.4, prop.type);
    }
  }
});

test('a pane is between a hall and a room, and none looks in on a boss', () => {
  for (const floor of LIVING) {
    const { panes, exitRoomId, rooms } = FLOORS[floor].build({ seed: 'life' });
    assert.ok(panes.length > 20);
    for (const pane of panes) {
      assert.equal(pane.rooms.length, 1, `${pane.x}, ${pane.z}`);
      assert.ok(!pane.rooms.includes(exitRoomId) && !rooms[pane.rooms[0]].dark);
    }
  }
});

test('a room is glimpsed from the hall outside its glass and from nowhere else, and the rules do not hear of it', () => {
  const sim = simOn(1);
  const { dungeon } = sim.floor;
  const glimpses = new Glimpses(dungeon);
  const before = JSON.stringify(snapshotSim(sim));
  const start = dungeon.rooms[dungeon.startRoomId];
  assert.equal(glimpses.look({ x: start.cx, z: start.cz }), false);
  const [pane] = dungeon.panes;
  const hall = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, z]) => ({ x: pane.x + x, z: pane.z + z }))
    .find(({ x, z }) => dungeon.floorMap.get(tileKey(Math.floor(x), Math.floor(z)))?.type === 'corridor');
  assert.equal(glimpses.look(hall), true);
  assert.ok(glimpses.has(pane.rooms[0]));
  assert.equal(glimpses.look(hall), false, 'nothing new the second time');
  for (const id of glimpses.rooms) {
    assert.ok(dungeon.panes.some((one) => one.rooms.includes(id) && Math.hypot(one.x - hall.x, one.z - hall.z) <= GLIMPSE_RANGE));
    assert.equal(sim.rooms.byId(id).seen, false, 'glimpsed is not seen');
  }
  assert.equal(JSON.stringify(snapshotSim(sim)), before);
  assert.equal(new Glimpses(FLOORS[3].build({ seed: 'life' })).look(hall), false, 'a floor with no glass');
});

test('a room is drawn as its state says, with the lights down while a segment is played in it', () => {
  assert.equal(lookOfRoom({ seen: false, state: 'unseen' }), null);
  assert.equal(lookOfRoom({ seen: false, state: 'unseen' }, true), 'glimpsed');
  for (const state of ['hold', 'live', 'safe']) assert.equal(lookOfRoom({ seen: true, state }, true), 'seen');
  assert.equal(lookOfRoom({ seen: true, state: 'cleared', encore: false }), 'cleared');
  assert.equal(lookOfRoom({ seen: true, state: 'live', encore: true }), 'played');
});

test('what a room wins back stands on its furniture, and its mess lies flat and out of the middle', () => {
  const top = (part) => {
    part.computeBoundingBox();
    return part.boundingBox;
  };
  for (const type of RETURNING) {
    for (let n = 0; n < 6; n += 1) for (const part of Object.values(returnsOf(type, n)).flat()) assert.ok(top(part).max.y < 2.4, type);
  }
  for (const floor of LIVING) {
    const { rooms, plans, seed, theme } = FLOORS[floor].build({ seed: 'life' });
    for (const room of rooms) {
      const traces = tracesOf(room, plans.get(room.id), seed, theme.look);
      assert.equal(traces === null, room.kind === 'safe', room.name);
      if (!traces) continue;
      assert.ok(traces.after.solid.length + traces.after.glow.length > 0 && traces.lights.length > 0, room.name);
      for (const part of traces.before.solid) {
        const { min, max } = top(part);
        assert.ok(max.y < 0.03, `${room.name}: flat`);
        assert.ok(min.x > room.x - 0.1 && max.x < room.x + room.width + 0.1 && min.z > room.z - 0.1 && max.z < room.z + room.depth + 0.1, room.name);
      }
    }
  }
});

test('the boards count the rooms that can be won, and not which', () => {
  const rooms = [{ kind: 'safe', state: 'safe' }, { kind: 'sealed', state: 'hold' }, { kind: 'sealed', state: 'cleared' }, { kind: 'sealed', state: 'live' }];
  assert.deepEqual(tallyOf(rooms), { won: 1, of: 3, lamps: ['won', 'live', 'ahead'] });
  assert.ok(isWon({ state: 'live', encore: true }), 'a segment takes nothing back');
});

test('Clause remarks on the half and on the last room but one, and has a line for every way back', () => {
  const said = Array.from({ length: 12 }, (_, won) => milestoneOf({ won, of: 11 }));
  assert.equal(said[6], 'floorHalfWon');
  assert.equal(said[10], 'floorAllButOne');
  assert.equal(said.filter(Boolean).length, 2);
  assert.equal(milestoneOf({ won: 1, of: 2 }), null);
  for (const event of said.filter(Boolean)) assert.ok(CLAUSE_LINES[event]);
  for (const floor of LIVING) for (const { says } of FLOORS[floor].build({ seed: 'life' }).shortcuts) assert.ok(CLAUSE_LINES[says], says);
});

test('a shut gate says what opens it, by name only once that room has been seen', () => {
  const sim = simOn(1);
  const [shortcut] = sim.shortcuts.shortcuts;
  const { rooms } = sim.rooms;
  const nameOf = (id) => sim.floor.dungeon.rooms[id].name;
  const [{ x, z }] = shortcut.doors;
  const at = (body) => gateHint({ shortcuts: sim.shortcuts.shortcuts, rooms, nameOf, body });
  assert.equal(at({ x: x + 5, z: z + 5 }), null);
  assert.equal(at({ x, z: z + 1 }).text, 'OPENS ONCE YOU WIN A ROOM FURTHER ON');
  rooms[shortcut.opensWith[0]].seen = true;
  assert.equal(at({ x, z: z + 1 }).text, `OPENS ONCE YOU WIN ${nameOf(shortcut.opensWith[0]).toUpperCase()}`);
  shortcut.open = true;
  assert.equal(at({ x, z: z + 1 }), null);
});

test('a place has its own air: the sea is nearer on deck than below, and a floor without one is silent', () => {
  const sim = simOn(2);
  const { body } = sim.game.local();
  const inRoom = (name) => {
    const { cx, cz } = sim.floor.dungeon.rooms.find((room) => room.name === name);
    Object.assign(body, { x: cx, z: cz });
    return placeScene(sim).level;
  };
  assert.ok(inRoom('Adult Swim') > inRoom('Guest Services') && inRoom('Guest Services') > inRoom('The Theater'));
  assert.equal(placeScene(simOn(3)).level, 0);
});

test('every light in a hall waits for the nearest room off it that can be won', () => {
  for (const floor of LIVING) {
    const dungeon = FLOORS[floor].build({ seed: 'life' });
    const lights = hallLightsOf(dungeon);
    assert.ok(lights.length > 15);
    for (const { x, z, roomId } of lights) {
      const tile = dungeon.floorMap.get(tileKey(Math.floor(x), Math.floor(z)));
      assert.equal(tile?.type, 'corridor');
      if (roomId !== null) assert.ok(dungeon.corridors[tile.id].rooms.includes(roomId) && dungeon.rooms[roomId].kind !== 'safe');
    }
  }
});

test('a robot goes only by halls and rooms that have been won, and round what stands in them', () => {
  const sim = simOn(1);
  const { dungeon, interactables } = sim.floor;
  const taken = takenTiles(dungeon);
  const floor = { dungeon, rooms: sim.rooms.rooms, shortcuts: sim.shortcuts.shortcuts, doors: interactables.doors, taken };
  const hub = [24, 33];
  const { tiles: all, wayTo } = roundOf(floor, hub);
  const typeOf = ([x, z]) => dungeon.floorMap.get(tileKey(x, z));
  assert.ok(all.length > 60 && all.every((tile) => typeOf(tile).type === 'corridor' && !taken.has(tileKey(...tile))), 'every door is shut');
  const way = wayTo(all.at(-1));
  assert.ok(way.length > 10 && way.every((tile, i) => !i || Math.abs(tile[0] - way[i - 1][0]) + Math.abs(tile[1] - way[i - 1][1]) === 1), 'a step at a time');
  const copyRoom = dungeon.rooms.find(({ name }) => name === 'Copy Room');
  interactables.openAllDoors();
  assert.ok(roundOf(floor, hub).tiles.every((tile) => typeOf(tile).id !== copyRoom.id || typeOf(tile).type !== 'room'), 'open, and not won');
  sim.rooms.byId(copyRoom.id).state = 'cleared';
  assert.ok(roundOf(floor, hub).tiles.some((tile) => typeOf(tile).type === 'room' && typeOf(tile).id === copyRoom.id));
});

test('the life of a floor changes nothing in the rules, keeps out of fights, and leaves nothing behind', () => {
  for (const floor of LIVING) {
    const sim = simOn(floor);
    const { dungeon, interactables } = sim.floor;
    const scene = new THREE.Scene();
    const life = new FloorLife({ scene, dungeon });
    const gates = new GateView({ scene, shortcuts: sim.shortcuts.shortcuts, look: dungeon.theme.look });
    assert.equal(gates.views.length, sim.shortcuts.shortcuts.flatMap(({ doors }) => doors).length);
    const before = JSON.stringify(snapshotSim(sim));
    for (let i = 0; i < 1200; i += 1) {
      life.sync({ rooms: sim.rooms.rooms, shortcuts: sim.shortcuts.shortcuts, doors: interactables.doors, bodies: [sim.game.local().body] }, i / 20, 1 / 20);
      gates.sync(i / 20);
      for (const robot of life.group.children.filter(({ name }) => name === 'Robot')) {
        const tile = dungeon.floorMap.get(tileKey(Math.floor(robot.position.x), Math.floor(robot.position.z)));
        assert.ok(tile && (tile.type === 'corridor' || dungeon.rooms[tile.id].kind === 'safe'));
      }
    }
    assert.equal(JSON.stringify(snapshotSim(sim)), before);
    life.dispose();
    gates.dispose();
    assert.equal(scene.children.length, 0);
  }
});

test('the ship has rails for gulls to sit on and ways below for its crew, clear of all it is made of', () => {
  const dungeon = FLOORS[2].build({ seed: 'life' });
  assert.ok(perchesOf(dungeon).length > 20);
  const beats = beatsOf(dungeon, new Set());
  assert.ok(beats.length > 10);
  for (const { x, z, dx, dz, long } of beats) {
    for (let i = 0; i <= long; i += 1) {
      const key = tileKey(x + dx * i, z + dz * i);
      assert.ok(!dungeon.floorMap.has(key) && !dungeon.wallSet.has(key), key);
    }
  }
});
