// The gear, the people and the words of Floor 11: what is theirs alone. What every floor's have in
// common is asked in people.test.mjs, buildGear.test.mjs and everyFloor.test.mjs.
//
// The floor is built from its own file here, so that this can be asked before the show goes that far.

import test from 'node:test';
import assert from 'node:assert/strict';

import { GEAR, PERKS } from '../../src/game/content/index.js';
import { ORBIT_KINDS } from '../../src/game/content/live/orbitMonsters.js';
import { ORBIT_ATTACKS, ORBIT_PIECES, ORBIT_WEAPONS } from '../../src/game/content/live/orbitGear.js';
import { FAVOURS, PEOPLE } from '../../src/game/content/live/people/index.js';
import { SEGMENT_TUNING } from '../../src/game/content/live/segments.js';
import { changeSheet } from '../../src/game/contestants.js';
import { rateOf } from '../../src/game/swings.js';
import { CLAUSE_LINES, clauseLine } from '../../src/shell/clauseLines.js';
import { countedOut, gravityLine } from '../../src/shell/gravityLines.js';
import { buildLowOrbit } from '../../src/world/floors/lowOrbit.js';
import { dummyAt, floorSim, local, openRoom, practiceSim, stepFor } from './helpers.mjs';

const dungeon = buildLowOrbit({ seed: 'people' });
const roomNamed = (name) => dungeon.rooms.find((room) => room.name === name);
const mine = Object.values(PEOPLE).filter(({ id }) => id.startsWith('f11_'));
const favours = Object.values(FAVOURS).filter(({ floor }) => floor === 11);
const sum = (stats) => Object.values(stats).reduce((all, each) => all + each, 0);

// ---- Gear ----------------------------------------------------------------------

test('nine pieces and two weapons, a rare for the key and an epic for the way out', () => {
  assert.equal(ORBIT_PIECES.length, 9);
  assert.equal(Object.keys(ORBIT_WEAPONS).length, 2);
  assert.deepEqual(ORBIT_PIECES.filter(({ rarity }) => rarity === 'epic').map(({ id }) => id), ['ton_of_nothing']);
  for (const { id } of [...ORBIT_PIECES, ...Object.values(ORBIT_WEAPONS)]) {
    assert.ok(GEAR[id].live, id);
    assert.ok(GEAR[id].name.length <= 26, id);
  }
});

/** What the pieces of a floor come to, by rarity: the most points of stats, and the most a trigger of each kind deals. */
function strengthOf(floor) {
  const pieces = Object.values(GEAR).filter((gear) => gear.floor === floor && !gear.exclusive);
  const most = (rarity, isWeapon) => Math.max(...pieces.filter((gear) => gear.rarity === rarity && Boolean(gear.attack) === isWeapon).map(({ stats }) => sum(stats)));
  const powers = {};
  for (const { rarity, perk } of pieces) {
    for (const { on, power } of PERKS[perk]?.triggers ?? []) powers[`${rarity} ${on}`] = Math.max(powers[`${rarity} ${on}`] ?? 0, power);
  }
  return { uncommon: most('uncommon', false), rare: most('rare', false), epic: most('epic', false), weapon: most('rare', true), powers };
}

test('no piece is a longer step from Floor 10 than Floor 10\'s were from Floor 9', () => {
  const [nine, ten, eleven] = [9, 10, 11].map(strengthOf);
  for (const key of ['uncommon', 'rare', 'epic', 'weapon']) {
    assert.ok(eleven[key] - ten[key] <= ten[key] - nine[key], `${key}: ${nine[key]}, ${ten[key]}, ${eleven[key]}`);
  }
  for (const [key, power] of Object.entries(eleven.powers)) {
    if (!nine.powers[key] || !ten.powers[key]) continue;
    assert.ok(power / ten.powers[key] <= ten.powers[key] / nine.powers[key] + 0.01, `${key}: ${nine.powers[key]}, ${ten.powers[key]}, ${power}`);
  }
  // The weapons by what a combo deals a second, against the best there are of a kind or a stat before them.
  const best = (floor) => Math.max(...Object.values(GEAR).filter((gear) => gear.floor === floor && gear.attack).map(({ attack }) => rateOf(attack)));
  for (const attack of Object.values(ORBIT_ATTACKS)) {
    assert.ok(rateOf({ ...attack, type: 'blunt' }) <= best(10) + (best(10) - best(9)), attack.kind);
  }
});

