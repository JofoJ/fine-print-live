// The people and the words of Floor 14, the Giant's Kitchen. What every floor's have in common is asked in
// people.test.mjs, and its gear in kitchenGear.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';

import { FIRST_LOOK, LOOK_EVERY, STEPS_FOR } from '../../src/game/cook.js';
import { GEAR } from '../../src/game/content/index.js';
import { FLOOR14_FAVOURS, FLOOR14_PEOPLE, KITCHEN_SIGNS } from '../../src/game/content/live/people/floor14.js';
import { FAVOURS, PEOPLE } from '../../src/game/content/live/people/index.js';
import { clearedEntry } from '../../src/game/record.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { THINGS } from '../../src/render/findView.js';
import { buildPerson } from '../../src/render/floorPeople.js';
import { CLAUSE_LINES, clauseLine } from '../../src/shell/clauseLines.js';
import { givesWay } from '../../src/shell/clauseStrip.js';
import { COOK_EVENTS, cookLines, cookSays } from '../../src/shell/cookLines.js';
import { buildTheGiantsKitchen } from '../../src/world/floors/theGiantsKitchen.js';
import { joinAt, local } from './helpers.mjs';

const { rooms, covers, boards, speakers: drawn } = buildTheGiantsKitchen({ seed: 'people' });
const FOUGHT = rooms.filter(({ role }) => role === 'combat').map(({ name }) => name);
const [SHELF, TABLE] = ['The Dresser, Top Shelf', 'The Dinner Table'];
const [LAID, LEFT, WAKE, SLEEP] = ['f14:told:laid', 'f14:told:left', 'f13:told:wake', 'f13:told:sleep'];
const everybody = FLOOR14_PEOPLE.map(({ id }) => id);
const valuesOf = (when, key) => Object.entries(when ?? {}).flatMap(([each, value]) => (
  each === key ? [value].flat() : each === 'not' ? valuesOf(value, key) : each === 'any' ? value.flatMap((other) => valuesOf(other, key)) : []));

/** A contestant in the kitchen. What is `cleared` is on the record, as it is of a floor that is played again. */
function kitchen({ record = [], cleared = [], sheet = {} } = {}) {
  const sim = createSim({ seed: 'kitchen', floor: 14 });
  sim.game.record = [...record, ...cleared.map((name) => clearedEntry(14, name))].sort();
  const me = local(sim);
  me.sheet = { ...me.sheet, ...sheet };
  const speakerOf = (id) => sim.floor.interactables.speakers.find((speaker) => speaker.id === id);
  const say = (id, who = me) => sim.people.begin(who.id, speakerOf(id));
  return {
    sim, me, say, speakerOf,
    /** What somebody has to say, by the group's id, until it is only small talk. */
    all: (id, who = me) => Array.from({ length: 14 }, () => say(id, who).group).filter(Boolean),
    answer: (id, group, choice, who = me) => sim.people.answer(who, { speaker: id, group, choice }),
  };
}

test('all eight are on the floor, and every room that is spoken of is one of its own', () => {
  assert.deepEqual(drawn.filter(({ kind }) => kind === 'person').map(({ id }) => id).sort(), [...everybody].sort());
  assert.equal(everybody.length, 8);
  const names = rooms.map(({ name }) => name);
  const spokenOf = new Set(FLOOR14_PEOPLE.flatMap(({ groups, idle }) => [...groups, ...idle].flatMap(({ when }) => valuesOf(when, 'cleared'))));
  for (const name of spokenOf) assert.ok(names.includes(name), name);
  for (const name of [...FOUGHT, SHELF, TABLE]) assert.ok(spokenOf.has(name), `nobody speaks of ${name}`);
  for (const { id, room } of FLOOR14_FAVOURS) assert.ok(FOUGHT.includes(room), id);
});

test('nobody stands under a cover, on a board, or so near one as to be in the way of it', () => {
  for (const { id, x, z, girth = 0.34 } of drawn.filter(({ kind }) => kind === 'person')) {
    for (const each of [...covers, ...boards]) assert.ok(Math.hypot(each.x - x, each.z - z) > each.radius + girth + 1, id);
  }
});

