import test from 'node:test';
import assert from 'node:assert/strict';

import { CLASSES } from '../../src/game/content/index.js';
import { canReach } from '../../src/game/shapes.js';
import { createSim } from '../../src/game/sim.js';
import { SKILLS } from '../../src/game/skills.js';
import { hashSim, snapshotSim } from '../../src/game/stateHash.js';
import { enterRoom, press, withLoadout } from './helpers.mjs';

function drive(sim, tick) {
  const i = sim.game.local().intent;
  const a = tick * 0.013;
  i.moveX = Math.cos(a);
  i.moveZ = Math.sin(a * 1.7);
  i.attackPressed = tick % 23 === 0;
  i.dodgePressed = tick % 97 === 0;
  i.interactPressed = tick % 31 === 0;
  i.restorativePressed = tick % 211 === 0;
  i.leavePressed = tick % 149 === 0;
}

/**
 * Play a minute out. `seen` counts the rooms fought in and the deaths. `inRoom` starts
 * inside the first room with monsters, as the scripted walk seldom finds a door.
 */
function run(seed, { ai = false, contestant = null, inRoom = false } = {}) {
  const sim = createSim({ seed, ai, contestant });
  const seen = { roomLive: 0, roomCleared: 0, contestantDied: 0, contestantsWoke: 0 };
  for (const name of Object.keys(seen)) sim.game.events.on(name, () => { seen[name] += 1; });
  if (inRoom) enterRoom(sim, sim.rooms.rooms.find(({ state }) => state === 'unseen').id);
  const hashes = [];
  for (let tick = 1; tick <= 3600; tick += 1) {
    if (!ai) drive(sim, tick);
    sim.game.step();
    if (tick % 300 === 0) hashes.push(hashSim(sim));
  }
  return { hashes, seen };
}

const LOADOUT_TICKS = 720;
/** What the script puts in the slots, one loadout after another. The first replaces a sandbox's own. */
const LOADOUTS = [
  ['cheap_shot', 'shield_bash', 'cleave_allegedly', 'phase_step'],
  ['make_a_scene', 'strongly_worded', 'vote_of_confidence', 'walk_it_off'],
  ['filing_cabinet', 'tectonic_stomp', 'shield_bash', 'stapler'],
  ['localized_weather', 'extension_cord', 'hot_coffee', 'cheap_shot'],
  ['gravity_assist', 'meteor_hand_thrown', 'second_wind', 'last_one_standing'],
  ['sudden_floor', 'two_for_one', 'before_you_blink', 'expired_yogurt'],
  ['fire_drill', 'charm_offensive', 'loophole', 'damp_smite'],
  ['cpr_probably', 'gravity_assist', 'two_for_one', 'loophole'],
  ['bolt_from_the_blue', 'static_cling', 'forked_lightning', 'jump_start'],
  ['plasma_lance', 'handheld_emp', 'unsafe_voltage', 'ion_storm'],
];
const SKILL_TICKS = (LOADOUTS.length + 1) * LOADOUT_TICKS;

/** A stand-in ally, down beside the contestant, for the skill that stands one up. */
function downAnAlly({ combat, game }) {
  const { x, z } = game.local().body;
  const { id } = combat.spawnDummy({ x, z, side: 'contestant' });
  combat.hurt(combat.byId(id), { amount: 999, type: 'blunt', x, z });
}

/**
 * One tick of the skills script. Each second presses the next slot, then attacks or
 * rolls, turning first toward a point that circles the group of dummies: a swing or
 * a cast goes the way the contestant faces. The last second before a change of
 * loadout presses nothing, as a cast would refuse the change.
 */
