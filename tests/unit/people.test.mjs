import test from 'node:test';
import assert from 'node:assert/strict';

import { FLOORS } from '../../src/world/floors/index.js';
import { GEAR, ITEMS, MONSTERS, RACES, CLASSES, hasId } from '../../src/game/content/index.js';
import { FAVOURS, PEOPLE } from '../../src/game/content/live/people/index.js';
import { HOLDING_HANDS } from '../../src/game/content/live/people/holdingOver.js';
import { clearedEntry, favourEntry } from '../../src/game/record.js';
import { rollParcel } from '../../src/game/parcels.js';
import { createSim } from '../../src/game/sim.js';
import { readFavours } from '../../src/game/favours.js';
import { CONDITIONS, CONDITIONS_OF_THE_FLOOR, answersOf, holds, nextWords, readTalks } from '../../src/game/talk.js';
import { hashSim, snapshotSim } from '../../src/game/stateHash.js';
import { MAX_CARRIED } from '../../src/game/pack.js';
import { clearRoom, joinAt, local, send, stepFor } from './helpers.mjs';

const onFloor = (floor, options = {}) => createSim({ seed: 'people', floor, ...options });
const speakerOf = (sim, id) => sim.floor.interactables.speakers.find((speaker) => speaker.id === id);
const roomNamed = (sim, name) => sim.floor.dungeon.rooms.find((room) => room.name === name);
const readingOf = (sim, id = 'c1') => sim.floor.interactables.readingOf(id);

/** Stand somebody within reach of a person, on a spot that is free. */
function standBy(sim, id, contestant = local(sim)) {
  const { x, z } = speakerOf(sim, id);
  const spot = [0, 1, 2, 3, 4, 5, 6, 7]
    .map((i) => ({ x: x + Math.sin(i * Math.PI / 4) * 1.1, z: z + Math.cos(i * Math.PI / 4) * 1.1 }))
    .find((at) => sim.collision.isFree(at.x, at.z, 0.32, { as: 'contestant' }));
  assert.ok(spot, `no room beside ${id}`);
  contestant.body.setPosition(spot.x, spot.z, 0);
}

function interact(sim, contestant = local(sim)) {
  contestant.intent.interactPressed = true;
  sim.game.step();
}

/** Start somebody talking and press on to the last line of it. Returns what was read. */
function talkTo(sim, id, contestant = local(sim)) {
  if (readingOf(sim, contestant.id)) delete sim.floor.interactables.reading[contestant.id];
  standBy(sim, id, contestant);
  interact(sim, contestant);
  const heard = [];
  for (let i = 0; i < 12; i += 1) {
    const reading = readingOf(sim, contestant.id);
    if (!reading) break;
    assert.equal(reading.id, id);
    heard.push(reading.text);
    if (reading.line + 1 === reading.of) break;
    interact(sim, contestant);
  }
  return heard;
}

/** Give the answer that begins like this to whoever is asking. */
function answer(sim, words, contestant = local(sim)) {
  const reading = readingOf(sim, contestant.id);
  const given = reading?.answers?.find(({ text }) => text.startsWith(words));
  assert.ok(given, `nobody asked for "${words}": ${JSON.stringify(reading)}`);
  return send(sim, { type: 'answer', speaker: reading.id, group: sim.floor.interactables.questionFor(contestant.id).group, choice: given.choice }, contestant);
}

const clear = (sim, name) => clearRoom(sim, roomNamed(sim, name).id);

const FACTS = {
  record: ['f1:cleared:copy_room'], isCleared: (name) => name === 'Copy Room', isLight: (name) => name === 'Break Room',
  greenOf: (machine) => ({ spot: { state: 'held', manned: true, named: true }, crane: { state: 'lost', manned: false, named: false } }[machine] ?? null), second: null, floor: 1, race: 'human', cls: null, held: ['stale_bagel'], health: 0.5, talked: 1, moved: false,
  company: false, deaths: 0, fell: 1, lamps: 3, favourState: () => 'open',
  sideOf: (act) => ({ flock: 'ours', mill: 'theirs' })[act] ?? null, actsOf: (side) => ({ ours: 3, theirs: 1 })[side] ?? 0,
};

