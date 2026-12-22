// The single command structure consumed by the hero controller. Human input,
// the AI controller, and test actions all write this same shape.

export function createIntent() {
  return {
    moveX: 0,
    moveZ: 0,
    attackPressed: false,
    dodgePressed: false,
    potionPressed: false,
    interactPressed: false,
    preferredUpgrade: null,
  };
}

export function clearIntent(intent) {
  intent.moveX = 0;
  intent.moveZ = 0;
  intent.attackPressed = false;
  intent.dodgePressed = false;
  intent.potionPressed = false;
  intent.interactPressed = false;
  intent.preferredUpgrade = null;
  return intent;
}

export function copyIntent(target, source) {
  target.moveX = source.moveX;
  target.moveZ = source.moveZ;
  target.attackPressed = source.attackPressed;
  target.dodgePressed = source.dodgePressed;
  target.potionPressed = source.potionPressed;
  target.interactPressed = source.interactPressed;
  target.preferredUpgrade = source.preferredUpgrade ?? null;
  return target;
}

export function clampMoveAxis(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(-1, Math.min(1, number));
}

/** Clamp a movement vector to unit length while preserving analog magnitude. */
export function normalizeMove(x, z) {
  let mx = clampMoveAxis(x);
  let mz = clampMoveAxis(z);
  const length = Math.hypot(mx, mz);
  if (length > 1) {
    mx /= length;
    mz /= length;
  }
  return { x: mx, z: mz };
}
