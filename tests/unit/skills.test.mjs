import test from 'node:test';
import assert from 'node:assert/strict';

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { deepFreeze } from '../../src/core/freeze.js';
import { CLASSES } from '../../src/game/content/index.js';
import { resolveAttack } from '../../src/game/attacks.js';
import { cancelCast } from '../../src/game/castState.js';
import { changeSheet } from '../../src/game/contestants.js';
import { NO_MODS } from '../../src/game/power.js';
import { createSim } from '../../src/game/sim.js';
import { SKILLS, skillById } from '../../src/game/skills.js';
import { learnEarned, newSheet, usesForLevel } from '../../src/game/sheet.js';
import { createStats } from '../../src/game/stats.js';
import { hasStatus } from '../../src/game/statuses.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor, withLoadout } from './helpers.mjs';

const STEP = 1 / 60;

/** Each skill's cost, cooldown and times, as the plan has them: pays, cost, cooldown, wind-up, active, recovery, rooted. */
const TABLE = {
  'stapler': ['stamina', 8, 3, 0.1, 0.22, 0.2, false],
  'walk_it_off': ['mp', 10, 12, 0.4, 0, 0.1, true],
  'localized_weather': ['mp', 8, 10, 0.35, 0, 0.15, true],
  'make_a_scene': ['stamina', 12, 9, 0.15, 0.1, 0.3, false],
  'cleave_allegedly': ['stamina', 12, 5, 0.22, 0.14, 0.35, false],
  'filing_cabinet': ['stamina', 16, 14, 0.3, 0, 0.5, false],
  'shield_bash': ['stamina', 10, 6, 0.08, 0.18, 0.25, false],
  'tectonic_stomp': ['stamina', 14, 10, 0.35, 0.1, 0.4, false],
  'cheap_shot': ['stamina', 6, 4, 0.06, 0.08, 0.16, false],
  'phase_step': ['stamina', 8, 6, 0.05, 0, 0.1, false],
  'hot_coffee': ['mp', 10, 4, 0.35, 0, 0.2, true],
  'extension_cord': ['mp', 14, 7, 0.3, 0, 0.25, true],
  'strongly_worded': ['mp', 9, 6, 0.3, 0, 0.2, true],
  'vote_of_confidence': ['mp', 12, 20, 0.25, 0, 0.1, true],
  'cpr_probably': ['mp', 14, 20, 0.6, 0, 0.2, true],
  'gravity_assist': ['stamina', 12, 7, 0.15, 0.4, 0.3, false],
  'meteor_hand_thrown': ['stamina', 20, 16, 0.5, 0, 0.7, false],
  'second_wind': ['stamina', 14, 15, 0.3, 0, 0.1, true],
  'last_one_standing': ['stamina', 20, 16, 0.45, 0.15, 0.4, false],
  'sudden_floor': ['stamina', 10, 9, 0.25, 0, 0.2, false],
  'two_for_one': ['stamina', 10, 5, 0.1, 0.3, 0.15, false],
  'before_you_blink': ['stamina', 16, 9, 0.08, 0.25, 0.15, false],
  'expired_yogurt': ['mp', 9, 6, 0.3, 0, 0.2, true],
  'fire_drill': ['mp', 16, 12, 0.4, 0.1, 0.3, true],
  'charm_offensive': ['mp', 12, 8, 0.25, 0.1, 0.25, true],
  'loophole': ['mp', 13, 8, 0.3, 0, 0.2, true],
  'damp_smite': ['stamina', 10, 6, 0.2, 0.1, 0.25, false],
  'bolt_from_the_blue': ['mp', 6, 2, 0.3, 0, 0.2, true],
  'static_cling': ['mp', 7, 4, 0.25, 0, 0.15, true],
  'forked_lightning': ['mp', 11, 5, 0.35, 0, 0.25, true],
  'jump_start': ['mp', 8, 14, 0.2, 0, 0.1, true],
  'plasma_lance': ['mp', 16, 9, 0.4, 0, 0.3, true],
  'handheld_emp': ['mp', 14, 10, 0.25, 0.1, 0.2, true],
  'unsafe_voltage': ['mp', 20, 14, 0.35, 0, 0.2, true],
  'ion_storm': ['mp', 30, 24, 0.5, 0.1, 0.4, true],
};

/** The open room with these skills in the slots. `cast` turns the caster toward a point and presses one. */
function setup(...ids) {
  const sim = practiceSim();
  const me = local(sim);
  openRoom(sim);
  withLoadout(sim, [0, 1, 2, 3].map((slot) => ids[slot] ?? null));
  const seen = { effectsLanded: [], hastened: [], slowed: [], revived: [] };
  for (const [type, list] of Object.entries(seen)) sim.game.events.on(type, (payload) => list.push(payload));
  const cast = (slot = 0, toward = { x: 0, z: 2 }) => {
    const { body } = me;
    body.setPosition(body.x, body.z, Math.atan2(toward.x - body.x, toward.z - body.z));
    press(sim, 'skillPressed', slot);
    sim.game.step();
    assert.equal(me.cast?.skillId, ids[slot], `${ids[slot]} was not cast`);
  };
  /** Step until `done()`, and stop on that step. Returns the steps taken. */
  const until = (done, what) => {
    for (let i = 0; i < 180; i += 1) {
      if (done()) return i;
      sim.game.step();
    }
    return assert.fail(`never ${what}`);
  };
  const dummy = (x, z) => dummyAt(sim, x, z);
  /** A stand-in for another contestant, hurt as far as `hp`. */
  const ally = (x, z, hp = 600) => {
    const { id } = sim.combat.spawnDummy({ x, z, hp: 600, side: 'contestant' });
    return Object.assign(sim.combat.byId(id), { hp });
  };
  return { sim, me, body: me.body, seen, cast, until, dummy, ally };
}

/** A status that has just landed has its whole duration, give or take a step. */
function assertStatus(target, id, seconds) {
  assert.ok(hasStatus(target, id), `not ${id}`);
  const { time } = target.statuses[id];
  assert.ok(Math.abs(time - seconds) <= STEP + 1e-6, `${id} for ${time} s, not ${seconds} s`);
}