test('whoever wears the breeze pushes a fifth further, and no other piece does that', () => {
  const farOf = (gear) => {
    const sim = practiceSim();
    openRoom(sim);
    const me = local(sim);
    if (gear) changeSheet(me.body.ctx, me, { ...me.sheet, gear: { [gear]: 1 }, equipped: { ...me.sheet.equipped, body: gear } });
    const target = dummyAt(sim, 1.2);
    const from = { x: target.x, z: target.z };
    sim.combat.hurt(target, { amount: 1, type: 'blunt', x: me.body.x, z: me.body.z, source: me.body, knockback: 4 });
    stepFor(sim, 2);
    return Math.hypot(target.x - from.x, target.z - from.z);
  };
  const plain = farOf(null);
  assert.ok(plain > 0.3);
  assert.ok(Math.abs(farOf('forty_pound_breeze') / plain - 1.2) < 0.01, `${plain}, and with it ${farOf('forty_pound_breeze')}`);
  assert.equal(farOf('solid_moonlight'), plain);
  assert.deepEqual(Object.values(PERKS).filter(({ pushMult }) => pushMult).map(({ id, pushMult }) => [id, pushMult]), [['prevailing_wind', 1.2]]);
});

// ---- People --------------------------------------------------------------------

test('everybody the map has a mark for has something to say, under that id and that name', () => {
  const marks = dungeon.speakers.filter(({ kind }) => kind === 'person');
  assert.deepEqual(marks.map(({ id, name }) => [id, name]).sort(), mine.map(({ id, name }) => [id, name]).sort());
  assert.equal(marks.length, 5);
});

test('every room and every monster that somebody speaks of is on the map', () => {
  const names = dungeon.rooms.map(({ name }) => name);
  const asked = (when, key) => Object.entries(when ?? {}).flatMap(([each, value]) => (
    each === key ? [value].flat() : each === 'not' ? asked(value, key) : each === 'any' ? value.flatMap((other) => asked(other, key)) : []));
  for (const { id, groups, idle } of mine) {
    for (const { when } of [...groups, ...idle]) for (const key of ['cleared', 'light']) for (const name of asked(when, key)) assert.ok(names.includes(name), `${id}: ${name}`);
  }
  for (const { kind, room } of favours) if (kind === 'bring') assert.ok(names.includes(room), room);
  for (const kind of SEGMENT_TUNING.cast[11]) assert.ok(ORBIT_KINDS[kind] && !ORBIT_KINDS[kind].boss, kind);
});

test('three favours, one of each kind, and dinner can be seen to with one to spare', () => {
  assert.deepEqual(favours.map(({ kind }) => kind).sort(), ['beat', 'bring', 'visit']);
  const { monster, count } = favours.find(({ kind }) => kind === 'beat');
  assert.equal(dungeon.rooms.flatMap(({ monsters = [] }) => monsters).filter((kind) => kind === monster).length, count + 1);
  const { from, people } = favours.find(({ kind }) => kind === 'visit');
  assert.deepEqual([from, ...people].sort(), mine.map(({ id }) => id).sort());
  for (const { id, groups } of mine) if (people.includes(id)) assert.ok(groups.some((group) => group.id === 'sign'), id);
});

test('a line about an earlier floor has one for whoever has no record of it', () => {
  let pairs = 0;
  for (const { id, groups, idle } of mine) {
    const all = [...groups, ...idle].map(({ when }) => when).filter(Boolean);
    for (const { record } of all.filter((when) => when.record)) {
      pairs += 1;
      assert.ok(all.some(({ not }) => not?.record === record), `${id}: ${record}`);
    }
  }
  assert.equal(pairs, 5);
});

test('what a save holds of the people of Floor 11 is no more than of those of Floor 10', () => {
  const sizeOf = (floor) => {
    const people = Object.values(PEOPLE).filter(({ id }) => id.startsWith(`f${floor}_`));
    const talks = Object.fromEntries(people.map(({ id, groups }) => (
      [id, { times: 99, said: groups.filter(({ once }) => once).map((group) => group.id), last: groups.map((group) => group.id).sort((a, b) => b.length - a.length)[0] }])));
    const taken = Object.fromEntries(Object.values(FAVOURS).filter((favour) => favour.floor === floor).map(({ id, people: seen = [] }) => [id, { state: 'taken', seen: [...seen] }]));
    return { talks: JSON.stringify(talks).length, favours: JSON.stringify(taken).length };
  };
  const [ten, eleven] = [sizeOf(10), sizeOf(11)];
  assert.ok(eleven.talks <= ten.talks && eleven.favours <= ten.favours, JSON.stringify({ ten, eleven }));
});

