import test from 'node:test';
import assert from 'node:assert/strict';

import { deepFreeze } from '../../src/core/freeze.js';
import { resolveAttack } from '../../src/game/attacks.js';
import { NO_MODS } from '../../src/game/power.js';
import { SKILLS } from '../../src/game/skills.js';
import { hashSim, snapshotSim } from '../../src/game/stateHash.js';
import { hasStatus } from '../../src/game/statuses.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor } from './helpers.mjs';

const near = (actual, expected, slack = 1e-6) => {
  assert.ok(Math.abs(actual - expected) <= slack, `${actual} is not within ${slack} of ${expected}`);
};

const blunt = (amount, fields = {}) => ({ kind: 'damage', type: 'blunt', amount, ...fields });

/** A skill with only what a test cares about: free, and landing on the step after the press. */
function recordOf(shape, effects = [], fields = {}) {
  return deepFreeze({
    id: 'test-skill', name: 'Test', pays: 'mp', cost: 0, cooldown: 0, windup: 0, active: 0, recovery: 0.2, rooted: false,
    shape, effects, hits: 'foes', heavy: false, hitPause: 0, shake: 0, ...fields,
  });
}

/** The open room, with what the fields say of themselves. */
function setup() {
  const sim = practiceSim();
  const me = local(sim);
  const { body } = me;
  openRoom(sim);
  const events = {};
  const record = (type) => {
    events[type] = [];
    sim.game.events.on(type, (payload) => events[type].push(payload));
  };
  ['zoneSpawned', 'zoneEnded', 'projectileSpawned', 'projectileBurst', 'chain', 'blink', 'heal', 'hit',
    'skillCast', 'skillFailed', 'skillCancelled'].forEach(record);
  const spawn = (x, z, hp) => dummyAt(sim, x, z, hp);
  const attack = (skill, options = {}) => resolveAttack(body.ctx, {
    source: body, record: skill, origin: { x: body.x, z: body.z }, facing: body.facing, ...options,
  });
  const steps = (count) => { for (let i = 0; i < count; i += 1) sim.game.step(); };
  return { sim, me, body, events, spawn, attack, steps };
}

/** Run `fn` with the record in the catalogue and in slot 0; `cast()` presses it for one step. */
function withSkill(record, fn) {
  SKILLS[record.id] = record;
  try {
    const scene = setup();
    const { sim, me } = scene;
    me.sheet = { ...me.sheet, loadout: [record.id, null, null, null] };
    const cast = () => {
      press(sim, 'skillPressed', 0);
      sim.game.step();
    };
    return fn({ ...scene, cast });
  } finally {
    delete SKILLS[record.id];
  }
}

// ---- Zones ---------------------------------------------------------------------

test('a delayed circle lands once, when its delay is over', () => {
  const { sim, events, spawn, attack } = setup();
  const inside = spawn(0, 3);
  const outside = spawn(3, 3);
  const circle = recordOf({ kind: 'circle', radius: 1, range: 5, delay: 1 }, [blunt(10)]);
  assert.deepEqual(attack(circle, { aim: { x: 0, z: 3 } }), []);
  const [{ id }] = sim.fields.zones;
  assert.deepEqual(events.zoneSpawned, [{ id, x: 0, z: 3, radius: 1, delay: 1, duration: 0, skillId: 'test-skill' }]);
  stepFor(sim, 0.9);
  assert.equal(inside.hp, 600);
  stepFor(sim, 0.15);
  assert.deepEqual([inside.hp, outside.hp], [590, 600]);
  stepFor(sim, 2);
  assert.deepEqual([inside.hp, outside.hp], [590, 600]);
  assert.deepEqual([sim.fields.zones, events.zoneEnded], [[], [{ id }]]);
});

