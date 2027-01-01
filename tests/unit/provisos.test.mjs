import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

import { deriveSeed } from '../../src/core/rng.js';
import { changeSheet } from '../../src/game/contestants.js';
import { CLASSES } from '../../src/game/content/index.js';
import { SEASON_CLASSES } from '../../src/game/content/live/seasonClasses.js';
import { OWN_PROVISOS, STANDARD_PROVISOS } from '../../src/game/content/live/provisos.js';
import { fullLook } from '../../src/game/looks.js';
import { NO_PROVISOS, alteredSkills, drawOffer, oweProvisos, provisoById, provisosFor, takeProviso } from '../../src/game/provisos.js';
import { SEASON_STOPS, seasonContestant } from '../../src/game/season.js';
import { createSim } from '../../src/game/sim.js';
import { SKILLS, skillById, skillOf } from '../../src/game/skills.js';
import { hashSim } from '../../src/game/stateHash.js';
import { dummyAt, killMonsters, local, openRoom, press, send, settle, withLoadout } from './helpers.mjs';

const player = (cls = 'bouncer') => seasonContestant({ name: 'Pat', race: 'human', look: fullLook({ body: 0, color: 0 }), cls });
const season = (cls, options = {}) => createSim({ seed: 'provisos', map: 'season', contestant: player(cls), ...options });
const STARTING = Object.entries(SEASON_CLASSES).flatMap(([cls, { skills }]) => skills.map((skillId) => ({ cls, skillId })));
const sheetWith = (skills, provisos = {}) => ({ skills: Object.fromEntries(skills.map((id) => [id, 0])), provisos: { ...NO_PROVISOS, ...provisos } });

/** Levels for the local contestant, as a fight gives them. */
function levelUp(sim, gained = 1) {
  const { id, sheet } = local(sim);
  sim.game.events.emit('levelUp', { id, level: sheet.level + gained, gained });
}

/** Everything in the first room dead, and the step on which it clears. */
function clear(sim) {
  sim.game.step();
  for (let i = 0; i < 20 && sim.rooms.byId(0).state !== 'cleared'; i += 1) {
    killMonsters(sim, 0);
    sim.game.step();
  }
  assert.equal(sim.rooms.byId(0).state, 'cleared');
}

test('each starting skill has three Provisos of its own, each with a name that fits and plain words', () => {
  assert.deepEqual(Object.keys(OWN_PROVISOS).sort(), STARTING.map(({ skillId }) => skillId).sort());
  const names = [...Object.values(OWN_PROVISOS).flatMap(Object.values), ...Object.values(STANDARD_PROVISOS)].map(({ name }) => name);
  assert.equal(new Set(names).size, names.length);
  for (const name of names) assert.ok(name.length <= 26, name);
  for (const { skillId } of STARTING) {
    const { own } = provisosFor(skillId);
    assert.equal(own.length, 3, skillId);
    for (const id of own) assert.match(provisoById(id).does, /^[A-Z].{8,90}\.$/, id);
  }
});

test('every skill a contestant of a season could have has at least two standard ones, and a starting one three', () => {
  for (const id of Object.keys(SEASON_CLASSES).flatMap((cls) => CLASSES[cls].skills)) assert.ok(provisosFor(id).standard.length >= 2, id);
  for (const { skillId } of STARTING) assert.ok(provisosFor(skillId).standard.length >= 3, skillId);
});

test('what they make is plain data, the same in whatever order they were picked, and the base record is left alone', () => {
  const before = structuredClone(SKILLS);
  for (const id of Object.keys(SKILLS)) {
    const { own, standard } = provisosFor(id);
    const all = [...own, ...standard];
    const record = alteredSkills(all)[id];
    assert.deepEqual(structuredClone(record), record, id);
    assert.deepEqual(alteredSkills([...all].reverse())[id], record, id);
    const damage = record.effects.filter(({ kind }) => kind === 'damage').length;
    if (record.strikes) assert.equal(record.strikes.length, damage, id);
    for (const each of [record, record.also, record.trail, ...(record.beside ?? [])].filter(Boolean)) {
      assert.ok(each.effects.every(({ kind }) => typeof kind === 'string') && each.shape.kind && each.hits, id);
    }
    // Each one alone is some change.
    for (const proviso of all) assert.notDeepEqual(alteredSkills([proviso])[id], SKILLS[id], proviso);
  }
  assert.deepEqual(structuredClone(SKILLS), before);
});