function driveSkills(sim, tick) {
  const { intent, body } = sim.game.local();
  const beat = (tick - 1) % LOADOUT_TICKS;
  const second = Math.floor(beat / 60);
  const change = Math.floor((tick - 1) / LOADOUT_TICKS);
  const approaching = tick < 60;
  intent.moveX = approaching ? 0.8 : 0.5 * Math.cos(tick * 0.02);
  intent.moveZ = approaching ? -0.5 : 0.5 * Math.sin(tick * 0.02);
  if (beat % 60 === 1 || beat % 60 === 32) {
    const dx = 3.2 + 1.2 * Math.cos(tick * 0.031) - body.x;
    const dz = -2 + 0.9 * Math.sin(tick * 0.047) - body.z;
    const length = Math.hypot(dx, dz) || 1;
    intent.moveX = (0.5 * dx) / length;
    intent.moveZ = (0.5 * dz) / length;
  }
  // A press is only ever set, never cleared: one made during a hit pause waits for the next step.
  if (beat === 0 && change > 0) intent.command = { type: 'setLoadout', slots: LOADOUTS[change - 1] };
  if (beat >= LOADOUT_TICKS - 60) return;
  if (beat % 60 === 1) {
    if (sim.game.local().sheet.loadout[second % 4] === 'cpr_probably') downAnAlly(sim);
    if (sim.game.local().sheet.loadout[second % 4] === 'ion_storm') body.mp = body.maxMp; // Or it is never paid for.
    intent.skillPressed[second % 4] = true;
  }
  if (beat % 60 === 32) intent[second % 4 === 3 ? 'dodgePressed' : 'attackPressed'] = true;
}

/** Play `det-skills` through. `seen` is the ids of the skills cast and combos set off, and how often each event came. */
function runSkills({ afterStep = () => {} } = {}) {
  const sim = createSim({ seed: 'det-skills', fixture: true });
  const seen = { cast: new Set(), combos: new Set(), counts: {} };
  const count = (name) => {
    seen.counts[name] = 0;
    sim.game.events.on(name, () => { seen.counts[name] += 1; });
  };
  ['loadoutChanged', 'commandRejected', 'swingHit', 'dodge'].forEach(count);
  sim.game.events.on('skillCast', ({ skillId }) => seen.cast.add(skillId));
  sim.game.events.on('combo', ({ id }) => seen.combos.add(id));
  const hashes = [];
  for (let tick = 1; tick <= SKILL_TICKS; tick += 1) {
    driveSkills(sim, tick);
    sim.game.step();
    afterStep(sim, tick);
    if (tick % 60 === 0) hashes.push(hashSim(sim));
  }
  return { hashes, seen };
}

const HUNT_TICKS = 3600;
const HUNT_ROOM_TICKS = 600;

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function livingMonsters(sim) {
  return [...sim.floor.enemies.enemies.values()].filter(({ alive }) => alive);
}

/**
 * Hunt the monsters of a generated floor, a room at a time, looking for the next every
 * 10 s. The contestant stands inside the door and faces the nearest monster in sight;
 * skills take turns, with swings between them. With a `reach`, the loadout's skills
 * take turns only while one is that close, for those that land round the caster.
 */
function runHunt({
  loadout = ['hot_coffee', 'cheap_shot', 'extension_cord', 'cleave_allegedly'], ticks = HUNT_TICKS, reach = null,
} = {}) {
  const sim = createSim({ seed: 'hunt-12' });
  const { game } = sim;
  const { body } = game.local();
  withLoadout(sim, loadout);
  const seen = { cast: new Set(), skillHits: 0, blocked: 0, wokenFar: 0, taunted: 0, slowed: 0 };
  const isMonster = (id) => sim.combat.byId(id)?.isEnemy === true;
  game.events.on('statusApplied', ({ targetId, id }) => { if (id === 'taunted' && isMonster(targetId)) seen.taunted += 1; });
  game.events.on('slowed', ({ targetId }) => { if (isMonster(targetId)) seen.slowed += 1; });
  game.events.on('skillCast', ({ skillId }) => seen.cast.add(skillId));
  game.events.on('hit', ({ kind, sourceId, comboStep, dot }) => {
    if (kind !== 'dummy' && sourceId === body.id && comboStep === null && !dot) seen.skillHits += 1;
  });
  game.events.on('blocked', () => { seen.blocked += 1; });
  game.events.on('enemyAggro', ({ enemyId }) => {
    const monster = sim.combat.byId(enemyId);
    if (gapBetween(monster, body) > monster.detectionRadius) seen.wokenFar += 1;
  });

  const hashes = [];
  const skills = loadout.filter(Boolean).length;
  let turn = 0;
  for (let tick = 1; tick <= ticks; tick += 1) {
    if (tick % HUNT_ROOM_TICKS === 1 && game.gameState === 'playing') {
      const next = sim.rooms.rooms.find(({ state }) => state === 'unseen');
      if (next && !sim.rooms.isLive(body)) enterRoom(sim, next.id);
      body.refreshBars({ fill: true });
    }
    const target = livingMonsters(sim).filter((monster) => canReach(sim.collision, body, monster))
      .sort((a, b) => gapBetween(a, body) - gapBetween(b, body))[0];
    if (target) body.facing = Math.atan2(target.x - body.x, target.z - body.z);
    const beat = (tick - 1) % HUNT_ROOM_TICKS;
    if (reach === null) {
      if (beat % 60 === 0) press(sim, 'skillPressed', (beat / 60) % 4);
    } else if (beat % 60 === 0 && target && gapBetween(target, body) < reach) {
      press(sim, 'skillPressed', turn % skills);
      turn += 1;
    }
    if (beat > 60 && beat % 60 === 35) press(sim, 'attackPressed');
    game.step();
    if (tick % 60 === 0) hashes.push(hashSim(sim));
  }
  return { hashes, seen };
}

