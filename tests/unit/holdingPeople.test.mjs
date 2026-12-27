// The people and the words of Floor 12, "Holding Over". What every floor's have in common is asked
// in people.test.mjs, and what the residents say on their other visits in lesserHaven.test.mjs.
//
// The rule and the map are built elsewhere, so the state of the greens is made up here, in the shape
// the design gives it.

import test from 'node:test';
import assert from 'node:assert/strict';

import { GEAR } from '../../src/game/content/index.js';
import {
  HOLDING_HANDS, HOLDING_PEOPLE, HOLDING_PLACES, HOLDING_SIGNS,
} from '../../src/game/content/live/people/holdingOver.js';
import { FAVOURS, PEOPLE, residentsOn } from '../../src/game/content/live/people/index.js';
import { HAVEN_PEOPLE } from '../../src/game/content/live/people/lesserHaven.js';
import { hashSim } from '../../src/game/stateHash.js';
import { THINGS } from '../../src/render/findView.js';
import { buildPerson } from '../../src/render/floorPeople.js';
import { floorSim, joinAt, local } from './helpers.mjs';

const everybody = [...HAVEN_PEOPLE, ...HOLDING_PEOPLE];
const onTwelve = (when) => when?.floor === 12;
const groupsOf = (id) => PEOPLE[id].groups.filter(({ when }) => onTwelve(when));
const DONE = ['f3:favour:haven_oats:done', 'f3:favour:haven_letters:done', 'f3:favour:haven_bell:done', 'f3:favour:haven_light:done',
  'f6:favour:haven_petition:done', 'f6:favour:haven_toll:done', 'f9:favour:haven_page:done', 'f6:told:table_let', 'f6:told:baking', 'f9:beat:the_undersigned'];
const TOWNS = { weather: ['haven_hedgewitch', 'haven_bridgewarden'], spot: ['haven_ostler', 'haven_gateguard'], crane: ['haven_post', 'haven_child'] };

/** Three greens as holding.js has them: `states` by machine, and the machines a notice names. */
function holdingWith(states = {}, named = null, hands = {}) {
  const greens = [['the_lower_green', 'lower_town', 'weather'], ['keepside_green', 'keepside', 'spot'], ['makeshift_green', 'makeshift', 'crane']]
    .map(([roomId, town, machine]) => ({ roomId, town, machine, state: states[machine] ?? 'new', hands: hands[machine] ?? 0 }));
  const idOf = (machine) => greens.find((green) => green.machine === machine).roomId;
  return { greens, notice: named && { greens: named.map(idOf), left: 75 }, served: named ? 1 : 0 };
}

/** A contestant on Floor 12 with everybody in reach, and what each of them says. */
function town({ record = [], holding = holdingWith(), sheet = {} } = {}) {
  const sim = floorSim();
  sim.game.floorNumber = 12;
  sim.game.record = [...record].sort();
  sim.game.holding = holding;
  const { speakers } = sim.floor.interactables;
  for (const { id } of everybody) speakers.push({ kind: 'person', id, name: id, x: 0, z: 0, stage: 0 });
  const me = local(sim);
  me.sheet = { ...me.sheet, cls: 'electrician', ...sheet };
  const speakerOf = (id) => speakers.find((speaker) => speaker.id === id);
  return {
    sim,
    me,
    say: (id, who = me) => sim.people.begin(who.id, speakerOf(id)),
    /** Everything somebody has to say by the group's id, until it is only small talk. */
    all: (id, who = me) => {
      const heard = [];
      for (let i = 0; i < 12; i += 1) {
        const { group } = sim.people.begin(who.id, speakerOf(id));
        if (group) heard.push(group);
      }
      return heard;
    },
    speakerOf,
  };
}

test('twelve people, two of them met here alone, each where the map is asked to have them', () => {
  const residents = residentsOn(12);
  assert.deepEqual(residents.map(({ id }) => id).sort(), everybody.map(({ id }) => id).sort());
  assert.equal(new Set(residents.map(({ spot }) => spot)).size, 12);
  assert.equal(residents.find(({ id }) => id === 'haven_child').name, 'Pim, No Longer Nine');
  for (const { name } of residents) assert.ok(name.length <= 26, name);
  for (const floor of [3, 6, 9]) {
    assert.equal(residentsOn(floor).length, 10);
    assert.equal(residentsOn(floor).find(({ id }) => id === 'haven_child').name, 'Pim, Aged Nine');
    for (const id of Object.keys(HOLDING_PLACES)) assert.ok(!residentsOn(floor).some((each) => each.id === id));
  }
});

