// A monster that slips away from whoever comes near stays on its own ground. Its room is barred until it
// is beaten, so one that is out over the river, or on the far bank, shuts everybody in.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { createSim } from '../../src/game/sim.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { local } from './helpers.mjs';
import { pairAt } from './twoPages.mjs';

const slippery = (kind) => Boolean(LIVE_MONSTERS[kind]?.slips);

for (const { number, build } of Object.values(FLOORS)) {
  const names = build({ seed: 'slips' }).rooms.filter(({ monsters }) => monsters.some(slippery)).map(({ name }) => name);
  for (const name of names) test(`floor ${number}, ${name}: wherever it is come upon, it slips to a place in its own room`, () => {
    const sim = createSim({ seed: `slips ${name}`, floor: number, contestants: pairAt(38).slice(0, 1) });
    const { rooms, collision, game } = sim;
    const { enemies, interactables } = sim.floor;
    const { body } = local(sim);
    const room = sim.floor.dungeon.rooms.find((each) => each.name === name);
    if (rooms.byId(room.id).state === 'unseen') {
      const { id: doorId, x, z } = interactables.doors.find(({ roomId }) => roomId === room.id);
      interactables.openRoom(room.id);
      game.events.emit('doorOpened', { doorId, roomId: room.id, x, z });
    }
    const slipper = [...enemies.enemies.values()].find(({ kind, roomId }) => roomId === room.id && slippery(kind));
    body.setPosition(slipper.x, slipper.z, 0);
    sim.game.step();
    assert.equal(rooms.byId(room.id).state, 'live');
    for (const other of enemies.enemies.values()) if (other !== slipper && other.roomId === room.id) other.alive = false;

    const lost = [];
    let slips = 0;
    game.events.on('slipped', ({ x, z }) => {
      slips += 1;
      if (!collision.hasFloor(x, z) || rooms.roomAt({ x, z })?.id !== room.id) lost.push(`${body.x}, ${body.z} -> ${x.toFixed(1)}, ${z.toFixed(1)}`);
    });
    for (let x = room.x + 0.75; x < room.x + room.width; x += 1) {
      for (let z = room.z + 0.75; z < room.z + room.depth; z += 1) {
        if (!collision.isFree(x, z, body.radius) || rooms.roomAt({ x, z })?.id !== room.id) continue;
        body.hp = body.maxHp;
        body.setPosition(x, z, 0);
        Object.assign(slipper, { x: x + 0.6, z, state: 'chase', slipIn: 0, attackCooldown: 9 });
        game.step();
      }
    }
    assert.ok(slips > 10, `it slipped ${slips} times`);
    assert.deepEqual(lost, [], `${lost.length} of ${slips}`);
  });
}
