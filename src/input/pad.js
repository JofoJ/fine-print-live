// A gamepad: which button does what, and how to read one. The buttons are numbered as a browser
// numbers those of a standard pad.

/** What each button of a standard pad does. The left stick and the four arrows walk. */
export const PAD_BUTTONS = Object.freeze({
  attack: 0, dodge: 1, restorative: 2, interact: 3,
  skill1: 4, skill2: 5, skill3: 6, skill4: 7,
  prep: 8, pause: 9, gadget: 10, swap: 11,
});
/** What more they do in The Season, where nobody walks with the arrows. */
export const PAD_SEASON = Object.freeze({ gadget: 12 });
export const PAD_ARROWS = Object.freeze({ up: 12, down: 13, left: 14, right: 15 });

const on = (button) => (typeof button === 'number' ? button > 0.5 : Boolean(button?.pressed ?? (Number(button?.value) > 0.5)));

/** The numbers of the buttons that are down. */
export const buttonsDown = (pad) => new Set(Array.from(pad?.buttons ?? []).flatMap((button, i) => (on(button) ? [i] : [])));

/** Where a stick is: the left one is 0, the right one 1. */
export function stick(pad, which) {
  const axis = (i) => (Number.isFinite(pad?.axes?.[i]) ? pad.axes[i] : 0);
  return { x: axis(which * 2), y: axis(which * 2 + 1) };
}

/** The pad to go by, or null: one whose buttons the browser knows, before any other that is plugged in. */
export function readPad(nav) {
  try {
    const pads = Array.from(nav.getGamepads()).filter((pad) => pad && pad.connected !== false);
    return pads.find(({ mapping }) => mapping === 'standard') ?? pads[0] ?? null;
  } catch {
    return null; // There is no such thing here, or the page may not ask.
  }
}

const NAMES = ['attack', 'dodge', 'restorative', 'interact', 'skill1', 'skill2', 'skill3', 'skill4', 'prep', 'pause', 'gadget', 'swap'];
const named = (...names) => Object.freeze(Object.fromEntries(NAMES.map((action, i) => [action, names[i]])));
const XBOX = named('A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3');
const PLAYSTATION = named('Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3');
const NINTENDO = named('B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '-', '+', 'L3', 'R3');

/** What is written on the buttons of this pad, by action, as far as its maker can be told. */
export function padNames({ id = '' } = {}) {
  if (/playstation|dualshock|dualsense|054c/i.test(id)) return PLAYSTATION;
  return /nintendo|joy-con|057e|^pro controller/i.test(id) ? NINTENDO : XBOX;
}