test('a condition holds when every part of it does', () => {
  assert.ok(holds(undefined, FACTS));
  assert.ok(holds({ record: 'f1:cleared:copy_room', cleared: ['Copy Room'], race: ['human', 'gargoyle'], cls: null }, FACTS));
  assert.ok(!holds({ cleared: ['Copy Room', 'Open Plan'] }, FACTS));
  assert.ok(holds({ holds: 'stale_bagel', healthBelow: 0.6, talked: [1, 1], favour: { x: ['open', 'met'] } }, FACTS));
  assert.ok(!holds({ healthBelow: 0.5 }, FACTS) && !holds({ talked: [0, 0] }, FACTS) && !holds({ talked: [2] }, FACTS));
  assert.ok(holds({ not: { deaths: 1 }, any: [{ race: 'gargoyle' }, { floor: 1 }] }, FACTS));
  assert.ok(holds({ light: 'Break Room' }, FACTS) && !holds({ light: 'Copy Room' }, FACTS));
  assert.ok(holds({ act: { flock: 'ours', mill: ['open', 'theirs'] } }, FACTS) && !holds({ act: { mill: 'ours' } }, FACTS) && !holds({ act: { bean: ['open', 'ours', 'theirs'] } }, FACTS));
  assert.ok(holds({ bill: { ours: 3 } }, FACTS) && holds({ bill: { ours: 2, theirs: 1 } }, FACTS) && !holds({ bill: { ours: 3, theirs: 2 } }, FACTS));
  assert.ok(holds({ lamps: 3, fell: 1 }, FACTS) && !holds({ lamps: 4 }, FACTS) && !holds({ fell: 2 }, FACTS));
  assert.throws(() => holds({ mood: 'fine' }, FACTS), /No such condition/);
});

test('a condition can ask how a green stands, who a notice names, what hands there are, and after a second class', () => {
  assert.ok(holds({ green: { spot: 'held', crane: ['new', 'lost'] } }, FACTS) && !holds({ green: { spot: 'held', crane: 'held' } }, FACTS));
  assert.ok(holds({ notice: 'spot' }, FACTS) && !holds({ notice: 'crane' }, FACTS));
  assert.ok(holds({ manned: 'spot' }, FACTS) && !holds({ manned: 'crane' }, FACTS));
  assert.ok(holds({ second: null }, FACTS) && !holds({ not: { second: null } }, FACTS) && holds({ second: ['bard', 'x'] }, { ...FACTS, second: 'x' }));
  // Where there is no such green, nothing holds of it.
  for (const when of [{ green: { weather: ['new', 'held', 'lost'] } }, { notice: 'weather' }, { manned: 'weather' }]) assert.ok(!holds(when, FACTS), JSON.stringify(when));
});

test('the first group that holds is said, a reply never by itself, and nothing twice running', () => {
  const person = {
    groups: [
      { id: 'owed', pays: 'job', lines: ['a'] }, { id: 'news', once: true, when: { talked: [1] }, lines: ['b'] },
      { id: 'answer', reply: true, lines: ['c'] }, { id: 'offer', lines: ['d'] },
    ],
    idle: ['e', { when: { floor: 2 }, line: 'f' }, { when: { floor: 1 }, line: 'g' }],
  };
  const next = (facts, talk) => {
    const words = nextWords(person, { ...FACTS, ...facts }, talk);
    return words.group?.id ?? words.idle;
  };
  assert.equal(next({ favourState: () => 'ready' }), 'owed');
  assert.equal(next({}), 'news');
  assert.equal(next({}, { said: ['news'] }), 'offer');
  assert.equal(next({}, { said: ['news'], last: 'offer', times: 0 }), 'e');
  assert.equal(next({}, { said: ['news'], last: 'offer', times: 1 }), 'g', 'what does not hold is left out');
  assert.equal(nextWords({}, FACTS), null);
  assert.deepEqual(answersOf({ answers: [{ text: 'x', spends: 'gold_tooth' }, { text: 'y', takes: 'job' }] }, FACTS), [{ choice: 1, text: 'y' }]);
});

test('somebody asks, the answer goes through the Intent, and what follows is theirs alone', () => {
  const sim = onFloor(1);
  const heard = talkTo(sim, 'dot');
  assert.equal(heard.length, 3);
  assert.deepEqual(readingOf(sim).answers.map(({ choice }) => choice), [0, 1, 2]);
  assert.deepEqual(send(sim, { type: 'answer', speaker: 'dot', group: sim.floor.interactables.questionFor('c1').group, choice: 7 }).reason, 'choice');
  assert.deepEqual(send(sim, { type: 'answer', speaker: 'ines', choice: 0 }).reason, 'nobody');
  assert.equal(answer(sim, 'How many').event, 'commandDone');
  assert.match(readingOf(sim).text, /To this desk/);
  assert.equal(send(sim, { type: 'answer', speaker: 'dot', choice: 0 }).reason, 'nobody', 'it was a line, not a question');
  assert.notEqual(talkTo(sim, 'dot')[0], heard[0], 'nobody repeats a greeting');
});

test('a question can be left with a press, by walking off, or by being killed', () => {
  const sim = onFloor(1);
  talkTo(sim, 'dot');
  interact(sim);
  assert.equal(readingOf(sim), null);
  talkTo(sim, 'lobby_fish');
  assert.ok(readingOf(sim).answers);
  local(sim).body.setPosition(speakerOf(sim, 'lobby_fish').x - 5, local(sim).body.z, 0);
  sim.game.step();
  assert.equal(readingOf(sim), null);
  assert.equal(send(sim, { type: 'answer', speaker: 'lobby_fish', choice: 0 }).reason, 'nobody');
});