function near(actual, expected, slack = STEP + 1e-6) {
  assert.ok(Math.abs(actual - expected) <= slack, `${actual} is not ${expected}`);
}

/** Cast one skill at a dummy and stop on the step it lands. */
function castAtDummy(id, { x = 0, z = 2 } = {}) {
  const scene = setup(id);
  const target = scene.dummy(x, z);
  scene.cast(0, { x, z });
  const steps = scene.until(() => scene.seen.effectsLanded.length > 0, `${id} landed`);
  return { ...scene, target, steps };
}

/** Run `fn` with these records, and theirs alone, added to the catalogue. */
function withRecords(records, fn) {
  for (const fields of records) {
    SKILLS[fields.id] = deepFreeze({
      name: 'Test', pays: 'mp', cost: 0, cooldown: 0, windup: 0, active: 0, recovery: 0, rooted: false,
      hits: 'foes', heavy: false, hitPause: 0, shake: 0, ...fields,
    });
  }
  try {
    return fn();
  } finally {
    for (const { id } of records) delete SKILLS[id];
  }
}

test('the thirty-five first skills are as the plan has them, each named to fit and paid for one way', () => {
  const records = Object.values(SKILLS).filter(({ cls }) => cls === null || cls === 'electrician');
  assert.deepEqual(records.map(({ id }) => id).sort(), Object.keys(TABLE).sort());
  for (const record of records) {
    const { id, name, pays, cost, cooldown, windup, active, recovery, rooted, shape, effects } = record;
    assert.ok(name.length <= 26, name);
    assert.ok(pays === 'stamina' || pays === 'mp', `${id} pays ${pays}`);
    assert.ok(cost > 0, `${id} is free`);
    assert.deepEqual([pays, cost, cooldown, windup, active, recovery, rooted], TABLE[id], id);
    if (pays === 'mp' && windup >= 0.25) assert.equal(rooted, true, `${id} is a spell cast on the move`);
    const has = (kind) => effects.some((effect) => effect.kind === kind);
    if (has('knockback')) assert.ok(has('damage'), `${id} pushes without a hit to carry it`);
    if (effects.some(({ behind }) => behind !== undefined)) assert.equal(shape.kind, 'arc', `${id} hits from behind`);
  }
});

test('every skill is learned by level or by a stat, or else from a training video or a class', () => {
  const records = Object.values(SKILLS);
  assert.deepEqual(records.map(({ learnAt }) => learnAt).filter(Boolean).sort(), [1, 1, 4, 7]);
  const byStat = records.filter(({ learnStat }) => learnStat)
    .map(({ learnStat: { stat, at } }) => `${stat} ${at}`).sort();
  assert.deepEqual(byStat, ['brawn', 'charm', 'grit', 'reflex', 'smarts']
    .flatMap((stat) => [8, 12, 16, 20].map((at) => `${stat} ${at}`)).sort());
  const others = records.filter(({ learnAt, learnStat, cls }) => !learnAt && !learnStat && cls === null);
  assert.deepEqual(others.map(({ id, video }) => [id, video]).sort(),
    [['damp_smite', false], ['localized_weather', true], ['phase_step', true]]);
  // A class's skills come from the class alone.
  const classed = records.filter(({ cls }) => cls !== null);
  assert.deepEqual(classed.map(({ id }) => id), Object.values(CLASSES).filter(({ live }) => live).flatMap(({ skills }) => skills));
  assert.ok(classed.every(({ learnAt, learnStat }) => !learnAt && !learnStat));
});

test('a sheet learns what level 1 and its own stats give', () => {
  assert.deepEqual(Object.keys(newSheet().skills), ['stapler', 'walk_it_off']);
  const strong = learnEarned({ ...newSheet(), stats: createStats({ brawn: 16 }) }).sheet;
  assert.deepEqual(Object.keys(strong.skills),
    ['stapler', 'walk_it_off', 'gravity_assist', 'filing_cabinet', 'cleave_allegedly']);
});

test('a skill is looked up by an id of the catalogue only', () => {
  assert.equal(skillById('stapler'), SKILLS.stapler);
  for (const id of ['attack', 'pep_talk', 'toString', null]) assert.equal(skillById(id), null, `${id}`);
});

test('no source or test file but in a comment holds an old id', () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  // Written apart, so that this file does not hold them.
  const old = [
    'pointy end', 'walk it off', 'localized weather', 'make a scene', 'cleave allegedly', 'summon anvil',
    'shield bash no shield', 'tectonic stomp', 'cheap shot', 'phase step', 'budget fireball', 'secondhand lightning',
    'strongly worded curse', 'vote of confidence',
  ].map((words) => words.replaceAll(' ', '-'));
  const files = ['src', 'tests'].flatMap((folder) => readdirSync(join(root, folder), { recursive: true })
    .filter((name) => /\.(m?js|html|css)$/.test(name))
    .map((name) => join(folder, name)));
  const holding = [...files, 'README.md'].flatMap((name) => {
    const code = readFileSync(join(root, name), 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
    return old.filter((id) => code.includes(id)).map((id) => `${name}: ${id}`);
  });
  assert.deepEqual(holding, []);
});

// ---- One cast each -------------------------------------------------------------

