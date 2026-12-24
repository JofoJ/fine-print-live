import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { enterRoom, local, monstersIn, press } from './helpers.mjs';

/** The hash after each second of the bot's first 40 in the office, and what the monsters did in them. */
function play(seed) {
  const sim = createSim({ seed, map: 'office', ai: true });
  sim.game.mode = 'attract';
  const { body } = local(sim);
  body.maxHp *= 20;
  body.hp = body.maxHp;
  const moves = new Set();
  const hashes = [];
  for (let second = 0; second < 40; second += 1) {
    for (let step = 0; step < 60; step += 1) {
      sim.game.step();
      for (const { state, move } of sim.floor.enemies.enemies.values()) if (state === 'windup') moves.add(move);
    }
    hashes.push(hashSim(sim));
  }
  return { hashes, moves };
}

test('the office plays the same twice from the same seed, and not from another', () => {
  const first = play('office-det');
  assert.ok(first.moves.size >= 3, `only ${[...first.moves].join(', ')}`);
  assert.deepEqual(play('office-det').hashes, first.hashes);
  assert.notDeepEqual(play('office-other').hashes, first.hashes);
});

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Go toward the nearest monster of the room, slowly once it is within 5 m. Returns it, or null. */
function facePrey(sim, roomId) {
  const { body, intent } = local(sim);
  const prey = monstersIn(sim, roomId).sort((a, b) => gapBetween(a, body) - gapBetween(b, body))[0] ?? null;
  Object.assign(intent, { moveX: 0, moveZ: 0 });
  if (!prey) return null;
  const gap = gapBetween(prey, body) || 1;
  const way = gap > 5 ? 1 : 0.2; // Never still: a cast goes the way its caster moves.
  Object.assign(intent, { moveX: (way * (prey.x - body.x)) / gap, moveZ: (way * (prey.z - body.z)) / gap });
  return prey;
}

/** An Electrician of level 22, with its points in Smarts, opens a room of the office, walks in and clears it with skills alone. */
function clearWithSkills(seed) {
  const sim = createSim({
    seed,
    map: 'office',
    sandbox: true,
    contestant: {
      name: 'Sparks', race: 'human', look: { body: 1, color: 2 }, cls: 'electrician', level: 22,
      gear: ['static_keychain', 'tide_staff'],
    },
  });
  const me = local(sim);
  me.intent.command = {
    type: 'setLoadout', slots: ['static_cling', 'forked_lightning', 'plasma_lance', 'bolt_from_the_blue'],
  };
  sim.game.step();
  me.intent.command = { type: 'spendPoints', points: { smarts: me.sheet.unspent } };
  sim.game.step();
  // It neither dodges nor swings.
  me.body.maxHp *= 20;
  me.body.hp = me.body.maxHp;
  const seen = { cast: new Set(), swings: 0, killed: 0, cleared: [], rejected: 0 };
  sim.game.events.on('skillCast', ({ skillId }) => seen.cast.add(skillId));
  sim.game.events.on('swingHit', ({ side }) => { if (side === 'contestant') seen.swings += 1; });
  sim.game.events.on('kill', () => { seen.killed += 1; });
  sim.game.events.on('roomCleared', ({ roomId }) => seen.cleared.push(roomId));
  sim.game.events.on('commandRejected', () => { seen.rejected += 1; });
  const { id } = sim.floor.dungeon.rooms.find(({ kind }) => kind === 'sealed');
  enterRoom(sim, id);
  // At 22 two skills end a room of this floor, so these have the Health to see all four.
  for (const enemy of sim.floor.enemies.enemies.values()) enemy.hp = enemy.maxHp *= 4;
  const hashes = [];
  for (let tick = 0; tick < 60 * 60 && !seen.cleared.length && !me.body.dead; tick += 1) {
    if (facePrey(sim, id) && tick % 20 === 0) press(sim, 'skillPressed', (tick / 20) % 4);
    sim.game.step();
    if (tick % 30 === 0) hashes.push(hashSim(sim));
  }
  hashes.push(hashSim(sim));
  return { hashes, seen, roomId: id, uses: { ...me.sheet.skills }, dead: me.body.dead };
}

