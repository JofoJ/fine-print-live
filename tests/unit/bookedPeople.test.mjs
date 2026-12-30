// The people and the words of Floor 15, "Double Booked". What every floor's have in common is asked in
// people.test.mjs, and what the residents say on their other visits in lesserHaven.test.mjs and holdingPeople.test.mjs.
//
// The map is built elsewhere, so everybody is put within reach here, and the running order is made up in the shape
// that billing.js gives it.

import test from 'node:test';
import assert from 'node:assert/strict';

import { GEAR } from '../../src/game/content/index.js';
import {
  BOOKED_FAVOURS, BOOKED_PEOPLE, BOOKED_SIGNS, BOOKED_SIGN_SPOTS, GO, OWN, STAY,
} from '../../src/game/content/live/people/doubleBooked.js';
import { FAVOURS, PEOPLE, residentsOn } from '../../src/game/content/live/people/index.js';
import { clearedEntry } from '../../src/game/record.js';
import { hashSim } from '../../src/game/stateHash.js';
import { THINGS } from '../../src/render/findView.js';
import { buildPerson } from '../../src/render/floorPeople.js';
import { floorSim, joinAt, local } from './helpers.mjs';

const STAGE = 'The Stage of No Strings';
const NEW = BOOKED_PEOPLE.map(({ id }) => id);
const residents = residentsOn(15);
const everybody = residents.map(({ id }) => id);
const old = everybody.filter((id) => !NEW.includes(id));
/** Who speaks for each act. */
const ACTS = {
  flock: 'haven_ostler', mill: 'haven_baker', bean: 'haven_sexton', hedge: 'haven_hedgewitch', troll: 'haven_bridgewarden', armour: 'haven_innkeeper', crier: 'haven_gateguard', band: 'haven_shopkeep',
};
const DONE = ['f3:favour:haven_oats:done', 'f3:favour:haven_letters:done', 'f3:favour:haven_bell:done', 'f3:favour:haven_light:done', 'f6:favour:haven_petition:done', 'f6:favour:haven_toll:done',
  'f6:told:baking', 'f9:favour:haven_page:done', 'f12:favour:haven_register:done', 'f12:favour:haven_spoon:done', 'f12:told:lease', 'f12:told:held_over'];
const wordsOf = (id) => {
  const own = ({ when }) => NEW.includes(id) || when?.floor === 15;
  return { groups: PEOPLE[id].groups.filter(own), idle: PEOPLE[id].idle.filter(own) };
};

/** A contestant on Floor 15 with everybody in reach. `sides` says whose the acts are that are not open. */
function town({ record = [], sides = {}, cleared = [], sheet = {} } = {}) {
  const sim = floorSim();
  sim.game.floorNumber = 15;
  sim.game.record = [...record, ...cleared.map((name) => clearedEntry(15, name))].sort();
  sim.game.billing = { places: Object.keys(ACTS).map((act, i) => ({ act, roomId: 100 + i, by: sides[act] ?? 'open' })), van: { to: null } };
  const { speakers } = sim.floor.interactables;
  for (const { id } of residents) speakers.push({ kind: 'person', id, name: id, x: 0, z: 0, stage: 0, lines: [] });
  const me = local(sim);
  me.sheet = { ...me.sheet, cls: 'electrician', ...sheet };
  const speakerOf = (id) => speakers.find((speaker) => speaker.id === id);
  const say = (id, who = me) => sim.people.begin(who.id, speakerOf(id));
  return {
    sim, me, say, speakerOf,
    /** Somebody asks their question, and has got to the end of it. */
    ask: (id, group) => {
      const words = say(id);
      assert.equal(words.group, group);
      sim.floor.interactables.reply(me.id, speakerOf(id), words);
      sim.floor.interactables.reading[me.id].line = words.lines.length - 1;
    },
    all: (id, who = me) => Array.from({ length: 16 }, () => say(id, who).group).filter(Boolean),
    answer: (id, group, choice, who = me) => sim.people.answer(who, { speaker: id, group, choice }),
  };
}

test('fourteen people, two of them new, each in a place of their own', () => {
  assert.equal(residents.length, 14);
  assert.equal(new Set(residents.map(({ spot }) => spot)).size, 14);
  for (const { id, name, spot } of residents) assert.ok(name.length <= 26 && spot, id);
  for (const floor of [3, 6, 9, 12]) for (const id of NEW) assert.ok(!residentsOn(floor).some((each) => each.id === id), `${id} on ${floor}`);
});

