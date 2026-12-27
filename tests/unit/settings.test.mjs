// The settings: what is kept of them, which key does what, and what each key is called.

import test from 'node:test';
import assert from 'node:assert/strict';
import { SETTINGS_KEY, createSettings } from '../../src/shell/settings.js';
import {
  DEFAULT_KEYS, actionOf, canBind, nameFor, nameOfKey, namesFor, readKeys, rebind, shortNameFor, useKeys, usePad,
} from '../../src/input/keys.js';
import { padNames } from '../../src/input/pad.js';
import { comfort, useComfort } from '../../src/render/comfort.js';
import { PIXEL_FONT } from '../../src/render/pixelFont.js';

const storageOf = (text = null) => {
  const kept = new Map(text === null ? [] : [[SETTINGS_KEY, text]]);
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
};
const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
const codesOf = (keys) => Object.values(keys).flat();

test('settings are kept between visits, and last for the page where storage is blocked', () => {
  const storage = storageOf();
  createSettings({ storage }).set({ keys: rebind(DEFAULT_KEYS, 'dodge', 0, 'KeyK') });
  assert.equal(createSettings({ storage }).now.keys.dodge[0], 'KeyK');
  for (const store of [blocked, null]) {
    const settings = createSettings({ storage: store });
    assert.deepEqual(settings.now.keys, DEFAULT_KEYS);
    settings.set({ keys: rebind(DEFAULT_KEYS, 'dodge', 0, 'KeyK') });
    assert.equal(settings.now.keys.dodge[0], 'KeyK');
  }
});

test('what is stored and makes no sense is passed over', () => {
  for (const text of ['', 'no', 'null', '[]', '7', '{"keys":7}', '{"keys":{"dodge":"KeyK"}}', '{"keys":{"dodge":["F5"],"fly":["KeyK"]}}', '{"keys":{"dodge":[null]}}']) {
    assert.deepEqual(createSettings({ storage: storageOf(text) }).now.keys, DEFAULT_KEYS, text);
  }
  const keys = readKeys({ dodge: ['KeyK'], swap: ['KeyK'], attack: ['Escape', 'KeyG'] });
  assert.deepEqual(keys.attack, ['KeyJ', 'KeyG'], 'the good half of an action is kept');
  assert.equal(new Set(codesOf(keys)).size, codesOf(DEFAULT_KEYS).length, 'a key stored twice does one thing');
});

test('keys kept from when the skills were on the digits move with them, but for what the player had moved', () => {
  const old = { ...DEFAULT_KEYS, skill1: ['Digit1'], skill2: ['Digit2'], skill3: ['Digit3'], skill4: ['Digit4'], gadget: ['Digit5'] };
  const kept = (keys) => storageOf(JSON.stringify({ keys }));
  const now = (storage) => createSettings({ storage }).now.keys;
  assert.deepEqual(now(kept({ ...old, map: ['KeyG'] })), { ...DEFAULT_KEYS, map: ['KeyG'] });
  // Where the new key is in use already, or the skill was somewhere else, all is as they left it.
  assert.deepEqual(now(kept({ ...old, dodge: ['KeyL'], skill3: ['KeyZ'] })), { ...DEFAULT_KEYS, dodge: ['KeyL'], skill2: ['Digit2'], skill3: ['KeyZ'] });
  assert.deepEqual(now(kept({ ...old, skill1: ['Digit2'], skill2: ['Digit1'] })).skill1, ['Digit2']);
  // Whoever puts a skill on a digit from here on finds it there next time, whatever else they had kept.
  for (const storage of [storageOf(), kept(old)]) {
    const settings = createSettings({ storage });
    settings.set({ keys: rebind(settings.now.keys, 'skill1', 0, 'Digit1') });
    assert.deepEqual(now(storage).skill1, ['Digit1']);
    createSettings({ storage }).set({ text: 'large' });
    assert.deepEqual(now(storage).skill1, ['Digit1']);
  }
});

test('a taken key swaps the two, and no action is ever left without one', () => {
  const keys = rebind(DEFAULT_KEYS, 'dodge', 0, 'KeyE');
  assert.deepEqual([keys.dodge, keys.interact], [['KeyE'], ['Space']]);
  assert.deepEqual(rebind(DEFAULT_KEYS, 'up', 0, 'ArrowUp').up, ['ArrowUp', 'KeyW'], 'within one action too');
  assert.deepEqual(rebind(DEFAULT_KEYS, 'dodge', 0, 'Space'), DEFAULT_KEYS);
  assert.deepEqual(DEFAULT_KEYS.dodge, ['Space'], 'the first keys are not touched');
  let all = DEFAULT_KEYS;
  for (const code of ['KeyK', 'KeyW', 'Tab', 'Digit3', 'KeyW', 'ShiftLeft']) all = rebind(all, 'attack', 1, code);
  assert.equal(new Set(codesOf(all)).size, codesOf(DEFAULT_KEYS).length);
  assert.deepEqual(readKeys(JSON.parse(JSON.stringify(all))), all, 'and it comes back out of storage the same');
});