// The guest has 5 in every stat at level 1, so a skill's power is worth 17 times as much. The dummy has no Grit.
// Where the dummy stands, what it loses, and the statuses it is left with.
const AT_A_FOE = {
  stapler: [{ x: 0, z: 2 }, 22, { bleeding: 2.1 }],
  localized_weather: [{ x: 0, z: 3 }, 0, { soaked: 4.8 }],
  make_a_scene: [{ x: 2, z: 0 }, 0, { taunted: 6 }],
  cleave_allegedly: [{ x: 0, z: 2 }, 17, { bleeding: 1.8 }],
  filing_cabinet: [{ x: 0, z: 3 }, 41, {}],
  shield_bash: [{ x: 0, z: 2 }, 22, { stunned: 0.75 }],
  tectonic_stomp: [{ x: 0, z: -2 }, 14, {}],
  cheap_shot: [{ x: 0, z: 1.5 }, 12, {}],
  hot_coffee: [{ x: 0, z: 5 }, 17, { burning: 1.8 }],
  extension_cord: [{ x: 0, z: 2 }, 24, { stunned: 0.75 }],
  strongly_worded: [{ x: 0, z: 4 }, 26, { demoralized: 2.4 }],
  gravity_assist: [{ x: 0, z: 3 }, 29, {}],
  meteor_hand_thrown: [{ x: 0, z: 3 }, 48, { stunned: 1.05 }],
  last_one_standing: [{ x: 0, z: 2 }, 34, {}],
  sudden_floor: [{ x: 0, z: 3 }, 3, {}],
  two_for_one: [{ x: 0, z: 1.5 }, 12, {}],
  before_you_blink: [{ x: 0, z: 2 }, 22, {}],
  expired_yogurt: [{ x: 0, z: 3 }, 14, { poisoned: 6.3 }],
  fire_drill: [{ x: 0, z: 4 }, 14, { burning: 1.8 }],
  charm_offensive: [{ x: 0, z: 2 }, 12, { demoralized: 1.8 }],
  loophole: [{ x: 0, z: 5 }, 32, {}],
  damp_smite: [{ x: 0, z: 1.5 }, 17, { soaked: 9 }],
};

for (const [id, [at, damage, statuses]] of Object.entries(AT_A_FOE)) {
  test(`${SKILLS[id].name} takes ${damage} and leaves ${Object.keys(statuses).join() || 'no status'}`, () => {
    const { target } = castAtDummy(id, at);
    assert.equal(600 - target.hp, damage);
    assert.deepEqual(Object.keys(target.statuses), Object.keys(statuses));
    for (const [status, seconds] of Object.entries(statuses)) assertStatus(target, status, seconds);
  });
}

test('Pointy End dashes to its foe for Stamina', () => {
  const { body } = castAtDummy('stapler');
  assert.ok(body.z > 1, `dashed only to ${body.z}`);
  assert.equal(body.stamina, 24);
});

test('Walk It Off heals 20 over 4 seconds, you and an ally within 4 m', () => {
  const { sim, body, cast, until, ally } = setup('walk_it_off');
  body.hp = 20;
  const beside = ally(3.9, 0, 100);
  const away = ally(0, -4.6, 100);
  cast();
  until(() => body.regen !== null, 'began to heal');
  near(body.regen.time, 4);
  assert.equal(body.mp, 22);
  stepFor(sim, 4.2);
  assert.deepEqual([body.hp, beside.hp, away.hp, body.regen], [40, 120, 100, null]);
});

test('Localized Weather Soaks a foe inside it, and never its caster', () => {
  const { sim, body, cast, until, dummy } = setup('localized_weather');
  const target = dummy(0, 3);
  cast();
  until(() => hasStatus(target, 'soaked'), 'Soaked the dummy');
  body.setPosition(0, 2, 0);
  stepFor(sim, 1);
  assert.deepEqual([hasStatus(body, 'soaked'), hasStatus(target, 'soaked'), body.mp], [false, true, 24]);
});

test('Make a Scene Shields its caster for 4 seconds, foes or none', () => {
  const { body, seen, cast, until } = setup('make_a_scene');
  cast();
  until(() => hasStatus(body, 'shielded'), 'Shielded');
  assertStatus(body, 'shielded', 4);
  assert.deepEqual(seen.effectsLanded, []);
});

test('Make a Scene breaks a wind-up, and takes the skeleton for its own', () => {
  const { sim, body, cast, until } = setup('make_a_scene');
  const { id } = sim.floor.enemies.spawnEnemy('skeleton', { x: 0, z: 1.2, facing: Math.PI, attackCooldown: 0 });
  const skeleton = sim.combat.byId(id);
  until(() => skeleton.state === 'windup', 'wound up');
  cast();
  until(() => hasStatus(skeleton, 'taunted'), 'Taunted it');
  assert.notEqual(skeleton.state, 'windup');
  assert.equal(skeleton.statuses.taunted.sourceId, body.id);
});

test('Summon Anvil drops a second late, and takes the longer to recover from', () => {
  const { sim, me, cast, until, dummy } = setup('filing_cabinet');
  const target = dummy(0, 3);
  cast();
  until(() => me.cast?.phase === 'recovery', 'called it');
  let recovery = 0;
  for (; me.cast; sim.game.step()) recovery += 1;
  assert.equal(recovery, 30);
  stepFor(sim, 0.4);
  assert.equal(target.hp, 600);
  until(() => target.hp < 600, 'landed');
});

test('Cleave, Allegedly swings most of the way round', () => {
  const { sim, body, cast, until, dummy } = setup('cleave_allegedly');
  const beside = dummy(2, -0.5);
  const behind = dummy(0, -2);
  cast();
  until(() => beside.hp < 600, 'swung');
  assert.deepEqual([beside.hp, behind.hp, body.stamina], [583, 600, 20]);
  stepFor(sim, 0.2);
  assert.ok(beside.x > 2.3, 'knocked back');
});

test('Tectonic Stomp Slows what it shakes for 2 seconds', () => {
  const { sim, seen, target } = castAtDummy('tectonic_stomp', { x: 0, z: -3 });
  near(target.slowed, 2);
  assert.deepEqual(seen.slowed, [{ targetId: target.id, seconds: 2 }]);
  stepFor(sim, 0.2);
  assert.ok(target.z < -3.3, 'knocked back');
});

test('Cheap Shot that hits takes 1.25 s off the cooldowns, and one that misses does not', () => {
  const hit = castAtDummy('cheap_shot', { x: 0, z: 1.5 });
  near(hit.me.cooldowns.cheap_shot, 4 - 1.25 - hit.steps * STEP, 1e-6);
  assert.deepEqual(hit.seen.hastened, [{ id: 'c1', seconds: 1.25 }]);

  const { sim, me, seen, cast } = setup('cheap_shot');
  cast();
  stepFor(sim, 0.5);
  near(me.cooldowns.cheap_shot, 3.5, 1e-6);
  assert.deepEqual([seen.hastened, seen.effectsLanded], [[], []]);
});

