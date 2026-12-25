// The controller as the browser gives it: which button is which on the standard layout.

export const PAD = Object.freeze({
  a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, rightStick: 11, up: 12, down: 13, left: 14, right: 15,
});

function buttonPressed(button) {
  if (button === null || button === undefined) return false;
  if (typeof button === 'number') return button > 0.5;
  return Boolean(button.pressed || Number(button.value) > 0.5);
}

/** The first controller that is plugged in, as { axes: [x, y], pressed(button), any }, or null. */
export function readPad(navigatorTarget) {
  let pads;
  try {
    pads = navigatorTarget?.getGamepads?.();
  } catch {
    return null;
  }
  const pad = pads && Array.from(pads).find((each) => each && each.connected !== false);
  if (!pad) return null;
  const axis = (index) => (Number.isFinite(pad.axes?.[index]) ? pad.axes[index] : 0);
  return {
    axes: [axis(0), axis(1)],
    pressed: (button) => buttonPressed(pad.buttons?.[button]),
    any: Array.from(pad.buttons ?? []).some(buttonPressed),
  };
}
