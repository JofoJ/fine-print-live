import test from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../../src/core/events.js';
import { CONTESTANT_MOVE, ContestantBody } from '../../src/game/contestantBody.js';
import {
  CollisionWorld,
  circleVsBox,
  circleVsCircle,
} from '../../src/world/collision.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor } from './helpers.mjs';

test('circleVsBox: side, corner, inside, and rotated box resolution', () => {
  const box = { type: 'box', x: 0, z: 0, halfX: 1, halfZ: 1, rotation: 0 };

  const side = circleVsBox(1.5, 0, 0.6, box);
  assert.ok(side);
  assert.ok(Math.abs(side.x - 1.6) < 1e-9);
  assert.ok(Math.abs(side.z) < 1e-9);
  assert.equal(side.nx, 1);
  assert.equal(side.nz, 0);
  assert.ok(Math.abs(side.depth - 0.1) < 1e-9);

  assert.equal(circleVsBox(1.5, 1.5, 0.6, box), null);

  const corner = circleVsBox(1.4, 1.4, 0.6, box);
  assert.ok(corner);
  assert.ok(Math.abs(corner.x - 1.4242640687) < 1e-6);
  assert.ok(Math.abs(corner.z - 1.4242640687) < 1e-6);
  assert.ok(Math.abs(corner.nx - Math.SQRT1_2) < 1e-6);
  assert.ok(corner.depth > 0);

  const inside = circleVsBox(0.2, 0, 0.3, box);
  assert.ok(inside);
  assert.ok(Math.abs(inside.x - 1.3) < 1e-9);
  assert.equal(inside.nx, 1);
  assert.ok(Math.abs(inside.depth - 1.1) < 1e-9);

  const rotated = { type: 'box', x: 0, z: 0, halfX: 1, halfZ: 0.5, rotation: Math.PI / 2 };
  const rotatedHit = circleVsBox(0.8, 0, 0.4, rotated);
  assert.ok(rotatedHit);
  assert.ok(Math.abs(rotatedHit.x - 0.9) < 1e-6);
  assert.ok(Math.abs(rotatedHit.z) < 1e-6);
  assert.ok(Math.abs(rotatedHit.nx - 1) < 1e-6);
});

test('circleVsCircle and CollisionWorld bounds clamp a moving circle', () => {
  const circle = { type: 'circle', x: 1, z: 0, radius: 0.5 };
  assert.equal(circleVsCircle(2, 0, 0.5, circle), null);
  const hit = circleVsCircle(1.8, 0, 0.5, circle);
  assert.ok(hit);
  assert.ok(Math.abs(hit.x - 2.0) < 1e-9);
  assert.ok(Math.abs(hit.nx - 1) < 1e-9);

  const world = new CollisionWorld({ bounds: { minX: -6, maxX: 6, minZ: -4.5, maxZ: 4.5 } });
  world.add(circle);
  const resolved = world.resolveCircle(5.95, 4.95, 0.26);
  assert.ok(Math.abs(resolved.x - 5.74) < 1e-9);
  assert.ok(Math.abs(resolved.z - 4.24) < 1e-9);
  assert.equal(resolved.contacts.length, 2);
  assert.ok(resolved.contacts.every((contact) => contact.type === 'bounds'));
  assert.equal(world.isFree(5.74, 4.24, 0.26), true);
  assert.equal(world.isFree(5.8, 4.24, 0.26), false);
});

function makeWorld() {
  const world = new CollisionWorld({ bounds: { minX: -6, maxX: 6, minZ: -4.5, maxZ: 4.5 } });
  world.add({ type: 'box', x: 0, z: 2.2, halfX: 0.5, halfZ: 0.5, tag: 'pillar' });
  return world;
}

