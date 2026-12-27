import test from 'node:test';
import assert from 'node:assert/strict';

import { changeSheet } from '../../src/game/contestants.js';
import { derive } from '../../src/game/derive.js';
import { applyEffects } from '../../src/game/effects.js';
import { inLiveRoom } from '../../src/game/casting.js';
import { createSim } from '../../src/game/sim.js';
import { SKILLS, skillById } from '../../src/game/skills.js';
import { hashSim } from '../../src/game/stateHash.js';
import { hasStatus } from '../../src/game/statuses.js';
import { BARE_SWINGS } from '../../src/game/swings.js';
import { InputController } from '../../src/input/input.js';
import {
  clearRoom, enterRoom, floorSim, local, openDoorOf, openRoom, practiceSim, press, stepFor, withLoadout,
} from './helpers.mjs';

const EVENTS = ['skillCast', 'skillFailed', 'skillCancelled', 'loadoutChanged', 'commandRejected'];

/** The open room with the contestant at the origin facing +z, and what casting says of itself. */
function setup(slots = ['make_a_scene', 'vote_of_confidence', null, null]) {
  const sim = practiceSim();
  const me = local(sim);
  openRoom(sim);
  withLoadout(sim, slots);
  const seen = [];
  for (const type of EVENTS) sim.game.events.on(type, (payload) => seen.push({ ...payload, event: type }));
  const cast = (slot = 0) => {
    press(sim, 'skillPressed', slot);
    sim.game.step();
  };
  const command = (value) => {
    me.intent.command = value;
    sim.game.step();
  };
  return { sim, me, body: me.body, seen, cast, command };
}

/** Run `fn` with an extra skill in the catalogue. */
function withSkill(fields, fn) {
  const hit = [{ kind: 'damage', type: 'emotional', amount: 6 }];
  SKILLS['test-skill'] = { ...SKILLS['make_a_scene'], id: 'test-skill', effects: hit, ...fields };
  try {
    return fn();
  } finally {
    delete SKILLS['test-skill'];
  }
}

test('a cast pays once, starts its cooldown, and lands after the wind-up', () => {
  const sim = practiceSim();
  const me = local(sim);
  withLoadout(sim, ['make_a_scene', null, null, null]);
  const dummy = sim.combat.byId(sim.combat.spawnDummy({ x: me.body.x + 2, z: me.body.z, hp: 60 }).id);
  press(sim, 'skillPressed', 0);
  stepFor(sim, 0.1);
  assert.deepEqual([me.body.stamina, hasStatus(dummy, 'taunted'), me.cast.phase], [20, false, 'windup']);
  stepFor(sim, 0.1);
  assert.equal(hasStatus(dummy, 'taunted'), true);
  stepFor(sim, 0.5);
  assert.equal(me.cast, null);
  assert.ok(me.cooldowns['make_a_scene'] > 8 && me.cooldowns['make_a_scene'] < 8.5);
});

test('a cast goes through its phases on time, and says so', () => {
  const { sim, me, body, seen, cast } = setup();
  Object.assign(me.intent, { hasAim: true, aimX: 4, aimZ: 0 });
  cast();
  assert.deepEqual(seen, [{
    event: 'skillCast', id: 'c1', skillId: 'make_a_scene', slot: 0, x: 0, z: 0, aimX: 0, aimZ: 0,
  }]);
  assert.equal(body.facing, 0); // The aim point turns nobody.
  assert.deepEqual(me.cast, {
    skillId: 'make_a_scene', itemId: null, slot: 0, phase: 'windup', time: 0, facing: 0, aim: { x: 0, z: 0 }, resolved: false,
    castId: 1, fromX: 0, fromZ: 0,
  });
  const phases = {};
  for (; me.cast; sim.game.step()) phases[me.cast.phase] = (phases[me.cast.phase] ?? 0) + 1;
  assert.deepEqual(phases, { windup: 9, active: 6, recovery: 18 });
  assert.equal(body.hold, null);
});