test('a lingering circle keeps what stands in it Soaked, its caster too', () => {
  const { sim, body, events, spawn, attack } = setup();
  const dummy = spawn(1, 0);
  attack(recordOf(
    { kind: 'circle', radius: 2.5, range: 7, duration: 6, tick: 0.5 },
    [{ kind: 'status', id: 'soaked', seconds: 2 }],
    { hits: 'all' },
  ), { aim: { x: 0, z: 0 } });
  for (let tick = 1; tick <= 478; tick += 1) {
    sim.game.step();
    assert.ok(hasStatus(dummy, 'soaked') && hasStatus(body, 'soaked'), `dry at tick ${tick}`);
  }
  stepFor(sim, 0.1);
  assert.deepEqual([hasStatus(dummy, 'soaked'), hasStatus(body, 'soaked')], [false, false]);
  assert.equal(events.zoneEnded.length, 1);
});

test('a lingering circle applies its effects at once, every tick, and as it ends', () => {
  const { sim, events, spawn, attack } = setup();
  const dummy = spawn(0, 3);
  attack(recordOf({ kind: 'circle', radius: 1, range: 5, delay: 0.5, duration: 1, tick: 0.5 }, [blunt(10)]), {
    aim: { x: 0, z: 3 },
  });
  const hitTicks = [];
  for (let tick = 1; tick <= 120; tick += 1) {
    const { hp } = dummy;
    sim.game.step();
    if (dummy.hp < hp) hitTicks.push(tick);
  }
  assert.deepEqual(hitTicks, [30, 60, 90]);
  assert.equal(events.zoneEnded.length, 1);
});

test('a zone deals what was worked out as it was cast, whatever becomes of its source', () => {
  const circle = recordOf({ kind: 'circle', radius: 1, range: 5, delay: 0.5 }, [
    { kind: 'damage', type: 'blunt', power: 1, stat: 'brawn' }, { kind: 'status', id: 'bleeding', seconds: 5 },
  ]);
  const { sim, body, events, spawn, attack } = setup();
  const dummy = spawn(0, 3);
  sim.combat.applyStatus(body, 'hyped', 9);
  attack(circle, { aim: { x: 0, z: 3 } });
  body.stats.brawn = 50;
  stepFor(sim, 0.6);
  assert.deepEqual([events.hit[0].damage, events.hit[0].sourceId], [21, 'c1'], '(6 + 2 x 5 + 1) x 1.25, once');

  const rat = sim.combat.byId(sim.floor.enemies.spawnEnemy('rat', { x: 4, z: 4 }).id);
  attack(circle, { source: rat, aim: { x: 0, z: 0 } });
  sim.combat.removeTarget(rat.id);
  const before = [body.hp, dummy.hp];
  body.setPosition(0, 0, 0);
  stepFor(sim, 0.6);
  // A rat has no stats and no level: 6 + 1, less the contestant's Grit of 5.
  assert.deepEqual([body.hp, dummy.hp], [before[0] - 6, before[1]], 'its foes are still its foes');
  assert.equal(body.statuses.bleeding.sourceId, rat.id, 'and it still has the credit');
});

test("a field keeps the caster's perks as they were when it was made", () => {
  const { sim, body, spawn, attack } = setup();
  const dummy = spawn(0, 3);
  body.mods = { ...NO_MODS, dealt: { fire: 2 }, dotMult: 1.5 };
  attack(recordOf({ ...BOLT, range: 9 }, [
    { kind: 'damage', type: 'fire', power: 1, stat: 'brawn' }, { kind: 'status', id: 'burning', seconds: 4 },
  ]), { aim: { x: 0, z: 6 } });
  body.mods = NO_MODS;
  const [{ mods }] = sim.fields.projectiles;
  assert.deepEqual([mods.dealt, mods.dotMult], [{ fire: 2 }, 1.5]);
  stepFor(sim, 0.5);
  assert.deepEqual([600 - dummy.hp, dummy.statuses.burning.mult], [34, 1.5]);
});

test('a field made by a combatant with no mods holds the neutral ones', () => {
  const { sim, body, attack } = setup();
  delete body.mods; // as a monster has none
  attack(recordOf(BOLT, [blunt(10)]));
  const [{ mods }] = sim.fields.projectiles;
  assert.deepEqual(mods, NO_MODS);
  assert.equal(Object.isFrozen(mods), false, 'a copy of its own');
});

