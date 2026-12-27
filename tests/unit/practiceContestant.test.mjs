// The practice room's address: who it asks for, and the monsters it stands in the room.

import test from 'node:test';
import assert from 'node:assert/strict';

import { practiceContestant } from '../../src/shell/practiceContestant.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { local, practiceSim, stepFor } from './helpers.mjs';

const LOOK = { body: 1, color: 2 };
const read = (query) => practiceContestant(new URLSearchParams(query));
const NOTHING = { race: null, cls: null, second: null, level: 1, gear: [], monsters: 0, foes: [] };

/** The practice room as this address opens it for a guest. */
function open(query) {
  const { race, cls, level, gear, monsters } = read(query);
  return createSim({
    seed: 'address', fixture: true, monsters,
    contestant: { name: 'Contestant', race, look: LOOK, cls, level, gear },
  });
}

test('the address gives a race, a class and a level', () => {
  assert.deepEqual(read('fixture=test-room&race=human&class=electrician&level=22'),
    { ...NOTHING, race: 'human', cls: 'electrician', level: 22 });
  assert.deepEqual(read(''), NOTHING);
  assert.deepEqual(read('race=%20human%20&class=%20electrician%20'), { ...NOTHING, race: 'human', cls: 'electrician' });
});

test('an id that is not live, or not the table\'s own, is nothing', () => {
  for (const id of ['constructor', '__proto__', 'toString', 'hasOwnProperty', '', 'Human']) {
    assert.deepEqual(read(`race=${id}&class=${id}&gear=${id}`), NOTHING, id);
  }
  for (const cls of ['dog_walker']) assert.equal(read(`class=${cls}`).cls, null, cls);
  // A race the content has and no contestant starts as.
  assert.equal(read('race=roadside_possum').race, null);
});

test('a second class needs a first, and is another', () => {
  assert.deepEqual([read('class=courier&second=bouncer').cls, read('class=courier&second=bouncer').second], ['courier', 'bouncer']);
  for (const query of ['second=bouncer', 'class=courier&second=courier', 'class=courier&second=dog_walker', 'class=courier']) {
    assert.equal(read(query).second, null, query);
  }
});

test('a level is a whole number held to 1 to 99, and anything else is 1', () => {
  const levels = {
    abc: 1, '': 1, '-5': 1, 0: 1, 9999: 99, 3.5: 1, '1e1': 1, '0x10': 1, ' 7': 1, '%2B7': 7, 50: 50, 2: 2,
    '99999999999999999999999': 99,
  };
  for (const [text, level] of Object.entries(levels)) assert.equal(read(`level=${text}`).level, level, text);
  assert.equal(read('other=1').level, 1);
});

test('foes are kinds of live monster, four at most, and stand there alone', () => {
  assert.deepEqual(read('foe=ringmaster').foes, ['ringmaster']);
  assert.deepEqual(read('foe=skeleton,constructor,,slush').foes, ['slush']);
  assert.equal(read(`foe=${Array(9).fill('intern')}`).foes.length, 4);
  const sim = createSim({ seed: 'address', fixture: true, foes: ['slush', 'neon_sign'] });
  assert.deepEqual([...sim.combat.targets.values()].map(({ kind }) => kind), ['slush', 'neon_sign']);
  assert.throws(() => createSim({ seed: 'address', fixture: true, foes: ['constructor'] }), TypeError);
});

test('monsters is a whole number held to 0 to 4, and anything else is 0', () => {
  const counts = { abc: 0, '': 0, '-1': 0, 0: 0, 1: 1, 3: 3, 4: 4, 9: 4, 2.5: 0, 'NaN': 0, Infinity: 0 };
  for (const [text, count] of Object.entries(counts)) assert.equal(read(`monsters=${text}`).monsters, count, text);
});

test('gear is the live ids between the commas', () => {
  assert.deepEqual(read('gear=ember_charm,nothing,medic_badge,constructor').gear, ['ember_charm', 'medic_badge']);
  assert.deepEqual(read('gear=%20support_rock%20,,support_rock').gear, ['support_rock', 'support_rock']);
  assert.deepEqual(read('gear=map_scrap').gear, []);
});

test('whatever the address says, the room opens', () => {
  const queries = [
    'race=human&class=electrician&level=22&monsters=4&gear=ember_charm,medic_badge',
    'race=constructor&class=__proto__&level=abc&monsters=abc&gear=constructor',
    'level=-5&gear=,,,', 'level=9999&class=electrician', 'level=3.5&race=gargoyle',
  ];
  for (const query of queries) assert.doesNotThrow(() => open(query), query);
});

test('level 1 with nothing else is as no address, and anything given earns its own', () => {
  assert.equal(local(open('level=1')).derived.known.length, local(practiceSim({ sandbox: true })).derived.known.length);
  assert.ok(local(open('class=electrician')).derived.known.length < 6);
});

// ---- The monsters -----------------------------------------------------------------

const room = (monsters) => createSim({ seed: 'monsters', fixture: true, ...(monsters !== undefined && { monsters }) });
const standing = (sim) => [...sim.floor.enemies.enemies.values()].map(({ kind, x, z, alive }) => ({ kind, x, z, alive }));
const PLACES = [[-2.5, 2.5], [2.5, 1.5], [0.5, -3.6], [-4.8, -1.4]];
const skeletons = (count) => PLACES.slice(0, count).map(([x, z]) => ({ kind: 'skeleton', x, z, alive: true }));

test('that many skeletons stand at their places, clear of the start, the dummies and the walls', () => {
  for (let count = 0; count <= 4; count += 1) assert.deepEqual(standing(room(count)), skeletons(count), `${count}`);
  const sim = room(4);
  for (const { x, z } of sim.floor.enemies.enemies.values()) {
    assert.ok(Math.hypot(x, z) >= 2.5, `${x}, ${z} by the start`);
    for (const dummy of sim.floor.dummies) assert.ok(Math.hypot(x - dummy.x, z - dummy.z) >= 1.5, `${x}, ${z}`);
    assert.ok(sim.collision.isFree(x, z, 0.5), `${x}, ${z} in something`);
  }
});

test('they stand again when the floor restarts', () => {
  const sim = room(3);
  for (const skeleton of sim.floor.enemies.enemies.values()) {
    sim.combat.hurt(skeleton, { amount: 999, type: 'blunt', x: 0, z: 0, bypassGuard: true });
  }
  stepFor(sim, 1);
  assert.deepEqual(standing(sim).filter(({ alive }) => alive), []);
  sim.restartFloor();
  assert.deepEqual(standing(sim), skeletons(3));
});

test('with no monsters the room and its hash are what they were', () => {
  const [plain, none] = [room(), room(0)];
  for (const sim of [plain, none]) stepFor(sim, 1);
  assert.equal(hashSim(none), hashSim(plain));
  assert.notEqual(hashSim(room(1)), hashSim(room(0)));
});

test('a room with monsters is deterministic', () => {
  const play = () => {
    const sim = room(4);
    stepFor(sim, 5);
    return hashSim(sim);
  };
  assert.equal(play(), play());
});

test('createSim refuses a count that is not a whole number from 0 to 4', () => {
  for (const monsters of [-1, 5, 1.5, '2', null, NaN]) {
    assert.throws(() => room(monsters), TypeError, String(monsters));
    assert.throws(() => createSim({ seed: 'monsters', monsters }), TypeError, String(monsters));
  }
});

test('a floor gets none of them', () => {
  const [plain, asked] = [createSim({ seed: 'monsters' }), createSim({ seed: 'monsters', monsters: 3 })];
  assert.equal(hashSim(asked), hashSim(plain));
});