test('a skill with no active time lands on the step its wind-up ends', () => {
  const { sim, me, body, cast } = setup();
  cast(1);
  stepFor(sim, 14 / 60);
  assert.deepEqual([me.cast.phase, hasStatus(body, 'shielded')], ['windup', false]);
  sim.game.step();
  assert.deepEqual([me.cast.phase, hasStatus(body, 'shielded'), body.mp], ['recovery', true, 20]);
});

test('a skill on cooldown, unaffordable or in an empty slot fails with its reason and costs nothing', () => {
  const { me, body, seen, cast } = setup();
  const bars = () => [body.stamina, body.mp];
  const failure = (slot, skillId, reason) => ({ event: 'skillFailed', id: 'c1', skillId, slot, reason });
  const before = bars();
  cast(2);
  me.cooldowns['make_a_scene'] = 3;
  cast(0);
  assert.deepEqual(bars(), before);
  body.mp = 11;
  cast(1);
  assert.equal(body.mp, 11);
  assert.deepEqual(seen, [
    failure(2, null, 'empty'),
    failure(0, 'make_a_scene', 'cooldown'),
    failure(1, 'vote_of_confidence', 'cost'),
  ]);
  assert.equal(me.cast, null);
  assert.equal(me.cooldowns['vote_of_confidence'] ?? 0, 0);
});

test('a body with something else to do is too busy to cast', () => {
  const states = {
    attack: ({ sim }) => { press(sim, 'attackPressed'); sim.game.step(); },
    roll: ({ sim }) => { press(sim, 'dodgePressed'); sim.game.step(); },
    'use an item': ({ sim, body }) => { body.hp = 9; press(sim, 'restorativePressed'); sim.game.step(); },
    flinch: ({ sim, body }) => sim.combat.hurt(body, { amount: 1, type: 'blunt', x: 0, z: 1 }),
    stunned: ({ sim, body }) => sim.combat.applyStatus(body, 'stunned', 1),
    casting: ({ cast }) => cast(0),
  };
  for (const [name, begin] of Object.entries(states)) {
    const scene = setup();
    begin(scene);
    scene.cast(1);
    assert.equal(scene.body.mp, 32, name);
    assert.equal(scene.me.held.slot, 1, `${name}: the press waits for it to end`);
  }
});

test('two skills pressed in one step cast only the lower slot', () => {
  const { sim, body, seen, cast } = setup();
  press(sim, 'skillPressed', 1);
  cast(0);
  assert.deepEqual(seen.map(({ event, slot }) => [event, slot]), [['skillCast', 0]]);
  assert.deepEqual([body.stamina, body.mp], [20, 32]);
});

test('a held key does not recast', () => {
  const { sim, me, body, seen } = setup();
  const windowTarget = new EventTarget();
  const input = new InputController({ game: sim.game, windowTarget, navigatorTarget: {} });
  sim.onBeforeStep((dt) => input.update(dt));
  const keydown = (repeat) => windowTarget.dispatchEvent(
    Object.assign(new Event('keydown', { cancelable: true }), { code: 'KeyK', repeat }),
  );
  keydown(false);
  for (let i = 0; i < 60; i += 1) {
    sim.game.step();
    me.cooldowns['make_a_scene'] = 0;
    body.stamina = body.maxStamina;
    keydown(true);
  }
  assert.equal(me.cast, null);
  assert.deepEqual(seen.map(({ event }) => event), ['skillCast']);
  windowTarget.dispatchEvent(Object.assign(new Event('keyup'), { code: 'KeyK' }));
  keydown(false);
  sim.game.step();
  assert.deepEqual(seen.map(({ event }) => event), ['skillCast', 'skillCast']);
  input.dispose();
});