test('a favour left unanswered is asked again at the next press', () => {
  const sim = onFloor(1);
  talkTo(sim, 'desmond'); // the greeting
  const asked = talkTo(sim, 'desmond');
  assert.ok(readingOf(sim).answers.some(({ text }) => text.startsWith('I will get it back')));
  interact(sim);
  assert.equal(readingOf(sim), null);
  assert.deepEqual(talkTo(sim, 'desmond'), asked);
});

test('nobody talks in the middle of a fight', () => {
  const sim = onFloor(1);
  const { id } = roomNamed(sim, 'Executive Wing, South');
  sim.rooms.byId(id).state = 'live';
  standBy(sim, 'gerald');
  assert.equal(sim.floor.interactables.speakerInReach(local(sim).body), null);
  sim.rooms.byId(id).state = 'unseen';
  assert.equal(sim.floor.interactables.speakerInReach(local(sim).body)?.id, 'gerald');
});

test('race, Health and what is held are noticed', () => {
  const sim = onFloor(1);
  local(sim).sheet = { ...local(sim).sheet, race: 'mothfolk' };
  talkTo(sim, 'dot');
  assert.match(talkTo(sim, 'dot')[0], /Mothfolk/);
  const me = local(sim);
  me.body.hp = me.body.maxHp * 0.2;
  const potions = me.sheet.items.healing_potion ?? 0;
  assert.match(talkTo(sim, 'priya')[0], /dripping/);
  assert.equal(me.sheet.items.healing_potion, potions + 1);
  me.sheet = { ...me.sheet, items: { ...me.sheet.items, stale_bagel: 1 } };
  talkTo(sim, 'vending');
  const { gold } = me.sheet;
  answer(sim, 'Put a bagel in');
  assert.equal(me.sheet.items.stale_bagel ?? 0, 0);
  assert.equal(me.sheet.gold, gold + 30);
});

test('a thing is fetched, brought back and paid for once, and the record says so', () => {
  const sim = onFloor(1);
  const me = local(sim);
  talkTo(sim, 'desmond');
  answer(sim, 'Can I get you');
  interact(sim);
  answer(sim, 'I will get it back');
  assert.equal(me.sheet.favours.desmond_transcript.state, 'taken');
  assert.deepEqual(sim.people.linesFor(me).map(({ text, ready }) => [text, ready]), [["Find Desmond's transcript in the Copy Room", false]]);
  assert.equal(sim.floor.interactables.finds.length, 0, 'not while its room is to be fought for');

  clear(sim, 'Copy Room');
  sim.game.step();
  const [find] = sim.floor.interactables.finds;
  me.body.setPosition(find.x, find.z - 0.6, 0);
  interact(sim);
  assert.equal(me.sheet.favours.desmond_transcript.state, 'ready');
  sim.game.step();
  assert.equal(sim.floor.interactables.finds.length, 0);
  assert.match(sim.people.linesFor(me)[0].text, /Go back to Desmond/);

  const { gold } = me.sheet;
  assert.match(talkTo(sim, 'desmond')[0], /That is it/);
  assert.equal(me.sheet.gold, gold + 35);
  assert.ok(sim.game.record.includes('f1:favour:desmond_transcript:done'));
  assert.deepEqual(sim.people.linesFor(me), []);
  talkTo(sim, 'desmond');
  assert.equal(me.sheet.gold, gold + 35, 'it is paid once');
});

test('every kill of the floor counts, so a favour asked late is done already and paid on the spot', () => {
  const sim = onFloor(2);
  const me = local(sim);
  clear(sim, 'The Theater');
  talkTo(sim, 'f2_pianist');
  answer(sim, 'Play me');
  sim.people.slain.neon_sign = 3;
  let asked = false;
  for (let i = 0; i < 4 && !asked; i += 1) {
    talkTo(sim, 'f2_pianist');
    asked = Boolean(readingOf(sim).answers?.some(({ text }) => text === 'Consider it done.'));
  }
  const { gold } = me.sheet;
  answer(sim, 'Consider it done');
  assert.match(readingOf(sim).text, /Listen/);
  assert.equal(me.sheet.favours.f2_quiet.state, 'done');
  assert.equal(me.sheet.gold, gold + 60);
});