test('everybody greets once, whether or not they know one, and nobody says another\'s line', () => {
  for (const record of [[], DONE]) {
    for (const id of everybody) {
      const heard = town({ record }).all(id);
      const hello = (group) => /^(f15_)?hello/.test(group);
      assert.ok(hello(heard[0]), `${id} begins with ${heard[0]}`);
      assert.equal(heard.filter(hello).length, 1, `${id} greets twice`);
      assert.ok(heard.length >= 2, `${id} has only a greeting`);
    }
  }
  const lines = everybody.flatMap((id) => { const { groups, idle } = wordsOf(id); return [...groups.flatMap(({ lines: said }) => said), ...idle.map((each) => each.line ?? each)]; });
  assert.deepEqual(lines.filter((line, i) => lines.indexOf(line) !== i), []);
});

test('who was helped before is remembered, and a stranger is never told that they did', () => {
  const remembers = old.filter((id) => town({ record: DONE }).all(id)[0] !== town().all(id)[0]);
  assert.ok(remembers.length >= 8, `${remembers}`);
  for (const id of old) {
    const { groups } = wordsOf(id);
    for (const { when } of groups.filter((each) => each.id === 'f15_hello' && each.when.record)) {
      assert.ok(groups.some(({ when: other }) => other.not?.record === when.record), `${id}: ${when.record}`);
    }
  }
});

test('each of the eight acts is spoken for: once it is won, once it is theirs, and not while it is open', () => {
  for (const [act, id] of Object.entries(ACTS)) {
    const open = town().all(id);
    assert.ok(!open.includes('f15_ours') && !open.includes('f15_theirs'), id);
    for (const side of ['ours', 'theirs']) {
      const heard = town({ sides: { [act]: side } }).all(id);
      assert.equal(heard.filter((group) => group === `f15_${side}`).length, 1, `${id}: ${side}`);
      for (const other of everybody.filter((each) => each !== id)) assert.ok(!town({ sides: { [act]: side } }).all(other).includes(`f15_${side}`), `${other} on ${act}`);
    }
  }
});

test('everybody has something to say once the last show is over', () => {
  for (const id of everybody) {
    const before = town().all(id);
    assert.ok(town({ cleared: [STAGE], record: [GO] }).all(id).some((group) => /after/.test(group) && !before.includes(group)), id);
  }
});

test('Wren is told one of three things, once for everybody, each with the same present and no other weight', () => {
  const left = [];
  for (const [choice, writes, reply] of [[0, GO, 'f15_tell_go'], [1, STAY, 'f15_tell_stay'], [2, OWN, 'f15_tell_own']]) {
    const { sim, me, say, answer, speakerOf } = town();
    const partner = joinAt(sim, 'c2', me.body.x, me.body.z);
    for (const who of [me, partner]) {
      assert.match(say('haven_post', who).group, /hello/);
      const words = say('haven_post', who);
      assert.equal(words.group, 'f15_choice');
      sim.floor.interactables.reply(who.id, speakerOf('haven_post'), words);
      const reading = sim.floor.interactables.reading[who.id];
      reading.line = reading.lines.length - 1;
      assert.deepEqual(sim.floor.interactables.questionFor(who.id).answers.map((each) => each.choice), [0, 1, 2]);
    }
    const foes = () => JSON.stringify([...sim.floor.enemies.enemies.values()].map(({ kind, hp, maxHp }) => [kind, hp, maxHp]));
    const [hard, gold] = [foes(), me.sheet.gold];
    answer('haven_post', 'f15_choice', choice);
    assert.deepEqual(sim.game.record.filter((entry) => entry.startsWith('f15:told:')), [writes], reply);
    assert.deepEqual([foes(), me.sheet.gold], [hard, gold]);
    assert.equal(answer('haven_post', 'f15_choice', (choice + 1) % 3, partner), 'gone', 'a partner with the question still open is too late');
    assert.deepEqual(sim.game.record.filter((entry) => entry.startsWith('f15:told:')), [writes]);
    left.push(JSON.stringify(PEOPLE.haven_post.groups.find(({ id }) => id === reply).gives));
  }
  assert.equal(new Set(left).size, 1);
});

test('what was said to Wren gets about, in words that fit it, and is never put as right or wrong', () => {
  for (const [writes, group] of [[GO, 'f15_go'], [STAY, 'f15_stay'], [OWN, 'f15_own']]) {
    const speak = everybody.filter((id) => town({ record: [writes] }).all(id).includes(group));
    assert.ok(speak.length >= 5, `${group}: ${speak}`);
    assert.ok(!town({ record: [writes] }).all('haven_post').includes('f15_choice'));
    for (const id of everybody) {
      const others = ['f15_go', 'f15_stay', 'f15_own'].filter((each) => each !== group);
      assert.ok(!town({ record: [writes] }).all(id).some((each) => others.includes(each)), id);
    }
    for (const id of speak) for (const line of PEOPLE[id].groups.find((each) => each.id === group).lines) assert.doesNotMatch(line, /\b(wrong|mistake|should have|your fault)\b/i, id);
  }
});