test('Shielded and Flagged change what a zone and a projectile deal', () => {
  const landings = {
    zone: { shape: { kind: 'circle', radius: 1, range: 5, delay: 0.2 }, aim: { x: 0, z: 3 } },
    projectile: { shape: BOLT, aim: { x: 0, z: 3 } },
  };
  for (const [name, { shape, aim }] of Object.entries(landings)) {
    for (const [status, damage] of [['shielded', 14], ['flagged', 25]]) {
      const { sim, spawn, attack } = setup();
      const dummy = spawn(0, 3);
      sim.combat.applyStatus(dummy, status, 9);
      attack(recordOf(shape, [blunt(20)]), { aim });
      stepFor(sim, 0.5);
      assert.equal(600 - dummy.hp, damage, `${name}, ${status}`);
    }
  }
});

test('from behind, a zone is judged by where it lands and not by where its caster stands', () => {
  const { sim, spawn, attack } = setup();
  const dummy = spawn(0, 3);
  dummy.facing = Math.PI; // Toward the caster, who is in front of it.
  attack(recordOf({ kind: 'circle', radius: 1, range: 5, delay: 0.2 }, [blunt(10, { behind: 1.5 })]), {
    aim: { x: 0, z: 3.5 },
  });
  stepFor(sim, 0.3);
  assert.equal(600 - dummy.hp, 15);
});

test('a zone lands past a guard', () => {
  const { sim, attack } = setup();
  const skeleton = sim.combat.byId(sim.floor.enemies.spawnEnemy('skeleton', { x: 0, z: 2, facing: Math.PI }).id);
  attack(recordOf({ kind: 'circle', radius: 1.5, range: 5, delay: 0.01 }, [
    { kind: 'damage', type: 'sharp', amount: 10 }, { kind: 'status', id: 'bleeding', seconds: 5 },
  ]), { aim: { x: 0, z: 1 } });
  sim.game.step();
  assert.deepEqual([sim.combat.blockedCount, skeleton.hp, hasStatus(skeleton, 'bleeding')], [0, 20, true]);
});

// ---- Projectiles ---------------------------------------------------------------

const BOLT = { kind: 'projectile', speed: 12, range: 4, radius: 0.25, burst: 1.6 };

test('a projectile bursts on the first foe it touches, and on what is near', () => {
  const { sim, events, spawn, attack } = setup();
  const [first, beside, away] = [spawn(0, 3), spawn(1, 3), spawn(3, 3)];
  attack(recordOf({ ...BOLT, range: 9 }, [blunt(10)]), { aim: { x: 0, z: 6 } });
  const [{ id }] = sim.fields.projectiles;
  assert.deepEqual(events.projectileSpawned, [{ id, x: 0, z: 0, skillId: 'test-skill' }]);
  stepFor(sim, 0.1);
  assert.equal(first.hp, 600);
  stepFor(sim, 0.4);
  assert.deepEqual([first.hp, beside.hp, away.hp], [590, 590, 600]);
  assert.equal(events.projectileBurst.length, 1);
  const [burst] = events.projectileBurst;
  assert.deepEqual([burst.id, burst.x, burst.radius], [id, 0, 1.6]);
  near(burst.z, 3 - 0.42 - 0.25, 0.1);
  assert.deepEqual(sim.fields.projectiles, []);
});

test('a projectile bursts at a wall, without going in', () => {
  const { sim, body, events, attack } = setup();
  const { maxZ } = sim.collision.bounds;
  body.setPosition(0, maxZ - 2, 0);
  attack(recordOf({ ...BOLT, range: 9 }, [blunt(10)]), { aim: { x: 0, z: maxZ + 5 } });
  stepFor(sim, 0.5);
  assert.deepEqual(sim.fields.projectiles, []);
  const [burst] = events.projectileBurst;
  near(burst.z, maxZ - 0.25, 0.1);
  assert.equal(sim.collision.isFree(burst.x, burst.z, 0.25), true);
});

