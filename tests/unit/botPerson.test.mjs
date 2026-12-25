// The bot that plays as a person does, by which the floors are measured.

import test from 'node:test';
import assert from 'node:assert/strict';
import { RNG } from '../../src/core/rng.js';
import { FIRST_TIMER, NEWCOMER, PERSON, PersonHabits, SWAP } from '../../src/game/botPerson.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { REEL_BUILDS, reelContestant } from '../../src/shell/reelBuilds.js';
import { local } from './helpers.mjs';

const habits = (seed = 'person') => new PersonHabits(new RNG(seed));

test('it does something about half of the dangers it sees, and makes up its mind once for each', () => {
  const person = habits();
  let acted = 0;
  for (let i = 0; i < 400; i += 1) {
    const first = person.reacts(`danger ${i}`, i, null);
    if (first) acted += 1;
    for (const later of [0.1, 0.2]) assert.equal(person.reacts(`danger ${i}`, i + later, null), first);
  }
  assert.ok(Math.abs(acted / 400 - PERSON.dodges) < 0.08, `${acted} of 400`);
});

test('it is never quicker than a person, however early the wind-up can be read', () => {
  const person = habits();
  for (let i = 0; i < 50; i += 1) {
    for (let step = 0; step * (1 / 60) < PERSON.reaction - 0.01; step += 1) {
      assert.equal(person.reacts(`swing ${i}`, i + step / 60, 0.9), false);
    }
  }
  const late = Array.from({ length: 50 }, (_, i) => {
    person.reacts(`blow ${i}`, 100 + i, 0.2);
    return person.reacts(`blow ${i}`, 100 + i + PERSON.reaction, 0.4) || person.reacts(`blow ${i}`, 100 + i + PERSON.reaction, 0.8);
  });
  assert.ok(late.includes(true) && late.includes(false));
});

test('it uses its skills in its own time, and never two close together', () => {
  const sim = createSim({ seed: 'casts', floor: 1, ai: 'firstTimer' });
  sim.game.mode = 'attract';
  const at = [];
  sim.game.events.on('skillCast', () => at.push(sim.game.time));
  for (let i = 0; i < 60 * 90; i += 1) sim.game.step();
  assert.ok(at.length >= 5, `${at.length} casts`);
  const gaps = at.slice(1).map((time, i) => time - at[i]);
  assert.ok(Math.min(...gaps) >= FIRST_TIMER.skillPause[0] - 0.7, `${gaps.map((gap) => gap.toFixed(1))}`);
});

/** Somebody hurt, with something to hit in reach: which slot it presses. */
function pressed({ loadout, spare = [null, null, null, null], health, cooldowns = {}, free = true }) {
  const body = { hp: health * 200, maxHp: 200, mp: 100, stamina: 100 };
  return habits().skillFor({ body, sheet: { loadout, spare }, cooldowns, cast: null }, 1, 10, free);
}

test('hurt, it heals before it hits, with whichever bar the heal is on', () => {
  const hits = ['shoulder_tap', 'marked_for_later', 'oblivion', 'void_cloak'];
  const heals = ['sever', 'stab_then_stab', 'summons', 'walk_it_off'];
  assert.equal(pressed({ loadout: heals, spare: hits, health: 0.5 }), 3);
  assert.equal(pressed({ loadout: hits, spare: heals, health: 0.5 }), SWAP);
  assert.equal(pressed({ loadout: hits, spare: heals, health: 0.5, free: false }), SWAP, 'a swap may come in the middle of a swing');
  // In good health, or with the heal not ready, it hits as before.
  assert.equal(pressed({ loadout: heals, spare: hits, health: 0.9 }), 0);
  assert.equal(pressed({ loadout: hits, spare: heals, health: 0.9 }), 0);
  assert.equal(pressed({ loadout: hits, spare: heals, health: 0.5, cooldowns: { walk_it_off: 3 } }), 0);
});

test('it drinks sooner once a blow has taken more than it would have waited for', () => {
  const drinksAt = (who, shares) => {
    const person = new PersonHabits(new RNG('person'), who);
    let hp = 200;
    person.feel({ hp, maxHp: 200 });
    for (const share of shares) {
      hp -= share * 200;
      person.feel({ hp, maxHp: 200 });
    }
    person.feel({ hp: 200, maxHp: 200 }); // Healed again. It has not forgotten.
    return Number(person.drinksAt().toFixed(2));
  };
  assert.equal(drinksAt(PERSON, []), PERSON.healsAt);
  assert.equal(drinksAt(PERSON, [0.1, 0.2, 0.15]), PERSON.healsAt);
  assert.equal(drinksAt(PERSON, [0.1, 0.5]), 0.5);
  assert.equal(drinksAt(PERSON, [0.9]), PERSON.healSkillAt, 'never above the mark for a heal that costs no bottle');
  assert.equal(drinksAt(FIRST_TIMER, [0.5]), FIRST_TIMER.healsAt, 'somebody on a first evening has not learnt that yet');
  assert.equal(drinksAt(NEWCOMER, [0.5]), 0);
});

