// Floor 8, Backstage: each move warns, hits who stands in it and nobody else, and each monster's own trait.

import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { PROPS, STOCK } from '../../src/game/propKit.js';
import { createSim } from '../../src/game/sim.js';
import { hasStatus } from '../../src/game/statuses.js';
import { joinAt, local, stepFor } from './helpers.mjs';
import { duel, finish, only, settle, strike, windUp } from './monsterHelpers.mjs';

const MOVES = {
  counterweight: { what_goes_up: [5, { x: 6 }], swing_out: [1.6, { z: 5 }] },
  limelight: { full_beam: [6, { x: 4 }] },
  stand_in: { your_line: [4, { x: 4 }], missed_cue: [1.4, { z: 5 }] },
  trapdoor: { mind_the_gap: [1.4, { z: 5 }], off_its_hinge: [3, { x: 3.5 }] },
  pantomime_half: { after_you: [4, { x: 3.5 }], hind_legs: [1.2, { z: 5 }] },
  breakaway: { chair_shot: [1.4, { z: 5 }], sugar_glass: [1.2, { z: 5 }] },
  safety_curtain: { comes_down: [2, { x: 4 }], iron_draft: [3.5, { z: 10 }] },
  dress_rehearsal: { run_it_again: [6, { x: 9 }], from_the_top: [5, { x: 4 }], quick_change: [2.4, { z: 7 }], block_it_out: [4, { z: 12 }] },
  prop_master: { taking_inventory: [6, { x: 9 }], measure_once: [2.6, { z: 7 }], measure_twice: [2.2, { z: 7 }] },
};
const PROP_MOVES = {
  prop_red_pen: [3, { z: 8 }],
  prop_golf_cart: [5, { x: 4 }],
  prop_whistle: [4, { z: 11.5 }],
  prop_drawers: [5, { x: 11 }],
  prop_bookcase: [4, { x: 4 }],
  prop_gloves: [4, { z: 11 }],
  prop_lamp_post: [4, { z: 11 }],
  prop_dragon: [6, { x: 5 }],
  prop_spare_arms: [5, { z: 11.5, x: 3 }],
  prop_claw: [6, { x: 4 }],
  prop_same_song: [6, { x: 9 }],
  prop_searchlights: [5, { x: 11, z: 11 }],
};
/** What moves by itself, falls on a grid, follows at once or sends somebody in is tested by itself, here or with the moves it is made of. */
const APART = [
  'found_you', 'quicker_change', 'with_feeling', 'breakages_paid', 'strike_the_set',
  'prop_conga_line', 'prop_fair_carts', 'prop_follow_light', 'prop_gravity',
];

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${moveId} lands on whoever stands still, and misses whoever steps out`, () => {
      assert.ok(strike(kind, moveId, { gap, seconds: 4 }).length > 0);
      assert.deepEqual(strike(kind, moveId, { gap, aside, seconds: 1.6 }), []);
    });
  }
}

/** A prop is only used if it is out. */
function strikeWithProp(moveId, { gap, aside = null, seconds }) {
  const { sim, body, enemy, landed } = duel('prop_master', { gap });
  enemy.kit = [LIVE_MONSTERS.prop_master.moves.find(({ id }) => id === moveId).prop];
  windUp(sim, enemy, moveId);
  settle(sim, enemy);
  if (aside) body.setPosition(aside.x ?? body.x, aside.z ?? body.z, 0);
  finish(sim, enemy, seconds);
  return landed;
}

for (const [moveId, [gap, aside]] of Object.entries(PROP_MOVES)) {
  test(`the Prop Master: ${moveId} lands on whoever stands still, and misses whoever steps out`, () => {
    assert.ok(strikeWithProp(moveId, { gap, seconds: 4 }).length > 0);
    assert.deepEqual(strikeWithProp(moveId, { gap, aside, seconds: 1.4 }), []);
  });
}

test('every move of the floor is tested here or told apart', () => {
  const all = Object.values(LIVE_MONSTERS).filter(({ floor }) => floor === 8).flatMap(({ moves }) => moves.map(({ id }) => id));
  const tested = [...Object.values(MOVES), PROP_MOVES].flatMap((moves) => Object.keys(moves));
  assert.deepEqual([...all].sort(), [...tested, ...APART].sort());
});

const blow = (sim, enemy, body, amount, type = 'blunt') => sim.combat.hurt(enemy, { amount, type, x: 0, z: 1, source: body, bypassGuard: true });

/** Which of his props he uses in this long, with everything else he does kept from him. */
function propsUsed(record, seconds) {
  const { sim, enemy } = duel('prop_master', { gap: 5, hp: 1e7 });
  sim.game.record = record;
  const used = new Set();
  for (const { id, prop } of LIVE_MONSTERS.prop_master.moves) enemy.cooldowns[id] = prop ? 0 : 999;
  for (let i = 0; i < 60 * seconds; i += 1) {
    sim.game.step();
    const move = LIVE_MONSTERS.prop_master.moves.find(({ id }) => id === enemy.move);
    if (move?.prop) used.add(move.prop);
  }
  return { used: [...used], enemy };
}

test('he fights with what the run has met, and with the stock when it has met nothing', () => {
  const none = propsUsed([], 60);
  assert.deepEqual(none.enemy.kit, [...STOCK]);
  assert.ok(none.used.length > 0 && none.used.every((kind) => STOCK.includes(kind)), none.used.join());
  const record = ['f2:beat:mall_cop', 'f4:beat:head_librarian', 'f5:beat:customs_officer'];
  const some = propsUsed(record, 60);
  assert.deepEqual(some.enemy.kit.toSorted(), ['customs_officer', 'head_librarian', 'mall_cop']);
  assert.ok(some.used.length >= 2 && some.used.every((kind) => some.enemy.kit.includes(kind)), some.used.join());
});

test('each of the props that move by themselves reaches whoever does nothing about it', () => {
  for (const moveId of APART.filter((id) => Object.values(PROPS).includes(id))) {
    assert.ok(strikeWithProp(moveId, { gap: moveId === 'prop_fair_carts' ? 5 : 4, seconds: 14 }).length > 0, moveId);
  }
});

test('the Counterweight goes over when it is cut down while it cannot go up again', () => {
  const { sim, body, enemy } = duel('counterweight', { gap: 5 });
  windUp(sim, enemy, 'what_goes_up');
  for (let i = 0; i < 180 && enemy.state !== 'recover'; i += 1) sim.game.step();
  assert.equal(enemy.state, 'recover');
  sim.combat.hurt(enemy, { amount: 1, type: 'sharp', x: 0, z: 1, source: body });
  stepFor(sim, 0.1);
  assert.ok(hasStatus(enemy, 'stunned'), 'it stands there');
});

test('the Trapdoor lies shut until somebody is near', () => {
  const { sim, body, enemy, spawn } = duel('trapdoor', { gap: 7, folded: true });
  spawn('limelight', { x: 8, z: -8 });
  stepFor(sim, 3);
  assert.equal(enemy.folded, true);
  body.setPosition(enemy.x, enemy.z + 1.6, Math.PI);
  stepFor(sim, 0.2);
  assert.equal(enemy.folded, false);
});

test('when one Pantomime Half goes, so does the other, a moment later', () => {
  const { sim, enemy, spawn } = duel('pantomime_half', { gap: 5 });
  const other = spawn('pantomime_half', { x: 2.5, z: 0 });
  only(other, 'after_you');
  other.attackCooldown = 20;
  windUp(sim, enemy, 'after_you');
  stepFor(sim, 0.7);
  assert.ok(['windup', 'swing'].includes(other.state), other.state);
});

test('the Breakaway comes apart a little after it is beaten, over whoever stands by it', () => {
  const { sim, body, enemy, landed } = duel('breakaway', { gap: 1.2 });
  only(enemy);
  blow(sim, enemy, body, 1e6);
  assert.deepEqual([enemy.alive, landed.length], [false, 0]);
  stepFor(sim, 1.4);
  assert.equal(landed.length, 1);
});

test('the Safety Curtain is iron from the front, and not from behind', () => {
  const lost = (z) => {
    const { sim, body, enemy } = duel('safety_curtain', { gap: 6 });
    only(enemy);
    enemy.facing = 0;
    const before = enemy.hp;
    sim.combat.hurt(enemy, { amount: 100, type: 'blunt', x: 0, z, source: { ...body, x: 0, z } });
    return before - enemy.hp;
  };
  assert.ok(lost(-2) > lost(2) * 1.5, `${lost(-2)} from behind, ${lost(2)} from the front`);
});

test('the Dress Rehearsal lands twice in the same place', () => {
  const { sim, enemy, landed } = duel('dress_rehearsal', { gap: 6 });
  windUp(sim, enemy, 'run_it_again');
  only(enemy);
  finish(sim, enemy, 5);
  assert.ok(landed.length >= 2);
});

for (const [kind, opens, signature] of [['dress_rehearsal', 'run_it_again', 'with_feeling'], ['prop_master', 'taking_inventory', 'strike_the_set']]) {
  test(`${kind} opens with ${opens}, and at half Health there is ${signature}`, () => {
    const { sim, body, enemy: first, spawn } = duel('breakaway', { gap: 6, hp: 1e7 });
    first.spent = true;
    blow(sim, first, body, 1e6);
    const enemy = spawn(kind, { x: 0, z: 0 });
    const until = (seconds, moveId = null) => {
      for (let i = 0; i < 60 * seconds; i += 1) {
        sim.game.step();
        if (enemy.state === 'windup' && (!moveId || enemy.move === moveId)) return enemy.move;
      }
      return null;
    };
    assert.equal(until(5), opens);
    enemy.hp = enemy.maxHp * 0.45;
    assert.equal(until(12, signature), signature);
    assert.equal(enemy.phase, 2);
  });
}

// ---- On the floor ----------------------------------------------------------------

test('to strike the set is to start the last room\'s revolve', () => {
  const sim = createSim({ seed: 'strike', floor: 8 });
  const { exitRoomId } = sim.floor.dungeon;
  const boss = [...sim.floor.enemies.enemies.values()].find(({ kind }) => kind === 'prop_master');
  const revolve = sim.game.revolves.find(({ roomId }) => roomId === exitRoomId);
  assert.equal(boss.roomId, exitRoomId);
  revolve.clock = 999;
  sim.revolves.cue(boss.roomId);
  assert.equal(revolve.phase, 'warned');
});

test('the floor is one that can be walked into, by two', () => {
  const sim = createSim({ seed: 'backstage', floor: 8 });
  assert.equal(sim.floor.dungeon.rooms.length, 10);
  const { x, z } = local(sim).body;
  const two = joinAt(sim, 'two', x + 1, z);
  stepFor(sim, 1);
  assert.deepEqual([local(sim).body.dead, two.body.dead], [false, false]);
});
