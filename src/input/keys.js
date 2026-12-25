// Which key does what, and what each is called. The player may change it: the settings say what
// it is with `useKeys`, and whatever shows a key asks for its name here.

/** Every action a key has, and the keys it starts with. The first of two is the one that is shown. */
export const DEFAULT_KEYS = Object.freeze({
  up: ['KeyW', 'ArrowUp'],
  left: ['KeyA', 'ArrowLeft'],
  down: ['KeyS', 'ArrowDown'],
  right: ['KeyD', 'ArrowRight'],
  attack: ['KeyJ', 'KeyF'], // beside WASD's free hand, and beside the arrow keys'
  dodge: ['Space'],
  interact: ['KeyE'],
  skill1: ['Digit1'],
  skill2: ['Digit2'],
  skill3: ['Digit3'],
  skill4: ['Digit4'],
  swap: ['KeyR'],
  restorative: ['KeyQ'],
  gadget: ['Digit5'],
  // The rest are the shell's, and are on no Intent.
  prep: ['Tab'],
  map: ['KeyM'],
  mute: ['KeyN'],
});

/** What a key is called, and in three letters or fewer for a corner of a skill's picture. A key that is not here cannot be used. */
const NAMES = {
  Space: ['Space', 'SPC'], Tab: ['Tab'], ShiftLeft: ['Shift', 'SHF'], ShiftRight: ['Right Shift', 'SHF'], Backspace: ['Backspace', 'BSP'],
  ArrowUp: ['\u2191'], ArrowDown: ['\u2193'], ArrowLeft: ['\u2190'], ArrowRight: ['\u2192'],
  Minus: ['-'], Equal: ['='], BracketLeft: ['['], BracketRight: [']'], Backslash: ['\\'], Semicolon: [';'], Quote: ["'"],
  Backquote: ['`'], Comma: [','], Period: ['.'], Slash: ['/'], IntlBackslash: ['<'],
  Insert: ['Insert', 'INS'], Delete: ['Delete', 'DEL'], Home: ['Home', 'HOM'], End: ['End'], PageUp: ['Page Up', 'PUP'], PageDown: ['Page Down', 'PDN'],
  NumpadAdd: ['Num +', 'N+'], NumpadSubtract: ['Num -', 'N-'], NumpadMultiply: ['Num *', 'N*'], NumpadDivide: ['Num /', 'N/'], NumpadDecimal: ['Num .', 'N.'],
};
for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') NAMES[`Key${letter}`] = [letter];
for (let i = 0; i < 10; i += 1) {
  NAMES[`Digit${i}`] = [String(i)];
  NAMES[`Numpad${i}`] = [`Num ${i}`, `N${i}`];
}
Object.freeze(NAMES);

export const canBind = (code) => Object.hasOwn(NAMES, code);
export const nameOfKey = (code) => NAMES[code]?.[0] ?? code;

/** Put `code` in a place of an action's. If it was taken, that place gets the key this one had, so nothing is left without. */
export function rebind(keys, action, place, code) {
  const had = keys[action]?.[place];
  if (had === undefined || !canBind(code)) return keys;
  const moved = (was) => (was === code ? had : was === had ? code : was);
  return Object.fromEntries(Object.entries(keys).map(([name, codes]) => [name, codes.map(moved)]));
}

/** The keys out of storage, or as many of them as make sense. */
export function readKeys(kept) {
  let keys = DEFAULT_KEYS;
  for (const [action, codes] of Object.entries(DEFAULT_KEYS)) {
    codes.forEach((_, place) => { keys = rebind(keys, action, place, kept?.[action]?.[place]); });
  }
  return keys;
}

// ---- What is in use ------------------------------------------------------------

let inUse = DEFAULT_KEYS;
let actions = new Map();

export function useKeys(keys) {
  inUse = keys;
  actions = new Map(Object.entries(keys).flatMap(([action, codes]) => codes.map((code) => [code, action])));
}
useKeys(DEFAULT_KEYS);

/** What a key does, or undefined. */
export const actionOf = (code) => actions.get(code);

/** The key that is shown for an action. */
export const codeFor = (action) => inUse[action][0];

/** What to press for an action, as it is written on the key. */
export const nameFor = (action) => nameOfKey(codeFor(action));

/** The same, for a small corner. */
export const shortNameFor = (action) => NAMES[codeFor(action)].at(-1);

const GROUPS = Object.freeze({
  moves: ['up', 'left', 'down', 'right'], skills: ['skill1', 'skill2', 'skill3', 'skill4'],
});

/** What to press for an action or a group of them, a name for each. A click attacks as well. */
export const namesFor = (what) => (what === 'attacks' ? [nameFor('attack'), 'Click'] : (GROUPS[what] ?? [what]).map(nameFor));