test('ContestantBody accelerates, walks with a real gait, emits footsteps, and stops', () => {
  const events = new EventBus();
  const footstepEvents = [];
  events.on('footstep', (payload) => footstepEvents.push(payload));
  const body = new ContestantBody({ id: 'c1', collision: makeWorld(), events, x: -2, z: 0 });
  let time = 0;

  for (let i = 0; i < 60; i += 1) {
    time += 1 / 60;
    body.update(1 / 60, time, { moveX: 1, moveZ: 0 });
  }

  assert.ok(Math.abs(body.x - 1.55) < 0.2, `unexpected distance: ${body.x}`);
  assert.ok(Math.abs(body.z) < 1e-6);
  assert.ok(Math.abs(body.lastSpeed - CONTESTANT_MOVE.maxSpeed) < 0.05);
  assert.ok(Math.abs(body.facing - Math.PI / 2) < 0.02);
  assert.equal(body.action, 'walk');
  assert.ok(body.footsteps >= 4);
  assert.equal(footstepEvents.length, body.footsteps);
  assert.ok(body.walkPhase > Math.PI);
  assert.equal(body.pose.action, 'walk');
  assert.ok(body.pose.speed > 0.95);
  assert.equal(footstepEvents[0].x < body.x, true);

  for (let i = 0; i < 45; i += 1) {
    time += 1 / 60;
    body.update(1 / 60, time, { moveX: 0, moveZ: 0 });
  }
  assert.ok(body.lastSpeed < 0.001);
  assert.equal(body.action, 'idle');
  assert.equal(body.pose.action, 'idle');
  const stoppedX = body.x;
  body.update(1 / 60, time + 1, { moveX: 0, moveZ: 0 });
  assert.ok(Math.abs(body.x - stoppedX) < 1e-9);
});

test('ContestantBody cannot pass through bounds or pillars and slides along walls', () => {
  const body = new ContestantBody({ id: 'c1', collision: makeWorld(), x: 5.0, z: 0 });
  let wallContacts = 0;
  for (let i = 0; i < 60; i += 1) {
    body.update(1 / 60, i / 60, { moveX: 1, moveZ: 0 });
    wallContacts = Math.max(wallContacts, body.lastContacts);
  }
  assert.ok(body.x <= 5.74 + 1e-6);
  assert.ok(body.x > 5.7);
  assert.ok(wallContacts > 0);
  assert.ok(body.lastSpeed < 0.01);

  // Diagonal input into the right wall slides along +Z instead of sticking.
  body.setPosition(5.5, -1.5);
  for (let i = 0; i < 60; i += 1) body.update(1 / 60, 1 + i / 60, { moveX: 1, moveZ: 1 });
  assert.ok(body.x <= 5.74 + 1e-6);
  assert.ok(body.z > 0.2, `did not slide: z=${body.z}`);
  assert.ok(body.lastSpeed > 0.5);

  // Straight into a pillar face: stops at the surface, never inside.
  body.setPosition(-1.6, 2.2);
  let pillarContacts = 0;
  for (let i = 0; i < 60; i += 1) {
    body.update(1 / 60, 2 + i / 60, { moveX: 1, moveZ: 0 });
    pillarContacts = Math.max(pillarContacts, body.lastContacts);
  }
  const limit = -0.5 - CONTESTANT_MOVE.radius;
  assert.ok(body.x <= limit + 1e-6, `entered pillar: x=${body.x}`);
  assert.ok(body.x > limit - 0.02);
  assert.ok(pillarContacts > 0);

  // setPosition also resolves out of an obstacle instead of spawning inside it.
  const placed = body.setPosition(0, 2.2);
  assert.ok(placed.x >= 0.5 + CONTESTANT_MOVE.radius - 1e-6 || placed.z >= 2.2 + 0.5 + CONTESTANT_MOVE.radius - 1e-6
    || placed.x <= -0.5 - CONTESTANT_MOVE.radius + 1e-6 || placed.z <= 2.2 - 0.5 - CONTESTANT_MOVE.radius + 1e-6);
  assert.equal(makeWorld().isFree(placed.x, placed.z, CONTESTANT_MOVE.radius), true);
});

