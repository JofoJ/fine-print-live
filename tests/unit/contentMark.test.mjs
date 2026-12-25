import test from 'node:test';
import assert from 'node:assert/strict';

import { contentMark, contents, markOf } from '../../src/game/contentMark.js';
import { GEAR, ITEMS, PARCELS, RACES, SKILLS } from '../../src/game/content/index.js';
import { FORMATS } from '../../src/game/content/live/formats.js';
import { FAVOURS, PEOPLE } from '../../src/game/content/live/people/index.js';
import { SEGMENTS } from '../../src/game/content/live/segments.js';
import { SPONSORS } from '../../src/game/content/live/sponsors.js';
import { MAX_LEVEL, newSheet } from '../../src/game/sheet.js';
import { SAVE_VERSION, newWorld } from '../../src/game/worldSave.js';

test('the mark is a short string, and the same each time', () => {
  assert.match(contentMark(), /^[0-9a-z]{1,7}$/);
  assert.equal(contentMark(), contentMark());
  assert.equal(markOf(contents()), contentMark());
});

test('it is made from what a sheet and a record can hold', () => {
  const held = contents();
  const tables = {
    gear: GEAR, items: ITEMS, skills: SKILLS, races: RACES, parcels: PARCELS, sponsors: SPONSORS, formats: FORMATS,
    segments: SEGMENTS, people: PEOPLE, favours: FAVOURS, sheet: newSheet(), world: newWorld('7'),
  };
  for (const [name, table] of Object.entries(tables)) assert.deepEqual(held[name], Object.keys(table), name);
  // A record that is not live is dropped from what is worn, slotted, picked or signed.
  for (const name of ['liveGear', 'liveItems', 'liveSkills', 'classes', 'perks']) assert.ok(held[name].length > 0, name);
  assert.deepEqual(held.liveGear, Object.keys(GEAR).filter((id) => GEAR[id].live));
  assert.ok(held.rooms.includes('1: Suggestions') && held.rooms.includes('3: The Big Top'));
  assert.deepEqual(held.version, [SAVE_VERSION]);
  assert.deepEqual(held.levels, [MAX_LEVEL]);
});

test('one more of anything changes it: an id, a field of a sheet, a room', () => {
  const held = contents();
  const marks = Object.keys(held).map((name) => markOf({ ...held, [name]: [...held[name], 'added_later'] }));
  assert.equal(new Set([contentMark(), ...marks]).size, marks.length + 1);
});

test('one fewer changes it, and so does a new name', () => {
  const held = contents();
  const [first, ...rest] = held.gear;
  assert.notEqual(markOf({ ...held, gear: rest }), contentMark());
  assert.notEqual(markOf({ ...held, gear: [`${first}_2`, ...rest] }), contentMark());
});

test('another highest level changes it', () => {
  assert.notEqual(markOf({ ...contents(), levels: [50] }), contentMark());
});

test('the order of a table does not', () => {
  const held = contents();
  const turned = Object.fromEntries(Object.entries(held).map(([name, ids]) => [name, [...ids].reverse()]));
  assert.equal(markOf(turned), contentMark());
  assert.deepEqual(held, contents()); // Nothing given is sorted in place.
});