const ELECTRICIAN_TICKS = 2400;
/** The commands of the Electrician's run, by tick. Nothing is pressed for a second before each, or as it goes. */
const ELECTRICIAN_COMMANDS = {
  // Grit 16 teaches Tectonic Stomp, Reflex 12 Sudden Floor and Charm 8 Strongly Worded Curse.
  1: { type: 'spendPoints', points: { grit: 10, reflex: 5, charm: 3 } },
  // Sudden Floor early: it is light enough to Slow a skeleton and leave it standing.
  2: { type: 'setLoadout', slots: ['static_cling', 'jump_start', 'sudden_floor', 'bolt_from_the_blue'] },
  360: { type: 'setLoadout', slots: ['static_cling', 'forked_lightning', 'jump_start', 'bolt_from_the_blue'] },
  720: { type: 'setLoadout', slots: ['plasma_lance', 'make_a_scene', 'tectonic_stomp', 'damp_smite'] },
  1500: { type: 'equip', slot: 'weapon', gearId: null }, // Damp Smite goes with the staff.
  1560: { type: 'equip', slot: 'trinket1', gearId: null },
  1620: { type: 'equip', slot: 'weapon', gearId: 'tide_staff' },
  1680: { type: 'equip', slot: 'trinket2', gearId: 'static_keychain' },
  1800: { type: 'setLoadout', slots: ['static_cling', 'damp_smite', 'jump_start', 'forked_lightning'] },
};

/**
 * One tick of the Electrician's recorded stream: a press of the next slot each
 * second, then an attack or a roll. It steps toward the nearest monster as it
 * presses, so that the cast goes that way.
 */
function driveElectrician(sim, tick) {
  const { intent, body } = sim.game.local();
  const second = Math.floor((tick - 1) / 60);
  const beat = (tick - 1) % 60;
  intent.moveX = 0.4 * Math.cos(tick * 0.02);
  intent.moveZ = 0.4 * Math.sin(tick * 0.02);
  const nearest = livingMonsters(sim).sort((a, b) => gapBetween(a, body) - gapBetween(b, body))[0];
  if (nearest && (beat === 1 || beat === 32)) {
    const gap = gapBetween(nearest, body) || 1;
    intent.moveX = (0.5 * (nearest.x - body.x)) / gap;
    intent.moveZ = (0.5 * (nearest.z - body.z)) / gap;
  }
  const command = ELECTRICIAN_COMMANDS[tick];
  if (command) intent.command = command;
  if (Object.keys(ELECTRICIAN_COMMANDS).some((at) => tick > at - 60 && tick <= Number(at) + 1)) return;
  if (beat === 1) intent.skillPressed[second % 4] = true;
  if (beat === 32) intent[second % 3 === 2 ? 'dodgePressed' : 'attackPressed'] = true;
}