test('Secondhand Lightning strikes three foes in a row for 24 each, but not a fourth behind', () => {
  const { cast, until, dummy } = setup('extension_cord');
  const row = [dummy(0, 2.5), dummy(0, 5), dummy(0, 7.5), dummy(0, -1.5)];
  cast();
  until(() => row[0].hp < 600, 'struck');
  assert.deepEqual(row.map(({ hp }) => hp), [576, 576, 576, 600]);
});

test('Secondhand Lightning strikes the nearest foe ahead first, not the furthest in range', () => {
  const { cast, until, dummy } = setup('extension_cord');
  const nearer = dummy(0, 2);
  const far = dummy(0, 7.9); // Too far from the first for a jump.
  cast();
  until(() => nearer.hp < 600 || far.hp < 600, 'struck');
  assert.deepEqual([nearer.hp, far.hp], [576, 600]);
});

test('Cheap Shot from behind does half as much again', () => {
  const { sim, cast, until } = setup('cheap_shot');
  const { id } = sim.floor.enemies.spawnEnemy('rat', { x: 0, z: 1.2, facing: 0, hp: 600 });
  const rat = sim.combat.byId(id);
  sim.combat.applyStatus(rat, 'stunned', 2); // So that it keeps its back turned.
  cast(0, { x: 0, z: 1.2 });
  until(() => rat.hp < 600, 'stabbed');
  assert.equal(rat.hp, 582);
});

test('Phase Step moves the caster 5 m, Shields it for 1 s and takes 2.5 s off its cooldowns, for Stamina', () => {
  const { body, me, seen, cast, until } = setup('phase_step');
  cast(0, { x: 9, z: 0 });
  const steps = until(() => me.cast?.resolved, 'stepped');
  assert.ok(Math.abs(body.x - 5) <= 1e-6 && Math.abs(body.z) <= 1e-6, `at ${body.x}, ${body.z}`);
  assert.deepEqual([body.stamina, body.mp], [24, 32]);
  assertStatus(body, 'shielded', 1);
  near(me.cooldowns.phase_step, 6 - 2.5 - steps * STEP, 1e-6);
  assert.deepEqual(seen.effectsLanded, [{ id: 'c1', castId: 1, skillId: 'phase_step', hits: 1 }]);
});

test('Vote of Confidence Shields and Hastens you and an ally', () => {
  const { body, me, seen, cast, until, ally } = setup('vote_of_confidence');
  const beside = ally(3, 0);
  cast();
  const steps = until(() => hasStatus(body, 'shielded'), 'Shielded');
  for (const target of [body, beside]) assertStatus(target, 'shielded', 6);
  assert.deepEqual(seen.hastened, [{ id: 'c1', seconds: 2.5 }, { id: beside.id, seconds: 2.5 }]);
  near(me.cooldowns.vote_of_confidence, 20 - 2.5 - steps * STEP, 1e-6);
  assert.equal(body.mp, 20);
  assert.deepEqual(seen.effectsLanded, [{ id: 'c1', castId: 1, skillId: 'vote_of_confidence', hits: 2 }]);
});

// ---- The rest of the general pool ----------------------------------------------

/** Every hit on a dummy, status ticks aside, with the game time it came at. */
function hitsOn(sim) {
  const hits = [];
  sim.game.events.on('hit', ({ damage, dot }) => {
    if (!dot) hits.push({ damage, time: sim.game.time });
  });
  return hits;
}

test('Resurrection, Probably stands a downed ally of 600 Health up at 180', () => {
  const { sim, body, seen, cast, until, ally } = setup('cpr_probably');
  const downed = ally(2, 0);
  sim.combat.hurt(downed, { amount: 999, type: 'blunt', x: 0, z: 0 });
  cast();
  until(() => downed.alive, 'stood up');
  assert.deepEqual([downed.hp, body.mp], [180, 18]);
  assert.deepEqual(seen.effectsLanded, [{ id: 'c1', castId: 1, skillId: 'cpr_probably', hits: 1 }]);
});

test('Resurrection, Probably with nobody down is refused and costs nothing', () => {
  const { sim, me, body, ally } = setup('cpr_probably');
  ally(2, 0, 100);
  const failed = [];
  sim.game.events.on('skillFailed', ({ reason }) => failed.push(reason));
  press(sim, 'skillPressed', 0);
  sim.game.step();
  assert.deepEqual([failed, me.cast, body.mp, me.cooldowns], [['nobody'], null, 32, {}]);
});

test('Second Wind heals 17 over 2 seconds', () => {
  const { sim, body, seen, cast, until } = setup('second_wind');
  sim.game.sandbox = true; // Anywhere is a live room.
  body.hp = 10;
  cast();
  until(() => body.regen !== null, 'began to heal');
  near(body.regen.time, 2);
  assert.equal(body.stamina, 18);
  stepFor(sim, 2.2);
  assert.deepEqual([body.hp, body.regen], [27, null]);
  assert.deepEqual(seen.effectsLanded, [{ id: 'c1', castId: 1, skillId: 'second_wind', hits: 1 }]);
});

test('Second Wind where there is nothing to fight is refused and costs nothing', () => {
  const sim = createSim({ seed: 'second-wind' });
  const me = local(sim);
  withLoadout(sim, ['second_wind', null, null, null]);
  me.body.hp = 10;
  const failed = [];
  sim.game.events.on('skillFailed', ({ reason }) => failed.push(reason));
  press(sim, 'skillPressed', 0);
  sim.game.step();
  assert.deepEqual([failed, me.cast, me.body.stamina, me.body.mp, me.cooldowns], [['not_live'], null, 32, 32, {}]);
});

test('Gravity Assist leaps onto its foe and knocks it back', () => {
  const { sim, body, target } = castAtDummy('gravity_assist', { x: 0, z: 3 });
  near(body.z, 3, 1e-9);
  assert.equal(body.stamina, 20);
  stepFor(sim, 0.2);
  assert.ok(target.z > 3.3, `knocked back to ${target.z}`);
});

test('Meteor, Hand-Thrown comes down late and takes 0.7 s to recover from', () => {
  const { sim, me, body, cast, until, dummy } = setup('meteor_hand_thrown');
  const target = dummy(0, 3);
  cast();
  assert.equal(body.stamina, 12);
  until(() => me.cast?.phase === 'recovery', 'threw it');
  assert.equal(target.hp, 600);
  let recovery = 0;
  for (; me.cast; sim.game.step()) recovery += 1;
  assert.equal(recovery, 42);
  until(() => target.hp < 600, 'landed');
});

