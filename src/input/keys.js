// Which key does what, and what each is called. The player may change it: the settings say what
// it is with `useKeys`, and whatever shows a key asks for its name here. While a pad is what was
// used last, the names are those of its buttons.

/** Every action a key has, and the keys it starts with. The first of two is the one that is shown. */
export const DEFAULT_KEYS = Object.freeze({
  up: ['KeyW', 'ArrowUp'],
  left: ['KeyA', 'ArrowLeft'],
  down: ['KeyS', 'ArrowDown'],
  right: ['KeyD', 'ArrowRight'],
  attack: ['KeyJ', 'KeyF'], // beside WASD's free hand, and beside the arrow keys'
  dodge: ['Space'],
  interact: ['KeyE'],
  skill1: ['KeyK'], // the skills and the gadget are under the right hand, beside the attack
  skill2: ['KeyL'],
  skill3: ['KeyU'],
  skill4: ['KeyI'],
  swap: ['KeyR'],
  restorative: ['KeyQ'],
  gadget: ['KeyO'],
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

/** The keys out of storage, or as many of them as make sense. The rest are as they `start`. */
export function readKeys(kept, start = DEFAULT_KEYS) {
  let keys = start;
  for (const [action, codes] of Object.entries(DEFAULT_KEYS)) {
    codes.forEach((_, place) => { keys = rebind(keys, action, place, kept?.[action]?.[place]); });
  }
  return keys;
}

/** Where the skills and the gadget were until they moved beside the attack. */
const ON_DIGITS = Object.freeze({ skill1: 'Digit1', skill2: 'Digit2', skill3: 'Digit3', skill4: 'Digit4', gadget: 'Digit5' });

/** Keys kept from before that move, with what the player had left on its digit moved too, unless they have its new key in use. */
export function offDigits(kept) {
  const keys = readKeys(kept, { ...DEFAULT_KEYS, ...Object.fromEntries(Object.entries(ON_DIGITS).map(([action, code]) => [action, [code]])) });
  const used = new Set(Object.values(keys).flat());
  return Object.fromEntries(Object.entries(keys).map(([action, codes]) => {
    const [next] = DEFAULT_KEYS[action];
    return [action, codes[0] === ON_DIGITS[action] && !used.has(next) ? [next] : codes];
  }));
}

// ---- What is in use ------------------------------------------------------------

let inUse = DEFAULT_KEYS;
let actions = new Map();
let pad = null; // the names on the buttons of the pad in use, by action
let inSeason = false;

export function useKeys(keys) {
  inUse = keys;
  actions = new Map(Object.entries(keys).flatMap(([action, codes]) => codes.map((code) => [code, action])));
}
useKeys(DEFAULT_KEYS);

/** `names` are those on the buttons of the pad that is used now, from pad.js, or null for the keys. */
export function usePad(names) {
  pad = names;
}

/** The Season has the player's keys. There is no second bar in it to swap to, so that key is the Encore's. */
export function useSeason(on) {
  inSeason = on;
}

/** What a key does, or undefined. */
export function actionOf(code) {
  const action = actions.get(code);
  return inSeason && action === 'swap' ? 'encore' : action;
}

/** The key that is shown for an action. */
export const codeFor = (action) => inUse[action === 'encore' ? 'swap' : action][0];

/** The buttons of the pad that is used now, or null. In a season's fight the Encore is where Interact is, and the gadget is on an arrow. */
const onPad = () => pad && (inSeason ? { ...pad, encore: pad.interact, gadget: '\u2191' } : pad);

/** What the menus have, on every keyboard, and the action whose button does it on a pad. */
const MENUS = Object.freeze({ press: ['Enter', 'attack'], back: ['Esc', 'dodge'], tree: ['T', 'restorative'] });

/** What to press for an action, or one of the menus' keys, as it is written on the key. */
export function nameFor(action) {
  if (action === 'choose') return nameFor(pad ? 'attack' : 'interact'); // on the screens of a season
  if (MENUS[action]) return pad?.[MENUS[action][1]] ?? MENUS[action][0];
  return onPad()?.[action] ?? (action === 'map' && pad ? 'Right stick' : nameOfKey(codeFor(action)));
}

/** The same, for a small corner. */
export const shortNameFor = (action) => onPad()?.[action]?.slice(0, 3) ?? NAMES[codeFor(action)].at(-1);

const GROUPS = Object.freeze({
  moves: ['up', 'left', 'down', 'right'], skills: ['skill1', 'skill2', 'skill3', 'skill4'],
});

/** What to press for an action or a group of them, a name for each: 'sides' goes along a row. A click attacks as well. */
export function namesFor(what) {
  if (what === 'moves' && pad) return ['Left stick'];
  if (what === 'sides') return pad ? ['Left stick'] : ['ArrowLeft', 'ArrowRight'].map(nameOfKey); // the menus' own, whatever walks
  if (what === 'attacks') return [nameFor('attack'), ...(pad ? [] : ['Click'])];
  return (GROUPS[what] ?? [what]).map(nameFor);
}