/** A human Electrician at 16 among three skeletons in the practice room. */
function runElectrician(race = 'human') {
  const sim = createSim({
    seed: 'det-electrician',
    fixture: true,
    monsters: 3,
    contestant: {
      name: 'Sparks', race, look: { body: 1, color: 2 }, cls: 'electrician', level: 16,
      gear: ['static_keychain', 'tide_staff'],
    },
  });
  const seen = { cast: new Set(), slowed: new Set(), learned: [], rejected: 0, dodges: 0, monsterHits: 0, gear: [] };
  const isMonster = (id) => sim.combat.byId(id)?.isEnemy === true;
  sim.game.events.on('skillCast', ({ skillId }) => seen.cast.add(skillId));
  sim.game.events.on('slowed', ({ targetId }) => { if (isMonster(targetId)) seen.slowed.add(targetId); });
  sim.game.events.on('skillLearned', ({ skillId }) => seen.learned.push(skillId));
  sim.game.events.on('commandRejected', () => { seen.rejected += 1; });
  sim.game.events.on('dodge', () => { seen.dodges += 1; });
  sim.game.events.on('hit', ({ targetId }) => { if (isMonster(targetId)) seen.monsterHits += 1; });
  const hashes = [];
  for (let tick = 1; tick <= ELECTRICIAN_TICKS; tick += 1) {
    driveElectrician(sim, tick);
    sim.game.step();
    if (ELECTRICIAN_COMMANDS[tick - 1]?.type === 'equip') {
      seen.gear.push(Object.values(sim.game.local().sheet.equipped).sort().join(' '));
    }
    if (tick % 60 === 0) hashes.push(hashSim(sim));
  }
  return { hashes, seen, me: sim.game.local() };
}

/** Name every value under `value` that JSON would lose or change. */
function notPlain(value, path = 'snapshot') {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return [];
  if (typeof value === 'number') return Number.isFinite(value) ? [] : [`${path}: ${value}`];
  if (Array.isArray(value)) return value.flatMap((entry, i) => notPlain(entry, `${path}[${i}]`));
  if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.entries(value).flatMap(([key, entry]) => notPlain(entry, `${path}.${key}`));
  }
  return [`${path}: ${typeof value === 'object' ? value.constructor?.name : typeof value}`];
}

test('the same seed and inputs give the same state', () => {
  // Between them, a room is cleared, and the contestant dies and wakes.
  const total = { roomCleared: 0, contestantDied: 0, contestantsWoke: 0 };
  for (const [seed, how] of [['det-11', { inRoom: true }], ['det-5', { inRoom: true }], ['det-4', { ai: true }]]) {
    const first = run(seed, how);
    assert.deepEqual(run(seed, how), first, seed);
    for (const name of Object.keys(total)) total[name] += first.seen[name];
  }
  for (const [name, count] of Object.entries(total)) assert.ok(count >= 1, `no ${name}`);
});

test('a different seed gives a different state', () => {
  assert.notDeepEqual(run('det-a').hashes, run('det-b').hashes);
});

test('a picked contestant is deterministic, and part of the state', () => {
  const contestant = { name: 'Marlow', race: 'mothfolk', look: { body: 1, color: 2 } };
  const { hashes } = run('det-a', { contestant });
  assert.deepEqual(run('det-a', { contestant }).hashes, hashes);
  assert.notDeepEqual(run('det-a').hashes, hashes);
});

test('the bot is deterministic too', () => {
  const first = run('det-a', { ai: true });
  assert.ok(first.seen.roomCleared >= 2, `cleared ${first.seen.roomCleared} rooms`);
  assert.deepEqual(run('det-a', { ai: true }), first);
});

test('every skill, their combos and ten changes of loadout are deterministic', () => {
  const { hashes, seen } = runSkills();
  // The other classes' are in classes.test.mjs.
  const scripted = Object.values(SKILLS).filter(({ cls }) => cls === null || cls === 'electrician').map(({ id }) => id);
  assert.deepEqual([...seen.cast].sort(), scripted.sort());
  assert.equal(seen.cast.size, 35);
  assert.ok(seen.combos.size >= 3, `combos: ${[...seen.combos]}`);
  assert.equal(seen.counts.loadoutChanged, 10);
  assert.equal(seen.counts.commandRejected, 0);
  assert.ok(seen.counts.swingHit > 0, 'no basic attack hit');
  assert.ok(seen.counts.dodge > 0, 'no roll');
  assert.deepEqual(runSkills().hashes, hashes);
});