test('a rooted wind-up holds the contestant still; a free one does not', () => {
  const { sim, me, body, cast } = setup();
  me.intent.moveX = 1;
  stepFor(sim, 0.2);
  const x = body.x;
  const { items } = me.sheet;
  body.hp = 9;
  cast(1);
  for (let i = 0; i < 14; i += 1) {
    assert.equal(body.hold, 'rooted');
    for (const field of ['attackPressed', 'dodgePressed', 'restorativePressed']) press(sim, field);
    sim.game.step();
  }
  assert.deepEqual([body.x, body.z, body.stamina, me.sheet.items], [x, 0, 32, items]);
  assert.deepEqual([body.attack, body.dodge, me.cast.itemId], [null, null, null]);
  sim.game.step();
  assert.equal(body.hold, 'free');
  assert.ok(body.x > x, 'moves in the recovery');

  const free = setup();
  free.me.intent.moveX = 1;
  free.cast(0);
  assert.equal(free.body.hold, 'free');
  for (const field of ['attackPressed', 'restorativePressed']) press(free.sim, field);
  stepFor(free.sim, 0.1);
  assert.ok(free.body.x > 0.1);
  assert.deepEqual([free.body.attack, free.me.cast.itemId, free.me.cast.phase], [null, null, 'windup']);
});

test('the pose of a cast shows its kind, its progress and its facing', () => {
  const { sim, me, body, cast } = setup();
  cast(0);
  assert.deepEqual(body.pose, { action: 'cast', castKind: 'physical', castProgress: 0, facing: 0 });
  me.intent.moveX = 1;
  stepFor(sim, 0.275);
  assert.equal(body.action, 'cast');
  assert.ok(Math.abs(body.pose.castProgress - 0.5) < 0.05, `${body.pose.castProgress}`);
  assert.equal(body.pose.facing, 0, 'walking aside does not turn a cast');
  stepFor(sim, 0.5);
  assert.equal(body.pose.action, 'walk');
  cast(1);
  assert.equal(body.pose.castKind, 'spell');
});

test('a hit during the wind-up cancels the cast and keeps the cost', () => {
  const { sim, me, body, seen, cast } = setup();
  cast(1);
  sim.combat.hurt(body, { amount: 5, type: 'blunt', x: 0, z: 1 });
  stepFor(sim, 0.5);
  assert.deepEqual(seen.slice(1), [
    { event: 'skillCancelled', id: 'c1', skillId: 'vote_of_confidence', phase: 'windup' },
  ]);
  assert.deepEqual([me.cast, body.hold, body.mp], [null, null, 20]);
  assert.ok(me.cooldowns['vote_of_confidence'] > 19);
  assert.equal(hasStatus(body, 'shielded'), false);
});

test('being Stunned cancels a cast; a status tick does not', () => {
  const { sim, me, body, seen, cast } = setup();
  cast(1);
  sim.combat.hurt(body, { amount: 3, type: 'toxic', x: 0, z: 0, dot: true });
  sim.game.step();
  assert.equal(me.cast.phase, 'windup');
  sim.combat.applyStatus(body, 'stunned', 1);
  sim.game.step();
  assert.equal(me.cast, null);
  assert.equal(seen.at(-1).event, 'skillCancelled');
});

test('dying cancels a cast at once, and a restart clears casts and cooldowns', () => {
  const { sim, me, body, seen, cast } = setup();
  cast(0);
  sim.combat.hurt(body, { amount: 999, type: 'blunt', x: 0, z: 1 });
  assert.deepEqual([me.cast, body.hold, seen.at(-1).event], [null, null, 'skillCancelled']);
  assert.ok(me.cooldowns['make_a_scene'] > 0);
  sim.restartFloor();
  assert.deepEqual(me.cooldowns, {});

  cast(0);
  sim.restartFloor();
  assert.deepEqual([me.cast, me.cooldowns, body.hold], [null, {}, null]);
});

test('a roll cancels a cast', () => {
  const { sim, me, body, seen, cast } = setup();
  const dummy = sim.combat.byId(sim.combat.spawnDummy({ x: 1, z: 0 }).id);
  cast(0);
  press(sim, 'dodgePressed');
  sim.game.step();
  assert.ok(body.dodge);
  stepFor(sim, 0.5);
  assert.deepEqual(seen.at(-1), { event: 'skillCancelled', id: 'c1', skillId: 'make_a_scene', phase: 'windup' });
  assert.deepEqual([me.cast, dummy.hp], [null, 60]);
  assert.ok(me.cooldowns['make_a_scene'] > 8);
});

