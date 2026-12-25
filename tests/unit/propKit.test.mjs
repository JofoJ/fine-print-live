// What the Prop Master has out: chosen from the bosses a run has beaten, by its record and its seed.

import test from 'node:test';
import assert from 'node:assert/strict';

import { LIVE_MONSTERS, moveOf } from '../../src/game/content/live/monsters.js';
import { MOST, PROPS, STOCK, kitFrom } from '../../src/game/propKit.js';

const FULL = [
  'f1:beat:performance_review', 'f1:beat:regional_manager', 'f2:beat:mall_cop', 'f2:beat:combo_meal', 'f3:beat:ride_operator', 'f3:beat:ringmaster',
  'f4:beat:the_index', 'f4:beat:head_librarian', 'f5:beat:customs_officer', 'f5:beat:autopilot', 'f6:beat:toll_troll', 'f6:beat:chairdragon',
  'f7:beat:factory_reset', 'f7:beat:kingpin', 'f3:cleared:the_midway', 'f1:favour:desmond_papers:done',
];
const floorOf = (kind) => FULL.find((entry) => entry.endsWith(`:${kind}`)).slice(0, 2);

test('with nobody beaten he has the stock props', () => {
  assert.deepEqual(kitFrom([], 'run'), [...STOCK]);
  assert.deepEqual(kitFrom(['f3:cleared:the_midway'], 'run'), [...STOCK]);
});

test('one beaten boss is in the kit, and the stock fills it up to as many as the stock is', () => {
  const kit = kitFrom(['f4:beat:head_librarian'], 'run');
  assert.equal(kit[0], 'head_librarian');
  assert.equal(kit.length, STOCK.length);
  assert.deepEqual(kitFrom(['f3:beat:ringmaster'], 'run').toSorted(), [...STOCK].toSorted(), 'and nobody is in it twice');
});

test('a full record gives as many as he can carry, each from another floor, and all of them beaten', () => {
  for (let seed = 0; seed < 40; seed += 1) {
    const kit = kitFrom(FULL, seed);
    assert.equal(kit.length, MOST);
    assert.equal(new Set(kit.map(floorOf)).size, MOST);
  }
});

test('every boss there is a prop of is out in some run', () => {
  const seen = new Set();
  for (let seed = 0; seed < 200; seed += 1) for (const kind of kitFrom(FULL, seed)) seen.add(kind);
  assert.equal(seen.size, FULL.filter((entry) => entry.includes(':beat:')).length);
});

test('it is the same for the same run, however the record is ordered, and leaves the record alone', () => {
  const record = Object.freeze([...FULL]);
  assert.deepEqual(kitFrom(record, 'run'), kitFrom([...FULL].reverse(), 'run'));
});

test('who there is no prop of is passed over', () => {
  assert.deepEqual(kitFrom(['f9:beat:somebody_new', 'f8:beat:prop_master', 'nonsense', 'f3:beat:constructor'], 'run'), [...STOCK]);
});

test('every prop is a move of his, marked with the boss it is from, and every marked move is a prop', () => {
  for (const [kind, moveId] of Object.entries(PROPS)) assert.equal(moveOf('prop_master', moveId)?.prop, kind);
  const marked = LIVE_MONSTERS.prop_master.moves.filter(({ prop }) => prop).map(({ id }) => id);
  assert.deepEqual(marked.toSorted(), Object.values(PROPS).toSorted());
});

test('every boss of the floors above has a prop', () => {
  const bosses = Object.values(LIVE_MONSTERS).filter(({ boss, floor }) => boss && floor < 8).map(({ id }) => id);
  for (const id of bosses) assert.ok(Object.hasOwn(PROPS, id), id);
});