test('looking in on people counts those who were talked to before, unless it has to be anew', () => {
  const sim = onFloor(1);
  const me = local(sim);
  talkTo(sim, 'gerald');
  talkTo(sim, 'ines');
  answer(sim, 'I will look for them');
  assert.deepEqual(me.sheet.favours.ines_headcount.seen, ['gerald']);
  talkTo(sim, 'desmond');
  assert.match(sim.people.linesFor(me)[0].text, /2 of 3/);
  talkTo(sim, 'bettina');
  assert.equal(me.sheet.favours.ines_headcount.state, 'ready');
  talkTo(sim, 'ines');
  assert.equal(me.sheet.gear.last_lantern, 1);

  const ship = onFloor(2);
  talkTo(ship, 'f2_intercom');
  talkTo(ship, 'f2_winner');
  answer(ship, 'I could ask');
  answer(ship, 'I will ask it');
  assert.equal(local(ship).sheet.favours.f2_postcard.state, 'taken');
  assert.match(talkTo(ship, 'f2_intercom').at(-1), /I do not know/);
  assert.equal(local(ship).sheet.favours.f2_postcard.state, 'ready');
});

test('a room cleared as asked pays in full, one after a fall pays less, and one already cleared is not asked for', () => {
  const take = (sim) => {
    talkTo(sim, 'temp');
    answer(sim, 'What happens');
    interact(sim);
    answer(sim, 'I will stay on my feet');
  };
  const paid = (fall) => {
    const sim = onFloor(1);
    const me = local(sim);
    take(sim);
    const room = roomNamed(sim, 'The Performance Review');
    sim.game.events.emit('roomLive', { roomId: room.id, id: me.id });
    if (fall) sim.game.events.emit('contestantDied', { id: me.id, x: 0, z: 0 });
    sim.game.events.emit('roomCleared', { roomId: room.id });
    assert.equal(me.sheet.favours.temp_review.state, fall ? 'short' : 'ready');
    const { gold } = me.sheet;
    const said = talkTo(sim, 'temp')[0];
    return [me.sheet.gold - gold, said];
  };
  assert.equal(paid(false)[0], 50);
  const [less, said] = paid(true);
  assert.equal(less, 25);
  assert.match(said, /interruption/);

  const sim = onFloor(1);
  sim.rooms.byId(roomNamed(sim, 'The Performance Review').id).state = 'cleared';
  assert.equal(sim.people.favourState('temp_review', local(sim)), 'gone');
});

test('a favour the floor cannot supply is never offered', () => {
  const sim = onFloor(2);
  assert.equal(sim.people.favourState('f2_quiet', local(sim)), 'open');
  assert.equal(sim.people.favourState('temp_review', local(sim)), 'gone', 'another floor');
  for (const enemy of sim.floor.enemies.enemies.values()) if (enemy.kind === 'neon_sign') enemy.kind = 'slush';
  assert.equal(sim.people.favourState('f2_quiet', local(sim)), 'gone', 'fewer of them than are wanted');
});

test('whoever is still owed on the stairs is paid there', () => {
  const sim = onFloor(1);
  const me = local(sim);
  me.sheet = { ...me.sheet, favours: { desmond_transcript: { state: 'ready', seen: [] }, temp_review: { state: 'taken', seen: [] } } };
  const paid = [];
  sim.game.events.on('favourPaid', (event) => paid.push(event));
  const { gold } = me.sheet;
  const exit = sim.floor.dungeon.exitRoomId;
  sim.rooms.byId(exit).state = 'cleared';
  stepFor(sim, 0.1);
  const { x, z } = sim.floor.interactables.stairs;
  me.body.setPosition(x, z, 0);
  stepFor(sim, 1);
  assert.equal(sim.game.gameState, 'results');
  assert.deepEqual(paid.map(({ favourId, sent }) => [favourId, sent]), [['desmond_transcript', true]]);
  assert.equal(me.sheet.gold, gold + 35);
  sim.goToFloor(2);
  assert.deepEqual([me.sheet.favours, me.sheet.talks], [{}, {}]);
  assert.ok(sim.game.record.includes('f1:favour:desmond_transcript:done'));
});

test('the four of the crew sign out one by one, and only once they have been asked', () => {
  const sim = onFloor(8);
  const me = local(sim);
  const crew = FAVOURS.f8_sign_out.people;
  assert.equal(crew.length, 4);
  talkTo(sim, crew[0]);
  talkTo(sim, 'f8_doorkeeper');
  answer(sim, 'Has nobody');
  interact(sim);
  answer(sim, 'I will ask them');
  assert.deepEqual(me.sheet.favours.f8_sign_out, { state: 'taken', seen: [] });
  assert.match(talkTo(sim, crew[0])[0], /spell Hand/);
  for (const id of crew.slice(1)) talkTo(sim, id);
  assert.equal(me.sheet.favours.f8_sign_out.state, 'ready');
  const { gold } = me.sheet;
  assert.match(talkTo(sim, 'f8_doorkeeper')[0], /Four names/);
  assert.equal(me.sheet.gold, gold + FAVOURS.f8_sign_out.pay.gold);
});