test('a projectile flies past its aim point and bursts at its full range', () => {
  const { sim, events, attack } = setup();
  attack(recordOf(BOLT, [blunt(10)]), { aim: { x: 0, z: 1 } });
  stepFor(sim, 0.3);
  assert.equal(events.projectileBurst.length, 0);
  stepFor(sim, 0.1);
  near(events.projectileBurst[0].z, 4);
  assert.deepEqual(sim.fields.projectiles, []);
});

// ---- Dashes --------------------------------------------------------------------

const DASH = { kind: 'dash', distance: 3, width: 0.5, speed: 12 };

test('a dash stops at the first foe and hurts it alone', () => {
  withSkill(recordOf(DASH, [blunt(10)]), ({ sim, me, body, spawn, cast }) => {
    const [first, touching, behind] = [spawn(0, 2), spawn(0.3, 2.3), spawn(0, -0.6)];
    cast();
    stepFor(sim, 0.4);
    assert.deepEqual([first.hp, touching.hp, behind.hp], [590, 600, 600]);
    near(body.z, 2 - 0.42 - 0.25, 0.1);
    stepFor(sim, 0.3);
    assert.equal(me.cast, null);
  });
});

test('a dash with nothing ahead goes its distance, unsteered, then recovers', () => {
  withSkill(recordOf(DASH, [blunt(10)]), ({ sim, me, body, cast, steps }) => {
    cast();
    me.intent.moveX = 1;
    const { stamina } = body;
    steps(1);
    let moving = 0;
    while (me.cast.phase === 'active') {
      assert.deepEqual([body.x, body.dodge, body.stamina, body.isInvulnerable()], [0, null, stamina, false]);
      assert.deepEqual(snapshotSim(sim).game.contestants[0].cast, me.cast);
      if (me.cast.dash.left > 0.3) press(sim, 'dodgePressed');
      steps(1);
      moving += 1;
    }
    near(moving, 15, 1);
    near(body.z, 3);
    assert.equal(me.cast.phase, 'recovery');
    steps(3);
    assert.ok(body.x > 0, 'steered again');
  });
});

test('a dash into a wall stops short of it, and one along a wall goes on', () => {
  withSkill(recordOf(DASH), ({ sim, body, cast }) => {
    const { maxX, maxZ } = sim.collision.bounds;
    body.setPosition(0, maxZ - 1.5, 0);
    cast();
    stepFor(sim, 0.6);
    near(body.z, maxZ - body.radius, 0.1);
    assert.equal(sim.collision.isFree(body.x, body.z, body.radius), true);

    body.setPosition(maxX, 0, 0);
    cast();
    stepFor(sim, 0.6);
    near(body.z, 3);
  });
});

test('a hit in the middle of a dash ends it', () => {
  withSkill(recordOf(DASH), ({ sim, me, body, events, cast, steps }) => {
    cast();
    steps(5);
    sim.combat.hurt(body, { amount: 1, type: 'blunt', x: 0, z: 9 });
    stepFor(sim, 0.5);
    assert.deepEqual([me.cast, events.skillCancelled[0].phase], [null, 'active']);
    assert.ok(body.z < 1.2);
  });
});

test('only a cast can dash', () => {
  assert.throws(() => setup().attack(recordOf(DASH)), TypeError);
});

// ---- Chains --------------------------------------------------------------------

test('a chain hits the foe nearest the aim, then jumps to the nearest not yet hit', () => {
  const { events, spawn, attack } = setup();
  const row = [spawn(0, 2), spawn(0, 4.5), spawn(0, 7), spawn(0, 9)];
  attack(recordOf({ kind: 'chain', range: 3, jumps: 2, jumpRange: 3 }, [blunt(10)]), { aim: { x: 0, z: 3 } });
  assert.deepEqual(row.map(({ hp }) => hp), [590, 590, 590, 600]);
  assert.deepEqual(events.chain, [{ points: [{ x: 0, z: 0 }, { x: 0, z: 2 }, { x: 0, z: 4.5 }, { x: 0, z: 7 }], skillId: 'test-skill' }]);
});

