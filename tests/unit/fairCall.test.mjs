import test from 'node:test';
import assert from 'node:assert/strict';
import { changeSheet } from '../../src/game/contestants.js';
import { createSim } from '../../src/game/sim.js';
import { LOOK_ROUND, createFairCall } from '../../src/shell/fairCall.js';
import { local, stepFor } from './helpers.mjs';

function arriveOn(floor) {
  const sim = createSim({ seed: 'call', floor });
  const screen = { free: true };
  let opened = 0;
  const call = createFairCall({ sim, free: () => screen.free, open: () => { opened += 1; } });
  call.arrive();
  return { sim, screen, opened: (seconds) => { stepFor(sim, seconds); call.sync(); return opened; } };
}

test('the Career Fair opens for an unsigned contestant, after a look round, and once', () => {
  const { opened } = arriveOn(3);
  assert.equal(opened(LOOK_ROUND / 2), 0);
  assert.equal(opened(LOOK_ROUND), 1);
  assert.equal(opened(5), 1);
});

test('it waits for the screen to be free and for the contestant to be in its room', () => {
  const { sim, screen, opened } = arriveOn(3);
  screen.free = false;
  assert.equal(opened(LOOK_ROUND * 2), 0);
  screen.free = true;
  const { body } = local(sim);
  const { x, z } = body;
  const { stairs } = sim.floor.interactables;
  body.setPosition(stairs.x, stairs.z);
  assert.equal(opened(0.1), 0);
  body.setPosition(x, z);
  assert.equal(opened(0.1), 1);
});

test('it never opens on Floors 1 and 2, nor for somebody who has signed', () => {
  for (const floor of [1, 2]) assert.equal(arriveOn(floor).opened(LOOK_ROUND * 2), 0);
  const { sim, opened } = arriveOn(3);
  changeSheet({ game: sim.game, events: sim.game.events }, local(sim), { ...local(sim).sheet, cls: 'bouncer' });
  assert.equal(opened(LOOK_ROUND * 2), 0);
});

test('in a rehearsal it opens for each contract that is wanting, as on the floor it stands for, and at no other', () => {
  for (const [signsAs, cls, times] of [[12, 'bouncer', 1], [15, 'bouncer', 1], [18, null, 1], [13, 'bouncer', 0]]) {
    const contestant = { name: 'Pat', race: 'human', look: { body: 1, color: 2 }, cls, level: 51 };
    const sim = createSim({ seed: 'call', fixture: true, signsAs, contestant });
    let opened = 0;
    const call = createFairCall({ sim, free: () => true, open: () => { opened += 1; } });
    call.arrive();
    for (let i = 0; i < 3; i += 1) { stepFor(sim, LOOK_ROUND); call.sync(); }
    assert.equal(opened, times, `${signsAs} ${cls}`);
  }
});
