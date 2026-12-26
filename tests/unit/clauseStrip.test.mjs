// What Clause says over what: the strip has room for one line.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { givesWay } from '../../src/shell/clauseStrip.js';

test('a line gives way to one that matters as much or more, and to no other', () => {
  assert.equal(givesWay('roomLive', 'combo'), false);
  assert.equal(givesWay('roomLive', 'bossLive'), true);
  assert.equal(givesWay('segmentOffered', 'rested'), true);
});

test('what the tide does is said only where nothing else is, and a boss who steps out never talks over a warning', () => {
  for (const event of ['tideTurned', 'causewayRidden']) {
    for (const shown of ['roomLive', 'hardshipLive', 'bossLive', 'riderLive', 'bossPhase', 'bossEbbed']) assert.equal(givesWay(shown, event), false, `${event} over ${shown}`);
  }
  for (const event of ['bossEbbed', 'bossReturned']) {
    for (const shown of ['roomLive', 'hardshipLive', 'bossLive']) assert.equal(givesWay(shown, event), false, `${event} over ${shown}`);
    assert.equal(givesWay('tideTurned', event), true);
  }
});

test('what a switch does is said only where nothing else is, and a boss with a line of its own has it heard', () => {
  for (const event of ['switchThrown', 'switchHeld', 'slammed.monster', 'slammed.contestant']) {
    for (const shown of ['roomLive', 'hardshipLive', 'bossLive', 'bossLive.mission_control', 'countOut']) assert.equal(givesWay(shown, event), false, `${event} over ${shown}`);
  }
  assert.equal(givesWay('bossLive.mission_control', 'countOut'), false);
  assert.equal(givesWay('roomLive', 'bossLive.life_support'), true);
  assert.equal(givesWay('hardshipLive', 'bossLive.life_support'), false);
});

test('whoever is put on the cart is told of the cart, and not only that they stood up', () => {
  // Both are said on one tick, the cart first: neighbours.js, and then the show's.
  assert.equal(givesWay('neighbour.cart', 'stoodUp'), false);
  assert.equal(givesWay('neighbour.cart', 'contestantDied'), true);
});

test('a notice is heard over whatever is up, and what became of a green is not talked over by the room it was won in', () => {
  for (const shown of ['roomLive', 'roomCleared', 'machineStarted.spot', 'greenHeld.neighbours']) assert.equal(givesWay(shown, 'noticeServed'), true, shown);
  for (const line of ['greenHeld.contestants', 'greenRetaken', 'greenLost', 'machineStarted.crane']) assert.equal(givesWay(line, 'roomCleared'), false, line);
  // Both ends of a notice are told of on one tick. Of one held and one lost, the lost one is news.
  assert.equal(givesWay('greenLost', 'greenHeld.neighbours'), false);
  assert.equal(givesWay('greenHeld.contestants', 'greenLost'), true);
});