test('a chain starts within its range, ends when no jump reaches, and needs a foe', () => {
  const chain = recordOf({ kind: 'chain', range: 3, jumps: 5, jumpRange: 2 }, [blunt(10)]);
  const { events, spawn, attack } = setup();
  assert.deepEqual(attack(chain, { aim: { x: 0, z: 3 } }), []);
  assert.deepEqual(events.chain, []);
  const [close, atAim, lone] = [spawn(-2, 0), spawn(2, 0), spawn(6, 0)];
  attack(chain, { aim: { x: 6, z: 0 } });
  assert.deepEqual([close.hp, atAim.hp, lone.hp], [600, 590, 600]);
  assert.equal(events.chain[0].points.length, 2);
});

// ---- Blinks --------------------------------------------------------------------

test('a blink stops in front of a wall', () => {
  const { sim, body, attack } = setup();
  const { maxZ } = sim.collision.bounds;
  body.setPosition(0, maxZ - 2, 0);
  attack(recordOf({ kind: 'blink', distance: 5 }), { aim: { x: 0, z: maxZ + 3 } });
  near(body.z, maxZ - body.radius, 0.1);
  assert.equal(sim.collision.isFree(body.x, body.z, body.radius), true);
});

test('a blink passes through monsters, no further than its aim or its distance', () => {
  const step = recordOf({ kind: 'blink', distance: 5 }, [{ kind: 'status', id: 'hyped', seconds: 3 }], { hits: 'self' });
  withSkill(step,
    ({ sim, body, events, spawn, attack, cast }) => {
      const dummy = spawn(0, 2);
      cast();
      stepFor(sim, 0.4);
      near(body.z, 5);
      assert.equal(hasStatus(body, 'hyped'), true);
      const [{ z, ...blink }] = events.blink;
      assert.deepEqual(blink, { id: 'c1', fromX: 0, fromZ: 0, x: 0 });
      near(z, 5);
      body.setPosition(0, 0, 0);
      attack(step, { aim: { x: 0, z: 3 } });
      near(body.z, 3);
      assert.equal(dummy.hp, 600);
    });
});

test('a monster can blink too', () => {
  const { sim, body, attack } = setup();
  const rat = sim.combat.byId(sim.floor.enemies.spawnEnemy('rat', { x: 4, z: 0 }).id);
  attack(recordOf({ kind: 'blink', distance: 3 }), { source: rat, origin: { x: 4, z: 0 }, aim: { x: 0, z: 0 } });
  near(rat.x, 1);
  assert.equal(body.x, 0);
});

// ---- Aim -----------------------------------------------------------------------

test('a circle with a range is cast that far ahead of the caster', () => {
  withSkill(recordOf({ kind: 'circle', radius: 1, range: 4, duration: 1 }, [blunt(10)]), ({ sim, body, events, spawn, cast }) => {
    const dummy = spawn(4, 0);
    body.setPosition(0, 0, Math.PI / 2);
    cast();
    stepFor(sim, 0.2);
    near(events.zoneSpawned[0].x, 4);
    near(events.zoneSpawned[0].z, 0);
    assert.equal(dummy.hp, 590);
  });
});

test('walking through a wind-up does not drag the landing point', () => {
  withSkill(recordOf({ kind: 'circle', radius: 1, range: 4 }, [blunt(10)], { windup: 0.5 }), (scene) => {
    const { sim, me, body, spawn, cast } = scene;
    const dummy = spawn(4, 0);
    const { hp } = dummy;
    body.setPosition(0, 0, Math.PI / 2);
    cast();
    me.intent.moveX = -1;
    stepFor(sim, 0.55);
    assert.ok(body.x < -1);
    assert.equal(dummy.hp, hp - 10);
  });
});

test('a roll pressed with a skill wins, and the skill costs nothing', () => {
  withSkill(recordOf(DASH, [], { cost: 5, cooldown: 9 }), ({ sim, me, body, events, cast }) => {
    press(sim, 'dodgePressed');
    cast();
    assert.ok(body.dodge);
    assert.deepEqual([me.cast, me.cooldowns, body.mp], [null, {}, body.maxMp]);
    assert.deepEqual([events.skillCast, events.skillCancelled], [[], []]);
    assert.equal(events.skillFailed[0].reason, 'busy');
  });
});