test('Linnet is asked after in two places, and three pages are fetched from backstage', () => {
  assert.deepEqual(BOOKED_FAVOURS.map(({ id, kind }) => [id, kind]), [['f15_linnet', 'visit'], ['haven_pages', 'bring']]);
  for (const { id, people = [], from } of BOOKED_FAVOURS) for (const who of [from, ...people]) assert.ok(everybody.includes(who), `${id}: ${who}`);
  const { pay, look } = FAVOURS.haven_pages;
  assert.ok(GEAR[pay.gear].keepsake && GEAR[pay.gear].floor === 15 && THINGS[look]);
  const { sim, me, say, ask, answer } = town();
  assert.match(say('f15_sweeper').group, /hello/);
  ask('f15_sweeper', 'ask');
  answer('f15_sweeper', 'ask', 0);
  assert.equal(me.sheet.favours.f15_linnet.state, 'taken');
  assert.ok(!Array.from({ length: 6 }, () => say('f15_sweeper').group).includes('paid'));
  say('haven_sexton');
  assert.equal(say('f15_jubilee').group, 'linnet');
  assert.ok(sim.people.has(me, { kind: 'person', id: 'f15_sweeper', x: 0, z: 0, stage: 0 }) !== undefined);
  const { gold } = me.sheet;
  assert.equal(say('f15_sweeper').group, 'paid');
  assert.equal(me.sheet.gold - gold, FAVOURS.f15_linnet.pay.gold);
  assert.ok(sim.game.record.includes('f15:favour:f15_linnet:done'));
  assert.ok(Array.from({ length: 6 }, () => say('f15_jubilee').group).includes('list'));
});

test('the signs are whole, short, each at a mark of its own, and the bill says whose each act is', () => {
  const ids = Object.keys(BOOKED_SIGNS);
  assert.deepEqual(ids.sort(), Object.keys(BOOKED_SIGN_SPOTS).sort());
  assert.equal(new Set(Object.values(BOOKED_SIGN_SPOTS).map(({ x, z }) => `${x} ${z}`)).size, ids.length);
  for (const sign of Object.values(BOOKED_SIGNS)) assert.ok(sign.kind === 'sign' && sign.post && sign.name.length <= 26 && sign.lines.every((line) => line.length <= 120), sign.id);
  const read = (sign, state) => { const { sim, speakerOf } = town(state); sim.floor.interactables.speakers.push({ ...BOOKED_SIGNS[sign], x: 0, z: 0 }); return sim.people.begin('c1', speakerOf(sign)).lines; };
  const [none, some] = [read('f15_sign_bill'), read('f15_sign_bill', { sides: { flock: 'ours', mill: 'theirs' } })];
  assert.match(none.join(' '), /FLOCK: unconfirmed/);
  assert.match(some.join(' '), /FLOCK: ours/);
  assert.match(some.join(' '), /MILL: "THEIRS/);
  for (const line of [...none, ...some]) assert.ok(line.length <= 120, line);
  assert.notDeepEqual(read('f15_sign_next'), read('f15_sign_next', { cleared: [STAGE] }));
});

test('the Sweeper, Jubilee and Pim at fourteen have figures of their own, and Pim has grown', () => {
  const tops = ['f15_sweeper', 'f15_jubilee', 'f15_pim', 'haven_child'].map((id) => {
    const { solid, glow, arm } = buildPerson(id);
    solid.computeBoundingBox();
    const { min, max } = solid.boundingBox;
    assert.ok(solid.attributes.position.count > 300 && glow && arm && min.y > -0.05 && max.y < 2.4, `${id}: ${min.y}, ${max.y}`);
    return max.y;
  });
  assert.ok(tops[2] > tops[3] + 0.2, `${tops}`);
  const pim = (floor) => residentsOn(floor).find(({ id }) => id === 'haven_child');
  assert.equal(pim(15).figure, 'f15_pim');
  for (const floor of [3, 6, 9, 12]) assert.equal(pim(floor).figure, undefined);
});

test('talking is the same twice, and all of it is in the state', () => {
  const run = () => {
    const { sim, say, ask, answer } = town({ sides: { flock: 'ours' } });
    for (const id of everybody.filter((each) => each !== 'haven_post')) for (let i = 0; i < 3; i += 1) say(id);
    say('haven_post');
    ask('haven_post', 'f15_choice');
    assert.equal(answer('haven_post', 'f15_choice', 2), null);
    return hashSim(sim);
  };
  assert.equal(run(), run());
});