test('two contestants have their own talk and their own favours', () => {
  const sim = onFloor(1);
  const friend = joinAt(sim, 'c2', 5, 5);
  talkTo(sim, 'dot');
  assert.equal(talkTo(sim, 'dot', friend).length, 3, 'the greeting is new to them');
  answer(sim, 'Any advice', friend);
  assert.match(readingOf(sim, 'c2').text, /optional/);
  talkTo(sim, 'ines', friend);
  answer(sim, 'I will look', friend);
  assert.deepEqual(Object.keys(friend.sheet.favours), ['ines_headcount']);
  assert.deepEqual(local(sim).sheet.favours, {});
});

test('somebody in hiding walks to the safe room once it is won, and stands somewhere free', () => {
  const sim = onFloor(1);
  const { x, z } = speakerOf(sim, 'gerald');
  const cell = () => { const at = sim.floor.navGrid.worldToCell(x, z); return sim.floor.navGrid.isBlocked(at.ix, at.iz); };
  assert.equal(cell(), true);
  clear(sim, 'Executive Wing, South');
  stepFor(sim, 5);
  assert.ok(!speakerOf(sim, 'gerald').walk, 'there is time for a word with him first');
  stepFor(sim, 2.5);
  const gerald = speakerOf(sim, 'gerald');
  assert.ok(gerald.walk, 'he is on his way');
  assert.equal(cell(), false, 'nobody stands where he was');
  assert.ok(sim.collision.isFree(x, z, 0.3, { as: 'contestant' }));
  local(sim).body.setPosition(5, 5, 0); // Out of sight he is there at once.
  stepFor(sim, 0.2);
  assert.equal(gerald.walk, null);
  assert.equal(gerald.roomId, sim.floor.dungeon.safeRoomId);
  assert.equal(sim.rooms.roomAt(gerald).id, sim.floor.dungeon.safeRoomId);
  assert.ok(!sim.collision.isFree(gerald.x, gerald.z, 0.1), 'he is solid where he stands');
  talkTo(sim, 'gerald');
});

test('a floor put back with no events has everybody where they went, and nothing owed is lost', () => {
  const sim = onFloor(2);
  const me = local(sim);
  me.sheet = { ...me.sheet, favours: { f2_quiet: { state: 'taken', seen: [] }, ines_headcount: { state: 'taken', seen: [] }, gone_since: { state: 'done', seen: [] } }, talks: { f2_pianist: { times: 1, said: [], last: 'hello' }, dot: { times: 1, said: [], last: null } } };
  const { load } = sim.people;
  // As a saved world does it: the rooms are cleared after the floor is made, and before `floorChanged`.
  sim.people.load = (floor) => {
    load.call(sim.people, floor);
    for (const room of sim.rooms.rooms) if (['The Theater', 'The Galley'].includes(floor.dungeon.rooms[room.id].name)) room.state = 'cleared';
  };
  sim.loadFloor();
  assert.equal(speakerOf(sim, 'f2_lobster').roomId, sim.floor.dungeon.safeRoomId);
  assert.notEqual(speakerOf(sim, 'f2_winner').roomId, sim.floor.dungeon.safeRoomId);
  assert.deepEqual(Object.keys(me.sheet.favours), ['f2_quiet'], 'only what is of this floor');
  assert.deepEqual(Object.keys(me.sheet.talks), ['f2_pianist']);
  assert.match(sim.people.linesFor(me)[0].text, /1 more/, 'two of the three died in the Theater');
});

test('whoever comes back to a town is greeted again, as what was said was said on another floor', () => {
  const said = { haven_innkeeper: { times: 2, said: ['hello'], last: 'hello' } };
  const settled = (talksOn) => {
    const sim = onFloor(6);
    const me = local(sim);
    me.sheet = { ...me.sheet, talks: said, talksOn };
    sim.loadFloor();
    return [me.sheet.talks, me.sheet.talksOn];
  };
  assert.deepEqual(settled(3)[0], {}, 'they have the same id on Floor 3');
  assert.deepEqual(settled(6), [said, 6], 'a floor that is come back to is as it was left');
  assert.deepEqual(settled(0), [said, 6], 'a save from before the number was kept');
  const sim = onFloor(1);
  talkTo(sim, 'dot');
  assert.equal(local(sim).sheet.talksOn, 1, 'the number is of the floor it was said on');
});

test('talks and favours are read back from a save, less what the game no longer has', () => {
  const sim = onFloor(1);
  talkTo(sim, 'dot');
  talkTo(sim, 'ines');
  answer(sim, 'I will look');
  const { talks, favours } = JSON.parse(JSON.stringify(local(sim).sheet));
  assert.deepEqual([readTalks(talks), readFavours(favours)], [local(sim).sheet.talks, local(sim).sheet.favours]);
  assert.deepEqual(readTalks({ nobody: { times: 1, said: [], last: null } }), {});
  assert.deepEqual(readFavours({ nothing: { state: 'done', seen: [] } }), {});
  for (const wrong of [null, [], 'x', { dot: null }, { dot: { times: -1, said: [], last: null } }, { dot: { times: 1, said: [7], last: null } }]) assert.equal(readTalks(wrong), null);
  for (const wrong of [null, [], { ines_headcount: { state: 'open', seen: [] } }, { ines_headcount: { state: 'done' } }]) assert.equal(readFavours(wrong), null);
});

