// The residents of Lesser Haven, who are met three times: Floors 3, 6 and 9.

import test from 'node:test';
import assert from 'node:assert/strict';
import { FAVOURS, PEOPLE, personMark } from '../../src/game/content/live/people/index.js';
import { HAVEN_PEOPLE, HAVEN_PLACES, HAVEN_STANDS } from '../../src/game/content/live/people/lesserHaven.js';
import { favourEntry } from '../../src/game/record.js';
import { nextWords } from '../../src/game/talk.js';

const VISITS = [3, 6, 9];
const factsOn = (floor, facts = {}) => ({
  record: [], isCleared: () => false, floor, race: 'human', cls: null, held: [], health: 1, talked: 0, moved: false, company: false, deaths: 0,
  favourState: () => 'gone', ...facts,
});
const entryOf = ({ id, floor }) => favourEntry(floor, id);

test('ten residents, each with something new to say on each of three visits', () => {
  assert.equal(HAVEN_PEOPLE.length, 10);
  for (const person of HAVEN_PEOPLE) {
    assert.equal(PEOPLE[person.id], person);
    assert.deepEqual(personMark(person.id, { facing: 1 }), { kind: 'person', id: person.id, name: person.name, facing: 1 });
    for (const floor of VISITS) {
      assert.match(nextWords(person, factsOn(floor)).group.id, new RegExp(`^f${floor}_`), `${person.id} on ${floor}`);
      assert.ok(nextWords({ idle: person.idle }, factsOn(floor))?.idle, `${person.id} has nothing small to say on ${floor}`);
    }
  }
});

test('each has a place in the town, and no two the same one', () => {
  assert.deepEqual(Object.keys(HAVEN_PLACES).sort(), HAVEN_PEOPLE.map(({ id }) => id).sort());
  const places = Object.values(HAVEN_PLACES);
  assert.equal(new Set(places.map(({ spot }) => spot)).size, places.length);
  assert.ok(places.every(({ where }) => where));
});

test('what was done for them on an earlier visit is remembered on a later one', () => {
  const favours = Object.values(FAVOURS).filter(({ from }) => from.startsWith('haven_'));
  assert.deepEqual(VISITS.map((floor) => favours.filter((favour) => favour.floor === floor).length), [3, 2, 1]);
  for (const favour of favours.filter(({ floor }) => floor < 9)) {
    const words = (record) => nextWords(PEOPLE[favour.from], factsOn(9, { record })).group.id;
    assert.notEqual(words([entryOf(favour)]), words([]), `${favour.from} has forgotten ${favour.name}`);
  }
});

test('who stands with the contestants on Floor 9 is whoever was done a favour', () => {
  for (const { person, record, brings } of HAVEN_STANDS) {
    const favour = Object.values(FAVOURS).find((each) => entryOf(each) === record);
    assert.equal(favour?.from, person);
    assert.ok(brings);
  }
});
