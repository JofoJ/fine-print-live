import test from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../../src/core/events.js';
import { HERO_MOVE, HeroController } from '../../src/game/heroController.js';
import {
  CollisionWorld,
  circleVsBox,
  circleVsCircle,
} from '../../src/world/collision.js';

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

function fakeRig() {
  return {
    group: {
      position: {
        x: 0,
        y: 0,
        z: 0,
        set(x, y, z) {
          this.x = x;
          this.y = y;
          this.z = z;
        },
      },
      rotation: { y: 0 },
    },
    lastAnim: null,
    update(_dt, _time, anim) {
      this.lastAnim = anim;
    },
  };
}

function makeWorld() {
  const world = new CollisionWorld({ bounds: { minX: -6, maxX: 6, minZ: -4.5, maxZ: 4.5 } });
  world.add({ type: 'box', x: 0, z: 2.2, halfX: 0.5, halfZ: 0.5, tag: 'pillar' });
  return world;
}

test('HeroController accelerates, walks with a real gait, emits footsteps, and stops', () => {
  const rig = fakeRig();
  const events = new EventBus();
  const footstepEvents = [];
  events.on('footstep', (payload) => footstepEvents.push(payload));
  const controller = new HeroController({ rig, collision: makeWorld(), events, x: -2, z: 0 });
  let time = 0;

  for (let i = 0; i < 60; i += 1) {
    time += 1 / 60;
    controller.update(1 / 60, time, { moveX: 1, moveZ: 0 });
  }

  assert.ok(Math.abs(controller.x - 1.55) < 0.2, `unexpected distance: ${controller.x}`);
  assert.ok(Math.abs(controller.z) < 1e-6);
  assert.ok(Math.abs(controller.lastSpeed - HERO_MOVE.maxSpeed) < 0.05);
  assert.ok(Math.abs(controller.facing - Math.PI / 2) < 0.02);
  assert.equal(controller.action, 'walk');
  assert.ok(controller.footsteps >= 4);
  assert.equal(footstepEvents.length, controller.footsteps);
  assert.ok(controller.walkPhase > Math.PI);
  assert.equal(rig.lastAnim.action, 'walk');
  assert.ok(rig.lastAnim.speed > 0.95);
  assert.ok(Math.abs(rig.group.position.x - controller.x) < 1e-9);
  assert.equal(rig.group.position.y, 0);
  assert.equal(footstepEvents[0].x < controller.x, true);

  for (let i = 0; i < 45; i += 1) {
    time += 1 / 60;
    controller.update(1 / 60, time, { moveX: 0, moveZ: 0 });
  }
  assert.ok(controller.lastSpeed < 0.001);
  assert.equal(controller.action, 'idle');
  assert.equal(rig.lastAnim.action, 'idle');
  const stoppedX = controller.x;
  controller.update(1 / 60, time + 1, { moveX: 0, moveZ: 0 });
  assert.ok(Math.abs(controller.x - stoppedX) < 1e-9);
});

test('HeroController cannot pass through bounds or pillars and slides along walls', () => {
  const rig = fakeRig();
  const controller = new HeroController({ rig, collision: makeWorld(), x: 5.0, z: 0 });
  let wallContacts = 0;
  for (let i = 0; i < 60; i += 1) {
    controller.update(1 / 60, i / 60, { moveX: 1, moveZ: 0 });
    wallContacts = Math.max(wallContacts, controller.lastContacts);
  }
  assert.ok(controller.x <= 5.74 + 1e-6);
  assert.ok(controller.x > 5.7);
  assert.ok(wallContacts > 0);
  assert.ok(controller.lastSpeed < 0.01);

  // Diagonal input into the right wall slides along +Z instead of sticking.
  controller.setPosition(5.5, -1.5);
  for (let i = 0; i < 60; i += 1) controller.update(1 / 60, 1 + i / 60, { moveX: 1, moveZ: 1 });
  assert.ok(controller.x <= 5.74 + 1e-6);
  assert.ok(controller.z > 0.2, `did not slide: z=${controller.z}`);
  assert.ok(controller.lastSpeed > 0.5);

  // Straight into a pillar face: stops at the surface, never inside.
  controller.setPosition(-1.6, 2.2);
  let pillarContacts = 0;
  for (let i = 0; i < 60; i += 1) {
    controller.update(1 / 60, 2 + i / 60, { moveX: 1, moveZ: 0 });
    pillarContacts = Math.max(pillarContacts, controller.lastContacts);
  }
  const limit = -0.5 - HERO_MOVE.radius;
  assert.ok(controller.x <= limit + 1e-6, `entered pillar: x=${controller.x}`);
  assert.ok(controller.x > limit - 0.02);
  assert.ok(pillarContacts > 0);

  // setPosition also resolves out of an obstacle instead of spawning inside it.
  const placed = controller.setPosition(0, 2.2);
  assert.ok(placed.x >= 0.5 + HERO_MOVE.radius - 1e-6 || placed.z >= 2.2 + 0.5 + HERO_MOVE.radius - 1e-6
    || placed.x <= -0.5 - HERO_MOVE.radius + 1e-6 || placed.z <= 2.2 - 0.5 - HERO_MOVE.radius + 1e-6);
  assert.equal(makeWorld().isFree(placed.x, placed.z, HERO_MOVE.radius), true);
});

test('HeroController ignores zero-length steps and respects analog input magnitude', () => {
  const rig = fakeRig();
  const controller = new HeroController({ rig, collision: makeWorld(), x: 0, z: 0 });
  const before = controller.getInfo();
  controller.update(0, 0, { moveX: 1, moveZ: 0 });
  assert.deepEqual(controller.getInfo(), before);

  for (let i = 0; i < 60; i += 1) controller.update(1 / 60, i / 60, { moveX: 0.5, moveZ: 0 });
  assert.ok(Math.abs(controller.lastSpeed - HERO_MOVE.maxSpeed * 0.5) < 0.05);

  // Oversized input is normalized, never faster than max speed.
  controller.setPosition(0, -2);
  for (let i = 0; i < 60; i += 1) controller.update(1 / 60, 2 + i / 60, { moveX: 3, moveZ: 4 });
  assert.ok(controller.lastSpeed <= HERO_MOVE.maxSpeed + 1e-6);
});
