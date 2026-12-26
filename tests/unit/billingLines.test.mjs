// What Clause says of the running order of Floor 15, against the events that say who has what.

import test from 'node:test';
import assert from 'node:assert/strict';

import { BILLING_EVENTS, createBillingTeller } from '../../src/shell/billingLines.js';
import { CLAUSE_LINES, clauseLine } from '../../src/shell/clauseLines.js';
import { givesWay } from '../../src/shell/clauseStrip.js';

const rooms = [{ id: 0, name: 'The Landing Field' }, { id: 1, name: 'The Fold' }, { id: 2, name: 'The Mill' }];
const KINDS = { a_star: { name: 'Some Star' } };
const floor = (to = 2) => ({ billing: { van: { to } }, rooms, bossName: 'The Other Host' });
const HEADLINERS = ['flock', 'mill', 'bean'];

/** Every way that a line of an event is worded, with the names in it. */
const wordings = ({ event, vars }) => CLAUSE_LINES[event].map((_, i) => clauseLine(event, i, { name: 'Pat', ...vars }));

test('every event that is told of has a line, with every name in it filled in', () => {
  const tell = createBillingTeller(KINDS);
  const events = [
    ['actWon', { roomId: 1, by: 'ours' }], ['actWon', { roomId: 1, by: 'theirs' }], ['actWon', { roomId: 1, by: 'ours' }],
    ['crewPutOut', { roomId: 1 }], ['vanWaits', { roomId: 2 }], ['starEnters', { roomId: 1, kind: 'a_star' }],
    ...HEADLINERS.flatMap((act) => ['ours', 'theirs'].map((by) => ['headlinerWorked', { act, by }])),
  ];
  assert.deepEqual([...new Set(events.map(([type]) => type))].sort(), [...BILLING_EVENTS].sort());
  for (const to of [2, null]) {
    for (const [type, event] of events) {
      if (type === 'vanWaits' && to === null) continue; // There is no van to wait.
      const line = tell(type, event, floor(to));
      assert.ok(CLAUSE_LINES[line.event]?.length, line.event);
      for (const said of wordings(line)) assert.ok(!/[{}]|undefined|null/.test(said) && said.length <= 135, said);
    }
  }
});

test('a place lost is named, with where the van goes next, and one won back is known for it', () => {
  const tell = createBillingTeller(KINDS);
  assert.equal(tell('actWon', { roomId: 1, by: 'ours' }, floor()).event, 'actWon.ours');
  const lost = tell('actWon', { roomId: 1, by: 'theirs' }, floor());
  assert.equal(lost.event, 'actWon.theirs');
  assert.ok(wordings(lost).every((said) => /the fold/i.test(said)));
  assert.equal(tell('actWon', { roomId: 1, by: 'ours' }, floor()).event, 'actWon.back');
  assert.equal(tell('actWon', { roomId: 1, by: 'ours' }, floor()).event, 'actWon.ours', 'once');
});

test('with nothing left to take, no line sends the van anywhere', () => {
  const tell = createBillingTeller(KINDS);
  assert.equal(tell('actWon', { roomId: 1, by: 'theirs' }, floor(null)).event, 'actWon.last');
  assert.equal(tell('crewPutOut', { roomId: 1 }, floor(null)).event, 'crewPutOut.last');
  for (const event of ['actWon.last', 'crewPutOut.last']) assert.ok(CLAUSE_LINES[event].every((line) => !line.includes('{other}')), event);
});

test('of what happens on one step, the change that matters most keeps the line', () => {
  for (const event of ['actWon.theirs', 'actWon.last', 'crewPutOut', 'crewPutOut.last', 'starEnters']) {
    for (const lesser of ['actWon.ours', 'actWon.back', 'roomCleared', 'vanWaits', 'headlinerWorked.flock.ours']) assert.ok(!givesWay(event, lesser), `${lesser} over ${event}`);
  }
  assert.ok(!givesWay('actWon.ours', 'vanWaits'));
});

test('what a headliner does over and over is told of once, and who it is done to is named', () => {
  const tell = createBillingTeller(KINDS);
  assert.ok(tell('headlinerWorked', { act: 'mill', by: 'ours' }, floor()).once && !tell('actWon', { roomId: 1, by: 'ours' }, floor()).once);
  assert.ok(wordings(tell('headlinerWorked', { act: 'mill', by: 'ours' }, floor())).every((said) => said.includes('The Other Host')));
});

test('both bosses have a line of their own, coming and going', () => {
  for (const kind of ['the_warm_up', 'the_other_host']) for (const when of ['bossLive', 'bossCleared']) assert.ok(CLAUSE_LINES[`${when}.${kind}`]?.length, `${when}.${kind}`);
});