test('Last One Standing Shields you for 6 seconds, and knocks back what it hits', () => {
  const { sim, body, target } = castAtDummy('last_one_standing');
  assertStatus(body, 'shielded', 6);
  assert.equal(hasStatus(target, 'shielded'), false);
  stepFor(sim, 0.2);
  assert.ok(target.z > 2.4, `knocked back to ${target.z}`);
});

test('Sudden Floor lands four times, a second apart, for 3 and 2.5 s of Slow each', () => {
  const { sim, seen, cast, dummy } = setup('sudden_floor');
  const target = dummy(0, 3);
  const hits = hitsOn(sim);
  cast();
  stepFor(sim, 4);
  assert.deepEqual(hits.map(({ damage }) => damage), [3, 3, 3, 3]);
  hits.forEach(({ time }, i) => near(time - hits[0].time, i));
  assert.deepEqual(seen.slowed, Array(4).fill({ targetId: target.id, seconds: 2.5 }));
  assert.equal(sim.fields.zones.length, 0);
  assert.equal(seen.effectsLanded.length, 1);
});

test('Two-for-One Strike cuts twice, 0.18 s apart, and Bleeds with the second', () => {
  const { sim, seen, cast, until, dummy } = setup('two_for_one');
  const target = dummy(0, 1.5);
  const hits = hitsOn(sim);
  cast();
  until(() => hits.length === 1, 'struck once');
  assert.equal(hasStatus(target, 'bleeding'), false);
  until(() => hits.length === 2, 'struck twice');
  assertStatus(target, 'bleeding', 2.4);
  assert.deepEqual(hits.map(({ damage }) => damage), [12, 12]);
  near(hits[1].time - hits[0].time, 0.18);
  stepFor(sim, 1);
  assert.equal(hits.length, 2);
  assert.deepEqual(seen.effectsLanded, [{ id: 'c1', castId: 1, skillId: 'two_for_one', hits: 1 }]);
});

test('each strike is cut from where the caster stands then, and the last effects go to whom it hits', () => {
  const { sim, body, seen, cast, until, dummy } = setup('two_for_one');
  const first = dummy(0, 1.5);
  const second = dummy(5, 1.5);
  cast();
  until(() => first.hp < 600, 'struck');
  body.setPosition(5, 0, 0);
  stepFor(sim, 0.5);
  assert.deepEqual([first.hp, second.hp], [588, 588]);
  assert.deepEqual([hasStatus(first, 'bleeding'), hasStatus(second, 'bleeding')], [false, true]);
  assert.equal(seen.effectsLanded.length, 1);
});

test('a second strike that misses, or is cut short, does not land', () => {
  const { sim, me, seen, cast, until, dummy } = setup('two_for_one');
  const target = dummy(0, 1.5);
  cast();
  until(() => target.hp < 600, 'struck');
  cancelCast(me);
  stepFor(sim, 0.5);
  assert.deepEqual([target.hp, hasStatus(target, 'bleeding'), seen.effectsLanded.length], [588, false, 1]);

  const missed = setup('two_for_one');
  const moved = missed.dummy(0, 1.5);
  missed.cast();
  missed.until(() => moved.hp < 600, 'struck');
  moved.x = 5; // Out of the arc before the second cut.
  stepFor(missed.sim, 0.5);
  assert.deepEqual(
    [moved.hp, hasStatus(moved, 'bleeding'), missed.seen.effectsLanded.length, missed.me.cast],
    [588, false, 1, null],
  );
});

test('a roll or a flinch between two strikes ends the rest of them', () => {
  const stops = {
    roll: ({ sim }) => press(sim, 'dodgePressed'),
    flinch: ({ sim, body }) => sim.combat.hurt(body, { amount: 1, type: 'blunt', x: 0, z: -1 }),
  };
  for (const [what, stop] of Object.entries(stops)) {
    const scene = setup('two_for_one');
    const { sim, me, body, seen, cast, until, dummy } = scene;
    const target = dummy(0, 1.5);
    const cancelled = [];
    sim.game.events.on('skillCancelled', (event) => cancelled.push(event));
    cast();
    until(() => target.hp < 600, 'struck');
    stop(scene);
    sim.game.step(); // The roll starts after this step's casting has run.
    sim.game.step();
    assert.equal(body.action, what === 'roll' ? 'dodge' : 'flinch');
    stepFor(sim, 0.5);
    assert.deepEqual([target.hp, hasStatus(target, 'bleeding'), me.cast], [588, false, null], what);
    assert.deepEqual(cancelled, [{ id: 'c1', skillId: 'two_for_one', phase: 'active' }], what);
    assert.ok(me.cooldowns.two_for_one > 0 && seen.effectsLanded.length === 1, what);
  }
});

test('a cast that only its second strike hits reports then', () => {
  const { sim, body, seen, cast, until, dummy, me } = setup('two_for_one');
  const target = dummy(5, 1.5);
  cast();
  until(() => me.cast.resolved, 'cut the air');
  assert.deepEqual(seen.effectsLanded, []);
  body.setPosition(5, 0, 0);
  stepFor(sim, 0.5);
  assert.equal(target.hp, 588);
  assert.equal(seen.effectsLanded.length, 1);
});

test('Before You Blink goes through its foe and takes 2 s off the cooldowns', () => {
  const { sim, me, body, seen, target } = castAtDummy('before_you_blink');
  assert.deepEqual(seen.hastened, [{ id: 'c1', seconds: 2 }]);
  stepFor(sim, 0.4);
  assert.ok(body.z > 4.9, `stopped at ${body.z}`);
  assert.equal(target.hp, 578);
  assert.equal(me.cast, null);
});

test('Loophole Slows for 3 seconds', () => {
  const { seen, target } = castAtDummy('loophole', { x: 0, z: 5 });
  near(target.slowed, 3);
  assert.deepEqual(seen.slowed, [{ targetId: target.id, seconds: 3 }]);
});

