import test from 'node:test';
import assert from 'node:assert/strict';

import { clearEdges, createIntent } from '../../src/core/intent.js';
import { createContestant } from '../../src/game/contestants.js';
import { Game } from '../../src/game/game.js';
import { INPUT_CONFIG, InputController } from '../../src/input/input.js';

function makeInput({ bot = false } = {}) {
  const windowTarget = new EventTarget();
  const game = new Game({ seed: 'input' });
  const { intent } = game.addContestant(createContestant({ id: 'c1', body: {} }));
  game.localId = 'c1';
  if (bot) game.mode = 'attract';
  const input = new InputController({
    game, windowTarget, navigatorTarget: {}, botEnabled: () => bot,
  });
  const press = (code, modifiers = {}) => {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { code, ...modifiers });
    windowTarget.dispatchEvent(event);
    return event;
  };
  const release = (code) => windowTarget.dispatchEvent(Object.assign(new Event('keyup'), { code }));
  const idle = (seconds) => {
    for (let i = 0; i < seconds * 60; i += 1) input.update(1 / 60);
  };
  return { game, intent, input, press, release, idle };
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
