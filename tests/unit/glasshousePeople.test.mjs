// The people and the words of Floor 13, the Glasshouse. What every floor's have in common is asked in
// people.test.mjs, and its gear in glasshouseGear.test.mjs.
//
// The rule of the lamps, the map and the bosses are built elsewhere, so what they give is made up here,
// in the shape the design has for it.

import test from 'node:test';
import assert from 'node:assert/strict';

import { GEAR } from '../../src/game/content/index.js';
import {
  FLOOR13_FAVOURS, FLOOR13_PEOPLE, GLASSHOUSE_PLACES, GLASSHOUSE_SIGNS,
} from '../../src/game/content/live/people/floor13.js';
import { FAVOURS, PEOPLE } from '../../src/game/content/live/people/index.js';
import { clearedEntry } from '../../src/game/record.js';
import { hashSim } from '../../src/game/stateHash.js';
import { THINGS } from '../../src/render/findView.js';
import { buildPerson } from '../../src/render/floorPeople.js';
import { CLAUSE_LINES, clauseLine } from '../../src/shell/clauseLines.js';
import { givesWay } from '../../src/shell/clauseStrip.js';
import { GROWTH_EVENTS, growthLine } from '../../src/shell/growthLines.js';
import { floorSim, joinAt, local } from './helpers.mjs';

const ROOMS = ['The Potting Shed', 'The Seed Library', 'The Long Border', 'The Mushroom Decks', 'The Orchard, Sideways', 'The Lily Tanks',
  'The Compost Core', 'The Cold Drawers', 'The Tool Room', 'The Night Garden'];
const TOMATO = 'f11:favour:f11_tomato:done';
const everybody = FLOOR13_PEOPLE.map(({ id }) => id);
const lampsLit = (count) => ({ lamps: Array.from({ length: 42 }, (_, i) => ({ id: `lamp_${i}`, lit: i < count })) });
const valuesOf = (when, key) => Object.entries(when ?? {}).flatMap(([each, value]) => (
  each === key ? [value].flat() : each === 'not' ? valuesOf(value, key) : each === 'any' ? value.flatMap((other) => valuesOf(other, key)) : []));

/** A contestant on Floor 13 with everybody in reach. What is `cleared` is on the record, as it is of a floor that is played again. */
function garden({ record = [], cleared = [], lit = 0, sheet = {} } = {}) {
  const sim = floorSim();
  sim.game.floorNumber = 13;
  sim.game.record = [...record, ...cleared.map((name) => clearedEntry(13, name))].sort();
  sim.game.growth = lampsLit(lit);
  const { speakers } = sim.floor.interactables;
  for (const id of everybody) speakers.push({ kind: 'person', id, name: id, x: 0, z: 0, stage: 0 });
  const me = local(sim);
  me.sheet = { ...me.sheet, ...sheet };
  const speakerOf = (id) => speakers.find((speaker) => speaker.id === id);
  const say = (id, who = me) => sim.people.begin(who.id, speakerOf(id));
  return {
    sim, me, say, speakerOf,
    /** What somebody has to say, by the group's id, until it is only small talk. */
    all: (id, who = me) => Array.from({ length: 14 }, () => say(id, who).group).filter(Boolean),
    answer: (id, group, choice, who = me) => sim.people.answer(who, { speaker: id, group, choice }),
  };
}

test('eight people, each with a place to stand in a room of the floor', () => {
  assert.equal(everybody.length, 8);
  assert.deepEqual(Object.keys(GLASSHOUSE_PLACES).sort(), [...everybody].sort());
  for (const [id, { room, where }] of Object.entries(GLASSHOUSE_PLACES)) assert.ok(ROOMS.includes(room) && where, id);
  for (const { id, name } of FLOOR13_PEOPLE) assert.ok(PEOPLE[id] && name.length <= 26, name);
});

test('every room that somebody speaks of is one of the floor\'s', () => {
  for (const { id, groups, idle } of FLOOR13_PEOPLE) {
    for (const { when } of [...groups, ...idle]) for (const name of valuesOf(when, 'cleared')) assert.ok(ROOMS.includes(name), `${id}: ${name}`);
  }
  for (const { kind, room } of FLOOR13_FAVOURS) if (kind === 'bring') assert.ok(ROOMS.includes(room), room);
});