test('the keys the browser and the menus need are nobody\'s', () => {
  for (const code of ['Escape', 'Enter', 'NumpadEnter', 'F5', 'F11', 'ControlLeft', 'AltRight', 'MetaLeft', 'CapsLock', 'BrowserBack', '', undefined, 'toString']) {
    assert.equal(canBind(code), false, String(code));
    assert.equal(rebind(DEFAULT_KEYS, 'dodge', 0, code), DEFAULT_KEYS);
  }
});

test('what shows a key shows the one in use', (t) => {
  t.after(() => useKeys(DEFAULT_KEYS));
  assert.deepEqual([namesFor('moves'), namesFor('attacks'), namesFor('skills')], [['W', 'A', 'S', 'D'], ['J', 'Click'], ['K', 'L', 'U', 'I']]);
  useKeys(rebind(rebind(DEFAULT_KEYS, 'interact', 0, 'Space'), 'skill3', 0, 'ShiftLeft'));
  assert.deepEqual([actionOf('Space'), actionOf('KeyE'), actionOf('KeyU')], ['interact', 'dodge', undefined]);
  assert.deepEqual([nameFor('interact'), nameFor('skill3'), shortNameFor('skill3')], ['Space', 'Shift', 'SHF']);
});

test('the HUD can draw the name of every key', () => {
  for (const code of ['Backquote', 'IntlBackslash', 'NumpadMultiply', ...codesOf(DEFAULT_KEYS), 'BracketLeft', 'BracketRight', 'Backslash', 'Semicolon', 'Quote', 'Equal']) {
    for (const letter of nameOfKey(code).toUpperCase()) assert.ok(PIXEL_FONT[letter], `${code}: ${letter}`);
  }
});

test('while a pad is in use its buttons are what is shown, as its maker writes them', (t) => {
  t.after(() => usePad(null));
  usePad(padNames({ id: 'Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e)' }));
  assert.deepEqual([nameFor('interact'), nameFor('back'), nameFor('map'), nameFor('mute')], ['Y', 'B', 'Right stick', 'N']);
  assert.deepEqual([namesFor('moves'), namesFor('attacks'), namesFor('skills')], [['Left stick'], ['A'], ['LB', 'RB', 'LT', 'RT']]);
  usePad(padNames({ id: 'DualSense Wireless Controller (Vendor: 054c)' }));
  assert.deepEqual([nameFor('interact'), shortNameFor('restorative')], ['Triangle', 'Squ']);
  usePad(padNames({ id: 'Pro Controller (Vendor: 057e)' }));
  assert.equal(nameFor('attack'), 'B');
  usePad(null);
  assert.deepEqual([nameFor('interact'), nameFor('back')], ['E', 'Esc']);
});

test('less motion is where somebody who asked their computer for it starts, until they choose here', () => {
  const comforts = ({ now: { shake, flashes, text } }) => [shake, flashes, text];
  assert.deepEqual(comforts(createSettings()), ['full', 'full', 'normal']);
  const storage = storageOf();
  const calm = createSettings({ storage, calm: true });
  assert.deepEqual(comforts(calm), ['off', 'reduced', 'normal']);
  calm.set({ shake: 'half' });
  assert.deepEqual(comforts(createSettings({ storage, calm: true })), ['half', 'reduced', 'normal']);
  assert.deepEqual(comforts(createSettings({ storage })), ['half', 'full', 'normal'], 'only what was chosen is kept');
  assert.deepEqual(comforts(createSettings({ storage: storageOf('{"shake":"wild","flashes":1,"text":"large"}') })), ['full', 'full', 'large']);
});

test('what is drawn goes by the settings', (t) => {
  t.after(() => useComfort(createSettings().now));
  useComfort({ shake: 'half', flashes: 'reduced', text: 'large' });
  assert.ok(comfort.shake === 0.5 && comfort.flash > 0 && comfort.flash < 0.5 && comfort.large);
  useComfort(createSettings().now);
  assert.deepEqual(comfort, { shake: 1, flash: 1, large: false });
});