test('a roll that cannot start leaves the skill pressed with it to be cast', () => {
  // A blink leaves the contestant free to roll in its wind-up, so nothing but the roll itself holds the roll back.
  const record = recordOf({ kind: 'blink', distance: 3 }, [], { cost: 5, cooldown: 9, hits: 'self', windup: 0.1 });
  const cases = {
    'short of Stamina': ({ body }) => { body.spend('stamina', body.stamina - 4); },
    'on cooldown': ({ body }) => { body.dodgeCooldown = 0.2; },
  };
  for (const [name, hinder] of Object.entries(cases)) {
    withSkill(record, (scene) => {
      const { sim, me, body, events, cast } = scene;
      hinder(scene);
      press(sim, 'dodgePressed');
      cast();
      assert.deepEqual([body.dodge, me.cast?.skillId, body.mp], [null, 'test-skill', body.maxMp - 5], name);
      assert.deepEqual([events.skillCast.length, events.skillFailed.length], [1, 0], name);
      stepFor(sim, 0.2);
      assert.equal(events.skillCancelled.length, 0, name);
    });
  }
});

test('a roll that becomes possible in the very step it is pressed still wins', () => {
  const cases = {
    'the cooldown ends': (body) => { body.dodgeCooldown = 0.01; },
    'the Stamina refills': (body) => { Object.assign(body, { stamina: 9.9, staminaIdle: 5 }); },
  };
  for (const [name, set] of Object.entries(cases)) {
    withSkill(recordOf(DASH, [], { cost: 5 }), ({ sim, me, body, events, cast }) => {
      set(body);
      press(sim, 'dodgePressed');
      cast();
      assert.ok(body.dodge, name);
      assert.deepEqual([me.cast, body.mp, events.skillCast], [null, body.maxMp, []], name);
    });
  }
});

test('loading a floor ends a cast and keeps the cooldowns', () => {
  withSkill(recordOf({ kind: 'self' }, [], { windup: 1, cooldown: 9 }), ({ sim, me, body, cast }) => {
    cast();
    assert.ok(me.cast);
    sim.loadFloor();
    assert.deepEqual([me.cast, body.hold, me.cooldowns], [null, null, { 'test-skill': 9 }]);
  });
});

// ---- Timed heals ---------------------------------------------------------------

const healOver = (amount, seconds) => recordOf({ kind: 'self' }, [{ kind: 'heal', amount, seconds }], { hits: 'self' });

test('a timed heal gives its amount evenly, and never above the maximum', () => {
  const { sim, body, events, attack } = setup();
  body.hp = 20;
  attack(healOver(24, 4));
  assert.deepEqual(body.regen, { perSecond: 6, time: 4, owed: 0 });
  assert.deepEqual(events.heal, [{ targetId: 'c1', amount: 24 }]);
  stepFor(sim, 1);
  assert.equal(body.hp, 26);
  stepFor(sim, 3.1);
  assert.deepEqual([body.hp, body.regen], [44, null]);
  body.hp = body.maxHp - 5;
  attack(healOver(24, 4));
  stepFor(sim, 4.1);
  assert.equal(body.hp, body.maxHp);
  body.hp -= 3;
  attack(healOver(10, 0));
  assert.deepEqual([body.hp, events.heal.at(-1)], [body.maxHp, { targetId: 'c1', amount: 3 }]);
});

test('of two timed heals the one with more left to give stays, and death ends it', () => {
  const { sim, body, spawn, attack } = setup();
  body.hp = 10;
  attack(healOver(24, 4));
  attack(healOver(8, 1));
  assert.deepEqual(body.regen, { perSecond: 6, time: 4, owed: 0 });
  stepFor(sim, 3.5);
  attack(healOver(8, 1));
  assert.deepEqual(body.regen, { perSecond: 8, time: 1, owed: 0 });

  const dummy = spawn(0, 3);
  sim.combat.heal(dummy, 12, 2);
  sim.combat.hurt(dummy, { amount: 999, type: 'blunt', x: 0, z: 0 });
  stepFor(sim, 1);
  assert.deepEqual([dummy.hp, dummy.regen], [0, null]);
});