// ---- When a cast has landed ----------------------------------------------------

test('a skill that hits everyone does not count its caster as a foe hit, and counts it in its hits', () => {
  const burst = {
    id: 'test-burst',
    cooldown: 9,
    shape: { kind: 'circle', radius: 2, range: 0 },
    hits: 'all',
    effects: [{ kind: 'status', id: 'soaked', seconds: 1, to: 'target' }, { kind: 'hasten', seconds: 3, to: 'self' }],
  };
  withRecords([burst], () => {
    for (const foes of [0, 1]) {
      const { sim, me, body, seen, cast, dummy } = setup('test-burst');
      if (foes) dummy(0, 1.5);
      cast();
      stepFor(sim, 0.1);
      assert.equal(hasStatus(body, 'soaked'), true);
      assert.deepEqual(seen.hastened, foes ? [{ id: 'c1', seconds: 3 }] : [], `${foes} foes`);
      assert.deepEqual(seen.effectsLanded,
        foes ? [{ id: 'c1', castId: 1, skillId: 'test-burst', hits: 2 }] : [], `${foes} foes`);
      assert.ok(me.cooldowns['test-burst'] < (foes ? 6 : 9));
    }
  });
});

test('a kill counts as landed', () => {
  const { sim, seen, cast } = setup('cheap_shot');
  const target = dummyAt(sim, 0, 1.2, 1);
  cast(0, { x: 0, z: 1.2 });
  stepFor(sim, 0.3);
  assert.equal(target.alive, false);
  assert.deepEqual(seen.effectsLanded, [{ id: 'c1', castId: 1, skillId: 'cheap_shot', hits: 1 }]);
});

test('a caster who dies before a projectile or a zone lands still hears of it once, and gets nothing', () => {
  const effects = [
    { kind: 'damage', type: 'blunt', amount: 5 },
    { kind: 'status', id: 'shielded', seconds: 9, to: 'self' },
    { kind: 'hasten', seconds: 3, to: 'self' },
  ];
  const stone = { id: 'test-stone', cooldown: 9, effects, shape: { kind: 'projectile', speed: 12, range: 9, radius: 0.25, burst: 1 } };
  const late = { id: 'test-late', cooldown: 9, effects, shape: { kind: 'circle', radius: 1, range: 5, delay: 0.5 } };
  withRecords([stone, late], () => {
    for (const id of ['test-stone', 'test-late']) {
      const { sim, me, body, seen, cast, until, dummy } = setup(id);
      const target = dummy(0, 4);
      cast();
      until(() => sim.fields.zones.length + sim.fields.projectiles.length > 0, 'let go');
      body.dead = true; // Not through `hurt`, which would end the run and stop the fields.
      for (let i = 0; i < 120; i += 1) sim.fields.update(STEP, body.ctx);
      assert.equal(target.hp, 595, id);
      assert.deepEqual([body.statuses, me.cooldowns[id] > 8], [{}, true], id);
      assert.deepEqual(seen.effectsLanded, [{ id: 'c1', castId: 1, skillId: id, hits: 1 }]);
      assert.deepEqual(seen.hastened, []);
    }
  });
});

test('a dash cancelled midway reports nothing', () => {
  const { sim, me, seen, cast, until, dummy } = setup('stapler');
  const target = dummy(0, 2.9);
  cast(0, { x: 0, z: 2.9 });
  until(() => me.cast?.dash, 'set off');
  sim.game.step();
  cancelCast(me);
  stepFor(sim, 1);
  assert.deepEqual([target.hp, seen.effectsLanded], [600, []]);
});

test('two casts in flight keep their own numbers and flags', () => {
  const later = {
    id: 'test-later',
    shape: { kind: 'circle', radius: 1, range: 4, delay: 1 },
    effects: [{ kind: 'damage', type: 'blunt', amount: 5 }, { kind: 'hasten', seconds: 1, to: 'self' }],
  };
  const sooner = { ...later, id: 'test-sooner', shape: { ...later.shape, delay: 0.2 } };
  withRecords([later, sooner], () => {
    const { sim, seen, cast, dummy } = setup('test-later', 'test-sooner');
    dummy(0, 4);
    cast(0, { x: 0, z: 4 });
    stepFor(sim, 0.3);
    cast(1, { x: 0, z: 4 });
    stepFor(sim, 1.5);
    assert.deepEqual(seen.effectsLanded, [
      { id: 'c1', castId: 2, skillId: 'test-sooner', hits: 1 },
      { id: 'c1', castId: 1, skillId: 'test-later', hits: 1 },
    ]);
    assert.equal(seen.hastened.length, 2);
  });
});

test('a zone over two foes reports once, however often it lands', () => {
  const { sim, seen, cast, dummy } = setup('localized_weather');
  dummy(0, 3);
  dummy(1, 3);
  cast();
  stepFor(sim, 7);
  assert.deepEqual(seen.effectsLanded, [{ id: 'c1', castId: 1, skillId: 'localized_weather', hits: 2 }]);
});

test('each cast has a number of its own', () => {
  const { sim, seen, cast } = setup('phase_step', 'phase_step');
  cast(0);
  stepFor(sim, 7);
  cast(1);
  stepFor(sim, 0.5);
  assert.deepEqual(seen.effectsLanded.map(({ castId }) => castId), [1, 2]);
});

test('a skill that hits foes and misses reports nothing', () => {
  for (const id of [
    'stapler', 'cleave_allegedly', 'filing_cabinet', 'hot_coffee', 'extension_cord', 'gravity_assist',
    'meteor_hand_thrown', 'sudden_floor', 'two_for_one', 'before_you_blink', 'expired_yogurt', 'loophole',
  ]) {
    const { sim, seen, cast } = setup(id);
    cast();
    stepFor(sim, 3);
    assert.deepEqual(seen.effectsLanded, [], id);
  }
});