test('an Electrician at 22 clears a room of the office with skills alone, the same twice', () => {
  const first = clearWithSkills('office-sparks');
  assert.deepEqual([first.dead, first.seen.rejected, first.seen.swings], [false, 0, 0]);
  assert.deepEqual(first.seen.cleared, [first.roomId]);
  assert.ok(first.seen.killed >= 3 && first.seen.cast.size === 4, `${first.seen.killed} killed by ${[...first.seen.cast]}`);
  assert.ok([...first.seen.cast].some((id) => first.uses[id] > 0), 'no cast counted as a use');
  assert.deepEqual(clearWithSkills('office-sparks').hashes, first.hashes);
});

// Points, a class skill and gear change hands between fights and in them. Only a sandbox lets gear change on a floor yet.
const CHANGES = {
  30: { type: 'spendPoints', points: { grit: 10, reflex: 5, charm: 3 } },
  60: { type: 'setLoadout', slots: ['static_cling', 'plasma_lance', 'make_a_scene', 'tectonic_stomp'] },
  400: { type: 'equip', slot: 'weapon', gearId: null },
  700: { type: 'equip', slot: 'trinket1', gearId: null },
  1000: { type: 'equip', slot: 'weapon', gearId: 'tide_staff' },
  1300: { type: 'setLoadout', slots: ['damp_smite', 'forked_lightning', 'jump_start', 'bolt_from_the_blue'] },
  1700: { type: 'equip', slot: 'trinket2', gearId: 'static_keychain' },
};
const CHANGES_TICKS = 2400;

/** Room after room of the office, with skills, swings, rolls and every change above. */
function changeAsYouGo(seed) {
  const sim = createSim({
    seed,
    map: 'office',
    sandbox: true,
    contestant: {
      name: 'Sparks', race: 'human', look: { body: 1, color: 2 }, cls: 'electrician', level: 16,
      gear: ['static_keychain', 'tide_staff'],
    },
  });
  const me = local(sim);
  me.body.maxHp *= 20;
  me.body.hp = me.body.maxHp;
  const seen = { cast: new Set(), moves: new Set(), gear: [], entered: 0, loadouts: 0, rejected: [], monsterHits: 0 };
  sim.game.events.on('skillCast', ({ skillId }) => seen.cast.add(skillId));
  sim.game.events.on('loadoutChanged', () => { seen.loadouts += 1; });
  sim.game.events.on('commandRejected', (event) => seen.rejected.push(event));
  sim.game.events.on('contestantHit', () => { seen.monsterHits += 1; });
  let room = null;
  const hashes = [];
  for (let tick = 1; tick <= CHANGES_TICKS; tick += 1) {
    if (room === null || sim.rooms.byId(room).state === 'cleared') {
      room = sim.rooms.rooms.find(({ state }) => state === 'unseen')?.id ?? room;
      if (sim.rooms.byId(room).state === 'unseen') {
        enterRoom(sim, room);
        seen.entered += 1;
      }
    }
    facePrey(sim, room);
    const soon = Object.keys(CHANGES).some((at) => tick > at - 60 && tick <= Number(at) + 1);
    if (CHANGES[tick]) me.intent.command = CHANGES[tick];
    if (!soon && tick % 30 === 1) press(sim, 'skillPressed', Math.floor(tick / 30) % 4);
    if (!soon && tick % 30 === 16) press(sim, tick % 90 === 16 ? 'dodgePressed' : 'attackPressed');
    sim.game.step();
    if (CHANGES[tick - 1]?.type === 'equip') seen.gear.push(Object.values(me.sheet.equipped).filter(Boolean).sort().join(' '));
    for (const { state, move } of sim.floor.enemies.enemies.values()) if (state === 'windup') seen.moves.add(move);
    if (tick % 60 === 0) hashes.push(hashSim(sim));
  }
  return { hashes, seen };
}

test('a run of the office with changes of points, loadout and gear in it plays the same twice', () => {
  const { hashes, seen } = changeAsYouGo('office-changes');
  assert.deepEqual(seen.rejected, []);
  assert.deepEqual(seen.gear, ['static_keychain', '', 'tide_staff', 'static_keychain tide_staff']);
  assert.ok(seen.loadouts >= 2 && seen.cast.size >= 6, `cast ${[...seen.cast]}`);
  assert.ok(seen.entered >= 2, `entered ${seen.entered}`);
  assert.ok(seen.moves.size >= 3 && seen.monsterHits > 0, `${[...seen.moves]}`);
  assert.deepEqual(changeAsYouGo('office-changes').hashes, hashes);
  assert.notDeepEqual(changeAsYouGo('office-changes-2').hashes, hashes);
});
