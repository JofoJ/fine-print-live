import * as THREE from 'three';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Critically damped spring step (Unity-style SmoothDamp) on one axis.
 * `state[key]` is the persistent velocity.
 */
export function smoothDampScalar(current, target, state, key, smoothTime, dt) {
  const time = Math.max(0.0001, smoothTime);
  const omega = 2 / time;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current - target;
  const temp = (state[key] + omega * change) * dt;
  state[key] = (state[key] - omega * temp) * exp;
  return target + (change + temp) * exp;
}

/**
 * Smoothly follows a hero on the XZ plane with a small velocity look-ahead.
 * Target positions are clamped to `bounds`, so the camera never wanders into
 * empty space outside the current room/floor.
 */
export class CameraFollow {
  constructor(isoCamera, {
    smoothTime = 0.22,
    lookAheadSmoothTime = 0.16,
    maxLookAhead = 0.85,
    targetHeight = 0.8,
  } = {}) {
    this.isoCamera = isoCamera;
    this.smoothTime = smoothTime;
    this.lookAheadSmoothTime = lookAheadSmoothTime;
    this.maxLookAhead = maxLookAhead;
    this.targetHeight = targetHeight;
    this.bounds = null;

    this.current = { x: 0, z: 0 };
    this.desired = { x: 0, z: 0 };
    this.velocity = { x: 0, z: 0 };
    this.lookAhead = { x: 0, z: 0 };
    this.lookAheadVelocity = { x: 0, z: 0 };
    this.lastDt = 0;
    this.snapTo(0, 0);
  }

  setBounds(bounds) {
    if (!bounds) {
      this.bounds = null;
      return;
    }
    const { minX, maxX, minZ, maxZ } = bounds;
    if (![minX, maxX, minZ, maxZ].every(Number.isFinite)) throw new TypeError('Invalid camera bounds');
    this.bounds = {
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
    };
  }

  #clamp(x, z) {
    if (!this.bounds) return [x, z];
    return [
      clamp(x, this.bounds.minX, this.bounds.maxX),
      clamp(z, this.bounds.minZ, this.bounds.maxZ),
    ];
  }

  /** Jump directly to a hero position (new floor, teleport in tests, boot). */
  snapTo(heroX, heroZ) {
    const [x, z] = this.#clamp(heroX, heroZ);
    this.current.x = x;
    this.current.z = z;
    this.desired.x = x;
    this.desired.z = z;
    this.velocity.x = 0;
    this.velocity.z = 0;
    this.lookAhead.x = 0;
    this.lookAhead.z = 0;
    this.lookAheadVelocity.x = 0;
    this.lookAheadVelocity.z = 0;
    this.isoCamera.setTarget(x, this.targetHeight, z);
    return this.getInfo();
  }

  /**
   * @param {number} dt seconds (clamped internally to 0.1)
   * @param {number} heroX
   * @param {number} heroZ
   * @param {number} moveX -1..1 look-ahead direction (usually normalized input)
   * @param {number} moveZ -1..1
   */
  update(dt, heroX, heroZ, moveX = 0, moveZ = 0) {
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    this.lastDt = step;
    if (step <= 0) return this.getInfo();

    const targetLookX = clamp(Number.isFinite(moveX) ? moveX : 0, -1, 1) * this.maxLookAhead;
    const targetLookZ = clamp(Number.isFinite(moveZ) ? moveZ : 0, -1, 1) * this.maxLookAhead;
    this.lookAhead.x = smoothDampScalar(
      this.lookAhead.x, targetLookX, this.lookAheadVelocity, 'x', this.lookAheadSmoothTime, step,
    );
    this.lookAhead.z = smoothDampScalar(
      this.lookAhead.z, targetLookZ, this.lookAheadVelocity, 'z', this.lookAheadSmoothTime, step,
    );

    const [desiredX, desiredZ] = this.#clamp(heroX + this.lookAhead.x, heroZ + this.lookAhead.z);
    this.desired.x = desiredX;
    this.desired.z = desiredZ;

    this.current.x = smoothDampScalar(this.current.x, desiredX, this.velocity, 'x', this.smoothTime, step);
    this.current.z = smoothDampScalar(this.current.z, desiredZ, this.velocity, 'z', this.smoothTime, step);

    this.isoCamera.setTarget(this.current.x, this.targetHeight, this.current.z);
    return this.getInfo();
  }

  getInfo() {
    return {
      current: [this.current.x, this.targetHeight, this.current.z],
      desired: [this.desired.x, this.targetHeight, this.desired.z],
      lookAhead: [this.lookAhead.x, this.lookAhead.z],
      velocity: [this.velocity.x, this.velocity.z],
      bounds: this.bounds ? { ...this.bounds } : null,
      smoothTime: this.smoothTime,
      maxLookAhead: this.maxLookAhead,
      targetHeight: this.targetHeight,
      distanceToDesired: Math.hypot(this.current.x - this.desired.x, this.current.z - this.desired.z),
    };
  }
}

const FLOOR_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

/** The line of sight through a screen point: where it meets the floor, and how far it moves over the floor for each metre up. */
export function sightLine(camera, rect, clientX, clientY) {
  const ndc = new THREE.Vector2(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    1 - ((clientY - rect.top) / rect.height) * 2,
  );
  camera.updateMatrixWorld();
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.ray.intersectPlane(FLOOR_PLANE, new THREE.Vector3());
  const { x, y, z } = raycaster.ray.direction;
  return hit ? { x: hit.x, z: hit.z, liftX: x / y, liftZ: z / y } : null;
}

/**
 * The floor point under a screen position, or null if that ray misses the floor.
 * `rect` is where the camera's picture sits: `{ left, top, width, height }`.
 */
export function screenToGround(camera, rect, clientX, clientY) {
  const line = sightLine(camera, rect, clientX, clientY);
  return line && { x: line.x, z: line.z };
}

export function projectWorldToUv(vector, camera, target = new THREE.Vector3()) {
  target.copy(vector).project(camera);
  return { x: target.x * 0.5 + 0.5, y: target.y * 0.5 + 0.5, ndcX: target.x, ndcY: target.y };
}