/**
 * A digest of what comes of casting a skill once into a crowd. A `hardy` one lives through it, so that what
 * it leaves on them shows; any other is as good as dead, so that what a kill brings does.
 */
function outcome(cls, skillId, taken, hardy) {
  const sim = createSim({ seed: 'cast', fixture: true, sandbox: false, contestant: player(cls) });
  openRoom(sim);
  const me = local(sim);
  me.sheet = { ...me.sheet, provisos: { ...NO_PROVISOS, taken } };
  withLoadout(sim, [skillId, null, null, null]);
  me.body.hp = me.body.maxHp * 0.5;
  me.cooldowns.dissonance = 30;
  const crowd = [[0, 2], [0.4, 4], [2.2, 3.6], [-3.5, 4.5], [0, 7], [0, 10], [-1.5, -2.2], [5.2, 0.5]].map(([x, z]) => dummyAt(sim, x, z));
  for (const dummy of crowd) {
    dummy.hp = hardy ? 180 : 1; // 180 of 600 is under 35%.
  }
  for (const dummy of crowd.slice(0, 4)) assert.ok(sim.combat.applyStatus(dummy, 'demoralized', 20));
  const seen = createHash('sha256');
  press(sim, 'skillPressed', 0);
  for (let i = 0; i < 60 * 8; i += 1) {
    sim.game.step();
    if (i % 6 > 0) continue;
    seen.update(JSON.stringify([...crowd, me.body].map(({ hp, x, z, statuses, slowed }) => [hp, x, z, Object.keys(statuses), slowed])));
    seen.update(JSON.stringify([me.cooldowns, me.body.mp, sim.combat.targets.size]));
  }
  return seen.digest('hex');
}

test('every Proviso of a starting skill changes what comes of casting it', () => {
  const idle = [];
  for (const { cls, skillId } of STARTING) {
    const plain = [true, false].map((hardy) => outcome(cls, skillId, [], hardy));
    for (const id of provisosFor(skillId).own) {
      if (![true, false].some((hardy, i) => outcome(cls, skillId, [id], hardy) !== plain[i])) idle.push(id);
    }
  }
  assert.deepEqual(idle, []);
});

test('the standard ones do as they say', () => {
  const made = (key, skillId) => alteredSkills([`${key}:${skillId}`])[skillId];
  assert.equal(made('expedited', 'halt_mortal').cooldown, 4.2);
  assert.equal(made('fee_waived', 'halt_mortal').cost, 0);
  assert.equal(made('broad', 'halt_mortal').shape.radius, 6.5);
  assert.equal(made('punitive', 'lifeline').also.effects[0].power, Math.round(SKILLS.lifeline.also.effects[0].power * 1350) / 1000);
  assert.equal(made('extension', 'ward_of_warding').effects[0].seconds, 7.5);
  assert.equal(provisosFor('ward_of_warding').standard.includes('punitive:ward_of_warding'), false, 'it does no damage');
  assert.equal(provisosFor('sonic_spike').standard.includes('extension:sonic_spike'), false, 'nobody is stunned for longer by a standard one');
});

test('two are offered, of two skills, and a skill’s own come before any standard one', () => {
  const skills = ['halt_mortal', 'ward_of_warding'];
  let sheet = oweProvisos(sheetWith(skills), 6, 'seed');
  const shown = [];
  for (let i = 0; i < 6; i += 1) {
    const { offer } = sheet.provisos;
    assert.equal(new Set(offer.map((id) => provisoById(id).skillId)).size, 2, offer.join());
    assert.ok(offer.every((id) => provisoById(id).own === (i < 3)), `${i}: ${offer}`);
    shown.push(...offer);
    sheet = takeProviso(sheet, offer[i % 2], 'seed');
  }
  assert.equal(new Set(shown).size, 12, 'what was passed up never comes back');
  assert.deepEqual([sheet.provisos.taken.length, sheet.provisos.struck.length, sheet.provisos.owed, sheet.provisos.offer], [6, 6, 0, null]);
});