test('an interrupt cancels a wind-up at once, and nothing later', () => {
  const interrupted = (steps) => {
    const { sim, me, body, seen, cast } = setup();
    cast(0);
    for (let i = 0; i < steps; i += 1) sim.game.step();
    applyEffects(body.ctx, { source: null, target: body, record: { effects: [{ kind: 'interrupt' }] }, from: body });
    return [me.cast?.phase ?? null, seen.at(-1).event];
  };
  assert.deepEqual(interrupted(3), [null, 'skillCancelled']);
  assert.deepEqual(interrupted(10), ['active', 'skillCast']);
  assert.deepEqual(interrupted(20), ['recovery', 'skillCast']);
});

test('a circle on the caster goes where the caster has walked to by the time it lands', () => {
  const { sim, me, body, cast } = setup();
  me.intent.moveX = 1;
  stepFor(sim, 0.2);
  const pressedAt = body.x;
  const { radius } = SKILLS['make_a_scene'].shape;
  const at = (x) => sim.combat.byId(sim.combat.spawnDummy({ x, z: 0 }).id);
  const ahead = at(pressedAt + radius + 0.42 + 0.3);
  const behind = at(pressedAt - radius - 0.42 + 0.3);
  cast(0);
  for (let i = 0; i < 30 && !me.cast.resolved; i += 1) sim.game.step();
  assert.equal(me.cast.resolved, true);
  assert.ok(body.x > pressedAt + 0.35, `walked ${body.x - pressedAt}`);
  assert.deepEqual([ahead, behind].map((dummy) => hasStatus(dummy, 'taunted')), [true, false]);
});

test('Make a Scene beside a skeleton in its wind-up Taunts it and stops its attack', () => {
  const { sim, body, cast } = setup();
  const { id } = sim.floor.enemies.spawnEnemy('skeleton', { x: 0, z: 1.2, facing: Math.PI, attackCooldown: 0 });
  const skeleton = sim.combat.byId(id);
  for (let i = 0; i < 60 && skeleton.state !== 'windup'; i += 1) sim.game.step();
  assert.equal(skeleton.state, 'windup');
  const { hp } = skeleton;
  cast(0);
  for (let i = 0; i < 9; i += 1) sim.game.step();
  assert.equal(skeleton.hp, hp);
  assert.equal(hasStatus(skeleton, 'taunted'), true);
  assert.notEqual(skeleton.state, 'windup');
  stepFor(sim, 0.8);
  assert.equal(body.hp, body.maxHp);
});

test('a skill with a range is cast along the facing at full range, wherever the aim point is', () => {
  withSkill({ shape: { kind: 'circle', radius: 1, range: 5 } }, () => {
    const { sim, me, body, seen, cast } = setup(['test-skill', null, null, null]);
    body.setPosition(1, -2, 0);
    const at = (x, z) => sim.combat.byId(sim.combat.spawnDummy({ x, z }).id);
    const ahead = at(1, 3);
    const aimedAt = at(4, -2);
    Object.assign(me.intent, { hasAim: true, aimX: 4, aimZ: -2 });
    cast(0);
    assert.equal(body.facing, 0);
    assert.deepEqual(me.cast.aim, { x: 1, z: 3 });
    assert.deepEqual([seen[0].aimX, seen[0].aimZ], [1, 3]);
    stepFor(sim, 0.2);
    assert.deepEqual([ahead.hp, aimedAt.hp], [54, 60]);
  });
});

test('a move key held when a cast starts turns the contestant that way, and the cast keeps it', () => {
  withSkill({ shape: { kind: 'circle', radius: 1, range: 5 } }, () => {
    const { sim, me, body, cast } = setup(['test-skill', null, null, null]);
    const target = sim.combat.byId(sim.combat.spawnDummy({ x: 5, z: 0 }).id);
    me.intent.moveX = 1;
    cast(0);
    assert.ok(Math.hypot(me.cast.aim.x - 5, me.cast.aim.z) < 1e-9, `${me.cast.aim.x}, ${me.cast.aim.z}`);
    me.intent.moveX = 0;
    me.intent.moveZ = 1;
    stepFor(sim, 0.2);
    assert.deepEqual([target.hp, body.facing], [54, Math.PI / 2]);
  });
});