/** Step on, seeing whole Health after every step. */
function stepWhole(sim, target, count) {
  for (let i = 0; i < count; i += 1) {
    sim.game.step();
    assert.ok(Number.isInteger(target.hp), `${target.hp} after ${i + 1} steps`);
  }
}

test('Health stays whole at every step of a timed heal, which gives its amount rounded', () => {
  for (const [amount, seconds, total] of [[25, 3.1, 25], [24, 4, 24], [7, 1.7, 7], [10.4, 2, 10], [10.6, 0.33, 11]]) {
    const { sim, body, spawn } = setup();
    const dummy = spawn(0, 3);
    dummy.hp = 100;
    body.hp = 10;
    for (const target of [body, dummy]) sim.combat.heal(target, amount, seconds);
    for (let i = 0; i < Math.ceil(seconds * 60) + 1; i += 1) {
      stepWhole(sim, body, 1);
      assert.ok(Number.isInteger(dummy.hp));
    }
    assert.deepEqual([body.hp, dummy.hp, body.regen], [10 + total, 100 + total, null], `${amount} over ${seconds} s`);
  }
});

test('a timed heal replaced by another partway leaves whole Health, and hands on its fraction', () => {
  const { sim, body } = setup();
  body.hp = 10;
  sim.combat.heal(body, 25, 3.1);
  stepWhole(sim, body, 100);
  const { owed } = body.regen;
  assert.ok(owed > 0 && owed < 1, `owed ${owed}`);
  const { hp } = body;
  sim.combat.heal(body, 20, 1.3);
  assert.equal(body.regen.owed, owed);
  stepWhole(sim, body, 90);
  assert.deepEqual([body.hp, body.regen], [hp + 20, null]);
  sim.combat.hurt(body, { amount: 5, type: 'toxic', x: 0, z: 0, dot: true });
  assert.equal(body.hp, hp + 15);
});

test('a timed heal that reaches the maximum keeps no fraction, and a hit then leaves whole Health', () => {
  const { sim, body } = setup();
  body.hp = body.maxHp - 5;
  sim.combat.heal(body, 25, 3.1);
  stepWhole(sim, body, 90);
  assert.deepEqual([body.hp, body.regen.owed], [body.maxHp, 0]);
  const { damage } = sim.combat.hurt(body, { amount: 30, type: 'blunt', x: 0, z: 9 });
  assert.deepEqual([damage, body.hp], [30, body.maxHp - 30]);
  stepWhole(sim, body, 120);
  assert.equal(body.regen, null);
});

// ---- Waves and marks -------------------------------------------------------------

const WAVE = { kind: 'wave', radius: 6, speed: 6, width: 0.6 };
const MARKS = { kind: 'circle', radius: 1, range: 8, delay: 0.3, marks: 3, spread: 3, gap: 0.3 };
const toCaster = { kind: 'status', id: 'shielded', seconds: 9, to: 'self' };

for (const [name, shape] of [['wave', WAVE], ['circle of several marks', MARKS]]) {
  test(`a ${name} is one cast: it tells of itself once, and does once what it does to its caster`, () => {
    const { sim, body, spawn, attack } = setup();
    // One under each mark, and none as far off as another for a wave.
    const foes = [spawn(0, 3), spawn(3, 3), spawn(-3, 3.4)];
    const landed = [];
    const shields = [];
    sim.game.events.on('effectsLanded', (event) => landed.push(event));
    sim.game.events.on('statusApplied', ({ targetId, id }) => { if (targetId === body.id) shields.push(id); });
    attack(recordOf(shape, [blunt(10), toCaster]), { aim: { x: 0, z: 3 }, castId: 7 });
    stepFor(sim, 2);
    assert.deepEqual(foes.map(({ hp }) => hp), [590, 590, 590]);
    assert.deepEqual(landed.map(({ castId, skillId }) => [castId, skillId]), [[7, 'test-skill']]);
    assert.deepEqual(shields, ['shielded']);
  });

  test(`a ${name} that hits nobody still does what it does to its caster, and is no use of a skill`, () => {
    const { sim, body, attack } = setup();
    let landed = 0;
    sim.game.events.on('effectsLanded', () => { landed += 1; });
    attack(recordOf(shape, [blunt(10), toCaster]), { aim: { x: 0, z: 3 }, castId: 7 });
    stepFor(sim, 2);
    assert.deepEqual([hasStatus(body, 'shielded'), landed], [true, 0]);
  });

  test(`a ${name} deals what was worked out as it was cast, by its caster's stats and perks then`, () => {
    const { sim, body, spawn, attack } = setup();
    const foe = spawn(0, 3);
    body.mods = { ...body.mods, dealt: { blunt: 2 } };
    const power = { kind: 'damage', type: 'blunt', power: 1, stat: 'brawn' };
    const expected = Math.round(2 * (6 + 2 * body.stats.brawn + body.level));
    attack(recordOf(shape, [power]), { aim: { x: 0, z: 3 } });
    body.mods = { ...body.mods, dealt: {} };
    body.stats = { ...body.stats, brawn: 1 };
    stepFor(sim, 2);
    assert.equal(600 - foe.hp, expected);
  });
}

