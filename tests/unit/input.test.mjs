import test from 'node:test';
import assert from 'node:assert/strict';

import { clearEdges, createIntent } from '../../src/core/intent.js';
import { createContestant } from '../../src/game/contestants.js';
import { Game } from '../../src/game/game.js';
import { INPUT_CONFIG, InputController } from '../../src/input/input.js';
import { DEFAULT_KEYS, actionOf, nameFor, namesFor, rebind, useKeys, usePad, useSeason } from '../../src/input/keys.js';
import { padNames, readPad } from '../../src/input/pad.js';

function makeInput({ bot = false, aimAt, isPaused, questionFor, isFighting, navigatorTarget = {} } = {}) {
  const windowTarget = new EventTarget();
  const game = new Game({ seed: 'input' });
  const { intent } = game.addContestant(createContestant({ id: 'c1', body: { applyDerived() {} } }));
  game.localId = 'c1';
  if (bot) game.mode = 'attract';
  const input = new InputController({
    game, windowTarget, navigatorTarget, botEnabled: () => bot, aimAt, isPaused, questionFor, isFighting,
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
  press('KeyL');
  press('KeyI');
  input.update(1 / 60);
  assert.deepEqual(intent.skillPressed, [false, true, false, true]);
  assert.equal(intent.gadgetPressed, false);

  clearEdges(intent);
  press('KeyK');
  press('KeyU');
  press('KeyO');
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
    for (const code of ['KeyD', 'KeyK', 'KeyO', 'KeyE']) {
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
  for (const code of ['KeyK', 'Space', 'KeyQ', 'KeyJ']) { press(code); release(code); }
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

test('at a question the first three skill keys are its answers, and no skill is pressed', () => {
  let asked = { id: 'dot', group: 'hello', answers: [{ choice: 0, text: 'Yes.' }, { choice: 2, text: 'No.' }] };
  const { intent, input, press, release } = makeInput({ questionFor: () => asked });
  const tap = (code) => { press(code); release(code); };
  const step = () => { clearEdges(intent); input.update(1 / 60); return [intent.command, intent.skillPressed.some(Boolean)]; };
  tap('KeyL');
  assert.deepEqual(step(), [{ type: 'answer', speaker: 'dot', group: 'hello', choice: 2 }, false]);
  tap('KeyU');
  assert.deepEqual(step(), [null, false], 'there is no third answer, and nothing is cast by mistake');
  tap('KeyI');
  assert.deepEqual(step(), [null, true]);
  asked = null;
  tap('KeyK');
  assert.deepEqual(step(), [null, true], 'with no question it is a skill again');
});

test('the word that the player leaves goes out once, whatever is up and with the keys at rest', () => {
  for (const gameState of ['playing', 'results', 'deathCard']) {
    const { game, intent, input } = makeInput({ isPaused: () => true });
    game.gameState = gameState;
    input.askToLeave();
    input.update(1 / 60);
    assert.equal(intent.leavePressed, true, gameState);
    clearEdges(intent);
    input.update(1 / 60);
    assert.equal(intent.leavePressed, false, gameState);
  }
});

test('a changed key does what it now stands for, and its old place does the other thing', (t) => {
  t.after(() => useKeys(DEFAULT_KEYS));
  useKeys(rebind(rebind(DEFAULT_KEYS, 'dodge', 0, 'KeyE'), 'up', 0, 'KeyI'));
  const { intent, input, press, release } = makeInput();
  press('KeyE');
  press('KeyW');
  input.update(1 / 60);
  assert.deepEqual([intent.dodgePressed, intent.interactPressed, intent.moveX, intent.moveZ], [true, false, 0, 0]);
  clearEdges(intent);
  press('Space');
  press('KeyI');
  input.update(1 / 60);
  assert.deepEqual([intent.dodgePressed, intent.interactPressed], [false, true]);
  assert.ok(intent.moveX < 0 && intent.moveZ < 0);
  release('KeyI');
  input.update(1 / 60);
  assert.equal(intent.moveX, 0);
});

test('the keys that are the shell\'s write nothing, wherever they are', (t) => {
  t.after(() => useKeys(DEFAULT_KEYS));
  useKeys(rebind(DEFAULT_KEYS, 'map', 0, 'KeyJ'));
  const { intent, input, press } = makeInput();
  assert.equal(press('KeyJ').defaultPrevented, false);
  input.update(1 / 60);
  assert.equal(intent.attackPressed, false);
  press('KeyM');
  input.update(1 / 60);
  assert.equal(intent.attackPressed, true);
});

test('the pad presses the four skills, the gadget and the swap, once for each press', () => {
  const { intent, input, pad } = makePadInput();
  pad.buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
  const step = (...down) => {
    clearEdges(intent);
    pad.buttons.forEach((button, i) => { button.pressed = down.includes(i); });
    input.update(1 / 60);
    return [...intent.skillPressed, intent.gadgetPressed, intent.swapPressed].map(Number).join('');
  };
  assert.equal(step(4, 7), '100100');
  assert.equal(step(4, 7), '000000', 'held is not pressed again');
  assert.equal(step(5, 6), '011000');
  assert.equal(step(10), '000010');
  assert.equal(step(11), '000001');
  assert.equal(step(8, 9), '000000', 'the sheet and the pause are the shell\'s');
});

test('on the pad too, the first three skills answer a question', () => {
  const asked = { id: 'dot', group: 'hello', answers: [{ choice: 0, text: 'Yes.' }, { choice: 2, text: 'No.' }] };
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
  const { intent, input } = makeInput({ questionFor: () => asked, navigatorTarget: { getGamepads: () => [{ axes: [0, 0], buttons }] } });
  buttons[5].pressed = true;
  input.update(1 / 60);
  assert.deepEqual([intent.command, intent.skillPressed.some(Boolean)], [{ type: 'answer', speaker: 'dot', group: 'hello', choice: 2 }, false]);
});

test('a press that shut a menu is no press on the floor, until it is let go', () => {
  const { intent, input, pad } = makePadInput();
  pad.buttons[0].pressed = true;
  input.yieldPad();
  input.update(1 / 60);
  assert.equal(intent.attackPressed, false);
  pad.buttons[0].pressed = false;
  input.update(1 / 60);
  pad.buttons[0].pressed = true;
  input.update(1 / 60);
  assert.equal(intent.attackPressed, true);
});

test('a standard pad is read before anything else that is plugged in', () => {
  const [odd, pad] = [{ id: 'a pedal' }, { id: 'pad', mapping: 'standard' }];
  assert.equal(readPad({ getGamepads: () => [null, odd, pad] }), pad);
  assert.equal(readPad({ getGamepads: () => [odd, { ...pad, connected: false }] }), odd);
  assert.equal(readPad({ getGamepads() { throw new Error('not allowed'); } }), null);
  assert.equal(readPad({}), null);
});

test('while something is aimed it has the controls, and the contestant stands still', () => {
  const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
  const { input, press, release, pointer, intent } = makeInput({ aimAt: (x, z) => ({ x, z }), navigatorTarget: { getGamepads: () => [pad] } });
  const heard = [];
  const aim = {
    move: ({ x, z }) => { if (x || z) heard.push('move'); }, at: ({ x, z }) => heard.push(`at ${x},${z}`), throw: () => heard.push('throw'), back: () => heard.push('back'),
  };
  const step = () => {
    clearEdges(intent);
    input.update(1 / 60);
    return [intent.moveX, intent.moveZ, intent.attackPressed, intent.dodgePressed, intent.interactPressed];
  };
  const still = [0, 0, false, false, false];
  press('KeyW');
  assert.ok(step()[0] < 0);
  input.aimWith(aim);
  assert.deepEqual(step(), still, 'a walk ends there');
  press('KeyW');
  assert.deepEqual(step(), still);
  for (const code of ['KeyJ', 'KeyE', 'Space']) {
    press(code);
    assert.deepEqual(step(), still);
  }
  release('KeyW');
  pointer('pointermove', { clientX: 3, clientY: 4 });
  pointer('pointerdown', { clientX: 5, clientY: 6, button: 0 });
  assert.deepEqual(step(), still);
  assert.deepEqual(heard.splice(0), ['move', 'move', 'throw', 'move', 'throw', 'move', 'back', 'at 3,4', 'at 5,6', 'throw']);

  pad.axes[0] = 1;
  pad.buttons[0].pressed = true;
  assert.deepEqual(step(), still);
  assert.deepEqual(heard.splice(0), ['move', 'throw']);
  // What is still held as it ends neither swings nor walks through the door, until it is pressed again.
  press('KeyW');
  input.aimWith(null);
  assert.deepEqual(step(), still);
  assert.deepEqual(heard, []);
  pad.axes[0] = 0;
  pad.buttons[0].pressed = false;
  step();
  pad.buttons[0].pressed = true;
  assert.equal(step()[2], true);
});

/** A pad with these buttons down, which the test changes as it goes. */
function padOf(...down) {
  const pad = { connected: true, axes: [0, 0], down: new Set(down), get buttons() { return Array.from({ length: 16 }, (_, i) => ({ pressed: this.down.has(i) })); } };
  return { pad, navigatorTarget: { getGamepads: () => [null, pad] } };
}

/** What the keys are to a run of The Season, for one test. */
function inSeason(t) {
  useSeason(true);
  t.after(() => { useSeason(false); usePad(null); useKeys(DEFAULT_KEYS); });
}

test('K, L, U and I press the four skills and O the gadget, on the show and in a season alike, and the digits nothing', (t) => {
  const pressed = (...codes) => {
    const { intent, input, press } = makeInput();
    for (const code of codes) press(code);
    input.update(1 / 60);
    return [...intent.skillPressed, intent.gadgetPressed];
  };
  const both = () => {
    assert.deepEqual(pressed('KeyK', 'KeyI', 'KeyO'), [true, false, false, true, true]);
    assert.deepEqual(pressed('KeyL', 'KeyU'), [false, true, true, false, false]);
    assert.deepEqual(pressed('Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'), [false, false, false, false, false]);
  };
  both();
  inSeason(t);
  both();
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

test('R swaps the bars on the show and asks for the Encore in a season, and there no press swaps them', (t) => {
  const press = () => {
    const { intent, input, press: down } = makeInput();
    down('KeyR');
    input.update(1 / 60);
    return [intent.swapPressed, intent.encorePressed];
  };
  assert.deepEqual(press(), [true, false]);
  inSeason(t);
  assert.deepEqual(press(), [false, true]);
  const { game, intent, input } = makeInput({ navigatorTarget: padOf(11).navigatorTarget });
  game.season = {};
  input.update(1 / 60);
  assert.equal(intent.swapPressed, false);
});

test('Y on a pad asks for the Encore, but only in a fight of a season', () => {
  for (const [season, fighting] of [[true, true], [true, false], [false, true]]) {
    const { game, intent, input } = makeInput({ navigatorTarget: padOf(3).navigatorTarget, isFighting: () => fighting });
    if (season) game.season = {};
    input.update(1 / 60);
    assert.deepEqual([intent.encorePressed, intent.interactPressed], season && fighting ? [true, false] : [false, true], `${season} ${fighting}`);
  }
});

test('a season names the same keys and one for the Encore, and a pad its buttons', (t) => {
  inSeason(t);
  assert.deepEqual(namesFor('skills'), ['K', 'L', 'U', 'I']);
  assert.deepEqual(['gadget', 'encore', 'interact', 'choose'].map(nameFor), ['O', 'R', 'E', 'E']);
  useKeys(rebind(rebind(DEFAULT_KEYS, 'skill1', 0, 'KeyZ'), 'dodge', 0, 'KeyL'));
  assert.deepEqual(namesFor('skills'), ['Z', 'Space', 'U', 'I'], 'L is the dodge now');
  assert.deepEqual([actionOf('KeyL'), actionOf('KeyK')], ['dodge', undefined]);
  usePad(padNames({ id: 'Xbox' }));
  assert.deepEqual(['skill1', 'gadget', 'encore', 'interact', 'choose'].map(nameFor), ['LB', '\u2191', 'Y', 'Y', 'A']);
  useSeason(false);
  assert.deepEqual([nameFor('gadget'), nameFor('swap')], ['L3', 'R3']);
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