test('everybody greets once, and nobody says another\'s line', () => {
  const { all } = garden();
  for (const id of everybody) {
    const heard = all(id);
    assert.equal(heard[0], 'hello', id);
    assert.equal(heard.filter((group) => group === 'hello').length, 1, id);
  }
  const lines = FLOOR13_PEOPLE.flatMap(({ groups, idle }) => [...groups.flatMap(({ lines: said }) => said), ...idle.map((each) => each.line ?? each)]);
  assert.deepEqual(lines.filter((line, i) => lines.indexOf(line) !== i), []);
});

test('all eight have something new to say as the floor goes on, and it is not all for one thing', () => {
  const newFor = (state) => everybody.filter((id) => garden(state).all(id).some((group) => !garden().all(id).includes(group)));
  assert.equal(newFor({ cleared: ['The Tool Room'] }).length >= 6, true, `the Head Gardener: ${newFor({ cleared: ['The Tool Room'] })}`);
  assert.equal(newFor({ cleared: ['The Night Garden'] }).length >= 5, true);
  const rooms = ROOMS.filter((name) => !['The Potting Shed', 'The Cold Drawers', 'The Tool Room', 'The Night Garden'].includes(name));
  assert.equal(newFor({ cleared: rooms }).length >= 5, true, `rooms: ${newFor({ cleared: rooms })}`);
  assert.deepEqual(newFor({ lit: 14 }).sort(), ['f13_fern', 'f13_ship']);
  const spokenOf = new Set(FLOOR13_PEOPLE.flatMap(({ groups, idle }) => [...groups, ...idle].flatMap(({ when }) => valuesOf(when, 'cleared'))));
  for (const name of rooms) assert.ok(spokenOf.has(name), `nobody speaks of ${name}`);
});

test('the ship feels each lamp, and says nothing of them where there are none', () => {
  assert.ok(!garden({ lit: 2 }).all('f13_ship').includes('first_lamps'));
  assert.ok(garden({ lit: 3 }).all('f13_ship').includes('first_lamps'));
  assert.ok(garden({ lit: 26 }).all('f13_ship').includes('more_lamps'));
  const { sim, all } = garden();
  sim.game.growth = null;
  assert.ok(!all('f13_ship').includes('first_lamps'));
});

test('whoever comes back after a fall is spoken to of it, and not of one on another floor', () => {
  const fallen = garden();
  fallen.sim.people.load(fallen.sim.people.floor); // They arrive,
  fallen.sim.game.deaths = 1;
  fallen.sim.people.load(fallen.sim.people.floor); // and are put back at the start of the same floor.
  const heard = everybody.filter((id) => fallen.all(id).includes('fell'));
  assert.deepEqual(heard, everybody.filter((id) => id !== 'f13_cook'), 'the cook goes by how they look');
  const before = garden();
  before.sim.game.deaths = 2;
  before.sim.people.load(before.sim.people.floor);
  assert.deepEqual(everybody.filter((id) => before.all(id).includes('fell')), []);
});

test('the cook sees to whoever is hurt', () => {
  const { me, say, all } = garden();
  say('f13_cook');
  const had = me.sheet.items.healing_potion ?? 0;
  me.body.hp = me.body.maxHp * 0.3;
  assert.equal(say('f13_cook').group, 'hurt');
  assert.equal(me.sheet.items.healing_potion, had + 1);
  assert.ok(!all('f13_cook').includes('hurt'), 'once');
});

test('what was done for the gardener of Floor 11 is remembered, and whoever has no record of it is not told that they did', () => {
  const [known, stranger] = [garden({ record: [TOMATO] }), garden()];
  for (const [id, yes, no] of [['f13_retired', 'tomato', 'no_tomato'], ['f13_bee', 'brush', 'no_brush']]) {
    const [told, asked] = [known.all(id), stranger.all(id)];
    assert.ok(told.includes(yes) && !told.includes(no), id);
    assert.ok(asked.includes(no) && !asked.includes(yes), id);
  }
});

