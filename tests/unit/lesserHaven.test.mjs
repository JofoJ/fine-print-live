// The residents of Lesser Haven, who are met on Floors 3, 6, 9 and 12. What is Floor 12's alone is
// in holdingPeople.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLDING_PEOPLE } from '../../src/game/content/live/people/holdingOver.js';
import { FAVOURS, PEOPLE, personMark, residentsOn } from '../../src/game/content/live/people/index.js';
import { HAVEN_PEOPLE, HAVEN_PLACES, HAVEN_STANDS } from '../../src/game/content/live/people/lesserHaven.js';
import { favourEntry } from '../../src/game/record.js';
import { createSim } from '../../src/game/sim.js';
import { nextWords } from '../../src/game/talk.js';
import { roomAtWorld } from '../../src/world/dungeon.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { local, send } from './helpers.mjs';

const VISITS = [3, 6, 9];
const factsOn = (floor, facts = {}) => ({
  record: [], isCleared: () => false, isLight: () => false, greenOf: () => null, second: null, floor, race: 'human', cls: null, held: [], health: 1, talked: 0, moved: false, company: false, deaths: 0,
  favourState: () => 'gone', ...facts,
});
const entryOf = ({ id, floor }) => favourEntry(floor, id);

test('ten residents, each with something new to say on each of four visits', () => {
  assert.equal(HAVEN_PEOPLE.length, 10);
  for (const person of HAVEN_PEOPLE) {
    assert.equal(PEOPLE[person.id], person);
    assert.deepEqual(personMark(person.id, { facing: 1 }), { kind: 'person', id: person.id, name: person.name, facing: 1 });
    for (const floor of [...VISITS, 12]) {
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
  assert.deepEqual(VISITS.map((floor) => favours.filter((favour) => favour.floor === floor).length), [4, 2, 1]);
  for (const favour of favours.filter(({ floor }) => floor < 9)) {
    const words = (record) => nextWords(PEOPLE[favour.from], factsOn(9, { record })).group.id;
    assert.notEqual(words([entryOf(favour)]), words([]), `${favour.from} has forgotten ${favour.name}`);
  }
});

test('four who are met in the town on Floor 6 say something else to whoever they knew on Floor 3', () => {
  const known = ['f3:beat:ringmaster', 'f3:told:believed', ...['haven_letters', 'haven_bell'].map((id) => entryOf(FAVOURS[id]))];
  const inTown = HAVEN_PEOPLE.filter(({ id }) => HAVEN_PLACES[id].spot !== 'bridge_foot' && !HAVEN_PLACES[id].moved?.[6]);
  const first = (person, record) => nextWords(person, factsOn(6, { record })).group.id;
  const who = inTown.filter((person) => first(person, known) !== first(person, [])).map(({ id }) => id);
  assert.deepEqual(who, ['haven_innkeeper', 'haven_post', 'haven_sexton', 'haven_child']);
  // Whoever comes from Floor 3 has beaten the Ringmaster, so one of them always does.
  assert.notEqual(first(PEOPLE.haven_innkeeper, ['f3:beat:ringmaster']), first(PEOPLE.haven_innkeeper, []));
});

test('who stands with the contestants on Floor 9 is whoever was done a favour', () => {
  for (const { person, record, brings } of HAVEN_STANDS) {
    const favour = Object.values(FAVOURS).find((each) => entryOf(each) === record);
    assert.equal(favour?.from, person);
    assert.ok(brings);
  }
});

// ---- Where they stand ----

/** The floors that are a visit to the town so far. */
const BUILT = [...VISITS, 12].filter((floor) => FLOORS[floor]).map((floor) => FLOORS[floor].build({ seed: 'residents' }));
/** How far a door is from the middle of a house's front, as a share of it: countryBuildings.js draws them so. */
const DOORS = { inn: -0.12, cottage: -0.08, shop: 0.3, stone: 0, chapel: 0.27, shack: 0.18 };

/** How far a point is from the nearest point of a road's middle. */
function offRoad({ points }, { x, z }) {
  return Math.min(...points.slice(1).map((b, i) => {
    const a = points[i];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const along = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - a.x - dx * along, z - a.z - dz * along);
  }));
}

test('all ten stand somewhere on every visit, once each, at a spot the map keeps for them', () => {
  for (const { depth, speakers, world } of BUILT) {
    const residents = residentsOn(depth);
    const known = [...HAVEN_PEOPLE, ...(depth === 12 ? HOLDING_PEOPLE : [])];
    assert.deepEqual(residents.map(({ id }) => id).sort(), known.map(({ id }) => id).sort());
    for (const { id, spot } of residents) {
      const [here, ...more] = speakers.filter((speaker) => speaker.id === id);
      assert.ok(here && more.length === 0, `${id} on ${depth}`);
      const { x, z, facing } = world.spots.find((each) => each.id === spot);
      assert.deepEqual([here.x, here.z, here.facing], [x, z, facing], id);
    }
  }
});

test('nobody is in a doorway, in a road, in reach of a station, or on ground that is fought over', () => {
  for (const { depth, speakers, world, rooms, plans } of BUILT) {
    for (const { id, x, z } of speakers.filter((speaker) => PEOPLE[speaker.id])) {
      const who = `${id} on ${depth}`;
      const gapTo = (at) => Math.hypot(at.x - x, at.z - z);
      for (const { stations } of plans.values()) for (const station of stations) assert.ok(gapTo(station) >= 2, `${who}, by the ${station.kind}`);
      for (const { style, name, ...at } of world.buildings) {
        if (!(style in DOORS)) continue;
        assert.ok(gapTo({ x: at.x + at.width * (0.5 + DOORS[style]), z: at.z + at.depth }) >= 1.5, `${who}, in a door of ${name ?? at.id}`);
      }
      for (const road of world.roads) assert.ok(offRoad(road, { x, z }) >= road.half, `${who}, in ${road.name ?? road.id}`);
      for (const room of rooms.filter(({ kind }) => kind === 'sealed')) {
        const [across, along] = [Math.max(room.x - x, x - room.x - room.width, 0), Math.max(room.z - z, z - room.z - room.depth, 0)];
        assert.ok(Math.hypot(across, along) >= 2, `${who}, by ${room.name}`);
      }
      // Whoever is nearest answers a press, so two do not share one place to stand.
      for (const other of speakers) if (other.id !== id) assert.ok(gapTo(other) >= 2, `${who}, by ${other.id}`);
    }
  }
});

/** The name of the room somebody stands in on a visit, or null for one who is out in the country. */
function roomOf(dungeon, who) {
  const { x, z } = dungeon.speakers.find(({ id }) => id === who);
  return roomAtWorld(dungeon, x, z)?.name ?? null;
}

test('on Floor 9 three have gone up to the keep\'s own town, and the shop has its old front back', () => {
  const names = (who) => [roomOf(BUILT[1], who), roomOf(BUILT[2], who)];
  assert.deepEqual(['haven_gateguard', 'haven_ostler', 'haven_post'].map((who) => names(who)[1]), ['Keepside', 'Keepside', 'Keepside']);
  assert.deepEqual(names('haven_shopkeep'), ['The Lower Town', 'Lesser Haven']);
  const there = HAVEN_PEOPLE.filter(({ id }) => roomOf(BUILT[2], id) === 'Lesser Haven');
  assert.equal(there.length, 6, 'one is at the bridge');
});

test('a year of the association has moved three of them, and the rest still have a door of their own', () => {
  const placeOn = (floor) => Object.fromEntries(residentsOn(floor).map(({ id, spot }) => [id, spot]));
  const [then, now] = [placeOn(3), placeOn(6)];
  const moved = Object.keys(then).filter((id) => then[id] !== now[id]).sort();
  assert.deepEqual(moved.map((id) => [id, now[id]]), [
    ['haven_gateguard', 'estate_gate'], ['haven_ostler', 'chapel_yard'], ['haven_shopkeep', 'swap_shop'],
  ]);
  assert.deepEqual(['haven_ostler', 'haven_shopkeep', 'haven_gateguard', 'haven_bridgewarden', 'haven_innkeeper'].map((who) => roomOf(BUILT[1], who)),
    ['The Lower Town', 'The Lower Town', null, null, 'Lesser Haven']);
});

// ---- Floor 3 ----

const reading = (sim) => sim.floor.interactables.readingOf('c1');
const stateOf = (sim, id) => sim.people.favourState(id, local(sim));

/** Stand by somebody, or a sign, and press on to the end of what is said, or to its question. */
function hear(sim, id) {
  const { x, z } = sim.floor.interactables.speakers.find((speaker) => speaker.id === id);
  const at = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: x + Math.sin(i * Math.PI / 4) * 1.1, z: z + Math.cos(i * Math.PI / 4) * 1.1 }))
    .find((spot) => sim.collision.isFree(spot.x, spot.z, 0.32, { as: 'contestant' }));
  assert.ok(at, `no room beside ${id}`);
  delete sim.floor.interactables.reading.c1;
  local(sim).body.setPosition(at.x, at.z, 0);
  const heard = [];
  for (let i = 0; i < 12; i += 1) {
    local(sim).intent.interactPressed = true;
    sim.game.step();
    const now = reading(sim);
    if (!now) break;
    assert.equal(now.id, id);
    heard.push(now.text);
    if (now.answers) break;
  }
  return heard;
}