test('everybody greets, once, with or without a record, and nobody says another\'s line', () => {
  for (const record of [[], DONE]) {
    const { all } = town({ record });
    for (const { id } of everybody) {
      const heard = all(id);
      assert.match(heard[0], /^f12_hello/, id);
      assert.equal(heard.filter((group) => group.startsWith('f12_hello')).length, 1, `${id} greets twice`);
      assert.ok(heard.length >= 2, `${id} has only a greeting`);
    }
  }
  const lines = everybody.flatMap(({ groups, idle }) => [...groups, ...idle].filter(({ when }) => onTwelve(when)).flatMap(({ lines: said, line }) => said ?? [line]));
  // The horn in the bell tower is the one thing told the same to whoever is remembered and whoever is not.
  const twice = lines.filter((line, i) => lines.indexOf(line) !== i);
  assert.ok(twice.length <= 3, twice.join('\n'));
});

test('who was helped before is remembered, and somebody with no record is never told that they did', () => {
  const [known, stranger] = [town({ record: DONE }), town()];
  const remembers = everybody.filter(({ id }) => known.all(id)[0] !== stranger.all(id)[0]).map(({ id }) => id);
  assert.equal(remembers.length, 10, 'all but the two who are new');
  for (const { id } of HAVEN_PEOPLE) {
    const asked = groupsOf(id).filter(({ when }) => when.record?.startsWith?.('f3:') || when.record?.startsWith?.('f6:') || when.record?.startsWith?.('f9:'));
    for (const { when } of asked) assert.ok(groupsOf(id).some(({ when: other }) => other.not?.record === when.record), `${id}: ${when.record}`);
  }
});

test('each green has two who speak for it: at a notice, when it is lost, and when it was held without help', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(HOLDING_HANDS).map(([machine, hands]) => [machine, hands.map(({ person }) => person)])), TOWNS);
  for (const { record } of Object.values(HOLDING_HANDS).flat()) assert.ok(DONE.includes(record), record);
  for (const [machine, people] of Object.entries(TOWNS)) {
    const other = Object.keys(TOWNS).find((each) => each !== machine);
    const held = { weather: 'held', spot: 'held', crane: 'held' };
    const few = town({ holding: holdingWith(held, [machine, other], { [machine]: 1 }) });
    const enough = town({ holding: holdingWith(held, [machine, other], { [machine]: 2 }) });
    const elsewhere = town({ holding: holdingWith(held, Object.keys(TOWNS).filter((each) => each !== machine)) });
    const dark = town({ holding: holdingWith({ ...held, [machine]: 'lost' }) });
    const alone = town({ holding: holdingWith(held), record: [`f12:kept:${machine}`] });
    for (const id of people) {
      const few1 = few.say(id).group;
      assert.match(few1, /^f12_(few|come)$/, id);
      assert.equal(enough.say(id).group, 'f12_come', id);
      assert.match(elsewhere.say(id).group, /^f12_hello/, id);
      assert.match(few.say(id).group, /^f12_hello/, `${id} still says hello after`);
      assert.ok(dark.all(id).includes('f12_dark') && !elsewhere.all(id).includes('f12_dark'), id);
      assert.ok(alone.all(id).includes('f12_kept') && !elsewhere.all(id).includes('f12_kept'), id);
    }
    assert.ok(people.some((id) => town({ holding: holdingWith(held), record: [`f12:lost:${machine}`] }).all(id).includes('f12_back')), machine);
  }
});

test('what the neighbours held alone, and what was lost, is written down by the machine that stands there', () => {
  const { sim } = town({ holding: holdingWith({ weather: 'held', spot: 'held' }) });
  const { game } = sim;
  game.events.emit('greenHeld', { roomId: 'the_lower_green', by: 'contestants' });
  assert.deepEqual(game.record, []);
  game.events.emit('greenHeld', { roomId: 'the_lower_green', by: 'neighbours' });
  game.events.emit('greenLost', { roomId: 'keepside_green' });
  game.events.emit('greenLost', { roomId: 'nowhere' });
  assert.deepEqual(game.record, ['f12:kept:weather', 'f12:lost:spot']);
  game.holding = null;
  game.events.emit('greenLost', { roomId: 'keepside_green' });
  assert.equal(game.record.length, 2);
});

