// The single command structure consumed by a contestant's body. Human input,
// the AI controller, and test actions all write this same shape.

/** How many skills a contestant has at hand: a press and a slot for each. */
export const SKILL_SLOTS = 4;

export function createIntent() {
  return {
    moveX: 0,
    moveZ: 0,
    aimX: 0,
    aimZ: 0,
    hasAim: false,
    attackPressed: false,
    dodgePressed: false,
    skillPressed: Array(SKILL_SLOTS).fill(false),
    swapPressed: false,
    restorativePressed: false,
    gadgetPressed: false,
    interactPressed: false,
    encorePressed: false,
    leavePressed: false, // They leave: a saved world for two is saved first.
    // One plain object, { type, ... }, for prep and safe-room choices.
    command: null,
  };
}

/** Drop the one-shot presses and the command once read; move and aim are held. */
export function clearEdges(intent) {
  intent.attackPressed = false;
  intent.dodgePressed = false;
  intent.skillPressed.fill(false);
  intent.swapPressed = false;
  intent.restorativePressed = false;
  intent.gadgetPressed = false;
  intent.interactPressed = false;
  intent.encorePressed = false;
  intent.leavePressed = false;
  intent.command = null;
  return intent;
}

export function clearIntent(intent) {
  intent.moveX = 0;
  intent.moveZ = 0;
  intent.aimX = 0;
  intent.aimZ = 0;
  intent.hasAim = false;
  return clearEdges(intent);
}

export function copyIntent(target, source) {
  target.moveX = source.moveX;
  target.moveZ = source.moveZ;
  target.aimX = source.aimX;
  target.aimZ = source.aimZ;
  target.hasAim = source.hasAim;
  target.attackPressed = source.attackPressed;
  target.dodgePressed = source.dodgePressed;
  target.skillPressed = [...source.skillPressed];
  target.swapPressed = source.swapPressed;
  target.restorativePressed = source.restorativePressed;
  target.gadgetPressed = source.gadgetPressed;
  target.interactPressed = source.interactPressed;
  target.encorePressed = source.encorePressed;
  target.leavePressed = source.leavePressed;
  target.command = structuredClone(source.command);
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
