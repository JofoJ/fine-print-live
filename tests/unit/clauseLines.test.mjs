import test from 'node:test';
import assert from 'node:assert/strict';

import { PLAYS } from '../../src/game/plays/index.js';
import { CLAUSE_LINES, clauseLine } from '../../src/shell/clauseLines.js';

test('lines take turns, and come round again', () => {
  const { roomLive } = CLAUSE_LINES;
  assert.equal(clauseLine('roomLive', 0), roomLive[0]);
  assert.equal(clauseLine('roomLive', 1), roomLive[1]);
  assert.equal(clauseLine('roomLive', roomLive.length), roomLive[0]);
});

test('what has no line says nothing', () => {
  assert.equal(clauseLine('tick'), null);
  assert.equal(clauseLine('toString'), null);
});

test('every line is short enough to read, and leaves no blank to fill in', () => {
  const longest = { name: 'W'.repeat(26), monster: 'The Regional Manager', cls: 'Contingency Planner' };
  for (const [event, lines] of Object.entries(CLAUSE_LINES)) {
    lines.forEach((written, i) => {
      assert.ok(written.length <= 125, `${event}: ${written}`);
      assert.doesNotMatch(clauseLine(event, i, longest), /[{}]/);
    });
  }
});

test('every play opens with lines of its own', () => {
  for (const id of Object.keys(PLAYS)) assert.ok(CLAUSE_LINES[`segmentStarted.${id}`]?.length >= 2, id);
});

test('a monster\'s "The" is small in the middle of a sentence', () => {
  const monster = 'The Regional Manager';
  const at = (start) => CLAUSE_LINES.bossLive.findIndex((line) => line.startsWith(start));
  assert.match(clauseLine('bossLive', at('{monster}'), { monster }), /^The Regional/);
  assert.match(clauseLine('bossLive', at('All liability'), { monster }), /for the Regional Manager ends/);
});

test('a class takes the article its name asks for', () => {
  const signed = (cls) => clauseLine('classSigned', 0, { name: 'Pip', cls });
  assert.match(signed('Electrician'), /now an Electrician\./);
  assert.match(signed('Bouncer'), /now a Bouncer\./);
});

test('a block and a gang keep their "The", small in the middle of a sentence', () => {
  const names = { block: 'The Wash', gang: 'The Void Warranties' };
  assert.match(clauseLine('blockTaken', 0, names), /^The Wash is now yours/);
  assert.match(clauseLine('blockTaken', 1, names), /^Title to the Wash has/);
  assert.match(clauseLine('raidCalled', 0, names), /title to the Wash is disputed by the Void Warranties\./);
  assert.match(clauseLine('raidCalled', 0, { ...names, gang: 'Exact Change' }), /disputed by Exact Change\./);
});
