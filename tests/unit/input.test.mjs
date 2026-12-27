import test from 'node:test';
import assert from 'node:assert/strict';

import { clearEdges, createIntent } from '../../src/core/intent.js';
import { createContestant } from '../../src/game/contestants.js';
import { Game } from '../../src/game/game.js';
import { INPUT_CONFIG, InputController } from '../../src/input/input.js';

function makeInput({ bot = false, aimAt, isPaused, inMenu, isFighting, navigatorTarget = {} } = {}) {
  const windowTarget = new EventTarget();
  const game = new Game({ seed: 'input' });
  const { intent } = game.addContestant(createContestant({ id: 'c1', body: { applyDerived() {} } }));
  game.localId = 'c1';
  if (bot) game.mode = 'attract';
  const input = new InputController({
    game, windowTarget, navigatorTarget, botEnabled: () => bot, aimAt, isPaused, inMenu, isFighting,
  });
  const press = (code, modifiers = {}) => {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { code, ...modifiers });
    windowTarget.dispatchEvent(event);
    return event;
  };
  const release = (code) => windowTarget.dispatchEvent(Object.assign(new Event('keyup'), { code }));
  const pointer = (type, props = {}) => windowTarget
    .dispatchEvent(Object.assign(new Event(type, { cancelable: true }), props));
  const idle = (seconds) => {
    for (let i = 0; i < seconds * 60; i += 1) input.update(1 / 60);
  };
  return { game, intent, input, press, release, pointer, idle };
}

test('with the bot off the first key acts and control never goes back', () => {
  const { game, intent, input, press, release, idle } = makeInput();
  assert.equal(game.mode, 'player');
  press('KeyD');
  input.update(1 / 60);
  assert.ok(Math.hypot(intent.moveX, intent.moveZ) > 0.9);
  assert.equal(input.handoverCount, 0);

  release('KeyD');
  idle(INPUT_CONFIG.idleReturnSeconds * 2);
  assert.equal(game.mode, 'player');
  assert.equal(input.releaseControl('api'), false);
  assert.equal(game.mode, 'player');
});

test('with the bot on a key takes over and idling hands control back', () => {
  const { game, input, press, release, idle } = makeInput({ bot: true });
  press('KeyD');
  release('KeyD');
  assert.equal(game.mode, 'player');
  assert.equal(input.handoverCount, 1);
  idle(INPUT_CONFIG.idleReturnSeconds + 0.1);
  assert.equal(game.mode, 'attract');
});

test('the digit keys press the four skills and the gadget, Q the restorative', () => {
  const { intent, input, press } = makeInput();
  press('Digit2');
  press('Digit4');
  input.update(1 / 60);
  assert.deepEqual(intent.skillPressed, [false, true, false, true]);
  assert.equal(intent.gadgetPressed, false);

  clearEdges(intent);
  press('Digit1');
  press('Digit3');
  press('Digit5');
  press('KeyQ');
  input.update(1 / 60);
  assert.deepEqual(intent.skillPressed, [true, false, true, false]);
  assert.equal(intent.gadgetPressed, true);
  assert.equal(intent.restorativePressed, true);

  // One key press is one edge.
  clearEdges(intent);
  input.update(1 / 60);
  assert.deepEqual(intent, createIntent());
});

test('a key pressed with Cmd, Ctrl or Alt is left to the browser', () => {
  const { intent, input, press } = makeInput();
  for (const modifier of ['metaKey', 'ctrlKey', 'altKey']) {
    for (const code of ['KeyD', 'Digit1', 'Digit5', 'KeyE']) {
      assert.equal(press(code, { [modifier]: true }).defaultPrevented, false, `${modifier} ${code}`);
    }
    input.update(1 / 60);
    assert.deepEqual(intent, createIntent(), modifier);
  }
  assert.equal(press('KeyD').defaultPrevented, true);
});

