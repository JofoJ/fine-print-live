// Every skill against a room on hold. Each needs a floor of its own, so they are shared out over
// PARTS files, roomSkills1 to roomSkills4, which run side by side.

import test from 'node:test';
import assert from 'node:assert/strict';

import { SKILLS } from '../../src/game/skills.js';
import { floorSim, inwardOf, local, monstersIn, openDoorOf, press, stepFor, withLoadout } from './helpers.mjs';

export const PARTS = 4;

const doorsOf = (sim, roomId) => sim.floor.interactables.doors.filter((door) => door.roomId === roomId);
const curtainsOf = (sim) => sim.collision.colliders.filter(({ tag }) => tag === 'curtain');
const stateOf = (sim, roomId) => sim.rooms.byId(roomId).state;
/** A sealed room that is not the exit: the key room, unless told how many doors it must have. */
function sealedRoom(sim, doors = 1) {
  const { dungeon } = sim.floor;
  return dungeon.rooms.find(({ id, kind }) => (
    kind === 'sealed' && id !== dungeon.exitRoomId && doorsOf(sim, id).length >= doors)).id;
}
/** A floor with its traps off. */
function quietSim(options) {
  const sim = floorSim(options);
  sim.floor.traps.enabled = false;
  return sim;
}

/** Stand this far out from a door on hold, facing in. At 0.1 m the centre is inside the Curtain. */
function standAtCurtain(sim, back = 0.1) {
  const door = openDoorOf(sim, sealedRoom(sim));
  const inward = inwardOf(sim, door);
  local(sim).body.setPosition(door.x - inward.x * back, door.z - inward.z * back, Math.atan2(inward.x, inward.z));
  return { door, inward };
}

/** Test every fourth skill, from the one at `part`, 1 to PARTS. */
export function testSkills(part) {
  const ids = Object.keys(SKILLS).filter((_, index) => index % PARTS === part - 1);

  test(`no skill cast from the doorway does anything to a room on hold, part ${part} of ${PARTS}`, () => {
    const untouched = (sim, roomId) => monstersIn(sim, roomId).map(({ id, x, z, hp, maxHp, statuses, vx, vz, state }) => {
      assert.deepEqual([hp, Object.keys(statuses), vx, vz, state], [maxHp, [], 0, 0, 'idle']);
      return { id, x, z };
    });
    for (const id of ids) {
      // From just outside the Curtain, and from as far into it as leaves the room on hold.
      for (const back of [0.5, 0.01]) {
        const sim = quietSim();
        const roomId = sealedRoom(sim);
        const door = openDoorOf(sim, roomId);
        const inward = inwardOf(sim, door);
        const { body } = local(sim);
        // Right behind the Curtain, where every skill would reach it.
        const [near] = monstersIn(sim, roomId);
        Object.assign(near, { x: door.x + inward.x * 0.9, z: door.z + inward.z * 0.9 });
        const before = untouched(sim, roomId);
        withLoadout(sim, [id, null, null, null]);
        body.setPosition(door.x - inward.x * back, door.z - inward.z * back, Math.atan2(inward.x, inward.z));
        press(sim, 'skillPressed', 0);
        stepFor(sim, 2.5);
        assert.equal(stateOf(sim, roomId), 'hold', `${id} from ${back}`);
        assert.deepEqual(untouched(sim, roomId), before, `${id} from ${back}`);
      }
    }
  });

  test(`what a skill does to its own caster, it does from inside the Curtain too, part ${part} of ${PARTS}`, () => {
    /** The caster's Health and statuses at each step after a cast this far out, and how often one landed. */
    const castFrom = (back, id) => {
      const sim = quietSim();
      const { door } = standAtCurtain(sim, back);
      const { body } = local(sim);
      withLoadout(sim, [id, null, null, null]);
      body.hp = 10;
      let landed = 0;
      sim.game.events.on('effectsLanded', () => { landed += 1; });
      press(sim, 'skillPressed', 0);
      const steps = [];
      for (let i = 0; i < 180; i += 1) {
        sim.game.step();
        steps.push(structuredClone({ hp: body.hp, statuses: body.statuses, landed }));
      }
      assert.equal(stateOf(sim, door.roomId), 'hold');
      return steps;
    };
    const onCaster = [];
    for (const id of ids) {
      // Clear of the Curtain, but near enough that a zone stopped by it covers the caster.
      const expected = castFrom(1, id);
      if (expected.every(({ hp, statuses, landed }) => hp === 10 && Object.keys(statuses).length === 0 && landed === 0)) continue;
      onCaster.push(id);
      assert.deepEqual(castFrom(0.1, id), expected, id);
    }
    // Second Wind is refused where no room is live.
    for (const id of ids.filter((key) => ['self', 'allies'].includes(SKILLS[key].hits) && !SKILLS[key].needs)) {
      assert.ok(onCaster.includes(id), `${id} did nothing from 1 m`);
    }
    assert.ok(onCaster.some((id) => SKILLS[id].shape.kind === 'circle'), 'no circle landed on its caster');
  });

  test(`from inside the Curtain no skill reaches into the room, held monsters or not, part ${part} of ${PARTS}`, () => {
    /** Whether a skill does anything to a monster just inside, with the Curtain there or taken away. */
    const reachesIn = (id, curtain) => {
      const sim = quietSim();
      const { door, inward } = standAtCurtain(sim);
      const near = monstersIn(sim, door.roomId).find(({ kind }) => kind === 'rat'); // It has no guard.
      // Not held, so that the Curtain alone is between them.
      Object.assign(near, { x: door.x + inward.x * 0.9, z: door.z + inward.z * 0.9, held: false });
      if (!curtain) sim.collision.remove(curtainsOf(sim)[0]);
      withLoadout(sim, [id, null, null, null]);
      let reached = false;
      press(sim, 'skillPressed', 0);
      for (let i = 0; i < 150; i += 1) {
        sim.game.step();
        reached ||= near.hp < near.maxHp || Object.keys(near.statuses).length > 0;
      }
      return reached;
    };
    for (const [id, { hits }] of ids.map((key) => [key, SKILLS[key]])) {
      if (hits !== 'foes') continue;
      assert.equal(reachesIn(id, false), true, `${id} misses even without the Curtain`);
      assert.equal(reachesIn(id, true), false, `${id} went through`);
    }
  });
}