test('whether to wake the ten thousand is asked until it is decided, once for everybody', () => {
  const sides = ['f13_under', 'f13_hat', 'f13_cook', 'f13_scarecrow', 'f13_bee'];
  for (const [choice, writes, reply, reaction] of [[0, 'f13:told:wake', 'wake', 'woken'], [1, 'f13:told:sleep', 'sleep', 'sleeping']]) {
    const { sim, me, say, all, answer, speakerOf } = garden();
    const partner = joinAt(sim, 'c2', 0.5, 0.5);
    for (const id of sides) assert.ok(all(id).includes('side'), `${id} takes no side`);
    const ship = speakerOf('f13_ship');
    const { interactables } = sim.floor;
    for (const who of [me, partner]) {
      assert.equal(say('f13_ship', who).group, 'hello');
      const words = say('f13_ship', who);
      assert.equal(words.group, 'ask');
      interactables.reply(who.id, ship, words);
      const reading = interactables.reading[who.id];
      reading.line = reading.lines.length - 1;
      assert.deepEqual(interactables.questionFor(who.id).answers.map((each) => each.choice), [0, 1, 2]);
    }
    assert.equal(answer('f13_ship', 'ask', choice), null, reply);
    assert.equal(answer('f13_ship', 'ask', 1 - choice, partner), 'gone', 'a partner with the question still open is too late');
    assert.notEqual(interactables.reading.c2?.group, 'ask', 'and is told how things stand, not left with a dead question');
    assert.equal(interactables.questionFor('c2')?.answers.some(({ choice: which }) => which === 1 - choice) ?? false, false);
    assert.deepEqual(sim.game.record.filter((entry) => entry.startsWith('f13:told:')), [writes]);
    const after = garden({ record: [writes] });
    assert.ok(!after.all('f13_ship').includes('ask'));
    for (const id of everybody.filter((each) => each !== 'f13_ship')) {
      const heard = garden({ record: [writes] }).all(id);
      assert.ok(heard.includes(reaction) && !heard.includes('side'), `${id} has nothing to say to ${writes}`);
    }
    assert.ok(PEOPLE.f13_ship.idle.some(({ when }) => when?.record === writes));
  }
});

test('to ask what they dream of is not to choose, and leads to the same choice', () => {
  const { groups } = PEOPLE.f13_ship;
  const [ask, dreams] = ['ask', 'dreams'].map((name) => groups.find(({ id }) => id === name));
  const chosen = ({ answers }) => answers.filter(({ writes }) => writes).map(({ writes, to }) => [writes, to]);
  assert.deepEqual(chosen(ask), [['told:wake', 'wake'], ['told:sleep', 'sleep']]);
  assert.deepEqual(chosen(dreams), chosen(ask));
  assert.equal(ask.answers.find(({ writes }) => !writes).to, 'dreams');
});

test('two favours: a chair to fetch, and a day to tell three people of', () => {
  assert.deepEqual(FLOOR13_FAVOURS.map(({ id, kind }) => [id, kind]), [['f13_deckchair', 'bring'], ['f13_days', 'visit']]);
  const { pay, look } = FAVOURS.f13_deckchair;
  assert.ok(GEAR[pay.gear].keepsake && GEAR[pay.gear].floor === 13);
  assert.ok(THINGS[look]);
  const { sim, me, say } = garden();
  say('f13_retired'); // Who has been met already, and is told all the same.
  me.sheet = { ...me.sheet, favours: { f13_days: { state: 'taken', seen: [] } } };
  for (const id of FAVOURS.f13_days.people) {
    if (id !== 'f13_retired') assert.equal(say(id).group, 'hello', `${id} says good morning first`);
    assert.equal(say(id).group, 'tell', id);
  }
  assert.equal(me.sheet.favours.f13_days.state, 'ready');
  assert.equal(say('f13_ship').group, 'paid');
  assert.ok(sim.game.record.includes('f13:favour:f13_days:done'));
});

test('the same talk leaves the same state', () => {
  const hashOf = () => {
    const { sim, all } = garden({ lit: 8, cleared: ['The Lily Tanks'] });
    for (const id of everybody) all(id);
    return hashSim(sim);
  };
  assert.equal(hashOf(), hashOf());
});