test('nobody stands in the furniture, and there is room to walk all round them', () => {
  const { colliders } = kitchen().sim.floor.layout;
  for (const { id, x, z, girth = 0.34 } of drawn.filter(({ kind }) => kind === 'person')) {
    const others = colliders.filter((each) => !(each.type === 'circle' && each.x === x && each.z === z));
    assert.equal(others.length, colliders.length - 1, `${id} is not solid`);
    for (const each of others) {
      const gap = each.type === 'circle' ? Math.hypot(each.x - x, each.z - z) - each.radius
        : Math.hypot(Math.max(0, Math.abs(each.x - x) - each.halfX), Math.max(0, Math.abs(each.z - z) - each.halfZ));
      assert.ok(gap > girth, `${id} stands in ${each.tag ?? each.type} at ${each.x}, ${each.z}`);
    }
  }
});

test('everybody greets once, and nobody says another\'s line', () => {
  const { all } = kitchen();
  for (const id of everybody) {
    const heard = all(id);
    assert.equal(heard[0], 'hello', id);
    assert.equal(heard.filter((group) => group === 'hello').length, 1, id);
  }
  const lines = FLOOR14_PEOPLE.flatMap(({ groups, idle }) => [...groups.flatMap(({ lines: said }) => said), ...idle.map((each) => each.line ?? each)]);
  assert.deepEqual(lines.filter((line, i) => lines.indexOf(line) !== i), []);
});

test('all eight have something new to say of both bosses, and several of a room or of the floors before', () => {
  const plain = Object.fromEntries(everybody.map((id) => [id, kitchen().all(id)]));
  const newFor = (state) => everybody.filter((id) => kitchen(state).all(id).some((group) => !plain[id].includes(group)));
  // The Shepherdess goes by the plate, which is up there too.
  assert.deepEqual(newFor({ cleared: [SHELF] }), everybody.filter((id) => id !== 'f14_plate'));
  assert.deepEqual(newFor({ cleared: [SHELF], record: [LAID] }), everybody);
  assert.deepEqual(newFor({ cleared: [TABLE] }), everybody);
  assert.ok(newFor({ cleared: FOUGHT }).length >= 4, `${newFor({ cleared: FOUGHT })}`);
  for (const record of [WAKE, SLEEP]) assert.ok(newFor({ record: [record] }).length >= 3, record);
  // And in passing: every one of them has a second thing to say to somebody who only comes back.
  for (const id of everybody) assert.ok(plain[id].length >= 2 || PEOPLE[id].idle.length >= 3, id);
});

test('whoever comes back after a fall is spoken to of it, by all eight', () => {
  const { sim, all } = kitchen();
  sim.people.load(sim.people.floor);
  sim.game.deaths = 1;
  sim.people.load(sim.people.floor);
  for (const id of everybody) assert.ok(all(id).includes('fell'), id);
});

test('the second plate is asked about until it is decided, once for everybody, and nothing but words comes of it', () => {
  for (const [choice, writes, reply, reaction] of [[0, LAID, 'out', 'laid'], [1, LEFT, 'leave', 'left']]) {
    const { sim, me, say, all, answer, speakerOf } = kitchen();
    const partner = joinAt(sim, 'c2', me.body.x, me.body.z);
    for (const id of ['f14_cook', 'f14_cat']) assert.ok(all(id).includes('side'), `${id} takes no side`);
    const { interactables } = sim.floor;
    for (const who of [me, partner]) {
      assert.equal(say('f14_plate', who).group, 'hello');
      const words = say('f14_plate', who);
      assert.equal(words.group, 'ask');
      interactables.reply(who.id, speakerOf('f14_plate'), words);
      const reading = interactables.reading[who.id];
      reading.line = reading.lines.length - 1;
      assert.deepEqual(interactables.questionFor(who.id).answers.map((each) => each.choice), [0, 1, 2]);
    }
    const hard = () => JSON.stringify([...sim.floor.enemies.enemies.values()].map(({ kind, hp, maxHp }) => [kind, hp, maxHp]));
    const before = [hard(), me.sheet.gold, JSON.stringify(me.sheet.items)];
    assert.equal(answer('f14_plate', 'ask', choice), null, reply);
    assert.deepEqual([hard(), me.sheet.gold, JSON.stringify(me.sheet.items)], before);
    assert.equal(answer('f14_plate', 'ask', 1 - choice, partner), 'gone', 'a partner with the question still open is too late');
    assert.deepEqual(sim.game.record.filter((entry) => entry.startsWith('f14:told:')), [writes]);
    assert.ok(!kitchen({ record: [writes] }).all('f14_plate').includes('ask'));
    for (const id of everybody) {
      assert.ok(!kitchen({ record: [writes] }).all(id).includes(reaction), `${id} speaks of it before anybody has been up there`);
      const heard = kitchen({ record: [writes], cleared: [SHELF] }).all(id);
      assert.ok(heard.includes(reaction) && !heard.includes('side'), `${id} has nothing to say to ${writes}`);
    }
  }
});