test('there is an offer for every level a run could bring, and where there is nothing left none is owed', () => {
  for (const { skills } of Object.values(SEASON_CLASSES)) {
    let sheet = oweProvisos(sheetWith(skills), 40, 'long');
    let picks = 0;
    for (; sheet.provisos.offer; picks += 1) sheet = takeProviso(sheet, sheet.provisos.offer[0], 'long');
    assert.ok(picks >= 7, `${skills}: ${picks}`);
    assert.equal(sheet.provisos.owed, 0);
  }
});

test('a skill that Coaching taught is offered standard ones, and the same seed is offered the same', () => {
  const sheet = sheetWith(['banish', 'stonewall']);
  assert.ok(drawOffer(sheet, 1).every((id) => !provisoById(id).own));
  assert.deepEqual(drawOffer(sheet, 1), drawOffer(sheet, 1));
  const seeds = Array.from({ length: 20 }, (_, i) => drawOffer(sheet, deriveSeed('x', i)).join());
  assert.ok(new Set(seeds).size > 5);
});

test('nonsense for an id is nothing', () => {
  for (const id of [null, 7, '', 'x', 'everybody', 'everybody:', 'everybody:ward_of_warding', 'expedited:no_such', 'a:b:c', 'toString:halt_mortal', ['expedited:halt_mortal']]) {
    assert.equal(provisoById(id), null, String(id));
  }
});

test('a level in a season owes a Proviso, which is picked by command once the room is clear', () => {
  const sim = season('bouncer');
  const me = local(sim);
  sim.game.step();
  levelUp(sim);
  const [first, second] = me.sheet.provisos.offer;
  assert.equal(send(sim, { type: 'pickProviso', provisoId: first }).reason, 'live');
  clear(sim);
  assert.equal(send(sim, { type: 'pickProviso', provisoId: 'expedited:halt_mortal' }).reason, 'not_offered');
  const heard = [];
  sim.game.events.on('provisoTaken', (event) => heard.push(event));
  const { skillId } = provisoById(first);
  const base = skillById(skillId);
  assert.equal(skillOf(me, skillId), base);
  assert.equal(send(sim, { type: 'pickProviso', provisoId: first }).event, 'commandDone');
  assert.deepEqual(heard, [{ id: me.id, provisoId: first, skillId }]);
  assert.ok(me.sheet.provisos.taken.includes(first) && me.sheet.provisos.struck.includes(second));
  assert.notDeepEqual(skillOf(me, skillId), base);
  // What the kills brought is still owed: one pick for each level, and then none.
  while (me.sheet.provisos.offer) send(sim, { type: 'pickProviso', provisoId: me.sheet.provisos.offer[0] });
  assert.equal(send(sim, { type: 'pickProviso', provisoId: first }).reason, 'none');
});

test('two levels at once are two picks', () => {
  const sim = season('bouncer');
  sim.game.step();
  levelUp(sim, 2);
  assert.equal(local(sim).sheet.provisos.owed, 2);
});

