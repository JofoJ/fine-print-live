import test from 'node:test';
import assert from 'node:assert/strict';

import { LEARNED, SKILLS } from '../../src/game/skills.js';
import { hasStatus } from '../../src/game/statuses.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor, withLoadout } from './helpers.mjs';

const STEP = 1 / 60;

/** Each skill's cost, cooldown and times, as the plan has them: pays, cost, cooldown, wind-up, active, recovery, rooted. */
const TABLE = {
  'pointy-end': ['stamina', 8, 3, 0.1, 0.22, 0.2, false],
  'walk-it-off': ['mp', 10, 12, 0.4, 0, 0.1, true],
  'localized-weather': ['mp', 8, 10, 0.35, 0, 0.15, true],
  'make-a-scene': ['stamina', 12, 9, 0.15, 0.1, 0.3, false],
  'cleave-allegedly': ['stamina', 12, 5, 0.22, 0.14, 0.35, false],
  'summon-anvil': ['stamina', 16, 14, 0.3, 0, 0.3, false],
  'shield-bash-no-shield': ['stamina', 10, 6, 0.08, 0.18, 0.25, false],
  'tectonic-stomp': ['stamina', 14, 10, 0.35, 0.1, 0.4, false],
  'cheap-shot': ['stamina', 6, 4, 0.06, 0.08, 0.16, false],
  'phase-step': ['mp', 8, 6, 0.05, 0, 0.1, false],
  'budget-fireball': ['mp', 10, 4, 0.35, 0, 0.2, true],
  'secondhand-lightning': ['mp', 14, 7, 0.3, 0, 0.25, true],
  'strongly-worded-curse': ['mp', 9, 6, 0.3, 0, 0.2, true],
  'vote-of-confidence': ['mp', 12, 20, 0.25, 0, 0.1, true],
};

/** The open room with these skills in the slots. `cast` turns the caster toward a point and presses one. */
function setup(...ids) {
  const sim = practiceSim();
  const me = local(sim);
  openRoom(sim);
  withLoadout(sim, [0, 1, 2, 3].map((slot) => ids[slot] ?? null));
  const cast = (slot = 0, toward = { x: 0, z: 2 }) => {
    const { body } = me;
    body.setPosition(body.x, body.z, Math.atan2(toward.x - body.x, toward.z - body.z));
    press(sim, 'skillPressed', slot);
    sim.game.step();
    assert.equal(me.cast?.skillId, ids[slot], `${ids[slot]} was not cast`);
  };
  /** Step until `done()`, and stop on that step. */
  const until = (done, what) => {
    for (let i = 0; i < 180; i += 1) {
      if (done()) return;
      sim.game.step();
    }
    assert.fail(`never ${what}`);
  };
  const dummy = (x, z) => dummyAt(sim, x, z);
  return { sim, me, body: me.body, cast, until, dummy };
}

/** A status that has just landed has its whole duration, give or take a step. */
function assertStatus(target, id, seconds) {
  assert.ok(hasStatus(target, id), `not ${id}`);
  const { time } = target.statuses[id];
  assert.ok(Math.abs(time - seconds) <= STEP + 1e-6, `${id} for ${time} s, not ${seconds} s`);
}

