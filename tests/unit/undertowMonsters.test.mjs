// Floor 10, Undertow: each move warns, hits who stands in it and nobody else, and each monster's own
// trait. That the High Tide goes out and comes back is the tide's: tide.test.

import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MONSTERS, monstersOfFloor } from '../../src/game/content/live/monsters.js';
import { gapAhead } from '../../src/game/hazards.js';
import { hasStatus } from '../../src/game/statuses.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { local, stepFor } from './helpers.mjs';
import { STEP, duel, finish, only, settle, strike, windUp } from './monsterHelpers.mjs';

const MOVES = {
  damp_acolyte: { crook_and_staff: [1.6, { z: 5 }], lightly_sprinkled: [5, { x: 6 }] },
  rehoused_hermit: { room_at_the_font: [1.6, { z: 5 }], the_good_claw: [3, { x: 3 }] },
  votive_angler: { candle_on_a_line: [6, { x: 3 }], who_it_was_for: [1.8, { z: 6 }], small_flame: [5, { x: 9 }] },
  live_bell_rope: { rung_once: [5, { x: 3 }] },
  limpet_choir: { hold_the_note: [1.4, { z: 5 }], in_the_round: [3, { z: 8 }] },
  rose_window: { coloured_panes: [5, { z: -6 }], pool_of_light: [5, { x: 5 }] },
  barnacled_pew: { move_along: [5, { x: 4 }], all_rise: [1.6, { z: 6 }] },
  diving_oracle: {
    where_you_will_be: [5, { x: 9 }], it_will_ring_twice: [5, { x: 5 }], down_comes_the_bell: [6, { x: 6 }], still_ringing: [4, { z: 14 }], brass_rim: [2.4, { z: 7 }],
  },
  the_high_tide: { pillars_of_water: [6, { x: 9 }], shoulder_of_water: [2.6, { z: 8 }], and_the_backwash: [5, { x: 4 }] },
};
/** What sweeps, falls on a grid, runs round, moves by itself, helps, follows or leaves room close to it is tested by itself. */
const APART = [
  'damp_blessing', 'sideways', 'full_peal', 'called_beforehand', 'length_of_chain', 'as_foretold',
  'the_next_wave', 'going_out_with_her', 'the_whole_shore', 'spring_tide', 'back_out_again',
];
const HERE = monstersOfFloor(10);

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${moveId} lands on whoever stands still, and misses whoever steps out`, () => {
      assert.ok(strike(kind, moveId, { gap, seconds: 4 }).length > 0);
      assert.deepEqual(strike(kind, moveId, { gap, aside, seconds: 1.6 }), []);
    });
  }
}

test('every move of the floor is tested here or told apart', () => {
  const tested = Object.values(MOVES).flatMap((moves) => Object.keys(moves));
  assert.deepEqual(HERE.flatMap(({ moves }) => moves.map(({ id }) => id)).sort(), [...tested, ...APART].sort());
});

test('nothing on the floor lands in less than 0.4 seconds, and no two are weak to and resist the same', () => {
  for (const { id, enrage, moves } of HERE) {
    for (const { id: moveId, windup, shape } of moves) assert.ok(windup / (enrage ?? 1) + (shape.delay ?? 0) >= 0.4, `${id}: ${moveId}`);
  }
  assert.equal(new Set(HERE.map(({ weak, resist }) => `${weak} ${resist}`)).size, HERE.length);
  for (const type of ['sharp', 'blunt', 'fire', 'shock', 'toxic']) assert.ok(HERE.some(({ weak }) => weak.includes(type)), type);
});

test('the floor has its own monsters and no others, with the two bosses where the story has them', () => {
  const { rooms, keyRoomId, exitRoomId } = FLOORS[10].build({ seed: 'whose' });
  const met = new Set(rooms.flatMap(({ monsters }) => monsters));
  assert.deepEqual([...met].sort(), Object.keys(MOVES).sort());
  assert.deepEqual([rooms[keyRoomId].monsters, rooms[exitRoomId].monsters], [['diving_oracle'], ['the_high_tide']]);
});

const blow = (sim, enemy, body, amount, type = 'emotional') => sim.combat.hurt(enemy, { amount, type, x: 0, z: 1, source: body, bypassGuard: true });

/** Fight on until a wind-up starts, of this move if one is asked for. The move, or null. */
function nextMove(sim, enemy, seconds, moveId = null) {
  for (let i = 0; i < 60 * seconds; i += 1) {
    sim.game.step();
    if (enemy.state === 'windup' && (!moveId || enemy.move === moveId)) return enemy.move;
  }
  return null;
}

test('the Damp Acolyte blesses the worst off of its own, and hits nobody by it', () => {
  const { sim, enemy, spawn, landed } = duel('damp_acolyte', { gap: 9 });
  const pew = spawn('barnacled_pew', { x: 3, z: 0 });
  only(pew);
  pew.hp = Math.round(pew.maxHp * 0.3);
  const before = pew.hp;
  windUp(sim, enemy, 'damp_blessing');
  finish(sim, enemy, 2);
  const share = (pew.hp - before) / pew.maxHp;
  assert.ok(share > 0.08 && share < 0.25, `${share}`);
  assert.deepEqual(landed, []);
});

test('whoever has been sprinkled is hit half as hard again by the Bell Rope', () => {
  const rung = (sprinkled) => {
    const { sim, body, enemy, spawn, landed } = duel('live_bell_rope', { gap: 5 });
    if (sprinkled) {
      const acolyte = spawn('damp_acolyte', { x: 1, z: 0 });
      only(enemy);
      windUp(sim, acolyte, 'lightly_sprinkled');
      finish(sim, acolyte, 1.6);
      only(acolyte);
      assert.ok(hasStatus(body, 'soaked'));
      body.setPosition(0, 5, Math.PI);
    }
    landed.length = 0;
    windUp(sim, enemy, 'rung_once');
    finish(sim, enemy, 1.5);
    return landed[0];
  };
  const [dry, wet] = [rung(false), rung(true)];
  assert.ok(wet > dry * 1.4 && wet < dry * 1.6, `${dry} dry, ${wet} wet`);
});

test('the Hermit is a font until somebody is near, and goes sideways round whoever stands off', () => {
  const font = duel('rehoused_hermit', { gap: 6, folded: true });
  stepFor(font.sim, 1);
  assert.equal(font.enemy.folded, true);
  font.body.setPosition(font.enemy.x, font.enemy.z + 1.5, 0);
  stepFor(font.sim, 0.2);
  assert.equal(font.enemy.folded, false);

  // Round a circle that its foe is on the far side of: the middle of it is as good as outside.
  for (const [where, isHit] of [[5, true], [2.5, false]]) {
    const { sim, body, enemy, landed } = duel('rehoused_hermit', { gap: 5 });
    windUp(sim, enemy, 'sideways');
    settle(sim, enemy);
    const { aimX, aimZ } = enemy;
    body.setPosition(aimX * (where / 5), aimZ * (where / 5), 0);
    finish(sim, enemy, 3.5);
    assert.equal(landed.length > 0, isHit, `${where} m along`);
  }
});

test('the Votive Angler bites whoever its candle has brought', () => {
  const { sim, body, enemy, landed } = duel('votive_angler', { gap: 6 });
  windUp(sim, enemy, 'candle_on_a_line');
  for (let i = 0; i < 120 && landed.length === 0; i += 1) stepFor(sim, STEP);
  const from = Math.hypot(body.x - enemy.x, body.z - enemy.z);
  assert.equal(nextMove(sim, enemy, 2), 'who_it_was_for');
  assert.ok(Math.hypot(body.x - enemy.x, body.z - enemy.z) < from - 1.5);
});

test('a Sharp hit shuts the Bell Rope up, and there is room to stand between its two sweeps', () => {
  const cut = duel('live_bell_rope', { gap: 4 });
  windUp(cut.sim, cut.enemy, 'rung_once');
  blow(cut.sim, cut.enemy, cut.body, 1, 'sharp');
  assert.ok(cut.enemy.hushed > 0 && cut.enemy.state !== 'windup');

  const { sim, enemy, landed } = duel('live_bell_rope', { gap: 4 });
  windUp(sim, enemy, 'full_peal');
  finish(sim, enemy, 4);
  assert.ok(landed.length > 0, 'whoever stands still is swept');
  const { shape: { angles, turn, seconds, length } } = LIVE_MONSTERS.live_bell_rope.moves.find(({ id }) => id === 'full_peal');
  assert.ok(turn * seconds < angles[1] - angles[0], 'neither gets to where the other began');
  assert.ok(length < 9);
});

test('the Limpet Choir comes in one after another', () => {
  const { sim, enemy, spawn } = duel('limpet_choir', { gap: 1.6 });
  const others = [2, -2].map((x) => spawn('limpet_choir', { x, z: 0 }));
  for (const other of others) {
    only(other);
    other.attackCooldown = 99;
  }
  windUp(sim, enemy, 'hold_the_note');
  const waits = others.map(({ queued }) => queued.wait);
  assert.deepEqual(others.map(({ queued }) => queued.move), ['hold_the_note', 'hold_the_note']);
  assert.ok(Math.abs(waits[1] - waits[0]) >= 0.4);
});

test('the Rose Window leaves its light where it breaks, with time to get out of it', () => {
  for (const stays of [true, false]) {
    const { sim, body, enemy, landed } = duel('rose_window', { gap: 1.5 });
    only(enemy);
    blow(sim, enemy, body, 1e6);
    const pool = sim.fields.zones.find(({ skillId }) => skillId === 'pool_of_light');
    assert.ok(pool.delay >= 0.8 && pool.duration > 3);
    stepFor(sim, 0.6);
    Object.assign(body, { maxHp: 50000, hp: 50000 }); // The kill is a level, and a level is Health of its own.
    assert.deepEqual(landed, []);
    if (!stays) body.setPosition(pool.x, pool.z + 5, 0);
    stepFor(sim, 3);
    assert.equal(landed.length > 1, stays);
  }
});

test('a Pew that is let past to a wall is stunned by it', () => {
  const { sim, body, enemy } = duel('barnacled_pew', { gap: 5 });
  const { maxZ } = sim.collision.bounds;
  Object.assign(enemy, { x: 0, z: maxZ - 6 });
  body.setPosition(0, maxZ - 1.5, Math.PI);
  windUp(sim, enemy, 'move_along');
  settle(sim, enemy);
  body.setPosition(5, maxZ - 5, 0);
  for (let i = 0; i < 180 && !hasStatus(enemy, 'stunned'); i += 1) stepFor(sim, STEP);
  assert.ok(hasStatus(enemy, 'stunned'));
});

test('the Oracle calls where a runner will be, and is wrong about one who stops', () => {
  const called = (stops) => {
    const { sim, body, enemy } = duel('diving_oracle', { gap: 6 });
    const { intent } = local(sim);
    body.setPosition(-5, 6, 0);
    intent.moveX = 1;
    windUp(sim, enemy, 'where_you_will_be');
    for (let i = 0; i < 90 && sim.fields.zones.length === 0; i += 1) stepFor(sim, STEP);
    only(enemy);
    const [first] = [...sim.fields.zones].sort((one, other) => one.delay - other.delay);
    if (stops) intent.moveX = 0;
    stepFor(sim, first.delay);
    return Math.hypot(body.x - first.x, body.z - first.z) - first.radius;
  };
  assert.ok(called(false) < 0, 'whoever runs on runs into it');
  assert.ok(called(true) > 0.5, 'whoever stops is short of it');
});

test('it rings twice in one place, and the second time only whoever has come back to it', () => {
  for (const [back, hits] of [[true, 2], [false, 1]]) {
    const { sim, body, enemy, landed } = duel('diving_oracle', { gap: 5 });
    windUp(sim, enemy, 'it_will_ring_twice');
    for (let i = 0; i < 240 && landed.length === 0; i += 1) stepFor(sim, STEP);
    only(enemy);
    enemy.attackCooldown = 99;
    if (!back) body.setPosition(body.x + 6, body.z, 0);
    stepFor(sim, 2.5);
    assert.equal(landed.length, hits);
  }
});

test('As Foretold is drawn whole, and then done in the order it was drawn', () => {
  const { sim, body, enemy } = duel('diving_oracle', { gap: 6 });
  windUp(sim, enemy, 'as_foretold');
  for (let i = 0; i < 180 && sim.fields.zones.length === 0; i += 1) stepFor(sim, STEP);
  const drawn = [...sim.fields.zones];
  assert.equal(drawn.length, 9);
  assert.ok(drawn.every(({ lit, time }) => lit <= time), 'all of it is to be seen at once');
  assert.ok(drawn[0].delay >= 1.5, 'and for long enough to be read');
  const gaps = drawn.slice(1).map(({ delay }, i) => delay - drawn[i].delay);
  assert.ok(gaps.every((gap) => gap >= 0.35), `${gaps}`);
  only(enemy);
  enemy.attackCooldown = 99;
  // Whoever has read it stands where the first one was once that is over, and none of the rest reaches them.
  body.setPosition(drawn[0].x + 20, drawn[0].z, 0);
  stepFor(sim, drawn[0].delay + 0.1);
  const free = drawn.slice(1).every(({ x, z, radius }) => Math.hypot(x - drawn[0].x, z - drawn[0].z) > radius * 0.6);
  assert.ok(free, 'the first place is left alone after');
});

test('the chain and the shore go round one way and then back, and stand off from whoever is far enough', () => {
  for (const [kind, moveId, far] of [['diving_oracle', 'length_of_chain', 10], ['the_high_tide', 'the_whole_shore', 12]]) {
    assert.ok(strike(kind, moveId, { gap: 5, seconds: 5 }).length > 0, moveId);
    assert.deepEqual(strike(kind, moveId, { gap: 5, aside: { z: far }, seconds: 3 }), [], moveId);
  }
});

test('what the Oracle calls beforehand leaves every other square alone', () => {
  const { sim, enemy } = duel('diving_oracle', { gap: 6 });
  windUp(sim, enemy, 'called_beforehand');
  for (let i = 0; i < 180 && sim.fields.zones.length === 0; i += 1) stepFor(sim, STEP);
  const { zones } = sim.fields;
  const [first, second] = [...new Set(zones.map(({ delay }) => delay))].sort((a, b) => a - b);
  const [now, then] = [first, second].map((due) => zones.filter(({ delay }) => delay === due));
  assert.ok(now.length > 4 && then.length > 4);
  for (const one of then) assert.ok(now.every(({ x, z, radius }) => Math.hypot(x - one.x, z - one.z) > radius), 'the second lands beside the first');
});

/** One of the High Tide's that moves by itself, once it is out. */
function sent(moveId, path, { gap = 5, phase = 1 } = {}) {
  const fight = duel('the_high_tide', { gap });
  fight.enemy.phase = phase;
  windUp(fight.sim, fight.enemy, moveId);
  finish(fight.sim, fight.enemy, 1.4);
  only(fight.enemy);
  return { ...fight, hazard: fight.sim.fields.hazards.find((each) => each.path === path) };
}

test('the next wave takes whoever stands before it, and lets whoever finds the way through it go by', () => {
  const caught = sent('the_next_wave', 'shelves');
  const before = caught.landed.length;
  stepFor(caught.sim, caught.hazard.life);
  assert.ok(caught.landed.length > before);

  const { sim, body, hazard, landed } = sent('the_next_wave', 'shelves');
  const start = landed.length;
  const way = gapAhead(hazard, body);
  for (let t = 0; t < hazard.life; t += STEP) {
    body.setPosition(way.x, way.z, 0);
    stepFor(sim, STEP);
  }
  assert.equal(landed.length, start);
  const walls = ({ bodies }) => new Set(bodies.map(({ wall }) => wall)).size;
  assert.deepEqual([walls(hazard), walls(sent('the_next_wave', 'shelves', { phase: 2 }).hazard)], [1, 2]);
});

test('what goes out with her pulls whoever stands still, slower than anybody walks', () => {
  const { sim, body, landed, hazard } = sent('going_out_with_her', 'well', { gap: 6 });
  assert.ok(hazard.pull < 3.8);
  const from = body.z;
  stepFor(sim, 1.5);
  const pulled = from - body.z;
  assert.ok(pulled > 1 && pulled < 4, `${pulled} m`);
  stepFor(sim, 4);
  assert.ok(landed.length > 0);
});

test('at half Health the Oracle foretells, and the High Tide is a spring tide', () => {
  for (const [kind, first, signature] of [['diving_oracle', 'where_you_will_be', 'as_foretold'], ['the_high_tide', 'pillars_of_water', 'spring_tide']]) {
    const { sim, body, enemy: other, spawn } = duel('rose_window', { gap: 6, hp: 1e6 });
    blow(sim, other, body, 1e6);
    const enemy = spawn(kind, { x: 0, z: 0 });
    assert.equal(nextMove(sim, enemy, 5), first);
    blow(sim, enemy, body, enemy.maxHp * 0.55, 'toxic');
    assert.equal(nextMove(sim, enemy, 14, signature), signature);
    assert.equal(enemy.phase, 2);
  }
});

test('the spring tide goes back out again, and the one dry place is beside her', () => {
  for (const [gap, isHurt] of [[2, false], [8, true]]) {
    const { sim, body, enemy, landed } = duel('the_high_tide', { gap: 8 });
    windUp(sim, enemy, 'spring_tide');
    assert.equal(nextMove(sim, enemy, 4, 'back_out_again'), 'back_out_again');
    stepFor(sim, 1);
    for (let i = 0; i < 300 && sim.fields.waves.length > 0; i += 1) stepFor(sim, STEP);
    landed.length = 0;
    body.setPosition(enemy.x, enemy.z + gap, Math.PI);
    finish(sim, enemy, 2.5);
    assert.equal(landed.length > 0, isHurt, `${gap} metres off`);
  }
});

test('who is left behind when she goes out is of this floor, small, and three at most', () => {
  const { ebbs: { low, high, most, share, leaves } } = LIVE_MONSTERS.the_high_tide;
  assert.deepEqual([low, high], [12, 22]);
  assert.equal(leaves.length, most, 'each time out has its own');
  assert.ok(share * (most + 1) >= 1, 'what is left when she stays is no more than one visit is worth');
  for (const kinds of leaves) {
    assert.ok(kinds.length >= 1 && kinds.length <= 3);
    for (const kind of kinds) {
      const { floor, boss, hp } = LIVE_MONSTERS[kind];
      assert.ok(floor === 10 && !boss && hp <= 3000, kind);
    }
  }
});