test('skills against the monsters of a floor are deterministic', () => {
  const { hashes, seen } = runHunt();
  assert.equal(seen.cast.size, 4);
  assert.ok(seen.skillHits > 0, 'no skill hit a monster');
  assert.ok(seen.blocked > 0, 'no guard blocked a hit');
  assert.ok(seen.wokenFar > 0, 'no room woke a monster too far off to notice anyone');
  assert.deepEqual(runHunt().hashes, hashes);
});

test('a Taunt and a Slow on the monsters of a floor are deterministic', () => {
  const play = () => runHunt({
    loadout: ['make_a_scene', 'tectonic_stomp', null, null], ticks: 1800, reach: 2.8,
  });
  const { hashes, seen } = play();
  assert.deepEqual([...seen.cast].sort(), ['make_a_scene', 'tectonic_stomp']);
  assert.ok(seen.taunted > 0, 'no monster was Taunted');
  assert.ok(seen.slowed > 0, 'no monster was Slowed');
  assert.deepEqual(play().hashes, hashes);
});

test('an Electrician that casts, rolls, spends points and changes gear is deterministic', () => {
  const { hashes, seen, me } = runElectrician();
  assert.deepEqual([...seen.cast].filter((id) => CLASSES.electrician.skills.includes(id)).sort(),
    ['bolt_from_the_blue', 'forked_lightning', 'jump_start', 'plasma_lance', 'static_cling']);
  assert.deepEqual(['make_a_scene', 'tectonic_stomp', 'damp_smite'].filter((id) => seen.cast.has(id)),
    ['make_a_scene', 'tectonic_stomp', 'damp_smite']);
  assert.equal(seen.rejected, 0);
  assert.equal(me.sheet.unspent, 45 - 18);
  for (const id of ['tectonic_stomp', 'sudden_floor', 'strongly_worded']) assert.ok(seen.learned.includes(id), `${seen.learned}`);
  assert.deepEqual(seen.gear, ['static_keychain', '', 'tide_staff', 'static_keychain tide_staff']);
  assert.ok(seen.dodges > 0, 'no roll');
  assert.ok(seen.monsterHits > 0, 'no monster was hit');
  assert.ok(seen.slowed.size > 0, 'no monster was Slowed');
  assert.equal(hashes.length, 40);
  assert.deepEqual(runElectrician().hashes, hashes);
  assert.notDeepEqual(runElectrician('gargoyle').hashes, hashes);
});

test('a snapshot is plain data', () => {
  const snap = snapshotSim(createSim({ seed: 'det-a' }));
  assert.deepEqual(JSON.parse(JSON.stringify(snap)), snap);
});

test('a snapshot stays plain data through a minute of play', () => {
  const sim = createSim({ seed: 'det-a', ai: true });
  const { x, z } = sim.floor.layout.start;
  // Nothing wakes a monster on a floor but its room going live, and this one has no room.
  const { id } = sim.floor.enemies.spawnEnemy('bone-colossus', { x: x + 2, z });
  sim.combat.byId(id).aggro = true;
  sim.combat.spawnDummy({ x: x - 1, z });
  for (let tick = 0; tick < 3600; tick += 1) {
    sim.game.step();
    if (tick % 60 === 0) assert.deepEqual(notPlain(snapshotSim(sim)), []);
  }
});

test('a snapshot stays plain data through every skill', () => {
  const walked = { cast: 0, dash: 0, leap: 0, status: 0, zone: 0, projectile: 0 };
  runSkills({
    afterStep(sim, tick) {
      if (tick % 5 !== 0) return;
      const snap = snapshotSim(sim);
      assert.deepEqual(notPlain(snap), []);
      const { cast } = snap.game.contestants[0];
      walked.cast += cast ? 1 : 0;
      walked.dash += cast?.dash ? 1 : 0;
      walked.leap += cast?.leap ? 1 : 0;
      walked.status += snap.combat.targets.some(({ statuses }) => Object.keys(statuses).length > 0) ? 1 : 0;
      walked.zone += snap.fields.zones.length;
      walked.projectile += snap.fields.projectiles.length;
    },
  });
  for (const [name, times] of Object.entries(walked)) assert.ok(times > 0, `no snapshot held a ${name}`);
});