test('Interact with nothing at hand asks for the pick, and so does a way out, which stays shut until it is made', () => {
  const sim = season('bouncer');
  const me = local(sim);
  const asked = [];
  sim.game.events.on('provisoAsked', (event) => asked.push(event));
  sim.game.step();
  levelUp(sim);
  press(sim, 'interactPressed');
  sim.game.step();
  assert.equal(asked.length, 0, 'not in a fight');
  clear(sim);
  const { interactables } = sim.floor;
  // The way in is at hand where they start, and is shut for good.
  assert.ok(interactables.thingInReach(me.body)?.barred || interactables.thingInReach(me.body)?.sealed);
  press(sim, 'interactPressed');
  sim.game.step();
  assert.deepEqual(asked.splice(0), [{ id: me.id }]);
  const [offer] = interactables.offers;
  settle(sim);
  me.body.setPosition(offer.x, offer.z);
  press(sim, 'interactPressed');
  sim.game.step();
  assert.equal(asked.length, 0, 'an Addendum at hand is taken as ever');
  assert.equal(interactables.offers.length, 0);

  const door = interactables.doors.find(({ way }) => way === 'out');
  const [dx, dz] = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[door.side];
  const atDoor = () => {
    settle(sim);
    me.body.setPosition(door.x + dx * 0.9, door.z + dz * 0.9);
    press(sim, 'interactPressed');
    sim.game.step();
  };
  atDoor();
  assert.deepEqual(asked, [{ id: me.id }]);
  assert.equal(sim.game.season.leaving ?? null, null);
  while (me.sheet.provisos.offer) send(sim, { type: 'pickProviso', provisoId: me.sheet.provisos.offer[0] });
  atDoor();
  assert.ok(sim.game.season.leaving, 'and then it opens');
});

test('the boss’s room owes none, and the next run begins with none', () => {
  const sim = season('bouncer');
  const me = local(sim);
  sim.game.step();
  levelUp(sim);
  assert.equal(me.sheet.provisos.owed, 1);
  assert.deepEqual(me.firstSheet.provisos, NO_PROVISOS);
  const late = season('bouncer');
  late.game.step();
  late.game.season.stop = SEASON_STOPS - 1;
  levelUp(late);
  assert.equal(local(late).sheet.provisos.owed, 0);
});

test('two contestants each have their own, and one’s changes nothing of the other’s', () => {
  const sim = createSim({ seed: 'two', map: 'season', contestants: [player('bouncer'), player('bouncer')] });
  sim.game.step();
  const [a, b] = sim.game.contestants;
  changeSheet({ ...sim, game: sim.game }, a, { ...a.sheet, provisos: { ...NO_PROVISOS, taken: ['fee_waived:halt_mortal'] } });
  assert.equal(skillOf(a, 'halt_mortal').cost, 0);
  assert.equal(skillOf(b, 'halt_mortal').cost, 10);
  for (const { id } of [a, b]) sim.game.events.emit('levelUp', { id, level: 2, gained: 1 });
  assert.equal(a.sheet.provisos.offer.length + b.sheet.provisos.offer.length, 4);
});

test('a waived fee is not paid, and a shorter wait is what the cooldown starts from', () => {
  const sim = createSim({ seed: 'fees', fixture: true, sandbox: false, contestant: player('bouncer') });
  openRoom(sim);
  const me = local(sim);
  me.sheet = { ...me.sheet, provisos: { ...NO_PROVISOS, taken: ['fee_waived:halt_mortal', 'expedited:halt_mortal'] } };
  withLoadout(sim, ['halt_mortal', null, null, null]);
  me.body.mp = 0;
  press(sim, 'skillPressed', 0);
  sim.game.step();
  assert.equal(me.cast?.skillId, 'halt_mortal');
  assert.ok(Math.abs(me.cooldowns.halt_mortal - 4.2) < 0.02);
});

test('a contestant of the show has no Provisos, and levels there owe none', () => {
  const sim = createSim({ seed: 'show', floor: 1 });
  assert.equal(local(sim).sheet.provisos, undefined);
  assert.deepEqual(local(sim).derived.altered, {});
  levelUp(sim);
  assert.equal(local(sim).sheet.provisos, undefined);
});

test('a bot picks as it goes, and its run is the same twice over', () => {
  const play = () => {
    const sim = season('roadie', { ai: true, seed: 'replay' });
    while (sim.game.gameState === 'playing' && sim.game.time < 150) sim.game.step();
    const { sheet } = local(sim);
    return { hash: hashSim(sim), taken: sheet.provisos.taken, owed: sheet.provisos.owed };
  };
  const first = play();
  assert.ok(first.taken.length >= 2, first.taken.join());
  assert.deepEqual(play(), first);
});