test('the Gardener can tell whether her room was left light', () => {
  const sim = floorSim();
  const [room] = sim.floor.dungeon.rooms;
  const contestant = local(sim);
  const speaker = { kind: 'person', id: 'f11_gardener', stage: 0 };
  const { when } = PEOPLE.f11_gardener.groups.find(({ id }) => id === 'left_light');
  assert.deepEqual(when, { cleared: roomNamed('The Tomato Module').name, light: 'The Tomato Module' });
  room.name = 'The Tomato Module';
  sim.game.record = ['f1:cleared:the_tomato_module'];
  contestant.sheet = { ...contestant.sheet, talks: { f11_gardener: { times: 3, said: [], last: null } } };
  const heardWith = (gravity) => {
    sim.game.gravity = gravity;
    contestant.sheet = { ...contestant.sheet, talks: { f11_gardener: { times: 3, said: [], last: 'tomato' } } };
    return sim.people.begin(contestant.id, speaker).group;
  };
  const lever = { id: 'x', roomId: room.id, light: true, turning: 0 };
  assert.equal(heardWith({ switches: [lever] }), 'left_light');
  assert.notEqual(heardWith({ switches: [{ ...lever, light: false }] }), 'left_light');
  assert.notEqual(heardWith({ switches: [{ ...lever, roomId: room.id + 1 }] }), 'left_light');
  assert.notEqual(heardWith(undefined), 'left_light');
});

// ---- Clause --------------------------------------------------------------------

const TWO = [{ id: 'c1', name: 'Ana' }, { id: 'c2', name: 'Dov' }];

test('Clause speaks of a switch that a contestant throws, and of one that two do not agree about', () => {
  assert.deepEqual(gravityLine('switchThrown', { by: 'c2' }, TWO), { event: 'switchThrown', vars: { name: 'Dov' } });
  assert.equal(gravityLine('switchThrown', { by: 'enemy-4' }, TWO), null);
  assert.deepEqual(gravityLine('switchHeld', { by: 'c1', id: 'c2' }, TWO), { event: 'switchHeld', vars: { name: 'Dov' } });
  assert.equal(gravityLine('switchHeld', { by: 'c1', id: 'c1' }, TWO), null);
  assert.equal(gravityLine('switchHeld', { by: 'enemy-4', id: 'c1' }, TWO), null);
  assert.equal(gravityLine('gravitySet', { by: 'c1' }, TWO), null);
  assert.equal(CLAUSE_LINES.switchHeld[0], 'The parties disagree about down. Down is therefore postponed.');
});

test('a slam has a line for each side of it, with who it was', () => {
  const kinds = { the_ballast: { name: 'The Ballast' } };
  const monster = gravityLine('slammed', { targetId: 'enemy-1', kind: 'the_ballast', contestant: false }, TWO, kinds);
  assert.match(clauseLine(monster.event, 0, monster.vars), /^The Ballast has met the station/);
  const one = gravityLine('slammed', { targetId: 'c1', kind: null, contestant: true }, TWO, kinds);
  assert.match(clauseLine(one.event, 0, one.vars), /^Ana has been introduced to a wall/);
});

test('a count that comes to nothing is noticed as what comes of it begins, whichever that is', () => {
  const kinds = { mission_control: ORBIT_KINDS.mission_control, unoccupied_suit: ORBIT_KINDS.unoccupied_suit };
  const boss = (state, move, alive = true) => [{ kind: 'unoccupied_suit', alive: true, state: 'windup', move: 'left_glove' }, { kind: 'mission_control', alive, state, move }];
  for (const move of ['liftoff', 'splashdown']) {
    assert.equal(countedOut(boss('windup', move), kinds)?.kind, 'mission_control');
    assert.equal(countedOut(boss('chase', move), kinds), null, 'one that was made before');
    assert.equal(countedOut(boss('windup', move, false), kinds), null);
  }
  assert.equal(countedOut(boss('windup', 'go_no_go'), kinds), null);
});

test('Clause has a line for each boss of the floor, for its way back, and all of them fit', () => {
  const bosses = dungeon.rooms.flatMap(({ monsters = [] }) => monsters).filter((kind) => ORBIT_KINDS[kind].boss);
  assert.deepEqual(bosses.sort(), ['life_support', 'mission_control']);
  const events = [...bosses.map((kind) => `bossLive.${kind}`), ...dungeon.shortcuts.map(({ says }) => says), 'switchThrown', 'switchHeld', 'slammed.monster', 'slammed.contestant', 'countOut'];
  for (const event of events) {
    const line = clauseLine(event, 0, { name: 'A Fairly Long Name', monster: 'Mission Control' });
    assert.ok(line && line.length <= 125, `${event}: ${line}`);
    assert.doesNotMatch(line, /[{}—]/, event);
  }
});