/** Give the answer that begins like this. What comes of it may be another question. */
function answer(sim, words) {
  const { id, answers } = reading(sim);
  const { group } = sim.floor.interactables.questionFor('c1');
  const { choice } = answers.find(({ text }) => text.startsWith(words));
  assert.equal(send(sim, { type: 'answer', speaker: id, group, choice }).event, 'commandDone');
}

test('every favour of theirs can be taken on its floor', () => {
  for (const visit of [3, 6, 9]) {
    const sim = createSim({ seed: 'favours', floor: visit });
    for (const { id, floor } of Object.values(FAVOURS)) if (floor === visit) assert.equal(stateOf(sim, id), 'open', id);
  }
});

test('Pim sends whoever believes him to the Lookout, and only a look from then on counts', () => {
  const sim = createSim({ seed: 'pim', floor: 3 });
  assert.equal(hear(sim, 'f3_survey_lookout').length, 2);
  hear(sim, 'haven_child');
  answer(sim, 'I believe you');
  answer(sim, 'I will go up');
  assert.equal(stateOf(sim, 'haven_light'), 'taken');
  hear(sim, 'f3_survey_west');
  assert.equal(stateOf(sim, 'haven_light'), 'taken');
  hear(sim, 'f3_survey_lookout');
  assert.equal(stateOf(sim, 'haven_light'), 'ready');
  hear(sim, 'haven_child');
  assert.equal(stateOf(sim, 'haven_light'), 'done');
  assert.ok(sim.game.record.includes('f3:favour:haven_light:done') && sim.game.record.includes('f3:told:believed'));
});

