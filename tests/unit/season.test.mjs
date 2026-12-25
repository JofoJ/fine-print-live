import test from 'node:test';
import assert from 'node:assert/strict';

import { changeSheet } from '../../src/game/contestants.js';
import { CLASSES } from '../../src/game/content/index.js';
import { fullLook } from '../../src/game/looks.js';
import { objectiveFacts, objectiveOf } from '../../src/game/objective.js';
import { LEAVE_SECONDS, SEASON_CLASSES, SEASON_FIGHTS, drawSeason, seasonContestant } from '../../src/game/season.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { ARENAS, buildChamber } from '../../src/world/floors/chambers.js';
import { layoutFloor } from '../../src/world/floorLayout.js';
import { killMonsters, monstersIn, press, settle } from './helpers.mjs';

const player = (cls = 'bouncer') => seasonContestant({ name: 'Pat', race: 'human', look: fullLook({ body: 0, color: 0 }), cls });
const season = (cls, { seed = 'season', ...more } = {}) => createSim({ seed, map: 'season', contestant: player(cls), ...more });
/** A sim whose first room is this arena: the seeds are tried until one draws it. */
function simIn(arena) {
  for (let i = 0; i < 400; i += 1) {
    if (drawSeason(`arena ${i}`, 1).chambers[0].arena === arena) {
      const sim = season('bouncer', { seed: `arena ${i}` });
      if (sim.game.season.chambers[0].arena === arena) return sim;
    }
  }
  throw new Error(`no seed starts in ${arena}`);
}
const wayOut = (sim) => sim.floor.interactables.doors.find(({ way }) => way === 'out');

function clearChamber(sim) {
  for (let i = 0; i < 20 && sim.rooms.byId(0).state !== 'cleared'; i += 1) {
    killMonsters(sim, 0);
    sim.game.step();
  }
  assert.equal(sim.rooms.byId(0).state, 'cleared');
}

/** Clear the chamber, walk to its way out by setting the body down there, and open it. */
function openWayOut(sim) {
  const door = wayOut(sim);
  const { body } = sim.game.local();
  const inward = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[door.side];
  settle(sim);
  body.setPosition(door.x + inward[0] * 0.9, door.z + inward[1] * 0.9);
  press(sim, 'interactPressed');
  sim.game.step();
}

function goOn(sim) {
  clearChamber(sim);
  openWayOut(sim);
  for (let i = 0; i <= LEAVE_SECONDS * 60 + 2; i += 1) settle(sim);
}

test('every arena can be walked from its way in to its way out, and to every post', () => {
  for (const { id } of ARENAS) {
    const dungeon = buildChamber({ arena: id, monsters: ['intern', 'intern', 'intern'], seed: id });
    assert.equal(dungeon.rooms.length, 1, id);
    assert.deepEqual(dungeon.doors.map(({ way }) => way).sort(), ['in', 'out'], id);
    assert.ok(['north', 'west'].includes({ north: 'south', south: 'north', west: 'east', east: 'west' }[dungeon.doors.find(({ way }) => way === 'out').side]), `${id}: its way out is in view`);
    const layout = layoutFloor(dungeon);
    assert.deepEqual([layout.start.x, layout.start.z], [dungeon.entry.x, dungeon.entry.z], id);
    const posts = dungeon.plans.get(0).spawnSlots;
    assert.ok(posts.length >= 3, `${id} has a post for each of three`);
    const { navGrid } = simIn(id).floor;
    const out = dungeon.doors.find(({ way }) => way === 'out');
    for (const to of [...posts, out]) {
      const { points } = navGrid.findPath(dungeon.entry, to, { allowPartial: true });
      const end = points.at(-1);
      assert.ok(Math.hypot(end.x - to.x, end.z - to.z) < 1.2, `${id}: ${to.x},${to.z} can be reached`);
    }
  }
});

test('a run is eight fights in eight different rooms, the same from the same seed', () => {
  const run = drawSeason('a', 1);
  assert.equal(run.chambers.length, SEASON_FIGHTS);
  assert.equal(SEASON_FIGHTS, 8);
  assert.equal(new Set(run.chambers.map(({ arena }) => arena)).size, 8);
  assert.deepEqual(run, drawSeason('a', 1));
  assert.notDeepEqual(run.chambers, drawSeason('a', 2).chambers);
});