test('a zone does its effect on yourself as it first lands, and Hastens you only once it has a foe', () => {
  const rain = {
    id: 'test-rain',
    cooldown: 9,
    shape: { kind: 'circle', radius: 1, range: 4, duration: 2, tick: 0.5 },
    effects: [
      { kind: 'status', id: 'soaked', seconds: 1, to: 'target' },
      { kind: 'hasten', seconds: 3, to: 'self' },
      { kind: 'status', id: 'shielded', seconds: 9, to: 'self' },
    ],
  };
  withRecords([rain], () => {
    const { sim, me, body, seen, cast, dummy } = setup('test-rain');
    cast();
    stepFor(sim, 0.2);
    assertStatus(body, 'shielded', 8.8);
    assert.deepEqual([seen.hastened, seen.effectsLanded], [[], []]);
    const target = dummy(0, 4);
    stepFor(sim, 1.5);
    assert.deepEqual(seen.hastened, [{ id: 'c1', seconds: 3 }]);
    assert.deepEqual(seen.effectsLanded, [{ id: 'c1', castId: 1, skillId: 'test-rain', hits: 1 }]);
    assert.equal(hasStatus(target, 'shielded'), false, 'what is for yourself is not for them');
    near(me.cooldowns['test-rain'], 9 - 1.7 - 3, 0.05);
    assert.ok(body.statuses.shielded.time < 7.5, 'and it is not done again');
  });
});

test('an attack that is no cast reports nothing', () => {
  const { sim, body, seen, dummy } = setup();
  const target = dummy(0, 3);
  const record = { ...SKILLS.hot_coffee, id: 'test-bolt' };
  resolveAttack(body.ctx, { source: body, record, origin: { x: 0, z: 0 }, facing: 0 });
  stepFor(sim, 1);
  assert.ok(target.hp < 600);
  assert.deepEqual(seen.effectsLanded, []);
});

// ---- Potency -------------------------------------------------------------------

test('potency raises damage and the time of a status, but not of a Stun', () => {
  for (const [id, hp, status, seconds] of [['stapler', 577, 'bleeding', 2.205], ['shield_bash', 577, 'stunned', 0.75]]) {
    const scene = setup(id);
    scene.body.mods = { ...NO_MODS, potency: { [id]: 1.05 } };
    const target = scene.dummy(0, 2);
    scene.cast();
    scene.until(() => target.hp < 600, 'hit');
    assert.equal(target.hp, hp, id);
    assertStatus(target, status, seconds);
  }
});

test("a skill's level lengthens the status that a projectile leaves", () => {
  const { me, body, cast, until, dummy } = setup('hot_coffee');
  changeSheet(body.ctx, me, { ...me.sheet, skills: { hot_coffee: usesForLevel(2) } });
  const target = dummy(0, 5);
  cast();
  until(() => hasStatus(target, 'burning'), 'set it alight');
  // 2 turns of 3 s at a 30% chance is 1.8 s of Burning, and level 2 is 1.05 of that. Statuses count down
  // once on the step they are given.
  near(target.statuses.burning.time, 1.8 * 1.05 - STEP, 1e-6);
});

test('potency raises healing and Hastened, and healing has the healMult too', () => {
  const heal = setup('walk_it_off');
  heal.body.mods = { ...NO_MODS, healMult: 1.5, potency: { walk_it_off: 1.1 } };
  heal.body.hp = 1;
  heal.cast();
  heal.until(() => heal.body.regen !== null, 'began to heal');
  stepFor(heal.sim, 4.2);
  assert.equal(heal.body.hp, 1 + 34, '1.2 x 17 x 1.1 x 1.5');

  const step = setup('phase_step');
  step.body.mods = { ...NO_MODS, potency: { phase_step: 1.2 } };
  step.cast();
  step.until(() => step.me.cast?.resolved, 'stepped');
  assert.deepEqual(step.seen.hastened, [{ id: 'c1', seconds: 3 }]);
  assertStatus(step.body, 'shielded', 1.2);
});

test('potency leaves Slowed as it is', () => {
  const scene = setup('tectonic_stomp');
  scene.body.mods = { ...NO_MODS, potency: { tectonic_stomp: 2 } };
  const target = scene.dummy(0, 2);
  scene.cast();
  scene.until(() => target.hp < 600, 'hit');
  near(target.slowed, 2);
});

test('a zone that heals gives what was worked out as it was cast', () => {
  const salve = {
    id: 'test-salve',
    shape: { kind: 'circle', radius: 2, range: 0, delay: 0.5 },
    hits: 'allies',
    effects: [{ kind: 'heal', power: 1, stat: 'smarts', seconds: 0 }],
  };
  withRecords([salve], () => {
    const { sim, body, cast, ally } = setup('test-salve');
    const beside = ally(1, 0, 100);
    body.mods = { ...NO_MODS, healMult: 2, potency: { 'test-salve': 1.5 } };
    cast();
    sim.game.step(); // It is cast.
    body.mods = NO_MODS;
    body.stats.smarts = 50;
    stepFor(sim, 0.6);
    assert.equal(beside.hp, 151, '17 x 1.5 x 2');
  });
});

// ---- Shielded for Stamina ------------------------------------------------------

// Stamina comes back by itself, so a Shield bought with it must still run out.
test('no skill paid in Stamina keeps its caster Shielded all the time', () => {
  const shielding = [];
  for (const { id } of Object.values(SKILLS).filter(({ pays }) => pays === 'stamina')) {
    const { sim, me, body } = setup(id);
    sim.game.sandbox = true; // So that a skill held to a live room can be cast too.
    changeSheet(body.ctx, me, { ...me.sheet, skills: { [id]: usesForLevel(10) } });
    assert.equal(me.derived.skillLevels[id], 10, id);
    let shielded = false;
    let gaps = 0;
    for (let step = 0; step < 120 / STEP; step += 1) {
      // Pressed whenever it is ready, its own Hastened counted: a press while cooling or busy does nothing.
      if (!me.cast && !(me.cooldowns[id] > 0)) press(sim, 'skillPressed', 0);
      sim.game.step();
      if (hasStatus(body, 'shielded')) shielded = true;
      else if (shielded) gaps += 1;
    }
    if (!shielded) continue;
    shielding.push(id);
    assert.ok(gaps > 0, `${id} never let its Shield run out`);
  }
  assert.deepEqual(shielding.sort(), [
    'attention_beacon', 'blink_strike', 'bulwark', 'last_one_standing', 'lie_in_wait', 'make_a_scene', 'phase_step',
    'safe_passage', 'scar_tissue', 'several_of_me', 'shadowstep', 'stand_there', 'stoke', 'volunteer_target', 'wrong_dimension',
  ]);
});

