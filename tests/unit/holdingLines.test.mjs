// What Clause says of the greens of Floor 12, against the events that say what became of them.

import test from 'node:test';
import assert from 'node:assert/strict';

import { CLAUSE_LINES, clauseLine } from '../../src/shell/clauseLines.js';
import { HOLDING_EVENTS, holdingLine } from '../../src/shell/holdingLines.js';

const ROOMS = [{ id: 0, name: 'Lesser Haven' }, { id: 1, name: 'The Lower Green' }, { id: 2, name: 'Keepside Green' }, { id: 3, name: 'Makeshift Green' }];
const EVENTS = [
  ['noticeServed', { greens: [1, 2], seconds: 75 }],
  ['noticeAnswered', { roomId: 1 }],
  ['greenHeld', { roomId: 2, by: 'contestants' }],
  ['greenHeld', { roomId: 2, by: 'neighbours' }],
  ['greenLost', { roomId: 3 }],
  ['greenRetaken', { roomId: 3 }],
  ...['weather', 'spot', 'crane'].map((machine) => ['machineStarted', { machine, roomId: 1 }]),
];

test('every event of the towns has a line, and says which green it is about', () => {
  assert.deepEqual([...new Set(EVENTS.map(([type]) => type))].sort(), [...HOLDING_EVENTS].sort());
  for (const [type, event] of EVENTS) {
    const { event: line, vars } = holdingLine(type, event, ROOMS);
    assert.ok(CLAUSE_LINES[line], line);
    for (const i of CLAUSE_LINES[line].keys()) {
      const said = clauseLine(line, i, vars);
      if (type === 'machineStarted') continue;
      for (const roomId of event.greens ?? [event.roomId]) assert.ok(said.toLowerCase().includes(ROOMS[roomId].name.toLowerCase()), said);
    }
  }
});

test('a green keeps its "The" small in the middle of a sentence, and large at the start of one', () => {
  const said = ({ event, vars }, i) => clauseLine(event, i, vars);
  assert.match(said(holdingLine('greenLost', { roomId: 1 }, ROOMS), 0), /^The Lower Green has/);
  assert.match(said(holdingLine('greenLost', { roomId: 1 }, ROOMS), 1), /of the Lower Green has/);
  assert.match(said(holdingLine('noticeServed', { greens: [2, 1] }, ROOMS), 0), /Keepside Green and the Lower Green\./);
});

test('held by hand and held by the neighbours are not told in the same words', () => {
  const lines = ['contestants', 'neighbours'].map((by) => CLAUSE_LINES[holdingLine('greenHeld', { roomId: 1, by }, ROOMS).event]);
  assert.notDeepEqual(lines[0], lines[1]);
  assert.ok(lines[1].every((line) => /neighbours|live there/.test(line)));
});

test('both bosses are announced in lines of their own', () => {
  for (const kind of ['second_in_possession', 'the_receiver']) assert.ok(CLAUSE_LINES[`bossLive.${kind}`]?.length, kind);
});