test('the harmless mark of a circle neither hits nor lands for its caster', () => {
  const { sim, body, spawn, attack } = setup();
  const foe = spawn(0, 3);
  attack(recordOf(MARKS, [blunt(10), toCaster]), { aim: { x: 0, z: 3 }, castId: 7, harmless: 0 });
  stepFor(sim, 0.5);
  assert.deepEqual([foe.hp, hasStatus(body, 'shielded')], [600, false]);
  stepFor(sim, 1);
  assert.deepEqual([foe.hp, hasStatus(body, 'shielded')], [600, true], 'the next mark lands');
});

// ---- State ---------------------------------------------------------------------

test('dying with fields in play leaves none of them, nor anything else, after the restart', () => {
  const { sim, me, body, attack } = setup();
  attack(recordOf({ kind: 'circle', radius: 1, range: 5, duration: 6 }, [blunt(1)]), { aim: { x: 5, z: 0 } });
  attack(recordOf({ ...BOLT, speed: 0.1 }, [blunt(1)]));
  attack(healOver(24, 4));
  sim.combat.applyStatus(body, 'soaked', 9);
  me.cooldowns['make_a_scene'] = 60;
  sim.combat.hurt(body, { amount: 999, type: 'blunt', x: 0, z: 1 });
  stepFor(sim, 1);
  assert.equal(sim.game.gameState, 'deathCard');
  assert.deepEqual([sim.fields.zones.length, sim.fields.projectiles.length], [1, 1]);
  stepFor(sim, 3.1);
  assert.equal(sim.game.gameState, 'playing');
  assert.deepEqual([sim.fields.zones.length, sim.fields.projectiles.length], [0, 0]);
  for (const contestant of sim.game.contestants) {
    const { hp, maxHp, mp, maxMp, stamina, maxStamina, statuses, regen } = contestant.body;
    assert.deepEqual([hp, mp, stamina], [maxHp, maxMp, maxStamina]);
    assert.deepEqual([statuses, regen, contestant.cooldowns, contestant.cast], [{}, null, {}, null]);
  }
});

test('fields are plain data in the snapshot, and count in the hash', () => {
  const { sim, attack } = setup();
  attack(recordOf({ kind: 'circle', radius: 1, range: 5, duration: 6 }, [blunt(1)]));
  attack(recordOf(BOLT, [blunt(1)]));
  const snap = snapshotSim(sim).fields;
  assert.deepEqual(JSON.parse(JSON.stringify(snap)), snap);
  assert.deepEqual([snap.zones.length, snap.projectiles.length], [1, 1]);
  let last = hashSim(sim);
  for (const change of [
    () => { sim.fields.zones[0].time += 0.1; },
    () => { sim.fields.projectiles[0].x += 0.1; },
  ]) {
    change();
    assert.notEqual(hashSim(sim), last);
    last = hashSim(sim);
  }
  const info = sim.fields.getInfo();
  assert.deepEqual([info.zones.length, info.projectiles.length], [1, 1]);
});