test('everybody who can move ends up in the safe room, beside each other and in nobody\'s way', () => {
  for (const floor of [1, 2]) {
    const sim = onFloor(floor);
    for (const { name } of sim.floor.dungeon.rooms) if (name) sim.game.record.push(clearedEntry(floor, name));
    stepFor(sim, 8);
    const { safeRoomId } = sim.floor.dungeon;
    const { speakers, stations } = sim.floor.interactables;
    const movers = speakers.filter(({ id }) => PEOPLE[id]?.moves);
    assert.ok(movers.length >= 3);
    for (const mover of movers) {
      assert.equal(sim.rooms.roomAt(mover)?.id, safeRoomId, mover.id);
      for (const thing of [...speakers, ...stations]) {
        if (thing !== mover) assert.ok(Math.hypot(thing.x - mover.x, thing.z - mover.z) > 1.2, `${mover.id} by ${thing.id ?? thing.station}`);
      }
      standBy(sim, mover.id);
      assert.equal(sim.floor.interactables.speakerInReach(local(sim).body)?.id, mover.id);
    }
  }
});

test('nobody stands in a doorway, across a way back, at a station or on the rack', () => {
  const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const sidesOf = ({ x, z, width, orientation }) => [-0.5, 0, 0.5]
    .map((share) => (orientation === 'vertical' ? { x, z: z + share * width } : { x: x + share * width, z }));
  for (const floor of [1, 2, 8, 10, 11, 14]) {
    const sim = onFloor(floor);
    const { interactables, dungeon } = sim.floor;
    const persons = interactables.speakers.filter(({ kind }) => kind === 'person');
    assert.ok(persons.every(({ id }) => PEOPLE[id]) && persons.length >= ([8, 10, 11, 14].includes(floor) ? 5 : 9));
    const gates = dungeon.shortcuts.flatMap(({ doors }) => doors);
    assert.ok(gates.length >= ([8, 10, 11, 14].includes(floor) ? 1 : 2));
    if (floor === 1) assert.ok(interactables.offers.some(({ rack }) => rack));
    const clearOf = (person) => {
      // The Automatic Door is one, and stands by it.
      if (person.id !== 'f2_greeter') for (const door of [...interactables.doors, ...gates]) for (const spot of sidesOf(door)) assert.ok(near(spot, person) > 1.6, `${person.id} by a door at ${door.x}, ${door.z}`);
      for (const station of interactables.stations) assert.ok(near(station, person) > 1.3, `${person.id} at ${station.station}`);
      for (const offer of interactables.offers) assert.ok(near(offer, person) > 1.5, `${person.id} on the rack`);
    };
    persons.forEach(clearOf);
    // Those who go to the safe room are sent to a spot that is free, not to one that has to be moved.
    for (const { name } of dungeon.rooms) if (name) sim.game.record.push(clearedEntry(floor, name));
    stepFor(sim, 8);
    const room = dungeon.rooms[dungeon.safeRoomId];
    for (const person of persons.filter(({ id }) => PEOPLE[id].moves)) {
      const { to } = PEOPLE[person.id].moves.at(-1);
      assert.ok(near(person, { x: room.x + to.x + 0.5, z: room.z + to.z + 0.5 }) < 0.8, `${person.id} was moved to ${person.x}, ${person.z}`);
      clearOf(person);
    }
  }
});

test('one who leaves in the middle of a talk is not waited for', () => {
  const sim = onFloor(1);
  const other = joinAt(sim, 'c2', 5, 5);
  talkTo(sim, 'desmond', other);
  assert.ok(readingOf(sim, other.id));
  sim.game.removeContestant(other.id);
  assert.equal(sim.floor.interactables.reading[other.id], undefined);
});

test('Priya sees to one who is hurt first, and then says who she is', () => {
  const sim = onFloor(1);
  const { body } = local(sim);
  body.hp = Math.ceil(body.maxHp * 0.3);
  assert.match(talkTo(sim, 'priya').join(' '), /dripping/);
  assert.match(talkTo(sim, 'priya').join(' '), /Night cleaner/);
  assert.ok(sim.game.record.includes('f1:met:priya'));
});

test('the same talk from the same seed leaves the same state, and all of it is plain data', () => {
  const run = () => {
    const sim = onFloor(1);
    talkTo(sim, 'ines');
    answer(sim, 'I will look');
    clear(sim, 'Copy Room');
    clear(sim, 'Open Plan');
    stepFor(sim, 8);
    talkTo(sim, 'desmond');
    return sim;
  };
  const [first, second] = [run(), run()];
  assert.equal(hashSim(first), hashSim(second));
  assert.deepEqual(JSON.parse(JSON.stringify(snapshotSim(first).people)), snapshotSim(first).people);
  assert.equal(first.floor.interactables.snapshot().people, undefined);
  talkTo(second, 'dot');
  assert.notEqual(hashSim(first), hashSim(second));
});