// ---- Allies --------------------------------------------------------------------

test('a stand-in ally is hurt, healed and downed like any target, with no word of a contestant', () => {
  const { sim, body, ally } = setup();
  const { combat, game } = sim;
  const events = [];
  for (const type of ['contestantHit', 'contestantDied', 'hit', 'kill']) game.events.on(type, () => events.push(type));
  const beside = ally(2, 0);
  const blow = (amount) => combat.hurt(beside, { amount, type: 'blunt', x: 0, z: 0 });
  blow(100);
  blow(100);
  combat.heal(beside, 50);
  assert.equal(beside.hp, 450, 'and no i-frames');
  blow(999);
  assert.deepEqual([beside.alive, game.gameState, events], [false, 'playing', ['hit', 'hit', 'hit', 'kill']]);
  assert.deepEqual(combat.downed('contestant'), [beside]);
  assert.deepEqual(combat.downed('monster'), []);
  body.dead = true;
  assert.deepEqual(combat.downed('contestant').map(({ id }) => id), ['c1', beside.id], 'a contestant who is down is listed');
});

test('a stand-in ally may have Grit', () => {
  const { sim, body } = setup();
  const target = sim.combat.byId(sim.combat.spawnDummy({ x: 0, z: 1.5, hp: 600, grit: 5 }).id);
  resolveAttack(body.ctx, { source: body, record: SKILLS.cheap_shot, origin: body, facing: 0 });
  assert.equal(target.hp, 590, '11.9 x 20 / 25');
});

test('revive stands a downed target up with a share of its Health and no statuses', () => {
  const { sim, body, seen, ally, dummy } = setup();
  const { combat } = sim;
  const beside = ally(2, 0);
  combat.applyStatus(beside, 'shielded', 9);
  combat.hurt(beside, { amount: 999, type: 'blunt', x: 0, z: 0 });
  combat.revive(beside, 0.4);
  assert.deepEqual([beside.alive, beside.hp, beside.statuses, beside.deadTimer], [true, 240, {}, 0]);
  assert.deepEqual(seen.revived, [{ targetId: beside.id, hp: 240 }]);
  combat.revive(beside, 1);
  combat.revive(dummy(0, 3), 1);
  assert.deepEqual([beside.hp, seen.revived.length], [240, 1], 'the living are left alone');
  body.dead = true;
  combat.revive(body, 0.5);
  assert.deepEqual([body.dead, body.hp, body.isInvulnerable(), seen.revived.length], [false, 32, true, 2], 'a contestant gets up, safe for a moment');
  combat.hurt(beside, { amount: 999, type: 'blunt', x: 0, z: 0 });
  combat.revive(beside, 0);
  assert.equal(beside.hp, 1);
});

test('a cast can revive, cleanse and strip', () => {
  const rescue = {
    id: 'test-rescue',
    shape: { kind: 'circle', radius: 4, range: 0 },
    hits: 'downed',
    effects: [{ kind: 'revive', share: 0.5, to: 'target' }],
  };
  const wipe = { id: 'test-wipe', shape: rescue.shape, hits: 'allies', effects: [{ kind: 'cleanse', to: 'target' }] };
  const audit = { id: 'test-audit', shape: rescue.shape, effects: [{ kind: 'strip', to: 'target' }] };
  withRecords([rescue, wipe, audit], () => {
    const { sim, body, cast, ally, dummy } = setup('test-rescue', 'test-wipe', 'test-audit');
    const { combat } = sim;
    const downed = ally(2, 0);
    combat.hurt(downed, { amount: 999, type: 'blunt', x: 0, z: 0 });
    cast(0);
    stepFor(sim, 0.1);
    assert.deepEqual([downed.alive, downed.hp], [true, 300]);

    for (const id of ['bleeding', 'soaked', 'shielded']) combat.applyStatus(body, id, 9);
    cast(1);
    stepFor(sim, 0.1);
    assert.deepEqual(Object.keys(body.statuses), ['shielded']);

    const target = dummy(0, 2);
    for (const id of ['shielded', 'hyped', 'soaked']) combat.applyStatus(target, id, 9);
    cast(2);
    stepFor(sim, 0.1);
    assert.deepEqual(Object.keys(target.statuses), ['soaked']);
  });
});

// ---- Set pieces ----------------------------------------------------------------

test('lightning on a Soaked foe is Conducted, to the caster too if it is Soaked', () => {
  const { sim, body, cast, until, dummy } = setup('localized_weather', 'extension_cord');
  const target = dummy(0, 3);
  const combos = [];
  sim.game.events.on('combo', ({ id }) => combos.push(id));
  cast(0);
  stepFor(sim, 1);
  body.setPosition(0, 2, 0);
  sim.combat.applyStatus(body, 'soaked', 9);
  cast(1);
  until(() => target.hp < 600, 'struck');
  assert.deepEqual([target.hp, body.hp, combos], [564, body.maxHp - 18, ['conducted']]);
});

test('a foe the lightning Stunned is Kicked While Down by the shield bash', () => {
  const { sim, me, cast, until, dummy } = setup('extension_cord', 'shield_bash');
  const target = dummy(0, 2);
  const combos = [];
  sim.game.events.on('combo', ({ id }) => combos.push(id));
  cast(0);
  until(() => me.cast === null, 'struck');
  const { hp } = target;
  cast(1);
  until(() => target.hp < hp, 'bashed');
  assert.deepEqual([hp - target.hp, combos], [33, ['kicked_while_down']]);
});

test('a fireball on a Soaked foe is Steamed, and leaves it neither Soaked nor Burning', () => {
  const { sim, cast, until, dummy } = setup('hot_coffee');
  const target = dummy(0, 5);
  sim.combat.applyStatus(target, 'soaked', 9);
  cast(0, { x: 0, z: 5 });
  until(() => target.hp < 600, 'burst');
  assert.deepEqual([target.hp, Object.keys(target.statuses)], [587, []]);
});