test('the pointer aims, and the aim follows the camera without a new event', () => {
  let aim = { x: 3, z: -2 };
  const seen = [];
  const { intent, input, pointer } = makeInput({
    aimAt: (x, y) => { seen.push([x, y]); return aim; },
  });
  pointer('pointermove', { clientX: 700, clientY: 200 });
  input.update(1 / 60);
  assert.deepEqual([intent.aimX, intent.aimZ, intent.hasAim], [3, -2, true]);

  aim = { x: 4, z: -1 };
  input.update(1 / 60);
  assert.deepEqual([intent.aimX, intent.aimZ, intent.hasAim], [4, -1, true]);
  assert.deepEqual(seen.at(-1), [700, 200]);
});

test('with no floor under the pointer there is no aim', () => {
  let aim = { x: 3, z: -2 };
  const { intent, input, pointer } = makeInput({ aimAt: () => aim });
  pointer('pointermove', { clientX: 10, clientY: 10 });
  input.update(1 / 60);
  aim = null;
  input.update(1 / 60);
  assert.equal(intent.hasAim, false);
});

test('before the pointer is seen, an aim set by a play action is left alone', () => {
  const { intent, input } = makeInput({ aimAt: () => ({ x: 9, z: 9 }) });
  Object.assign(intent, { aimX: 1, aimZ: 2, hasAim: true });
  input.update(1 / 60);
  assert.deepEqual([intent.aimX, intent.aimZ, intent.hasAim], [1, 2, true]);
});

test('the left button attacks for as long as it is down; other buttons and touches do not', () => {
  const { intent, input, pointer } = makeInput();
  pointer('pointerdown', { button: 0, clientX: 100, clientY: 100 });
  input.update(1 / 60);
  assert.equal(intent.attackPressed, true);
  assert.deepEqual([intent.moveX, intent.moveZ], [0, 0]);
  const swings = () => { clearEdges(intent); input.update(1 / 60); return intent.attackPressed; };
  assert.equal(swings(), true, 'still down');
  pointer('pointerup', { button: 2 });
  assert.equal(swings(), true, 'another button is let go');
  pointer('pointerup', { button: 0 });
  assert.equal(swings(), false);

  pointer('pointerdown', { button: 0 });
  assert.equal(swings(), true);
  pointer('pointermove', { buttons: 0 });
  assert.equal(swings(), false, 'it was let go outside the window');

  pointer('pointerdown', { button: 2 });
  pointer('pointerdown', { button: 0, pointerType: 'touch' });
  input.update(1 / 60);
  assert.equal(intent.attackPressed, false);
});

test('J and F attack for as long as they are down, as the left button does', () => {
  for (const code of ['KeyJ', 'KeyF']) {
    const { intent, input, press, release } = makeInput();
    assert.equal(press(code).defaultPrevented, true);
    input.update(1 / 60);
    assert.equal(intent.attackPressed, true);
    assert.deepEqual([intent.moveX, intent.moveZ], [0, 0]);
    const swings = () => { clearEdges(intent); input.update(1 / 60); return intent.attackPressed; };
    assert.equal(swings(), true);
    release(code);
    assert.equal(swings(), false);

    // A tap shorter than a step is still a swing, and only one.
    press(code);
    release(code);
    assert.equal(swings(), true);
    assert.equal(swings(), false);
  }
});

test('nothing pressed on a paused floor happens when it goes on, but what is still held does', () => {
  let paused = true;
  const { intent, input, press, release, pointer } = makeInput({ isPaused: () => paused });
  for (const code of ['Digit1', 'Space', 'KeyQ', 'KeyJ']) { press(code); release(code); }
  pointer('pointerdown', { button: 0 });
  pointer('pointerup', { button: 0 });
  press('KeyW');
  press('KeyF');
  paused = false;
  input.update(1 / 60);
  assert.deepEqual(intent, { ...createIntent(), moveX: intent.moveX, moveZ: intent.moveZ, attackPressed: true });
  assert.ok(intent.moveX < 0);
});

test('a key whose press a panel kept counts from its first repeat', () => {
  const { intent, input, press } = makeInput();
  for (const code of ['KeyW', 'KeyJ', 'Space']) press(code, { repeat: true });
  input.update(1 / 60);
  assert.ok(intent.moveX < 0);
  assert.equal(intent.attackPressed, true);
  assert.equal(intent.dodgePressed, false, 'a roll is one press');
});