test('a contestant starts inside, the room is live at once and both doors are barred', () => {
  for (const cls of Object.keys(SEASON_CLASSES)) {
    const sim = season(cls);
    const { sheet, body } = sim.game.local();
    assert.deepEqual(sheet.loadout, [...CLASSES[cls].skills.slice(0, 2), null, null]);
    assert.equal(body.hp, body.maxHp);
    sim.game.step();
    assert.equal(sim.rooms.byId(0).state, 'live');
    assert.ok(sim.floor.interactables.doors.every(({ barred, collider }) => barred && collider));
    assert.ok(sim.collision.isFree(body.x, body.z, body.radius), 'clear of the door that shut behind');
  }
  assert.throws(() => createSim({ seed: 'x', map: 'season', contestant: { ...player(), cls: null } }), /class/);
});

test('clearing the room opens the way out alone, and going through it carries Health, MP and cooldowns', () => {
  const sim = season('bouncer');
  const { body, cooldowns, sheet } = sim.game.local();
  sim.game.step();
  clearChamber(sim);
  const [into, out] = ['in', 'out'].map((way) => sim.floor.interactables.doors.find((door) => door.way === way));
  assert.ok(into.barred && into.collider, 'there is no way back');
  assert.ok(!out.barred && out.collider, 'the way out is shut, and opens');
  assert.equal(objectiveOf(objectiveFacts(sim)).id, 'way-out');

  body.hp = 31;
  body.mp = 7;
  cooldowns[sheet.loadout[0]] = 9;
  const before = sim.floor.dungeon;
  const heard = [];
  for (const type of ['chamberChanged', 'floorChanged']) sim.game.events.on(type, () => heard.push(type));
  openWayOut(sim);
  for (let i = 0; i <= LEAVE_SECONDS * 60 + 2; i += 1) settle(sim);
  assert.notEqual(sim.floor.dungeon, before);
  assert.deepEqual(heard, ['chamberChanged']);
  assert.equal(sim.game.state().season.fight, 2);
  assert.equal(sim.rooms.byId(0).state, 'live');
  assert.equal(body.hp, 31);
  assert.ok(body.mp >= 7 && body.mp < 9, 'nothing but time gave any back');
  assert.ok(cooldowns[sheet.loadout[0]] > 8);
});

test('a level gives the class its points and fills nothing, and teaches no skill', () => {
  const sim = season('pyrotechnician');
  const me = sim.game.local();
  me.body.hp = 20;
  const missing = me.body.maxHp - 20;
  const { smarts } = me.sheet.stats;
  sim.game.step();
  goOn(sim);
  goOn(sim);
  assert.ok(me.sheet.level > 1);
  assert.equal(me.sheet.unspent, 0);
  assert.equal(me.sheet.stats.smarts, smarts + (me.sheet.level - 1) * 3);
  assert.equal(me.body.maxHp - me.body.hp, missing, 'Health goes up only by as much as its maximum does');
  assert.equal(Object.keys(me.sheet.skills).length, 2);
});

test('what lies about when a contestant leaves goes along', () => {
  const sim = season('bouncer');
  sim.game.step();
  clearChamber(sim);
  const { gold } = sim.game.local().sheet;
  const lying = sim.pickups.coins.reduce((sum, { value }) => sum + value, 0);
  openWayOut(sim);
  for (let i = 0; i <= LEAVE_SECONDS * 60 + 2; i += 1) settle(sim);
  assert.equal(sim.pickups.coins.length, 0);
  assert.ok(sim.game.local().sheet.gold >= gold + lying);
});

test('the eighth way out ends the run, and the next is another with the sheet it began with', () => {
  const sim = season('stunt_double');
  const { chambers } = sim.game.season;
  sim.game.step();
  for (let fight = 1; fight <= SEASON_FIGHTS; fight += 1) {
    assert.equal(sim.game.state().season.fight, fight);
    goOn(sim);
  }
  assert.equal(sim.game.gameState, 'results');
  press(sim, 'interactPressed');
  sim.game.step();
  sim.game.step();
  assert.equal(sim.game.gameState, 'playing');
  assert.deepEqual({ run: sim.game.season.run, fight: sim.game.season.fight }, { run: 2, fight: 0 });
  assert.notDeepEqual(sim.game.season.chambers, chambers);
  assert.equal(sim.game.local().sheet.level, 1);
  assert.equal(sim.game.local().sheet.gold, 0);
});