test('a skill with a range lands on the nearest foe ahead, not at full range', () => {
  withSkill({ shape: { kind: 'circle', radius: 1, range: 5 } }, () => {
    const { sim, me, body, seen, cast } = setup(['test-skill', null, null, null]);
    body.setPosition(0, -3, 0);
    const at = (x, z) => sim.combat.byId(sim.combat.spawnDummy({ x, z }).id);
    const near = at(1, -1);
    const far = at(0, 1.5);
    cast(0);
    assert.deepEqual(me.cast.aim, { x: 1, z: -1 });
    assert.deepEqual([seen[0].aimX, seen[0].aimZ], [1, -1]);
    assert.equal(body.facing, 0);
    stepFor(sim, 0.2);
    assert.deepEqual([near.hp, far.hp], [54, 60]);
  });
});

test('a foe more than 60 degrees off the facing, or behind, is not ahead', () => {
  withSkill({ shape: { kind: 'circle', radius: 1, range: 5 } }, () => {
    const { sim, me, body, cast } = setup(['test-skill', null, null, null]);
    body.setPosition(0, -3, 0);
    for (const [x, z] of [[2, -2.5], [0, -4.4]]) sim.combat.spawnDummy({ x, z });
    cast(0);
    assert.deepEqual(me.cast.aim, { x: 0, z: 2 });
  });
});

test('a foe ahead with only its edge in range is hit from as far as the range goes', () => {
  withSkill({ shape: { kind: 'circle', radius: 1, range: 5 } }, () => {
    const { sim, me, body, cast } = setup(['test-skill', null, null, null]);
    body.setPosition(0, -3, 0);
    const target = sim.combat.byId(sim.combat.spawnDummy({ x: 0, z: 2.3 }).id);
    cast(0);
    assert.deepEqual(me.cast.aim, { x: 0, z: 2 });
    stepFor(sim, 0.2);
    assert.equal(target.hp, 54);
  });
});

test('a skill that kills its own caster ends there', () => {
  withSkill({ hits: 'all', effects: [{ kind: 'damage', type: 'fire', amount: 999 }] }, () => {
    const { sim, me, body, seen, cast } = setup(['test-skill', null, null, null]);
    cast(0);
    stepFor(sim, 0.2);
    assert.deepEqual([body.dead, me.cast, body.hold], [true, null, null]);
    assert.equal(seen.filter(({ event }) => event === 'skillCancelled').length, 1);
  });
});

// ---- Refusals that are the skill's own -----------------------------------------

const RESCUE = {
  id: 'test-rescue', hits: 'downed', pays: 'mp', cost: 5, cooldown: 9, windup: 0,
  shape: { kind: 'circle', radius: 3, range: 0 }, effects: [{ kind: 'revive', share: 0.5, to: 'target' }],
};

test('a skill for the downed with none in reach and in sight is refused, and costs nothing', () => {
  withSkill(RESCUE, () => {
    const scene = setup(['test-skill', null, null, null]);
    const { sim, me, body, seen, cast } = scene;
    const down = (x, z) => {
      const ally = sim.combat.byId(sim.combat.spawnDummy({ x, z, side: 'contestant' }).id);
      sim.combat.hurt(ally, { amount: 999, type: 'blunt', x, z });
      return ally;
    };
    const refused = () => {
      cast(0);
      assert.deepEqual([seen.at(-1).event, seen.at(-1).reason], ['skillFailed', 'nobody']);
      assert.deepEqual([body.mp, me.cooldowns, me.cast], [32, {}, null]);
    };
    refused();
    down(0, -5);
    sim.combat.spawnDummy({ x: 1, z: 1, side: 'contestant' });
    refused();
    sim.collision.add({ type: 'box', x: 0, z: 1, halfX: 1, halfZ: 0.2 });
    const walled = down(0, 2);
    refused();
    const reached = down(-2, 0);
    cast(0);
    stepFor(sim, 0.1);
    assert.deepEqual([body.mp, reached.alive, walled.alive], [27, true, false]);
  });
});