test('nobody walks on after Cmd: a Mac does not say what was let go under it', () => {
  const { intent, input, press, release } = makeInput();
  press('KeyW');
  press('MetaLeft', { metaKey: true });
  release('MetaLeft');
  input.update(1 / 60);
  assert.deepEqual([intent.moveX, intent.moveZ], [0, 0]);
});

test('dragging the pointer does not move the contestant', () => {
  const { intent, input, pointer } = makeInput();
  pointer('pointerdown', { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
  pointer('pointermove', { pointerId: 1, clientX: 180, clientY: 100 });
  input.update(1 / 60);
  assert.deepEqual([intent.moveX, intent.moveZ], [0, 0]);
});

test('Space rolls and Shift does nothing', () => {
  const { intent, input, press } = makeInput();
  assert.equal(press('ShiftLeft').defaultPrevented, false);
  press('ShiftRight');
  input.update(1 / 60);
  assert.deepEqual(intent, createIntent());
  press('Space');
  input.update(1 / 60);
  assert.equal(intent.dodgePressed, true);
  assert.equal(intent.attackPressed, false);
});

test('moving the mouse keeps control from going back to the bot', () => {
  const { game, pointer, idle } = makeInput({ bot: true });
  pointer('pointermove', { clientX: 1, clientY: 1 });
  assert.equal(game.mode, 'attract');
  pointer('pointerdown', { button: 0 });
  assert.equal(game.mode, 'player');
  idle(INPUT_CONFIG.idleReturnSeconds - 1);
  pointer('pointermove', { clientX: 2, clientY: 2 });
  idle(2);
  assert.equal(game.mode, 'player');
});

/** A pad at rest, with the aim read straight off the pointer's position. */
function makePadInput() {
  const pad = { axes: [0, 0], buttons: [0, 1, 2, 3].map(() => ({ pressed: false })) };
  const made = makeInput({
    navigatorTarget: { getGamepads: () => [pad] },
    aimAt: (x, y) => ({ x, z: y }),
  });
  const aim = () => [made.intent.aimX, made.intent.aimZ, made.intent.hasAim];
  return { ...made, pad, aim };
}

test('a pad attack drops the mouse aim until the pointer moves again', () => {
  const { intent, input, pointer, pad, aim } = makePadInput();
  pointer('pointermove', { clientX: 3, clientY: -2 });
  input.update(1 / 60);
  assert.equal(intent.hasAim, true);

  pad.buttons[0].pressed = true;
  input.update(1 / 60);
  assert.equal(intent.attackPressed, true);
  assert.equal(intent.hasAim, false);

  pad.buttons[0].pressed = false;
  input.update(1 / 60);
  assert.equal(intent.hasAim, false);

  pointer('pointermove', { clientX: 5, clientY: 4 });
  input.update(1 / 60);
  assert.deepEqual(aim(), [5, 4, true]);
});

test('a stick drops the mouse aim only once past its dead zone', () => {
  const { intent, input, pointer, pad } = makePadInput();
  pointer('pointermove', { clientX: 3, clientY: -2 });
  pad.axes = [INPUT_CONFIG.deadzone / 2, 0];
  input.update(1 / 60);
  assert.equal(intent.hasAim, true);
  pad.axes = [1, 0];
  input.update(1 / 60);
  assert.equal(intent.hasAim, false);
});

test('with no pointer yet, the pad leaves an aim set by a play action alone', () => {
  const { intent, input, pad, aim } = makePadInput();
  Object.assign(intent, { aimX: 1, aimZ: 2, hasAim: true });
  pad.buttons[0].pressed = true;
  input.update(1 / 60);
  assert.deepEqual(aim(), [1, 2, true]);
});

test('a move key tapped between two steps still turns them, for one step', () => {
  const { intent, input, press, release } = makeInput();
  press('KeyA');
  release('KeyA');
  input.update(1 / 60);
  assert.ok(intent.moveX < 0 && intent.moveZ > 0);
  input.update(1 / 60);
  assert.deepEqual([intent.moveX, intent.moveZ], [0, 0]);
});

/** A pad with these buttons down, which the test changes as it goes. */
function padOf(...down) {
  const pad = { connected: true, axes: [0, 0], down: new Set(down), get buttons() { return Array.from({ length: 16 }, (_, i) => ({ pressed: this.down.has(i) })); } };
  return { pad, navigatorTarget: { getGamepads: () => [null, pad] } };
}

test('K, L, U and I press the four skills as well, and O the gadget', () => {
  const { intent, input, press } = makeInput();
  for (const code of ['KeyK', 'KeyI', 'KeyO']) press(code);
  input.update(1 / 60);
  assert.deepEqual(intent.skillPressed, [true, false, false, true]);
  assert.equal(intent.gadgetPressed, true);
});

test('the shoulders of a pad press the four skills, once for each press', () => {
  const { pad, navigatorTarget } = padOf(4, 7);
  const { intent, input } = makeInput({ navigatorTarget });
  input.update(1 / 60);
  assert.deepEqual(intent.skillPressed, [true, false, false, true]);
  clearEdges(intent);
  pad.down = new Set([4, 5, 7]);
  input.update(1 / 60);
  assert.deepEqual(intent.skillPressed, [false, true, false, false]);
});

test('the D-pad walks on the show and is for the gadget in a season', () => {
  const { navigatorTarget } = padOf(12);
  const { intent, input } = makeInput({ navigatorTarget });
  input.update(1 / 60);
  assert.ok(intent.moveX < 0 && intent.moveZ < 0);
  assert.equal(intent.gadgetPressed, false);

  const other = makeInput({ navigatorTarget });
  other.game.season = {};
  other.input.update(1 / 60);
  assert.equal(other.intent.moveX, 0);
  assert.equal(other.intent.gadgetPressed, true);
});

test('R asks for the Encore, and so does Y on a pad, but only in a fight of a season', () => {
  const keys = makeInput();
  keys.press('KeyR');
  keys.input.update(1 / 60);
  assert.equal(keys.intent.encorePressed, true);

  for (const [season, fighting] of [[true, true], [true, false], [false, true]]) {
    const { navigatorTarget } = padOf(3);
    const { game, intent, input } = makeInput({ navigatorTarget, isFighting: () => fighting });
    if (season) game.season = {};
    input.update(1 / 60);
    assert.deepEqual([intent.encorePressed, intent.interactPressed], season && fighting ? [true, false] : [false, true], `${season} ${fighting}`);
  }
});

test('a pad does nothing in play while a menu is up, nor with what it pressed there until that is let go', () => {
  const { pad, navigatorTarget } = padOf(0);
  let menu = true;
  const { intent, input } = makeInput({ navigatorTarget, inMenu: () => menu });
  input.update(1 / 60);
  assert.equal(intent.attackPressed, false);
  input.leavePad();
  menu = false;
  input.update(1 / 60);
  assert.equal(intent.attackPressed, false, 'the press that shut the menu');
  pad.down = new Set();
  input.update(1 / 60);
  pad.down = new Set([0]);
  input.update(1 / 60);
  assert.equal(intent.attackPressed, true);
});

test('the names of the keys follow what is being played with', () => {
  const { pad, navigatorTarget } = padOf();
  const { game, input, press } = makeInput({ navigatorTarget });
  assert.deepEqual(input.keyNames().skills, ['1', '2', '3', '4']);
  game.season = {};
  assert.deepEqual(input.keyNames().skills, ['K', 'L', 'U', 'I']);
  pad.down = new Set([1]);
  input.update(1 / 60);
  assert.deepEqual(input.keyNames().skills, ['LB', 'RB', 'LT', 'RT']);
  press('KeyW');
  assert.equal(input.keyNames().interact, 'E');
});

test('a press on the pad asks for the sound until there is some', () => {
  const { pad, navigatorTarget } = padOf(0);
  const { game, input } = makeInput({ navigatorTarget });
  const asked = [];
  game.events.on('userGesture', ({ source }) => asked.push(source));
  input.update(1 / 60);
  input.update(1 / 60);
  assert.deepEqual(asked, ['gamepad'], 'once for a button that is held');
  game.audioEnabled = true;
  pad.down = new Set([1]);
  input.update(1 / 60);
  assert.equal(asked.length, 1);
});