test('going down ends the run and starts the next', () => {
  const sim = season('pyrotechnician');
  sim.game.step();
  goOn(sim);
  const { body } = sim.game.local();
  sim.combat.hurt(body, { amount: 9999, type: 'blunt', x: body.x, z: body.z });
  for (let i = 0; i < 60 * 8 && sim.game.season.run === 1; i += 1) sim.game.step();
  assert.deepEqual({ run: sim.game.season.run, fight: sim.game.season.fight }, { run: 2, fight: 0 });
  assert.equal(body.hp, body.maxHp);
  assert.ok(monstersIn(sim, 0).length > 0);
});

test('a perk that stands somebody up works once in a run, not once in a room', () => {
  const sim = season('bouncer');
  const me = sim.game.local();
  changeSheet(me.body.ctx, me, { ...me.sheet, subscriberPerks: ['renewed_for_a_season'] });
  let stood = 0;
  sim.game.events.on('stoodUp', () => { stood += 1; });
  const fell = () => sim.combat.hurt(me.body, { amount: 9999, type: 'blunt', x: me.body.x, z: me.body.z });
  sim.game.step();
  fell();
  assert.equal(stood, 1);
  goOn(sim);
  for (let i = 0; i < 300 && me.body.alive; i += 1) {
    me.body.hurtInvuln = 0;
    fell();
    sim.game.step();
  }
  assert.equal(stood, 1);
  assert.equal(me.body.alive, false);
});

test('a season replays to the same state from the same seed', () => {
  const play = () => {
    const sim = season('stunt_double', { ai: true, seed: 'replay' });
    const hashes = [];
    for (let tick = 1; tick <= 60 * 60; tick += 1) {
      sim.game.step();
      if (tick % 600 === 0) hashes.push(hashSim(sim));
    }
    return { hashes, fight: sim.game.season.fight, run: sim.game.season.run };
  };
  const first = play();
  assert.deepEqual(first, play());
  assert.ok(first.fight > 0 || first.run > 1, 'it went through a door');
});

test('a bot finishes a run as each class', () => {
  for (const cls of Object.keys(SEASON_CLASSES)) {
    const won = ['one', 'two', 'three'].some((seed) => {
      const sim = season(cls, { ai: true, seed });
      while (sim.game.gameState === 'playing' && sim.game.time < 420) sim.game.step();
      return sim.game.gameState === 'results';
    });
    assert.ok(won, cls);
  }
});

test('the show has no season in its state', () => {
  assert.equal(createSim({ seed: 'show', floor: 1 }).game.season, null);
});

test('a narrow attack bends at most 20 degrees to the nearest foe ahead, in a season alone', () => {
  const shoot = (sim, degrees) => {
    const { body, intent } = sim.game.local();
    for (const monster of sim.floor.enemies.enemies.values()) monster.alive = false;
    const angle = (degrees * Math.PI) / 180;
    body.setPosition(0.5, 0.5, 0);
    const { x, z } = body;
    sim.combat.spawnDummy({ x: x + Math.sin(angle) * 1.5, z: z + Math.cos(angle) * 1.5, side: 'monster' });
    Object.assign(intent, { moveX: 0, moveZ: 0, skillPressed: [true, false, false, false] });
    sim.game.step();
    return (sim.game.local().cast.facing * 180) / Math.PI;
  };
  const practice = (inSeason) => {
    const sim = createSim({ seed: 'bend', fixture: true, contestant: player('pyrotechnician') });
    const slots = sim.game.local().sheet.loadout;
    assert.equal(slots[0], 'cinder_bolt');
    if (inSeason) sim.game.season = drawSeason('bend', 1);
    return sim;
  };
  assert.ok(Math.abs(shoot(practice(true), 18) - 18) < 0.5);
  assert.ok(Math.abs(shoot(practice(true), -18) + 18) < 0.5);
  assert.equal(shoot(practice(true), 24), 0);
  assert.equal(shoot(practice(false), 18), 0);
});