test('ContestantBody ignores zero-length steps and respects analog input magnitude', () => {
  const body = new ContestantBody({ id: 'c1', collision: makeWorld(), x: 0, z: 0 });
  const before = body.getInfo();
  body.update(0, 0, { moveX: 1, moveZ: 0 });
  assert.deepEqual(body.getInfo(), before);

  for (let i = 0; i < 60; i += 1) body.update(1 / 60, i / 60, { moveX: 0.5, moveZ: 0 });
  assert.ok(Math.abs(body.lastSpeed - CONTESTANT_MOVE.maxSpeed * 0.5) < 0.05);

  // Oversized input is normalized, never faster than max speed.
  body.setPosition(0, -2);
  for (let i = 0; i < 60; i += 1) body.update(1 / 60, 2 + i / 60, { moveX: 3, moveZ: 4 });
  assert.ok(body.lastSpeed <= CONTESTANT_MOVE.maxSpeed + 1e-6);
});

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`);

test('an attack goes the way the contestant faces, not at the aim point', () => {
  const sim = practiceSim();
  const { body, intent } = local(sim);
  openRoom(sim);
  const ahead = dummyAt(sim, 0, 1.2);
  const aimedAt = dummyAt(sim, -1.2, 0);
  Object.assign(intent, { aimX: body.x - 4, aimZ: body.z, hasAim: true });
  press(sim, 'attackPressed');
  stepFor(sim, 0.4);
  near(body.facing, 0);
  assert.ok(ahead.hp < ahead.maxHp, 'the dummy ahead is hit');
  assert.equal(aimedAt.hp, aimedAt.maxHp, 'the dummy under the aim point is not');
});

test('an attack while moving goes along the move direction, whatever the aim', () => {
  for (const hasAim of [true, false]) {
    const sim = practiceSim();
    const { body, intent } = local(sim);
    Object.assign(intent, { moveX: 1, aimX: body.x - 4, aimZ: body.z, hasAim });
    press(sim, 'attackPressed');
    sim.game.step();
    near(body.facing, Math.PI / 2);
  }
});

test('a chained swing turns to the move direction held by then, not to the aim', () => {
  const sim = practiceSim();
  const { body, intent } = local(sim);
  openRoom(sim);
  Object.assign(intent, { aimX: body.x + 4, aimZ: body.z, hasAim: true });
  press(sim, 'attackPressed');
  sim.game.step();
  intent.moveX = -1;
  press(sim, 'attackPressed'); // queued: the swing under way keeps its facing
  sim.game.step();
  near(body.facing, 0);
  for (let i = 0; i < 60 && body.attack?.step !== 1; i += 1) sim.game.step();
  assert.equal(body.attack?.step, 1);
  near(body.facing, -Math.PI / 2);
});

test('a chained swing with no move held keeps its facing', () => {
  const sim = practiceSim();
  const { body, intent } = local(sim);
  openRoom(sim);
  Object.assign(intent, { aimX: body.x + 4, aimZ: body.z, hasAim: true });
  press(sim, 'attackPressed');
  sim.game.step();
  press(sim, 'attackPressed');
  for (let i = 0; i < 60 && body.attack?.step !== 1; i += 1) sim.game.step();
  assert.equal(body.attack?.step, 1);
  near(body.facing, 0);
});

const LEFT = Math.atan2(-1, 0);
/** A contestant alone in the practice room, facing away from the left. */
function turning() {
  const sim = practiceSim({ seed: 'turn' });
  const me = local(sim);
  me.body.setPosition(0, 0, Math.PI / 2);
  return { sim, me, body: me.body };
}

test('a tap of a move key turns the body all the way, and what follows goes that way', () => {
  for (const follow of ['attackPressed', 'dodgePressed', null]) {
    const { sim, me, body } = turning();
    Object.assign(me.intent, { moveX: -1, moveZ: 0 });
    for (let i = 0; i < 2; i += 1) sim.game.step();
    Object.assign(me.intent, { moveX: 0, moveZ: 0 });
    sim.game.step();
    assert.ok(Math.abs(body.facing - LEFT) > 0.5, 'still turning');
    if (follow) me.intent[follow] = true;
    for (let i = 0; i < (follow ? 1 : 40); i += 1) sim.game.step();
    assert.ok(Math.abs(body.facing - LEFT) < 0.02, `${follow}: ${body.facing}`);
  }
});

test('letting go of a diagonal one key after the other still faces the diagonal', () => {
  const { sim, me, body } = turning();
  const walk = (moveX, moveZ, steps) => {
    Object.assign(me.intent, { moveX, moveZ });
    for (let i = 0; i < steps; i += 1) sim.game.step();
  };
  walk(-0.7, -0.7, 30);
  walk(-1, 0, 3);
  walk(0, 0, 1);
  me.intent.attackPressed = true;
  sim.game.step();
  assert.ok(Math.abs(body.facing - Math.atan2(-1, -1)) < 0.02, `${body.facing}`);
  walk(0, 0, 60);
  walk(-0.7, -0.7, 30);
  walk(-1, 0, 8); // long enough to be meant
  walk(0, 0, 1);
  me.intent.attackPressed = true;
  sim.game.step();
  assert.ok(Math.abs(body.facing - LEFT) < 0.02, `${body.facing}`);
});