test('the last of Wren\'s letters is for the broken bridge, and each of the three has something to say to it', () => {
  const sim = createSim({ seed: 'post', floor: 3 });
  const { people } = FAVOURS.haven_letters;
  const { x, z } = sim.floor.interactables.speakers.find(({ id }) => id === people.at(-1));
  const [bridge] = sim.floor.dungeon.world.bridges;
  assert.equal(roomAtWorld(sim.floor.dungeon, x, z), null, 'out of town');
  assert.ok(Math.hypot(bridge.x - x, bridge.z + bridge.depth - z) < 4);
  hear(sim, 'haven_post');
  answer(sim, 'Do you want a hand');
  answer(sim, 'Give them here');
  for (const id of people) {
    const { lines } = PEOPLE[id].groups.find((group) => group.id === 'f3_letter');
    assert.deepEqual(hear(sim, id), lines, id);
  }
  assert.equal(stateOf(sim, 'haven_letters'), 'ready');
  assert.notDeepEqual(hear(sim, 'haven_ostler'), PEOPLE.haven_ostler.groups.find(({ id }) => id === 'f3_letter').lines);
});

test('nobody passes the fair without seeing a shop: one is by where they come in, the cot and the door of the last fight', () => {
  const { floor } = createSim({ seed: 'shop', floor: 3 });
  const { interactables: { stations, doors }, dungeon, layout } = floor;
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const shop = stations.find(({ station, roomId }) => station === 'shop' && roomId === dungeon.startRoomId);
  const cot = stations.find(({ station, roomId }) => station === 'cot' && roomId === dungeon.startRoomId);
  const last = doors.find(({ roomId }) => roomId === dungeon.exitRoomId);
  for (const [what, at, within] of [['the way in', layout.start, 5], ['the cot', cot, 6], ['the Big Top', last, 9]]) assert.ok(gap(shop, at) < within, `${gap(shop, at).toFixed(1)} m from ${what}`);
});

test('nor does anybody on Floor 6: one is by where they come in, by each cot on the hill and near the door of the last fight', () => {
  const { floor: { interactables: { stations, doors }, dungeon, layout } } = createSim({ seed: 'shop', floor: 6 });
  const shops = stations.filter(({ station }) => station === 'shop');
  const toShop = (at) => Math.min(...shops.map(({ x, z }) => Math.hypot(x - at.x, z - at.z)));
  assert.ok(toShop(layout.start) < 9, `${toShop(layout.start)}`);
  for (const cot of stations.filter(({ station, roomId }) => station === 'cot' && roomId !== dungeon.startRoomId)) assert.ok(toShop(cot) < 5);
  assert.ok(toShop(doors.find(({ roomId }) => roomId === dungeon.exitRoomId)) < 13);
});
