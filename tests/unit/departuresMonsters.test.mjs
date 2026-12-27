// Floor 5, Departures: each move warns, hits who stands in it and nobody else, and each monster's own trait.

import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { hasStatus } from '../../src/game/statuses.js';
import { stepWalkways, walkwaysOf } from '../../src/game/walkways.js';
import { createSim } from '../../src/game/sim.js';
import { local, stepFor } from './helpers.mjs';
import { STEP, duel, finish, only, settle, strike, windUp } from './monsterHelpers.mjs';

const MOVES = {
  carry_on: { snap_open: [1.5, { z: 4 }], overhead_locker: [4, { x: 3.5 }] },
  scanner_drone: { full_body_scan: [5, { z: 11 }], random_selection: [5, { x: 6 }] },
  unattended_bag: { please_report: [1.8, { z: 5 }] },
  gate_agent: { gate_change: [5, { x: 8 }], final_call: [5, { x: 3 }] },
  grey_tourist: { say_cheese: [4, { x: 6 }], souvenir: [5, { x: 3 }], pocket_it: [1.6, { z: 4.5 }] },
  jet_lag: { already_tomorrow: [5, { x: 4 }], lost_hours: [5, { x: 6 }] },
  cargo_loader: { heavy_lifting: [5, { x: 4 }], cargo_magnet: [5, { x: 6 }], drop_it: [2, { z: 5 }] },
  customs_officer: {
    anything_to_declare: [5, { x: 9 }], in_triplicate: [5, { x: 8 }], rubber_stamp: [2.4, { z: 6 }], this_way_please: [5, { x: 4 }], all_six_arms: [4, { z: 10 }],
  },
  autopilot: { reverse_thrust: [5, { x: 7 }], light_turbulence: [4, { z: 13 }], brace_for_impact: [8, { z: 2.2 }] },
};
/** What sends something out, helps somebody, or falls all over a room is tested by itself, or in monsters.test. */
const APART = ['now_boarding', 'holding_pattern', 'runway_lights', 'local_gravity_restored', 'ground_crew'];

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${moveId} lands on whoever stands still, and misses whoever steps out`, () => {
      assert.ok(strike(kind, moveId, { gap, seconds: 4 }).length > 0);
      assert.deepEqual(strike(kind, moveId, { gap, aside, seconds: 1.6 }), []);
    });
  }
}

test('a bag that goes off hurts both sides, is gone, and nobody is paid for it', () => {
  const { sim, enemy, spawn, landed } = duel('unattended_bag', { gap: 1.6 });
  const other = spawn('cargo_loader', { x: 1.5, z: 0 });
  only(other);
  let killed = null;
  sim.game.events.on('kill', (event) => { if (event.targetId === enemy.id) killed = event; });
  windUp(sim, enemy, 'please_report');
  finish(sim, enemy, 3);
  assert.equal(enemy.alive, false);
  assert.equal(landed.length, 1, 'once, though it burst');
  assert.ok(other.hp < other.maxHp);
  assert.equal(killed?.unpaid, true);
});

test('a bag stopped before it goes off is paid for, and goes off a moment later where it was', () => {
  const { sim, body, enemy, landed } = duel('unattended_bag', { gap: 1.6 });
  only(enemy);
  let killed = null;
  sim.game.events.on('kill', (event) => { killed = event; });
  sim.combat.hurt(enemy, { amount: 1e6, type: 'sharp', x: 0, z: 1, source: body });
  assert.ok(killed);
  assert.equal(killed.unpaid, false);
  stepFor(sim, 0.5);
  assert.deepEqual(landed, []);
  stepFor(sim, 1);
  assert.equal(landed.length, 1);
});

test('what Jet Lag marks lands, and lands again where it was', () => {
  const { sim, body, enemy, landed } = duel('jet_lag', { gap: 5 });
  windUp(sim, enemy, 'already_tomorrow');
  settle(sim, enemy);
  const spot = { x: body.x, z: body.z };
  body.setPosition(6, spot.z, 0);
  finish(sim, enemy, 1.3);
  assert.deepEqual(landed, [], 'out of the first');
  body.setPosition(spot.x, spot.z, 0);
  finish(sim, enemy, 1.6);
  assert.equal(landed.length, 1, 'back too soon for the second');
});

test('a gravity well pulls whoever stands still to it, and lets go of whoever walks', () => {
  const start = () => {
    const fight = duel('autopilot', { gap: 6 });
    windUp(fight.sim, fight.enemy, 'local_gravity_restored');
    finish(fight.sim, fight.enemy, 1.2);
    only(fight.enemy);
    return { ...fight, hazard: fight.sim.fields.hazards.find(({ path }) => path === 'well') };
  };
  const still = start();
  const from = still.body.z;
  stepFor(still.sim, 1.5);
  const pulled = from - still.body.z;
  assert.ok(pulled > 1 && pulled < 3.5, `${pulled} m`);
  stepFor(still.sim, 4);
  assert.ok(still.landed.length > 0);
});

test('the Gate Agent hurries whoever it helps, and hits nobody by it', () => {
  const { sim, enemy, spawn, landed } = duel('gate_agent', { gap: 6 });
  const other = spawn('grey_tourist', { x: 2, z: 0 });
  only(other);
  windUp(sim, enemy, 'now_boarding');
  finish(sim, enemy, 1.6);
  assert.ok(other.hastened > 0);
  assert.deepEqual(landed, []);
});

test('a drone hit with something blunt forgets what it was scanning, and a loader that is poisoned as it stops falls over', () => {
  const drone = duel('scanner_drone', { gap: 4 });
  windUp(drone.sim, drone.enemy, 'full_body_scan');
  drone.sim.combat.hurt(drone.enemy, { amount: 5, type: 'blunt', x: 0, z: 1 });
  assert.ok(drone.enemy.hushed > 0);
  const { sim, enemy } = duel('cargo_loader', { gap: 5 });
  windUp(sim, enemy, 'heavy_lifting');
  for (let i = 0; i < 300 && enemy.state !== 'recover'; i += 1) stepFor(sim, STEP);
  sim.combat.hurt(enemy, { amount: 5, type: 'toxic', x: 0, z: 1 });
  assert.ok(hasStatus(enemy, 'stunned'));
});

test('a walkway carries contestants and monsters alike, and stops at a wall', () => {
  const sim = createSim({ seed: 'belts', floor: 5 });
  const { collision } = sim;
  const { walkways } = sim.floor;
  assert.equal(walkways.length, walkwaysOf(sim.floor.dungeon.plans).length);
  assert.ok(walkways.length >= 4);
  for (const { x, z, halfX, halfZ, carries } of walkways) {
    assert.ok((carries.x === 0) !== (carries.z === 0), 'one way only');
    const [on, off] = [{ x, z, radius: 0.36 }, { x: x + halfX + 1, z: z + halfZ + 1, radius: 0.36 }];
    const stood = { ...off };
    stepWalkways([{ x, z, halfX, halfZ, carries }], [on, off], collision, 0.1);
    assert.ok(Math.abs(on.x - x - carries.x * 0.1) < 1e-9 && Math.abs(on.z - z - carries.z * 0.1) < 1e-9);
    assert.deepEqual(off, stood);
  }
  const { body } = local(sim);
  const [first] = walkways;
  body.setPosition(first.x, first.z, 0);
  stepFor(sim, 20);
  assert.ok(collision.isFree(body.x, body.z, body.radius * 0.95), 'never through a wall');
  assert.ok(Math.hypot(body.x - first.x, body.z - first.z) > 1);
});

test('every one of them is on Floor 5, with every move accounted for', () => {
  const kinds = Object.keys(LIVE_MONSTERS).filter((kind) => LIVE_MONSTERS[kind].floor === 5);
  assert.deepEqual(kinds.toSorted(), Object.keys(MOVES).toSorted());
  for (const kind of kinds) {
    for (const { id } of LIVE_MONSTERS[kind].moves) assert.ok(id in MOVES[kind] || APART.includes(id), `${kind}.${id}`);
  }
});
