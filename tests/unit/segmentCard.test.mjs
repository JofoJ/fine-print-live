// The card at a segment's sign, the hint over it, and the news a partner gets of a yes.

import test from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../../src/core/events.js';
import { pressHint } from '../../src/render/hud/stationSigns.js';
import { listenForNews } from '../../src/shell/notify.js';
import { SEGMENT_TUNING } from '../../src/game/content/live/segments.js';
import { offerCard, playCard } from '../../src/shell/segmentCard.js';

const person = (id, name, x = 0, alive = true) => ({ id, name, sheet: { gold: 100 }, body: { id, x, z: 0, alive, dead: !alive } });
const [ana, ben] = [person('c1', 'Ana'), person('c2', 'Ben')];
const sign = (agreed = [], segment = 'wager') => ({ id: 'sign', kind: 'sign-up', segment, roomId: 3, x: 0, z: 0, closedTo: [], agreed });
const card = (at, who, contestants) => offerCard({ sign: at, floor: 1, contestant: who, contestants });

test('the card says who is in and who it waits for', () => {
  const both = [ana, ben];
  assert.equal(card(sign(), ana, both).agreed, 'It starts when you and Ben agree.');
  assert.equal(card(sign(['c1']), ana, both).agreed, 'You are in. Waiting for Ben.');
  assert.equal(card(sign(['c1']), ben, both).agreed, 'Ana is in. Waiting for you.');
  assert.match(card(sign(['c1']), ana, both).press, /^Take it back/);
  assert.match(card(sign(['c1']), ben, both).press, /^Agree/);
  assert.equal(card(sign(['c1']), ana, [ana, person('c2', 'Ben', 0, false)]).agreed, 'You are in. Waiting for Ben. Ben cannot agree while down.');
  assert.equal(card(sign(['c1', 'c2']), person('c3', 'Cy'), [...both, person('c3', 'Cy')]).agreed, 'Ana and Ben are in. Waiting for you.');
});

test('alone, and where each signs for themselves, nobody is waited for', () => {
  assert.deepEqual([card(sign(), ana, [ana]).agreed, card(sign(), ana, [ana]).press], [null, 'Start. Or walk on.']);
  assert.deepEqual([card(sign([], 'liability'), ana, [ana, ben]).agreed, card(sign([], 'liability'), ana, [ana, ben]).press], [null, 'Sign. Or walk on.']);
  assert.equal(pressHint(sign()), 'E  START');
  assert.equal(pressHint(sign(), { id: 'c1', alone: false }), 'E  AGREE');
  assert.equal(pressHint(sign(['c1']), { id: 'c1', alone: false }), 'E  TAKE IT BACK');
  assert.equal(pressHint(sign([], 'liability'), { id: 'c1', alone: false }), 'E  SIGN');
});

test('a partner far off hears of a yes and where, and one taken back is dropped', () => {
  const events = new EventBus();
  const told = [];
  const dropped = [];
  const far = person('c2', 'Ben', 30);
  const game = { events, contestants: [ana, far], local: () => far, floorNumber: 1 };
  listenForNews({ game, notices: { push: (notice) => told.push(notice), drop: (kind) => dropped.push(kind) }, isMe: ({ id }) => id === 'c2' });
  const yes = { segment: 'hold', roomId: 3, room: 'Conference Room B', x: 0, z: 0 };
  events.emit('segmentAgreed', { id: 'c1', ...yes });
  assert.deepEqual([told[0].title, told[0].text], ['Ana is in. Are you?', 'Hold the Shot, in Conference Room B. It takes your agreement at the sign.']);
  events.emit('segmentWithdrawn', { id: 'c1', segment: 'hold', roomId: 3 });
  assert.deepEqual(dropped, ['agree']);
  far.body.x = 1;
  events.emit('segmentAgreed', { id: 'c1', ...yes });
  events.emit('segmentAgreed', { id: 'c2', ...yes });
  assert.equal(told.length, 1, 'by the sign the card has said so');
});

test('each play says how far it is, and hurries when it matters', () => {
  const said = (id, state) => {
    const { goal, clock, count, share, hurry } = playCard({ segment: { id, phase: 'play', left: 20.2, ...state }, floor: 1, alive: 0 });
    return [goal, clock, count, share, hurry];
  };
  assert.deepEqual(said('delivery', { done: 1, box: { by: null } }).slice(1), ['21 s', '1 of 4 delivered', 0.25, true]);
  assert.equal(said('delivery', { done: 1, box: { by: 'c1' } })[4], false);
  assert.deepEqual(said('rows', { beat: 3, caught: 0 }).slice(1), ['4 of 12', 'Nobody caught', 0.25, false]);
  assert.deepEqual(said('rows', { beat: 11, caught: 3 }).slice(1, 3), ['12 of 12', `Caught 3, and ${SEGMENT_TUNING.rows.misses} is the most`]);
  assert.deepEqual(said('runner', { caught: 1, runner: { breath: 1, bolt: 0 } }).slice(1), ['21 s', '1 of 5 catches', 0.2, false]);
  assert.equal(said('runner', { caught: 1, runner: { breath: 0, bolt: 0 } })[4], true, 'now it can be caught');
  assert.deepEqual(said('recital', { showing: true, order: [0, 1, 2], step: 0, round: 0 }), ['Watch the order', '21 s', 'Round 1 of 3', 0, false]);
  assert.deepEqual(said('recital', { showing: false, order: [0, 1, 2, 3], step: 1, round: 1 }), ['Now step on them in that order', '21 s', 'Round 2 of 3', 0.25, false]);
});