// ---- Figures and signs ---------------------------------------------------------

test('each of them has a figure of their own, and so has the chair', () => {
  const sizes = everybody.map((id) => {
    const { solid } = buildPerson(id);
    solid.computeBoundingBox();
    const { min, max } = solid.boundingBox;
    assert.ok(solid.attributes.position.count > 300 && min.y > -0.05 && max.y < 2.4, `${id}: ${min.y} to ${max.y}`);
    return solid.attributes.position.count;
  });
  assert.equal(new Set(sizes).size, 8);
  assert.ok(THINGS.deckchair().solid.length > 10);
});

test('every sign has an id of this floor, a name that fits and a line or two', () => {
  assert.equal(new Set(GLASSHOUSE_SIGNS.map(({ id }) => id)).size, GLASSHOUSE_SIGNS.length);
  for (const { id, name, lines, where } of GLASSHOUSE_SIGNS) {
    assert.match(id, /^f13_sign_[a-z]+$/);
    assert.ok(name.length <= 26 && where, id);
    assert.ok(lines.length >= 1 && lines.length <= 2);
    for (const line of lines) assert.ok(line.length <= 120 && !/[—{}]/.test(line), `${id}, ${line.length}: ${line}`);
  }
});

// ---- Clause --------------------------------------------------------------------

const TWO = [{ id: 'c1', name: 'Ana' }, { id: 'c2', name: 'Dov' }];
const KINDS = { the_perennial: { name: 'The Perennial' } };
const TOLD = [
  ['lampLit', { by: 'c2', bed: null }, 'lampLit'], ['lampLit', { by: 'c1', bed: 'bed_2' }, 'lampLit.bed'],
  ['lampOut', { why: 'power' }, 'lampOut'], ['lampOut', { why: 'the_dimmer' }, 'lampOut.put'],
  ['hallGrown', { corridorId: 3 }, 'hallGrown'], ['growthCut', { roomId: 1 }, 'growthCut'],
  ['leavesTook', { targetId: 'e1' }, 'leavesTook'], ['plantsDazzled', { ids: ['e1'] }, 'plantsDazzled'],
  ['bossWilted', { kind: 'the_perennial' }, 'bossWilted'], ['bossRegrown', { kind: 'the_perennial' }, 'bossRegrown'],
];

test('Clause has a line for each thing that is new here, about whoever did it', () => {
  assert.deepEqual([...new Set(TOLD.map(([type]) => type))].sort(), [...GROWTH_EVENTS].sort());
  for (const [type, event, line] of TOLD) {
    const told = growthLine(type, event, TWO, KINDS);
    assert.equal(told.event, line);
    const said = clauseLine(told.event, 0, { name: 'Pip', ...told.vars });
    assert.ok(said && !/[{}—]/.test(said), said);
  }
  assert.match(clauseLine('lampLit', 0, growthLine('lampLit', { by: 'c2' }, TWO).vars), /^Dov has put a light on/);
  assert.match(clauseLine('bossRegrown', 0, growthLine('bossRegrown', { kind: 'the_perennial' }, TWO, KINDS).vars), /^The Perennial is back/);
});

test('a room that lights its own lamps once it is won goes without saying', () => {
  assert.equal(growthLine('lampLit', { by: null, bed: null }, TWO), null);
});

test('both bosses are announced, and seen off, in lines of their own', () => {
  for (const kind of ['head_gardener', 'the_perennial']) for (const event of ['bossLive', 'bossCleared']) {
    assert.equal(CLAUSE_LINES[`${event}.${kind}`]?.length, 1, `${event}.${kind}`);
  }
});

test('a lamp is not talked of over a fight that is being announced, and the end of a boss is heard over a lamp', () => {
  for (const type of ['lampLit', 'lampLit.bed', 'lampOut', 'lampOut.put', 'hallGrown', 'growthCut']) {
    assert.equal(givesWay('bossLive.the_perennial', type), false, type);
    assert.equal(givesWay(type, 'bossCleared.the_perennial'), true, type);
  }
});