test('a snapshot does not change when the game moves on', () => {
  const sim = createSim({ seed: 'det-a', ai: true });
  sim.game.act('advance', { seconds: 10 });
  const snap = snapshotSim(sim);
  const before = JSON.stringify(snap);
  sim.game.act('advance', { seconds: 10 });
  assert.equal(JSON.stringify(snap), before);
  assert.notEqual(JSON.stringify(snapshotSim(sim)), before);
});

/** Make each change in turn; every one must give a hash the last did not. */
function assertNoticed(sim, changes) {
  let last = hashSim(sim);
  assert.equal(hashSim(sim), last);
  for (const [name, change] of Object.entries(changes)) {
    change();
    const next = hashSim(sim);
    assert.notEqual(next, last, name);
    last = next;
  }
}

test('the hash is 8 hex characters and notices the state no system owns', () => {
  const sim = createSim({ seed: 'det-a' });
  const { floor, game, collision } = sim;
  const { intent } = game.local();
  const [chestId] = floor.chestCells.keys();
  assert.match(hashSim(sim), /^[0-9a-f]{8}$/);
  assertNoticed(sim, {
    'time on the stairs': () => { floor.stairsHold += 0.1; },
    "a room's state": () => { sim.rooms.byId(floor.dungeon.exitRoomId).state = 'cleared'; },
    'cells a chest frees': () => { floor.chestCells.delete(chestId); },
    'a nav cell': () => { floor.navGrid.setBlocked(0, 0, !floor.navGrid.isBlocked(0, 0)); },
    'a trap on the nav grid': () => { floor.navGrid.setHazard(1, 1, 5); },
    'a collider': () => { collision.colliders.pop(); },
    'an Intent': () => { intent.moveX = 0.5; },
    'the death card': () => { game.deathCard = { slain: 0, timeLeft: 4, total: 4 }; },
    'a random draw': () => { sim.loot.rng.next(); },
  });
});

test('the hash notices the state of combat', () => {
  const sim = createSim({ seed: 'det-a' });
  const { combat, fields, floor, game } = sim;
  const me = game.local();
  const [monster] = floor.enemies.enemies.values();
  floor.enemies.release(monster.roomId);
  const { x, z } = floor.layout.start;
  const dummy = combat.byId(combat.spawnDummy({ x: x + 1, z }).id);
  combat.applyStatus(monster, 'soaked', 5);
  me.cooldowns['stapler'] = 3;
  const zone = fields.spawnZone({ source: me.body, record: SKILLS['localized_weather'], x, z });
  const projectile = fields.spawnProjectile({
    source: me.body, record: SKILLS['hot_coffee'], x, z, dirX: 1, dirZ: 0,
  });
  assertNoticed(sim, {
    MP: () => { me.body.mp -= 1; },
    'a Slow on a contestant': () => { me.body.slowed = 1; },
    'a status time on a monster': () => { monster.statuses.soaked.time -= 0.1; },
    'a cooldown': () => { me.cooldowns['stapler'] -= 0.1; },
    "a zone's remaining time": () => { zone.time += 0.1; },
    "a projectile's position": () => { projectile.x += 0.1; },
    'a combat target': () => { dummy.hp -= 1; },
  });
});

test('the hash notices the state of the other systems', () => {
  const sim = createSim({ seed: 'det-a' });
  const { ai, floor, pickups } = sim;
  const { x, z } = floor.layout.start;
  const [monster] = floor.enemies.enemies.values();
  pickups.spawnCoins(x, z, 1);
  assertNoticed(sim, {
    'a pickup': () => { pickups.coins[0].age += 0.1; },
    'the bot': () => { ai.pathIndex += 1; },
    'a trap': () => { floor.traps.traps[0].phase += 0.1; },
    'a monster': () => { monster.x += 0.1; },
    'an interactable': () => { floor.interactables.doors[0].openProgress += 0.1; },
    'whether the stairs work': () => { floor.interactables.stairs.ready = !floor.interactables.stairs.ready; },
  });
});

test('the hash ignores what the HUD and audio write', () => {
  const sim = createSim({ seed: 'det-a' });
  const before = hashSim(sim);
  sim.game.lastToast = 'Hello';
  sim.game.audioEnabled = true;
  assert.equal(hashSim(sim), before);
});