test('to ask whose plate it was is not to choose, and leads to the same choice', () => {
  const { groups } = PEOPLE.f14_plate;
  const [ask, whose] = ['ask', 'whose'].map((name) => groups.find(({ id }) => id === name));
  const chosen = ({ answers }) => answers.filter(({ writes }) => writes).map(({ writes, to }) => [writes, to]);
  assert.deepEqual(chosen(ask), [['told:laid', 'out'], ['told:left', 'leave']]);
  assert.deepEqual(chosen(whose), chosen(ask));
});

test('a crumb to fetch from a room that is won, and a page that has to be got quickly', () => {
  assert.deepEqual(FLOOR14_FAVOURS.map(({ id, kind }) => [id, kind]), [['f14_raisin', 'bring'], ['f14_recipe', 'clear']]);
  const { pay, look } = FAVOURS.f14_raisin;
  assert.ok(GEAR[pay.gear].keepsake && GEAR[pay.gear].floor === 14 && THINGS[look]);
  const page = (seconds) => {
    const { sim, me, say } = kitchen({ sheet: { favours: { f14_recipe: { state: 'taken', seen: [] } } } });
    const { id: roomId } = sim.floor.dungeon.rooms.find(({ name }) => name === FAVOURS.f14_recipe.room);
    sim.game.events.emit('roomLive', { roomId, id: me.id });
    sim.people.time += seconds;
    sim.game.events.emit('roomCleared', { roomId });
    const { gold } = me.sheet;
    const { group } = say('f14_cook');
    return [group, me.sheet.gold - gold, me.sheet.items.phoenix_feather ?? 0];
  };
  const { pay: whole, short } = FAVOURS.f14_recipe;
  assert.deepEqual(page(90), ['paid', whole.gold, 1]);
  assert.deepEqual(page(120), ['half', short.gold, 0]);
});

test('the same talk leaves the same state', () => {
  const hashOf = () => {
    const { sim, all } = kitchen({ cleared: ['The Hob'], record: [LAID] });
    for (const id of everybody) all(id);
    return hashSim(sim);
  };
  assert.equal(hashOf(), hashOf());
});

// ---- Figures and signs ---------------------------------------------------------

test('each of them has a figure of their own, and so has the crumb', () => {
  const sizes = everybody.map((id) => {
    const { solid } = buildPerson(id);
    solid.computeBoundingBox();
    const { min, max } = solid.boundingBox;
    assert.ok(solid.attributes.position.count > 300 && min.y > -0.05 && max.y < 2.4, `${id}: ${min.y} to ${max.y}`);
    return solid.attributes.position.count;
  });
  assert.equal(new Set(sizes).size, 8);
  assert.ok(THINGS.raisin_crumb().solid.length > 10);
});

test('every sign has a name that fits and three lines at most, whatever is won', () => {
  assert.deepEqual(drawn.filter(({ kind }) => kind === 'sign').map(({ id }) => id).sort(), Object.values(KITCHEN_SIGNS).map(({ id }) => id).sort());
  const won = kitchen({ cleared: rooms.map(({ name }) => name), record: [LAID] });
  for (const { id, name, lines, openLines = [] } of Object.values(KITCHEN_SIGNS)) {
    assert.match(id, /^f14_sign_[a-z]+$/);
    assert.ok(name.length <= 26 && lines.length >= 1 && lines.length <= 3, id);
    for (const line of [...lines, ...openLines, ...(won.say(id)?.lines ?? [])]) assert.ok(line.length <= 120 && !line.includes('—'), `${id}, ${line.length}: ${line}`);
  }
});

test('the menu names a course for each of the seven rooms, and a room that is won is crossed off it', () => {
  const menu = (cleared) => kitchen({ cleared }).say('f14_sign_menu').lines.join(' ');
  assert.equal(FOUGHT.length, 7);
  assert.deepEqual(kitchen().say('f14_sign_menu').lines, [...KITCHEN_SIGNS.menu.lines], 'what it says before anything is won');
  for (const name of FOUGHT) {
    assert.ok(menu([]).includes(`: ${name}.`), name);
    assert.ok(!menu([name]).includes(`: ${name}.`), name);
    assert.equal(menu([name]).split('SERVED').length - 1, 1, name);
  }
  assert.equal(menu(FOUGHT).split('SERVED').length - 1, 7);
  assert.match(menu([]), /ANY FOUR COURSES/);
  assert.match(menu([...FOUGHT, SHELF]), /THE GOOD PLATES ARE DOWN/);
});