test('a placed skill for the downed lands on the nearest of them ahead, not on a foe', () => {
  withSkill({ ...RESCUE, shape: { kind: 'circle', radius: 1, range: 6 } }, () => {
    const { sim, me, cast } = setup(['test-skill', null, null, null]);
    sim.combat.spawnDummy({ x: 1, z: 2 });
    const ally = sim.combat.byId(sim.combat.spawnDummy({ x: 0, z: 4, side: 'contestant' }).id);
    sim.combat.hurt(ally, { amount: 999, type: 'blunt', x: 0, z: 0 });
    cast(0);
    assert.deepEqual(me.cast.aim, { x: 0, z: 4 });
    stepFor(sim, 0.1);
    assert.equal(ally.alive, true);
  });
});

test('a skill that needs a live room is refused outside one, and costs nothing', () => {
  withSkill({ needs: 'live_room', cost: 5 }, () => {
    const sim = floorSim();
    const me = local(sim);
    withLoadout(sim, ['test-skill', null, null, null]);
    const seen = [];
    sim.game.events.on('skillFailed', ({ reason }) => seen.push(reason));
    sim.game.events.on('skillCast', ({ skillId }) => seen.push(skillId));
    press(sim, 'skillPressed', 0);
    sim.game.step();
    assert.deepEqual([seen, me.body.stamina, me.cooldowns], [['not_live'], 32, {}]);
    sim.game.sandbox = true;
    press(sim, 'skillPressed', 0);
    sim.game.step();
    assert.deepEqual(seen, ['not_live', 'test-skill']);
  });
});

test('a live room is one the rooms call live, and the practice room and a sandbox always are', () => {
  const sim = floorSim();
  const me = local(sim);
  const live = () => inLiveRoom(me.body.ctx, me);
  assert.equal(live(), false, 'the start room is safe');
  const { id } = sim.floor.dungeon.rooms.find(({ kind }) => kind === 'sealed');
  openDoorOf(sim, id);
  assert.deepEqual([sim.rooms.byId(id).state, live()], ['hold', false], 'in the corridor');
  clearRoom(sim, id);
  assert.equal(live(), false, 'cleared');
  sim.game.sandbox = true;
  assert.equal(live(), true);
  const practice = practiceSim();
  assert.equal(inLiveRoom(local(practice).body.ctx, local(practice)), true);
});

test('a room is live from the step a contestant walks in', () => {
  const sim = floorSim();
  enterRoom(sim, sim.floor.dungeon.rooms.find(({ kind }) => kind === 'sealed').id);
  assert.equal(inLiveRoom(local(sim).body.ctx, local(sim)), true);
});

test('setLoadout takes known skills only, no repeats, and not mid-cast', () => {
  const { sim, me, seen, cast, command } = setup();
  const swapped = ['vote_of_confidence', null, 'make_a_scene', null];
  command({ type: 'setLoadout', slots: swapped });
  assert.deepEqual(me.sheet.loadout, swapped);
  assert.deepEqual(seen.pop(), { event: 'loadoutChanged', id: 'c1', loadout: swapped });

  const refused = (slots, reason = 'slots') => {
    command({ type: 'setLoadout', slots });
    assert.deepEqual(seen.pop(), { event: 'commandRejected', id: 'c1', type: 'setLoadout', reason });
    assert.deepEqual(me.sheet.loadout, swapped);
  };
  me.sheet = { ...me.sheet, skills: { make_a_scene: 0, vote_of_confidence: 0 } };
  me.derived = derive(me.sheet);
  refused(['stapler', null, null, null]);
  refused(['make_a_scene', 'make_a_scene', null, null]);
  refused(['make_a_scene', null, null]);
  refused([undefined, null, null, null]);
  refused(undefined);
  cast(2);
  refused(['make_a_scene', null, null, null], 'casting');
  stepFor(sim, 1);

  sim.game.sandbox = true;
  me.sheet = { ...me.sheet, skills: {} };
  me.derived = derive(me.sheet);
  command({ type: 'setLoadout', slots: ['make_a_scene', null, null, null] });
  assert.deepEqual(me.sheet.loadout, ['make_a_scene', null, null, null]);
  command({ type: 'setLoadout', slots: ['no-such-skill', null, null, null] });
  assert.deepEqual(me.sheet.loadout, ['make_a_scene', null, null, null]);
});