/** Cast one skill at a dummy and stop on the step it lands. */
function castAtDummy(id, { x = 0, z = 2 } = {}) {
  const scene = setup(id);
  const target = scene.dummy(x, z);
  scene.cast(0, { x, z });
  scene.until(() => target.hp < 600, `${id} hit`);
  return { ...scene, target };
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

test('every skill is learned one way: four by level, the rest at 8 and 12 of a stat', () => {
  assert.deepEqual(Object.keys(LEARNED).sort(), Object.keys(SKILLS).sort());
  const ways = Object.values(LEARNED);
  assert.deepEqual(ways.filter(({ level }) => level).map(({ level }) => level).sort(), [1, 1, 2, 4]);
  const byStat = ways.filter(({ stat }) => stat).map(({ stat, at }) => `${stat} ${at}`).sort();
  const expected = ['brawn', 'charm', 'grit', 'reflex', 'smarts'].flatMap((stat) => [`${stat} 12`, `${stat} 8`]);
  assert.deepEqual(byStat, expected);
  assert.ok(Object.isFrozen(LEARNED) && ways.every(Object.isFrozen));
});

// ---- One cast each -------------------------------------------------------------

test('Pointy End dashes into a foe for 16', () => {
  const { body, target } = castAtDummy('pointy-end');
  assert.equal(target.hp, 584);
  assert.ok(body.z > 1, `dashed only to ${body.z}`);
  assert.equal(body.stamina, 24);
});

test('Walk It Off heals 24 over 4 seconds', () => {
  const { sim, body, cast, until } = setup('walk-it-off');
  body.hp = 20;
  cast();
  until(() => body.regen !== null, 'began to heal');
  assert.ok(Math.abs(body.regen.time - 4) <= STEP + 1e-6, `${body.regen.time}`);
  assert.equal(body.mp, 22);
  stepFor(sim, 4.2);
  assert.deepEqual([body.hp, body.regen], [44, null]);
});

test('Localized Weather rains on a foe and its caster alike', () => {
  const { body, cast, until, dummy } = setup('localized-weather');
  const target = dummy(0, 3);
  cast(0);
  until(() => hasStatus(target, 'soaked'), 'Soaked the dummy');
  assertStatus(target, 'soaked', 2);
  body.setPosition(0, 2, 0); // The rain falls on the foe; the caster walks into it.
  until(() => hasStatus(body, 'soaked'), 'Soaked the caster');
  assertStatus(body, 'soaked', 2);
  assert.deepEqual([target.hp, body.hp, body.mp], [600, body.maxHp, 24]);
});

test('Make a Scene hurts a foe beside the caster for 6 and Demoralizes it', () => {
  const { target } = castAtDummy('make-a-scene', { x: 2, z: 0 });
  assert.equal(target.hp, 594);
  assertStatus(target, 'demoralized', 5);
});

test('Cleave, Allegedly swings most of the way round for 18', () => {
  const { sim, body, cast, until, dummy } = setup('cleave-allegedly');
  const beside = dummy(2, -0.5);
  const behind = dummy(0, -2);
  cast();
  until(() => beside.hp < 600, 'swung');
  assert.deepEqual([beside.hp, behind.hp, body.stamina], [582, 600, 20]);
  stepFor(sim, 0.2);
  assert.ok(beside.x > 2.3, 'knocked back');
});

test('Summon Anvil drops a second late, for 30 and a Stun', () => {
  const { sim, cast, until, dummy } = setup('summon-anvil');
  const target = dummy(0, 3);
  cast(0);
  until(() => sim.fields.zones.length > 0, 'called the anvil');
  stepFor(sim, 0.9);
  assert.equal(target.hp, 600);
  until(() => target.hp < 600, 'landed');
  assert.equal(target.hp, 570);
  assertStatus(target, 'stunned', 2);
});

test('Shield Bash, No Shield charges a foe for 12 and a Stun', () => {
  const { target } = castAtDummy('shield-bash-no-shield');
  assert.equal(target.hp, 588);
  assertStatus(target, 'stunned', 1);
  assert.equal(SKILLS['shield-bash-no-shield'].heavy, true);
});

test('Tectonic Stomp shakes everything around the caster for 18', () => {
  const { sim, target } = castAtDummy('tectonic-stomp', { x: 0, z: -3 });
  assert.equal(target.hp, 582);
  stepFor(sim, 0.2);
  assert.ok(target.z < -3.3, 'knocked back');
});

test('Cheap Shot stabs for 12 and leaves the foe Bleeding', () => {
  const { target } = castAtDummy('cheap-shot', { x: 0, z: 1.5 });
  assert.equal(target.hp, 588);
  assertStatus(target, 'bleeding', 5);
});

test('Cheap Shot from behind does half as much again', () => {
  const { sim, cast, until } = setup('cheap-shot');
  const { id } = sim.floor.enemies.spawnEnemy('rat', { x: 0, z: 1.2, facing: 0, hp: 600 });
  const rat = sim.combat.byId(id);
  sim.combat.applyStatus(rat, 'stunned', 2); // So that it keeps its back turned.
  cast(0, { x: 0, z: 1.2 });
  until(() => rat.hp < 600, 'stabbed');
  assert.equal(rat.hp, 582);
});

test('Phase Step moves the caster 5 m the way it faces', () => {
  const { body, me, cast, until } = setup('phase-step');
  cast(0, { x: 9, z: 0 });
  until(() => me.cast?.resolved, 'stepped');
  assert.ok(Math.abs(body.x - 5) <= 1e-6 && Math.abs(body.z) <= 1e-6, `at ${body.x}, ${body.z}`);
  assert.equal(body.mp, 24);
});

test('Budget Fireball bursts for 18 and sets the foe Burning', () => {
  const { target } = castAtDummy('budget-fireball', { x: 0, z: 5 });
  assert.equal(target.hp, 582);
  assertStatus(target, 'burning', 4);
});

test('Secondhand Lightning jumps from foe to foe for 20 each', () => {
  const { cast, until, dummy } = setup('secondhand-lightning');
  const row = [dummy(0, 2.5), dummy(0, 5), dummy(0, 7.5), dummy(0, -1.5)];
  cast(0);
  until(() => row[0].hp < 600, 'struck');
  assert.deepEqual(row.map(({ hp }) => hp), [580, 580, 580, 600]);
});

test('Secondhand Lightning strikes the nearest foe ahead first, not the furthest in range', () => {
  const { cast, until, dummy } = setup('secondhand-lightning');
  const near = dummy(0, 2);
  const far = dummy(0, 7.9); // Too far from the first for a jump.
  cast(0);
  until(() => near.hp < 600 || far.hp < 600, 'struck');
  assert.deepEqual([near.hp, far.hp], [580, 600]);
});

test('Strongly Worded Curse reaches ahead for 16 and Demoralizes', () => {
  const { target } = castAtDummy('strongly-worded-curse', { x: 0, z: 4 });
  assert.equal(target.hp, 584);
  assertStatus(target, 'demoralized', 6);
});

test('Vote of Confidence leaves the caster Hyped for 8 seconds', () => {
  const { body, cast, until } = setup('vote-of-confidence');
  cast();
  until(() => hasStatus(body, 'hyped'), 'Hyped');
  assertStatus(body, 'hyped', 8);
  assert.equal(body.mp, 20);
});

// ---- Set pieces ----------------------------------------------------------------

test('lightning in the rain is Conducted, to the caster standing in it too', () => {
  const { sim, me, body, cast, until, dummy } = setup('localized-weather', 'secondhand-lightning');
  const target = dummy(0, 3);
  const combos = [];
  sim.game.events.on('combo', ({ id }) => combos.push(id));
  cast(0);
  until(() => me.cast === null, 'made it rain');
  body.setPosition(0, 2, 0);
  until(() => hasStatus(target, 'soaked') && hasStatus(body, 'soaked'), 'Soaked them both');
  cast(1);
  until(() => target.hp < 600, 'struck');
  assert.deepEqual([target.hp, body.hp, combos], [570, body.maxHp - 15, ['conducted']]);
});

test('a foe the anvil Stunned is Kicked While Down by the shield bash', () => {
  const { sim, body, cast, until, dummy } = setup('summon-anvil', 'shield-bash-no-shield');
  const target = dummy(0, 2);
  const combos = [];
  sim.game.events.on('combo', ({ id }) => combos.push(id));
  cast(0);
  until(() => hasStatus(target, 'stunned'), 'Stunned it');
  const { hp } = target;
  cast(1);
  until(() => target.hp < hp, 'bashed');
  assert.deepEqual([hp - target.hp, combos], [18, ['kicked-while-down']]);
});

test('a fireball on a Soaked foe is Steamed, and leaves it neither Soaked nor Burning', () => {
  const { sim, cast, until, dummy } = setup('budget-fireball');
  const target = dummy(0, 5);
  sim.combat.applyStatus(target, 'soaked', 9);
  cast(0, { x: 0, z: 5 });
  until(() => target.hp < 600, 'burst');
  assert.deepEqual([target.hp, Object.keys(target.statuses)], [586, []]);
});
