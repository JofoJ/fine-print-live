import test from 'node:test';
import assert from 'node:assert/strict';

import { IsoCamera } from '../../src/render/camera.js';
import { CameraFollow, smoothDampScalar } from '../../src/render/cameraFollow.js';

test('smoothDampScalar converges without overshooting from rest', () => {
  const state = { x: 0 };
  let value = 0;
  let max = 0;
  for (let i = 0; i < 240; i += 1) {
    value = smoothDampScalar(value, 10, state, 'x', 0.22, 1 / 60);
    max = Math.max(max, value);
  }
  assert.ok(max <= 10.001, `overshot target: ${max}`);
  assert.ok(Math.abs(value - 10) < 0.01);
  assert.ok(Math.abs(state.x) < 0.05);
});

test('camera follow eases toward hero plus look-ahead and settles', () => {
  const iso = new IsoCamera();
  iso.setViewport(1280, 720);
  const follow = new CameraFollow(iso, { smoothTime: 0.22, maxLookAhead: 0.85 });
  follow.setBounds({ minX: -3.4, maxX: 3.4, minZ: -2.5, maxZ: 2.5 });
  follow.snapTo(0, 0);

  let previousDistance = follow.getInfo().distanceToDesired;
  let maxStep = 0;
  let previousX = follow.current.x;
  for (let i = 0; i < 180; i += 1) {
    const info = follow.update(1 / 60, 2, 1, 1, 0.5);
    const step = Math.abs(info.current[0] - previousX);
    maxStep = Math.max(maxStep, step);
    previousX = info.current[0];
    previousDistance = info.distanceToDesired;
  }

  const info = follow.getInfo();
  assert.ok(info.lookAhead[0] > 0.8 && info.lookAhead[0] <= 0.8501);
  assert.ok(info.lookAhead[1] > 0.4 && info.lookAhead[1] <= 0.4251);
  assert.ok(Math.abs(info.desired[0] - 2.85) < 1e-6);
  assert.ok(Math.abs(info.desired[2] - 1.425) < 1e-6);
  assert.ok(info.distanceToDesired < 0.02, `did not settle: ${info.distanceToDesired}`);
  assert.ok(info.current[0] <= info.desired[0] + 0.001, 'camera overshot the look-ahead target');
  assert.ok(maxStep < 0.15, `camera moved too abruptly: ${maxStep}`);
  assert.ok(previousDistance < 0.02);
  assert.equal(iso.target.x, follow.current.x);
  assert.equal(iso.target.z, follow.current.z);
  assert.equal(iso.target.y, follow.targetHeight);
});

test('camera follow clamps to bounds and snapTo clears motion', () => {
  const iso = new IsoCamera();
  const follow = new CameraFollow(iso, { maxLookAhead: 0.85 });
  follow.setBounds({ minX: -3.4, maxX: 3.4, minZ: -2.5, maxZ: 2.5 });
  follow.snapTo(0, 0);

  for (let i = 0; i < 240; i += 1) follow.update(1 / 60, 20, 20, 1, 1);
  const clamped = follow.getInfo();
  assert.deepEqual(clamped.desired.slice(0, 3), [3.4, 0.8, 2.5]);
  assert.ok(Math.abs(clamped.current[0] - 3.4) < 0.01);
  assert.ok(Math.abs(clamped.current[2] - 2.5) < 0.01);

  follow.snapTo(-1, -1);
  const snapped = follow.getInfo();
  assert.deepEqual(snapped.current, [-1, 0.8, -1]);
  assert.deepEqual(snapped.lookAhead, [0, 0]);
  assert.deepEqual(snapped.velocity, [0, 0]);
  assert.ok(snapped.distanceToDesired < 1e-9);
  assert.equal(iso.target.x, -1);
  assert.equal(iso.target.z, -1);

  // Zero delta never moves the camera.
  const before = follow.current.x;
  follow.update(0, 2, 2, 1, 1);
  assert.equal(follow.current.x, before);
});