// ---- What is written --------------------------------------------------------------

const conditionsIn = (when) => Object.entries(when ?? {}).flatMap(([key, value]) => (
  key === 'not' ? [key, ...conditionsIn(value)] : key === 'any' ? [key, ...value.flatMap(conditionsIn)] : [key]));
const partsOf = (when, wanted) => Object.entries(when ?? {}).flatMap(([key, value]) => (
  key === 'not' ? partsOf(value, wanted) : key === 'any' ? value.flatMap((each) => partsOf(each, wanted))
    : key === wanted ? (Array.isArray(value) ? value : [value]) : []));
const isGift = ({ items = {}, gear }) => Object.entries(items).every(([id, count]) => ITEMS[id]?.live && count <= MAX_CARRIED)
  && (!gear || GEAR[gear]?.live);

test('every person is whole: ids, lines, answers and what they lead to', () => {
  for (const { id, name, short = '', groups, idle, moves = [] } of Object.values(PEOPLE)) {
    assert.ok(name.length <= 26 && short.length <= 26, name);
    assert.ok(idle.length >= 2, `${id} has nothing small to say`);
    assert.equal(new Set(groups.map((group) => group.id)).size, groups.length, `${id} has two groups of one id`);
    const whens = [...groups, ...idle, ...moves, ...groups.flatMap(({ answers = [] }) => answers)].map(({ when }) => when);
    for (const key of whens.flatMap(conditionsIn)) assert.ok(CONDITIONS.includes(key), `${id}: ${key}`);
    for (const { when } of moves) assert.ok(conditionsIn(when).every((key) => CONDITIONS_OF_THE_FLOOR.includes(key)), id);
    for (const race of whens.flatMap((when) => partsOf(when, 'race'))) assert.ok(hasId(RACES, race), `${id}: ${race}`);
    for (const cls of whens.flatMap((when) => partsOf(when, 'cls'))) assert.ok(cls === null || CLASSES[cls]?.live, `${id}: ${cls}`);
    for (const item of whens.flatMap((when) => partsOf(when, 'holds'))) assert.ok(hasId(ITEMS, item) || hasId(GEAR, item), `${id}: ${item}`);
    for (const favours of whens.flatMap((when) => partsOf(when, 'favour'))) for (const each of Object.keys(favours)) assert.ok(FAVOURS[each], each);
    const reached = new Set(groups.flatMap(({ answers = [] }) => answers.map(({ to }) => to)));
    for (const group of groups) {
      const { lines, answers = [], pays, gives = {}, writes = 'a:b', reply } = group;
      const spokenHere = [...lines, ...answers.flatMap(({ say = [] }) => say)];
      assert.ok(lines.length >= 1 && lines.length <= 4 && answers.length <= 3, `${id}.${group.id}`);
      for (const line of spokenHere) {
        assert.ok(line.length <= 120, `${id}.${group.id}, ${line.length}: ${line}`);
        assert.doesNotMatch(line, /\bturns?\b|gauge|\brow\b|[—]/i, `${id}.${group.id}`);
      }
      if (reply) assert.ok(reached.has(group.id), `${id}.${group.id} is never reached`);
      if (pays) assert.equal(FAVOURS[pays].from, id);
      assert.ok(isGift(gives), `${id}.${group.id} gives something that is not there`);
      assert.match(writes, /^[a-z0-9_]+(:[a-z0-9_]+)+$/);
      for (const { text, to, takes, spends } of answers) {
        assert.ok(text.length <= 36, `${id}: ${text}`);
        assert.ok(!to || groups.some((other) => other.id === to), `${id}: no group ${to}`);
        if (takes) assert.equal(FAVOURS[takes].from, id);
        if (spends) assert.ok(ITEMS[spends].live, spends);
      }
    }
    for (const small of idle) {
      const line = small.line ?? small;
      assert.ok(line.length <= 120, `${id}, ${line.length}: ${line}`);
      assert.doesNotMatch(line, /\bturns?\b|gauge|\brow\b|[—]/i, id);
    }
  }
});

