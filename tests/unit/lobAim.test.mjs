import test from 'node:test';
import assert from 'node:assert/strict';

import { changeSheet } from '../../src/game/contestants.js';
import { LOB_REACH } from '../../src/game/placed.js';
import { hashSim } from '../../src/game/stateHash.js';
import { createLobAim } from '../../src/shell/lobAim.js';
import { floorSim, inwardOf, local, openDoorOf, send, stepFor } from './helpers.mjs';

function setup() {
  const sim = floorSim();
  const me = local(sim);
  const { dungeon } = sim.floor;
  const roomId = dungeon.rooms.find(({ id, kind }) => kind === 'sealed' && id !== dungeon.exitRoomId).id;
  changeSheet(me.body.ctx, me, { ...me.sheet, items: { explosive_rune: 3 } });
  const door = openDoorOf(sim, roomId);
  return { sim, me, roomId, door, inward: inwardOf(sim, door) };
}
const lobAt = (sim, { itemId, x, z }) => send(sim, { type: 'lob', itemId, x, z }).reason ?? 'done';

test('a lob is aimed first at a free spot past the Curtain, and beside the last one after that', () => {
  const { sim, roomId } = setup();
  for (let i = 0; i < 3; i += 1) {
    const { spot } = createLobAim({ sim, itemId: 'explosive_rune' });
    assert.equal(spot.free, true);
    assert.equal(lobAt(sim, spot), 'done');
  }
  assert.equal(sim.placedIn(roomId).length, 3);
});

test('held any way for long, the spot stays in the room and within a throw', () => {
  const { sim, roomId, door } = setup();
  for (let turn = 0; turn < 8; turn += 1) {
    const aim = createLobAim({ sim, itemId: 'explosive_rune' });
    const way = { x: Math.cos((turn * Math.PI) / 4), z: Math.sin((turn * Math.PI) / 4) };
    const from = aim.spot;
    for (let i = 0; i < 180; i += 1) aim.move(way, 1 / 60);
    const { x, z } = aim.spot;
    assert.ok(Math.hypot(x - from.x, z - from.z) > 0.5, `it moves, turn ${turn}`);
    assert.equal(sim.rooms.roomAt({ x, z })?.id, roomId);
    assert.ok(Math.hypot(x - door.x, z - door.z) <= LOB_REACH);
  }
});

test('the mouse may point anywhere, and the keys bring the spot back into the room', () => {
  const { sim, me, inward } = setup();
  const aim = createLobAim({ sim, itemId: 'explosive_rune' });
  const start = aim.spot;
  aim.at({ x: me.body.x - inward.x * 3, z: me.body.z - inward.z * 3 });
  assert.equal(aim.spot.free, false);
  aim.move({ x: 0, z: 0 }, 1);
  assert.equal(aim.spot.free, false, 'nothing held moves nothing');
  aim.move(inward, 1 / 60);
  assert.ok(Math.hypot(aim.spot.x - start.x, aim.spot.z - start.z) < 0.1);
});

test('aiming changes no rule state, and there is none away from an open door', () => {
  const { sim, me } = setup();
  const before = hashSim(sim);
  const aim = createLobAim({ sim, itemId: 'explosive_rune' });
  aim.move({ x: 1, z: 0 }, 0.2);
  assert.ok(aim.spot);
  assert.equal(hashSim(sim), before);
  me.body.setPosition(sim.floor.dungeon.rooms[0].cx, sim.floor.dungeon.rooms[0].cz);
  stepFor(sim, 0.1);
  assert.equal(createLobAim({ sim, itemId: 'explosive_rune' }), null);
});