test('that is the mark at which it goes for the bottle', () => {
  const goalAt = (blow) => {
    const sim = createSim({ seed: 'drinks', floor: 1, ai: 'person', contestant: reelContestant(REEL_BUILDS.find(({ id }) => id === 'unsigned')) }); // It has potions on its belt.
    sim.game.mode = 'attract';
    const { body } = local(sim);
    sim.game.step();
    body.hp = body.maxHp * (1 - blow);
    sim.game.step();
    body.hp = body.maxHp * 0.48;
    sim.game.step();
    return sim.ai.goal;
  };
  assert.equal(goalAt(0.5), 'heal');
  assert.notEqual(goalAt(0.2), 'heal');
});

test('with a blow on its way that it would roll from, it does not start to drink: nobody can roll out of that', () => {
  const first = (acts) => {
    const sim = createSim({ seed: 'drinks', floor: 1, fixture: true, ai: 'person', sandbox: false, contestant: reelContestant(REEL_BUILDS.find(({ id }) => id === 'unsigned')) });
    sim.game.mode = 'attract';
    const contestant = local(sim);
    const { body } = contestant;
    sim.ai.person.rng.chance = () => acts;
    // Further off than it has to be for a drink, and a little way into its longest shot.
    const { enemies } = sim.floor;
    const enemy = enemies.enemies.get(enemies.spawnEnemy('limelight', { x: body.x, z: body.z + 4 }).id);
    Object.assign(enemy, {
      aggro: true, state: 'windup', move: 'full_beam', stateTime: 0.05, telegraph: 0.05, windupDuration: 0.95, facing: Math.PI, aimX: body.x, aimZ: body.z,
    });
    body.hp = body.maxHp * 0.3;
    for (let i = 0; i < 60; i += 1) {
      sim.game.step();
      if (body.action === 'dodge') return 'rolls';
      if (contestant.cast?.itemId) return 'drinks';
    }
    return null;
  };
  assert.equal(first(true), 'rolls');
  assert.equal(first(false), 'drinks', 'one that it has not noticed does not keep it from its drink');
});

/** What it did in its first four minutes on Floor 1, and the hash after each second. */
function play(seed) {
  const sim = createSim({ seed, floor: 1, ai: 'person' });
  sim.game.mode = 'attract';
  const did = { skills: 0, points: 0, dodges: 0, cleared: 0 };
  sim.game.events.on('skillCast', () => { did.skills += 1; });
  sim.game.events.on('roomCleared', () => { did.cleared += 1; });
  sim.game.events.on('commandDone', ({ type }) => { if (type === 'spendPoints') did.points += 1; });
  const hashes = [];
  for (let second = 0; second < 240; second += 1) {
    for (let step = 0; step < 60; step += 1) sim.game.step();
    hashes.push(hashSim(sim));
  }
  return { hashes, did: { ...did, dodges: sim.ai.dodgePresses }, sheet: local(sim).sheet };
}

test('it clears rooms with its skills, spends its points at a cot, and plays the same twice', () => {
  const first = play('person');
  assert.ok(first.did.cleared >= 2, JSON.stringify(first.did));
  assert.ok(first.did.skills >= 3 && first.did.points >= 1 && first.did.dodges >= 1, JSON.stringify(first.did));
  assert.deepEqual(play('person').hashes, first.hashes);
});

test('with company it agrees at a sign once, waits a while, and gives up; or will not have it', () => {
  const sign = { segment: 'hold', roomId: 0, x: 0, z: 0, closedTo: [], agreed: [] };
  const floor = { interactables: { sign, chests: [], stations: [] }, dungeon: { rooms: [], keyRoomId: 1, exitRoomId: 2 } };
  const contestant = { body: { id: 'c1', x: 0, z: 0, hp: 1, maxHp: 1 }, sheet: { unspent: 0 } };
  const goalAt = (person, time, alone = false) => person.nextGoal({ contestant, floor, cleared: [], pickups: {}, blocked: () => false, floorNumber: 1, runSeed: 'a', time, alone });
  const willing = new PersonHabits(new RNG('a'), { ...PERSON, refuses: 0 });
  assert.equal(goalAt(willing, 1).target.interact, true);
  sign.agreed = ['c1'];
  assert.equal(goalAt(willing, 2).target.interact, false, 'a second press would take it back');
  assert.equal(goalAt(willing, 2 + PERSON.waits + 1), null);
  sign.agreed = [];
  const unwilling = new PersonHabits(new RNG('a'), { ...PERSON, refuses: 1 });
  assert.equal(goalAt(unwilling, 1), null);
  assert.equal(goalAt(unwilling, 1, true).target.interact, true, 'alone it always has a go');
});

test('it steps nearer to a cot that has a sign as near, and does not read the sign for ever', () => {
  const sim = createSim({ seed: 'cot', floor: 6, ai: 'person', contestant: { name: 'Bot', race: 'human', look: { body: 0, color: 0 }, level: 12 } });
  const { body } = local(sim);
  const { stations, speakers } = sim.floor.interactables;
  const rules = speakers.find(({ id }) => id === 'f6_sign_clubhouse');
  const cot = stations.find(({ station, x, z }) => station === 'cot' && Math.hypot(x - rules.x, z - rules.z) < 2);
  sim.game.mode = 'attract';
  body.setPosition(rules.x + 0.1, rules.z + 0.9); // where coming in from the west ends
  body.hp = body.maxHp * 0.3;
  for (let i = 0; i < 60 * 8 && body.hp < body.maxHp; i += 1) sim.game.step();
  assert.equal(body.hp, body.maxHp, `at ${body.x.toFixed(1)}, ${body.z.toFixed(1)}, with the cot at ${cot.x}, ${cot.z}`);
});