test('every record a person asks after is one that something writes', () => {
  const written = new Set(Object.values(FAVOURS).map(({ floor, id }) => favourEntry(floor, id)));
  for (const machine of Object.keys(HOLDING_HANDS)) for (const what of ['kept', 'lost']) written.add(`f12:${what}:${machine}`);
  for (const { number, build } of Object.values(FLOORS)) {
    const { rooms } = build({ seed: 1 });
    for (const { name, monsters } of rooms) {
      written.add(clearedEntry(number, name));
      for (const kind of monsters) written.add(`f${number}:beat:${kind}`);
    }
  }
  for (const { groups } of Object.values(PEOPLE)) {
    for (const { writes, answers = [], when } of groups) {
      const floors = when?.floor ? [when.floor] : [1, 2, 3, 6, 9, 10, 11, 12, 13, 14, 15];
      for (const entry of [writes, ...answers.map((answer) => answer.writes)]) if (entry) for (const floor of floors) written.add(`f${floor}:${entry}`);
      // What a reply writes goes under the floor of the answer that led to it.
      if (writes && !when?.floor) for (const floor of [3, 6, 9, 10, 11, 13, 14, 15]) written.add(`f${floor}:${writes}`);
    }
  }
  for (const { id, groups, idle, moves = [] } of Object.values(PEOPLE)) {
    for (const { when } of [...groups, ...idle, ...moves]) {
      for (const entry of partsOf(when, 'record')) assert.ok(written.has(entry), `${id}: ${entry}`);
    }
  }
});

test('nothing is written that nobody asks after, and an entry is short', () => {
  const asked = Object.values(PEOPLE).flatMap(({ groups, idle, moves = [] }) => [...groups, ...idle, ...moves].flatMap(({ when }) => partsOf(when, 'record')));
  for (const { id, groups } of Object.values(PEOPLE)) {
    for (const entry of groups.flatMap(({ writes, answers = [] }) => [writes, ...answers.map((each) => each.writes)]).filter(Boolean)) {
      assert.ok(entry.length <= 40);
      assert.ok(asked.some((record) => record.endsWith(`:${entry}`)), `${id} writes ${entry}, and nobody reads it`);
    }
  }
});

test('every favour can be taken and is paid, on the floor it belongs to', () => {
  for (const { id, name, from, kind, goal, monster, pay, short } of Object.values(FAVOURS)) {
    assert.ok(name.length <= 26, name);
    const { groups } = PEOPLE[from];
    assert.ok(groups.some(({ answers = [] }) => answers.some(({ takes }) => takes === id)), `${id} is never offered`);
    assert.ok(groups.some(({ pays, when }) => pays === id && conditionsIn(when).every((key) => key === 'floor' || key === 'record')), `${id} is never paid`);
    assert.ok(isGift(pay) && (kind !== 'clear' || isGift(short)), id);
    assert.ok(kind === 'beat' ? hasId(MONSTERS, monster) : goal.length <= 60, id);
  }
  for (const [floor, seed] of [[1, 'a'], [1, 'b'], [2, 'a'], [2, 'b'], [8, 'a'], [8, 'b'], [10, 'a'], [10, 'b'], [11, 'a'], [11, 'b'], [14, 'a'], [14, 'b']]) {
    const sim = createSim({ seed, floor });
    const here = Object.values(FAVOURS).filter((favour) => favour.floor === floor);
    assert.ok(here.length >= 2);
    for (const { id } of here) assert.equal(sim.people.favourState(id, local(sim)), 'open', id);
  }
});

test('what lies in a room to be found can be walked to', () => {
  const looked = new Set();
  for (const { id, floor, kind, room: where } of Object.values(FAVOURS)) {
    if (kind !== 'bring' || !FLOORS[floor]) continue; // Not those of a visit to come.
    const sim = onFloor(floor);
    looked.add(floor);
    const room = sim.floor.dungeon.rooms.find(({ name, role }) => name === where || role === where).name;
    local(sim).sheet = { ...local(sim).sheet, favours: { [id]: { state: 'taken', seen: [] } } };
    sim.rooms.byId(roomNamed(sim, room).id).state = 'cleared';
    sim.game.step();
    const [find] = sim.floor.interactables.finds;
    assert.equal(sim.rooms.roomAt(find).name ?? sim.floor.dungeon.rooms[find.roomId].name, room);
    sim.floor.interactables.openAllDoors();
    assert.ok(sim.floor.navGrid.findPath(sim.floor.layout.start, find).reached, id);
  }
  assert.deepEqual([...looked].sort((a, b) => a - b), [1, 2, 3, 6, 8, 9, 10, 11, 12, 13, 14, 15].filter((floor) => FLOORS[floor]));
});

test('a keepsake comes from nobody else', () => {
  const kept = Object.values(GEAR).filter(({ keepsake }) => keepsake).map(({ id }) => id);
  assert.ok(kept.length >= 3);
  const given = [...Object.values(FAVOURS).map(({ pay }) => pay.gear),
    ...Object.values(PEOPLE).flatMap(({ groups }) => groups.map(({ gives }) => gives?.gear))].filter(Boolean);
  assert.deepEqual([...given].sort(), [...kept].sort());
  for (let i = 0; i < 300; i += 1) {
    const gear = rollParcel({ id: i, tier: 'notarized', from: 'test' }, { runSeed: 'k', contestantId: 'c1', floor: 12 }).find(({ kind }) => kind === 'gear');
    assert.ok(gear && !kept.includes(gear.gearId));
  }
});