test('the state of the game tells of the loadout, the cooldowns and the cast', () => {
  const { sim, cast } = setup();
  const entry = () => sim.game.state().contestants[0];
  assert.deepEqual([entry().cooldowns, entry().cast], [{}, null]);
  cast(0);
  assert.deepEqual(entry().loadout, ['make_a_scene', 'vote_of_confidence', null, null]);
  assert.deepEqual(entry().cooldowns, { 'make_a_scene': 9 });
  assert.deepEqual(entry().cast, { skillId: 'make_a_scene', itemId: null, phase: 'windup' });
});

test('the same casts give the same state', () => {
  const run = () => {
    const { sim, cast } = setup();
    const hashes = [];
    for (let i = 0; i < 40; i += 1) {
      cast(i % 3);
      hashes.push(hashSim(sim));
    }
    return hashes;
  };
  assert.deepEqual(run(), run());
});

test('attack records cannot be changed, all the way down', () => {
  for (const record of [...BARE_SWINGS, ...Object.values(SKILLS)]) {
    const parts = [record, record.shape, record.effects, ...record.effects];
    assert.ok(parts.every(Object.isFrozen), record.id);
  }
  for (const [id, record] of Object.entries(SKILLS)) assert.equal(record.id, id);
  assert.equal(skillById('make_a_scene'), SKILLS['make_a_scene']);
  assert.deepEqual([skillById('toString'), skillById(null)], [null, null]);
});

// What a hit freezes is the picture of the fight. The seconds on the skill bar are a player's own.
for (const [who, subscriberPerks, seconds] of [
  ['with no perk', [], [1, 1]],
  ['with One-Trick Contract', ['one_trick_contract'], [2, 0.5]],
]) {
  test(`${who}, cooldowns run while hits stop the clock, as fast as at any other time`, () => {
    const { sim, me } = setup(['stapler', 'make_a_scene', null, null]);
    changeSheet(me.body.ctx, me, { ...me.sheet, subscriberPerks });
    Object.assign(me.cooldowns, { stapler: 10, make_a_scene: 10 });
    let frozen = 0;
    for (let i = 0; i < 60; i += 1) {
      sim.game.triggerHitPause(0.09);
      if (sim.game.hitPause > 0) frozen += 1;
      sim.game.step();
    }
    assert.ok(frozen > 15, `${frozen} steps stood still`);
    const gone = [10 - me.cooldowns.stapler, 10 - me.cooldowns.make_a_scene];
    seconds.forEach((wanted, i) => assert.ok(Math.abs(gone[i] - wanted) < 1e-6, JSON.stringify(gone)));
  });
}

test('nothing but cooldowns goes on while a hit stops the clock, and none for the dead', () => {
  const { sim, me } = setup(['stapler', null, null, null]);
  me.cooldowns.stapler = 10;
  me.intent.moveX = 1;
  me.body.slowed = 5;
  sim.game.triggerHitPause(0.1);
  const { x, z } = me.body;
  for (let i = 0; i < 5; i += 1) sim.game.step();
  assert.ok(sim.game.hitPause > 0);
  assert.deepEqual([me.body.x, me.body.z, me.body.slowed], [x, z, 5]);
  const left = me.cooldowns.stapler;
  assert.ok(left < 10);
  me.body.dead = true;
  sim.game.step();
  assert.equal(me.cooldowns.stapler, left);
});