test('the vote is asked until it is decided, once for everybody, and each side is heard before and after', () => {
  const eight = ['haven_innkeeper', 'haven_shopkeep', 'haven_baker', 'haven_ostler', 'haven_bridgewarden', 'haven_hedgewitch', 'haven_sexton', 'haven_post'];
  for (const [choice, writes, item] of [[0, 'f12:told:lease', 'explosive_rune'], [1, 'f12:told:held_over', 'force_field']]) {
    const { sim, me, all, speakerOf } = town();
    const partner = joinAt(sim, 'c2', 0.5, 0.5);
    for (const id of eight) assert.ok(all(id).includes('f12_side'), `${id} takes no side`);
    const quill = speakerOf('haven_gateguard');
    const { interactables } = sim.floor;
    for (const who of [me, partner]) {
      sim.people.begin(who.id, quill); // the greeting
      interactables.reply(who.id, quill, sim.people.begin(who.id, quill));
      const reading = interactables.reading[who.id];
      reading.line = reading.lines.length - 1;
      assert.deepEqual(interactables.questionFor(who.id).answers.map((answer) => answer.choice), [0, 1, 2]);
    }
    const give = (who, which) => sim.people.answer(who, { speaker: 'haven_gateguard', group: 'f12_vote', choice: which });
    const had = me.sheet.items[item] ?? 0;
    assert.equal(give(me, choice), null);
    assert.ok(me.sheet.items[item] > had);
    assert.equal(give(partner, 1 - choice), 'gone', 'a partner with the question still open is too late');
    assert.notEqual(interactables.reading.c2?.group, 'f12_vote', 'and is told how things stand, not left with a dead question');
    assert.equal(interactables.questionFor('c2')?.answers.some(({ choice: which }) => which === 1 - choice) ?? false, false);
    assert.deepEqual(sim.game.record.filter((entry) => entry.startsWith('f12:told:')), [writes]);
    const after = town({ record: [writes] });
    assert.ok(!after.all('haven_gateguard').includes('f12_vote'));
    assert.ok(eight.every((id) => !after.all(id).includes('f12_side')));
    const reacts = everybody.filter(({ groups, idle }) => [...groups, ...idle].some(({ when }) => when?.record === writes));
    assert.ok(eight.every((id) => reacts.some((person) => person.id === id)) && reacts.length >= 10, `${reacts.length}`);
  }
});

test('the desk speaks to whoever has no class, one, or two', () => {
  const first = (sheet) => town({ sheet }).say('haven_desk').group;
  assert.equal(first({ cls: null }), 'f12_hello');
  assert.equal(first({ cls: 'electrician' }), 'f12_hello_late');
  assert.equal(first({ cls: 'electrician', second: 'tidecaller' }), 'f12_two');
});

test('Turnip gives back what the bags came to, and finds itself in the register', () => {
  const { me, all } = town();
  const { gold } = me.sheet;
  all('haven_till');
  assert.equal(me.sheet.gold, gold + 60);
  assert.equal(town({ record: ['f12:favour:haven_register:done'] }).say('haven_till').group, 'f12_booked');
});

test('two favours: three names for the register, each told by somebody, and a spoon that pays with a place', () => {
  const mine = Object.values(FAVOURS).filter(({ floor }) => floor === 12);
  assert.deepEqual(mine.map(({ id, kind }) => [id, kind]), [['haven_register', 'visit'], ['haven_spoon', 'bring']]);
  const { sim, me, say } = town();
  me.sheet = { ...me.sheet, favours: { haven_register: { state: 'taken', seen: [] } } };
  for (const id of FAVOURS.haven_register.people) assert.equal(say(id).group, 'f12_named', id);
  assert.equal(me.sheet.favours.haven_register.state, 'ready');
  assert.equal(say('haven_sexton').group, 'f12_paid');
  assert.ok(sim.game.record.includes('f12:favour:haven_register:done'));
  assert.match(say(FAVOURS.haven_register.people[0]).group, /^f12_hello/, 'and there is still a greeting to come');
  const { pay, look } = FAVOURS.haven_spoon;
  assert.ok(GEAR[pay.gear].keepsake && GEAR[pay.gear].floor === 12);
  assert.ok(THINGS[look]);
});

test('the same talk leaves the same state', () => {
  const hashOf = () => {
    const { sim, all } = town({ holding: holdingWith({ spot: 'lost' }) });
    for (const { id } of everybody) all(id);
    return hashSim(sim);
  };
  assert.equal(hashOf(), hashOf());
});

test('the two who are new have figures of their own', () => {
  for (const { id } of HOLDING_PEOPLE) {
    const { solid, glow } = buildPerson(id);
    assert.ok(solid.attributes.position.count > 300 && glow, id);
  }
});

test('every sign has an id of this floor, a name that fits and a line or two', () => {
  assert.equal(new Set(HOLDING_SIGNS.map(({ id }) => id)).size, HOLDING_SIGNS.length);
  for (const { id, name, lines, where } of HOLDING_SIGNS) {
    assert.match(id, /^f12_sign_[a-z]+$/);
    assert.ok(name.length <= 26 && where, id);
    assert.ok(lines.length >= 1 && lines.length <= 2);
    for (const line of lines) assert.ok(line.length <= 120 && !/[—{}]/.test(line), `${id}, ${line.length}: ${line}`);
  }
});