test('the menu is read as it stands by whoever walks up to it, and the sign by the Dresser counts', () => {
  const { sim, me, say, speakerOf } = kitchen({ cleared: ['The Hob'] });
  const board = speakerOf('f14_sign_menu');
  me.body.setPosition(board.x, board.z + 0.8, Math.PI);
  sim.game.step();
  me.intent.interactPressed = true;
  sim.game.step();
  assert.equal(sim.floor.interactables.reading[me.id].id, board.id);
  assert.match(sim.floor.interactables.reading[me.id].lines[1], /The roast: SERVED\./);
  assert.match(say('f14_sign_dresser').lines[0], /So far: 0 of 4\./);
});

test('the table is laid for two only once the plate has been fetched', () => {
  const table = (state) => kitchen(state).say('f14_sign_table').lines[0];
  assert.match(table({}), /^LAID FOR ONE/);
  assert.match(table({ record: [LAID] }), /^LAID FOR ONE/);
  assert.match(table({ record: [LAID], cleared: [SHELF] }), /^LAID FOR TWO/);
  assert.match(table({ record: [LEFT], cleared: [SHELF] }), /^LAID FOR ONE/);
});

// ---- Clause, and the Cook ------------------------------------------------------

const TWO = [{ id: 'c1', name: 'Ana' }, { id: 'c2', name: 'Dov' }];
const KINDS = { second_helping: { name: 'The Second Helping' } };
const eventsOf = (type, event) => cookLines(type, event, TWO, KINDS).map(({ event: about }) => about);

test('Clause explains the Cook as she first looks in, then whoever is put back, then what is served', () => {
  assert.deepEqual(eventsOf('cookLooks', { caught: [] }), ['cookLooks']);
  assert.deepEqual(eventsOf('cookLooks', { caught: ['e1', 'c2'] }), ['cookLooks', 'cookLooks.back']);
  assert.deepEqual(eventsOf('cookLooks', { caught: ['e1', 'e2'] }), ['cookLooks', 'cookLooks.served']);
  const [, back] = cookLines('cookLooks', { caught: ['e1', 'c2'] }, TWO, KINDS);
  assert.match(clauseLine(back.event, 0, back.vars), /^Dov was in the open/);
  assert.match(clauseLine('secondHelping', 0, cookLines('secondHelping', { kind: 'second_helping' }, TWO, KINDS)[0].vars), /^The Second Helping is up/);
  for (const about of [...COOK_EVENTS, 'cookLooks.back', 'cookLooks.served']) {
    assert.equal(CLAUSE_LINES[about]?.length, 1, about);
    assert.ok(CLAUSE_LINES[about][0].length <= 125 && !CLAUSE_LINES[about][0].includes('—'), about);
  }
});

test('nothing is said over her steps, and what was said as the door opened is gone before they are heard again', () => {
  assert.ok(!COOK_EVENTS.includes('cookComes') && !COOK_EVENTS.includes('cookSteps'));
  const quiet = Math.min(FIRST_LOOK, LOOK_EVERY - STEPS_FOR);
  for (const about of ['cookLooks', 'cookLooks.back', 'cookLooks.served']) {
    assert.ok(clauseLine(about, 0, { name: 'W'.repeat(18) }).length / 14 < quiet, about); // As long as clauseStrip.js keeps it up.
  }
  assert.equal(givesWay('bossLive.second_helping', 'cookLooks'), false);
  assert.equal(givesWay('cookLooks', 'bossCleared.second_helping'), true);
});

test('both bosses are announced, and seen off, in lines of their own', () => {
  for (const kind of ['resident_mouse', 'second_helping']) for (const event of ['bossLive', 'bossCleared']) {
    assert.equal(CLAUSE_LINES[`${event}.${kind}`]?.length, 1, `${event}.${kind}`);
  }
});

test('the Cook says one thing, the same whatever was done, and nobody has quoted her before', () => {
  const ends = [[LAID], [LEFT], []].map((record) => cookSays({ floorNumber: 14, record }));
  assert.equal(new Set(ends.map(({ says }) => says)).size, 1);
  assert.equal(new Set(ends.map(({ scene }) => scene)).size, 3);
  assert.equal(cookSays({ floorNumber: 13, record: [LAID] }), null);
  const words = JSON.stringify([FLOOR14_PEOPLE, KITCHEN_SIGNS, CLAUSE_LINES]);
  assert.ok(!words.toLowerCase().includes(ends[0].says.toLowerCase().replace('.', '')));
});
