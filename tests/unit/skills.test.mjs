import test from 'node:test';
import assert from 'node:assert/strict';

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { deepFreeze } from '../../src/core/freeze.js';
import { resolveAttack } from '../../src/game/attacks.js';
import { startingSkills } from '../../src/game/contestants.js';
import { NO_MODS } from '../../src/game/power.js';
import { SKILLS, skillById } from '../../src/game/skills.js';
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

test('there are fourteen skills, each named to fit and paid for one way', () => {
  const records = Object.values(SKILLS);
  assert.deepEqual(Object.keys(SKILLS).sort(), Object.keys(TABLE).sort());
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

test('every skill is learned one way: by level, by a stat, or only from a training video', () => {
  const records = Object.values(SKILLS);
  assert.deepEqual(records.map(({ learnAt }) => learnAt).filter(Boolean).sort(), [1, 1, 4]);
  const byStat = records.filter(({ learnStat }) => learnStat)
    .map(({ learnStat: { stat, at } }) => `${stat} ${at}`).sort();
  assert.deepEqual(byStat, [
    'brawn 12', 'brawn 16', 'charm 12', 'charm 8', 'grit 16', 'grit 8', 'reflex 8', 'smarts 12', 'smarts 8',
  ]);
  const videoOnly = records.filter(({ learnAt, learnStat }) => !learnAt && !learnStat);
  assert.deepEqual(videoOnly.map(({ id, video }) => [id, video]).sort(), [['localized_weather', true], ['phase_step', true]]);
});

test('a new contestant knows what level 1 and its stats give', () => {
  assert.deepEqual(startingSkills(createStats()).known, ['stapler', 'walk_it_off']);
  assert.deepEqual(startingSkills(createStats({ brawn: 16 })).known,
    ['stapler', 'walk_it_off', 'filing_cabinet', 'cleave_allegedly']);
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

test('Make a Scene Shields its caster for 9 seconds, foes or none', () => {
  const { body, seen, cast, until } = setup('make_a_scene');
  cast();
  until(() => hasStatus(body, 'shielded'), 'Shielded');
  assertStatus(body, 'shielded', 9);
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

test('Cheap Shot from behind does half as much again', () => {
  const { sim, cast, until } = setup('cheap_shot');
  const { id } = sim.floor.enemies.spawnEnemy('rat', { x: 0, z: 1.2, facing: 0, hp: 600 });
  const rat = sim.combat.byId(id);
  sim.combat.applyStatus(rat, 'stunned', 2); // So that it keeps its back turned.
  cast(0, { x: 0, z: 1.2 });
  until(() => rat.hp < 600, 'stabbed');
  assert.equal(rat.hp, 582);
});

test('Phase Step moves the caster 5 m, Shields it for 3 s and takes 2.5 s off its cooldowns, for Stamina', () => {
  const { body, me, seen, cast, until } = setup('phase_step');
  cast(0, { x: 9, z: 0 });
  const steps = until(() => me.cast?.resolved, 'stepped');
  assert.ok(Math.abs(body.x - 5) <= 1e-6 && Math.abs(body.z) <= 1e-6, `at ${body.x}, ${body.z}`);
  assert.deepEqual([body.stamina, body.mp], [24, 32]);
  assertStatus(body, 'shielded', 3);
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

// ---- When a cast has landed ----------------------------------------------------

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
  for (const id of ['stapler', 'cleave_allegedly', 'filing_cabinet', 'hot_coffee', 'extension_cord']) {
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
  assertStatus(step.body, 'shielded', 3.6);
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
  assert.deepEqual(combat.downed('contestant'), [beside], 'no body is listed');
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
  body.dead = true;
  combat.revive(body, 1);
  assert.deepEqual([beside.hp, seen.revived.length, body.dead], [240, 1, true], 'the living and bodies are left alone');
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
