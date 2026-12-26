// Floor 12, Holding Over: each move warns, hits who stands in it and nobody else; and each monster's own
// trait. What the Receiver takes possession of is possession.test, and the two bosses' fights holdingBosses.test.

import test from 'node:test';
import assert from 'node:assert/strict';
import { changeSheet } from '../../src/game/contestants.js';
import { LIVE_MONSTERS, monstersOfFloor } from '../../src/game/content/live/monsters.js';
import { countOf } from '../../src/game/pack.js';
import { turnOver } from '../../src/game/removers.js';
import { hashSim } from '../../src/game/stateHash.js';
import { telegraphOf } from '../../src/game/telegraph.js';
import { saveOf } from '../../src/game/worldSave.js';
import { joinAt, local, press, stepFor } from './helpers.mjs';
import { STEP, duel, finish, only, settle, strike, windUp } from './monsterHelpers.mjs';

/** Each move: how far off whoever stands still for it is, and where whoever steps out of it goes. */
const MOVES = {
  deputized_goose: { tagged_for_removal: [6, { x: 4 }], in_its_capacity: [3, { x: 4 }], reads_you_the_honk: [3, { z: -4 }] },
  misfiled_turnip: { pulled_up: [1.3, { z: 5 }], full_scream: [3, { z: 7 }], root_and_all: [3, { x: 3 }] },
  careful_porter: { let_me_take_that: [1.8, { z: -4 }], mind_your_backs: [5, { x: 5 }] },
  next_in_line: { number_called: [1.8, { z: -4 }], excuse_me: [4, { x: 4 }] },
  the_autocue: { read_between: [6, { x: 1.15 }], and_over_the_page: [6, { x: 2.3 }], hit_your_mark: [6, { x: 4 }] },
  sincere_regret: { sorry_about_this: [6, { z: 11.5 }], with_deepest: [2.2, { z: -4 }] },
  loose_ribbon: { cordoned_off: [6, { x: 4 }], done_up_in_a_bow: [1.6, { z: 6 }] },
  second_in_possession: {
    first_refusal: [2.4, { z: -5 }], second_refusal: [2.4, { z: 7 }], joint_and_several: [6, { x: 1.35 }], and_several: [6, { x: 2.7 }], taken_as_read: [6, { x: 9 }],
    right_of_way: [5, { x: 5 }],
  },
  the_receiver: {
    possession_is_taken: [6, { z: -6 }], after_you: [2.6, { z: -5 }], firm_handshake: [6, { x: 4 }], sign_here_and_there: [6, { x: 1.6 }], and_here: [6, { x: 5 }],
    many_hands: [6, { x: 11 }], an_arms_length: [5, { z: 1.4 }], no_rush: [5, { z: 13.5 }],
  },
};
/** What sweeps, falls on a grid or only lifts is tested by itself. */
const APART = ['nothing_left_lying', 'both_at_once', 'every_hand_there_is'];
/** One that keeps the facing of the move before it does not turn: how far aside it lands. */
const STILL = { and_over_the_page: 1.15, and_several: 1.3, and_here: 1.5 };
const HERE = monstersOfFloor(12);
const blow = (sim, enemy, body, amount, type = 'toxic') => sim.combat.hurt(enemy, { amount, type, x: body.x, z: body.z, source: body, bypassGuard: true });

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${moveId} lands on whoever stands still, and misses whoever steps out`, () => {
      const seconds = moveId === 'no_rush' ? 1.6 : 3;
      if (STILL[moveId]) assert.ok(strike(kind, moveId, { gap, aside: { x: STILL[moveId] }, seconds }).length > 0);
      else assert.ok(strike(kind, moveId, { gap, seconds }).length > 0);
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
});

test('nine kinds, two of them bosses; no name is over 26 characters, and the last boss is not weak to a word', () => {
  assert.deepEqual(HERE.filter(({ boss }) => boss).map(({ id }) => id), ['second_in_possession', 'the_receiver']);
  assert.equal(HERE.length, 9);
  for (const { name, moves } of HERE) for (const each of [name, ...moves.map((move) => move.name)]) assert.ok(each.length <= 26, each);
  assert.ok(!LIVE_MONSTERS.the_receiver.weak.includes('emotional'));
});

// ---- The Goose ---------------------------------------------------------------

/** A goose, a Porter beside it, Ana near both and Ben far off. */
function tagged() {
  const { sim, body, enemy: goose, spawn } = duel('deputized_goose', { gap: 3 });
  const porter = spawn('careful_porter', { x: 5, z: 0 });
  const ben = joinAt(sim, 'c2', -8, 8).body;
  only(porter);
  Object.assign(ben, { maxHp: 50000, hp: 50000 });
  goose.aggro = true;
  porter.aggro = true;
  return { sim, ana: body, ben, goose, porter };
}
const tag = (sim, goose, body) => {
  only(goose);
  sim.combat.hurt(body, { amount: 5, type: 'sharp', source: goose, x: goose.x, z: goose.z });
};

test('whoever a Goose hits is tagged, and everybody in the room comes for the tag, quicker than before', () => {
  const { sim, ana, ben, goose, porter } = tagged();
  const heard = [];
  sim.game.events.on('tagged', ({ id }) => heard.push(id));
  tag(sim, goose, ben);
  assert.deepEqual([goose.tagged.id, heard], ['c2', ['c2']]);
  const before = Math.hypot(porter.x - ben.x, porter.z - ben.z);
  stepFor(sim, 1.5);
  assert.ok(Math.hypot(porter.x - ben.x, porter.z - ben.z) < before - 2, 'it goes by Ana for Ben');
  assert.ok(porter.hastened > 0);
  assert.ok(ana.alive);
});

test('a roll takes a tag off, whoever has not rolled keeps theirs, and it goes by itself or with the Goose', () => {
  const { sim, goose } = tagged();
  const me = local(sim);
  const lost = [];
  sim.game.events.on('tagLost', ({ id }) => lost.push(id));
  tag(sim, goose, me.body);
  stepFor(sim, 0.6);
  sim.game.events.emit('dodge', { id: 'c2' });
  assert.equal(goose.tagged.id, me.id);
  press(sim, 'dodgePressed');
  stepFor(sim, STEP * 2);
  assert.deepEqual([goose.tagged, lost], [null, [me.id]]);

  const other = tagged();
  tag(other.sim, other.goose, other.ben);
  stepFor(other.sim, LIVE_MONSTERS.deputized_goose.tags + 0.1);
  assert.equal(other.goose.tagged, null);
  other.ben.setPosition(-8, 8, 0);
  other.ana.setPosition(0, 3, 0);
  Object.assign(other.porter, { x: 5, z: 0 });
  tag(other.sim, other.goose, other.ben);
  blow(other.sim, other.goose, other.ana, 1e6);
  const before = Math.hypot(other.porter.x - other.ana.x, other.porter.z - other.ana.z);
  stepFor(other.sim, 1);
  assert.ok(Math.hypot(other.porter.x - other.ana.x, other.porter.z - other.ana.z) < before, 'the tag is off with it');
});

test('a Taunt is louder than a tag', () => {
  const { sim, ana, ben, goose, porter } = tagged();
  tag(sim, goose, ben);
  sim.combat.applyStatus(porter, 'taunted', 4, { source: ana });
  stepFor(sim, 1);
  assert.ok(Math.hypot(porter.x - ana.x, porter.z - ana.z) < Math.hypot(porter.x - ben.x, porter.z - ben.z));
});

// ---- The Turnip --------------------------------------------------------------

test('a Turnip lies in the ground until somebody is near, and enough of a blow stops its scream', () => {
  const { sim, body, enemy } = duel('misfiled_turnip', { gap: 9, folded: true });
  enemy.foldedFor = -99; // alone, it does not wait long
  stepFor(sim, 1);
  assert.ok(enemy.folded);
  body.setPosition(0, 2, Math.PI);
  stepFor(sim, 0.1);
  assert.ok(!enemy.folded);

  const { sim: loud, body: me, enemy: turnip, landed } = duel('misfiled_turnip', { gap: 3 });
  windUp(loud, turnip, 'full_scream');
  stepFor(loud, 0.8);
  blow(loud, turnip, me, turnip.maxHp * 0.2);
  finish(loud, turnip);
  assert.deepEqual(landed, []);
});

// ---- The Porter --------------------------------------------------------------

/** Ana with two of a gadget on her belt, and a Porter that has hit her for one of them. */
function robbed() {
  const { sim, body, enemy } = duel('careful_porter', { gap: 1.8 });
  const me = local(sim);
  changeSheet(body.ctx, me, { ...me.sheet, items: { ...me.sheet.items, shirt_cannon: 2 }, belt: { ...me.sheet.belt, gadget: 'shirt_cannon' } });
  Object.assign(body, { maxHp: 50000, hp: 50000 }); // A change of sheet has worked it out again.
  windUp(sim, enemy, 'let_me_take_that');
  finish(sim, enemy, 1.5);
  return { sim, body, enemy, me };
}

test('a Porter takes one gadget off the belt of whoever it hits, keeps off with it, and drops it when it is beaten', () => {
  const { sim, body, enemy, me } = robbed();
  assert.deepEqual([countOf(me.sheet.items, 'shirt_cannon'), enemy.load], [1, { itemId: 'shirt_cannon', ownerId: me.id }]);
  only(enemy);
  stepFor(sim, 1.5);
  assert.ok(Math.hypot(enemy.x - body.x, enemy.z - body.z) > 4);
  const was = sim.pickups.items.length;
  blow(sim, enemy, body, 1e6);
  assert.deepEqual(sim.pickups.items.slice(was).map(({ itemId }) => itemId), ['shirt_cannon']);
});

test('it takes no second one while it carries one, and gives it back if its room is set up again', () => {
  const { sim, enemy, me } = robbed();
  enemy.attackCooldown = 0;
  sim.combat.hurt(me.body, { amount: 5, type: 'blunt', source: enemy, x: enemy.x, z: enemy.z });
  assert.equal(countOf(me.sheet.items, 'shirt_cannon'), 1);
  sim.floor.enemies.remove(enemy.id);
  assert.equal(countOf(me.sheet.items, 'shirt_cannon'), 2);
});

test('what it carries is in the save of whoever it took it from', () => {
  const { sim } = robbed();
  const [saved] = saveOf(sim).members;
  assert.equal(countOf(saved.sheet.items, 'shirt_cannon'), 2);
});

const PATCH = {
  id: 'test_patch', name: 'Test Patch', hits: 'foes', heavy: false, hitPause: 0, shake: 0,
  shape: { kind: 'circle', range: 0, radius: 2, delay: 0, duration: 6, tick: 1 }, effects: [{ kind: 'damage', type: 'fire', power: 0.1, stat: 'smarts' }],
};

test('it picks up a field somebody has laid, whose time stands still, and puts it down where it is beaten', () => {
  const { sim, body, enemy } = duel('careful_porter', { gap: 6 });
  sim.fields.spawnZone({ source: body, record: PATCH, x: 1, z: 1 });
  windUp(sim, enemy, 'nothing_left_lying');
  finish(sim, enemy, 1.4);
  assert.equal(sim.fields.zones.length, 0);
  const { time } = enemy.load.zone;
  stepFor(sim, 1);
  assert.equal(enemy.load.zone.time, time);
  blow(sim, enemy, body, 1e6);
  assert.deepEqual(sim.fields.zones.map(({ skillId, x, z }) => [skillId, x, z]), [['test_patch', enemy.x, enemy.z]]);
});

test('it leaves the floor alone when there is nothing on it, or only what a monster has laid', () => {
  const { sim, enemy } = duel('careful_porter', { gap: 6 });
  sim.fields.spawnZone({ source: enemy, record: PATCH, x: 1, z: 1 });
  only(enemy, 'nothing_left_lying');
  stepFor(sim, 2);
  assert.notEqual(enemy.move, 'nothing_left_lying');
  assert.equal(enemy.load, null);
});

// ---- Next in Line ------------------------------------------------------------

function queue(more = {}) {
  const { sim, body, enemy, spawn, landed } = duel('next_in_line', { gap: 3, ...more });
  const line = [enemy, spawn('next_in_line', { x: 1, z: -2 }), spawn('next_in_line', { x: -1, z: -3 })];
  for (const each of line) each.aggro = true;
  return { sim, body, line, landed };
}

test('only the first in line comes, and the next one steps up when that is beaten', () => {
  const { sim, body, line } = queue();
  const moved = new Set();
  for (let i = 0; i < 240; i += 1) {
    stepFor(sim, STEP);
    for (const each of line) if (each.state === 'windup') moved.add(each);
  }
  assert.deepEqual([...moved], [line[0]]);
  assert.deepEqual(line.map(({ waiting }) => waiting), [false, true, true]);
  blow(sim, line[0], body, 1e6);
  stepFor(sim, 0.2);
  assert.deepEqual(line.slice(1).map(({ waiting }) => waiting), [false, true]);
  assert.ok(line[1].attackCooldown > 0.4, 'not on the same breath');
});

test('whoever waits takes more, and with two contestants two come at once', () => {
  const { sim, body, line } = queue();
  stepFor(sim, 0.1);
  const taken = (enemy) => {
    const before = enemy.hp;
    blow(sim, enemy, body, 100);
    return before - enemy.hp;
  };
  const [front, waiting] = [taken(line[0]), taken(line[1])];
  assert.ok(Math.abs(waiting / front - LIVE_MONSTERS.next_in_line.queues.softer) < 0.02, `${front} and ${waiting}`);
  joinAt(sim, 'c2', 4, 4);
  stepFor(sim, 0.1);
  assert.deepEqual(line.map((each) => each.waiting), [false, false, true]);
});

// ---- The Autocue -------------------------------------------------------------

test('its first page is three lines and the next is four, over what was between them', () => {
  const { sim, enemy } = duel('the_autocue', { gap: 6 });
  windUp(sim, enemy, 'read_between');
  settle(sim, enemy);
  const { facing } = enemy;
  assert.equal(telegraphOf(enemy).length, 3);
  while (enemy.move !== 'and_over_the_page') stepFor(sim, STEP);
  settle(sim, enemy);
  assert.equal(telegraphOf(enemy).length, 4);
  assert.equal(enemy.facing, facing, 'nobody has turned it');
});

test('turned over, it reads to the other monsters and not to contestants, and turns back in time', () => {
  const { sim, body, enemy, spawn, landed } = duel('the_autocue', { gap: 4 });
  const porter = spawn('careful_porter', { x: 0, z: 7 });
  porter.aggro = true;
  enemy.aggro = true;
  only(porter);
  assert.equal(turnOver(body.ctx, porter, 5), false, 'a Porter is nobody\'s machine');
  assert.equal(turnOver(body.ctx, enemy, 5), true);
  blow(sim, enemy, body, 0);
  stepFor(sim, 4.9);
  assert.ok(porter.hp < porter.maxHp - 300, `it has lost ${porter.maxHp - porter.hp}`);
  assert.deepEqual(landed, []);
  stepFor(sim, 0.3);
  assert.deepEqual([enemy.side, enemy.turned], ['monster', 0]);
});

test('with nobody left to read to it is the show\'s again, and it can be beaten', () => {
  const { sim, body, enemy } = duel('the_autocue', { gap: 4 });
  enemy.aggro = true;
  turnOver(body.ctx, enemy, 60);
  stepFor(sim, 0.1);
  assert.equal(enemy.side, 'monster');
  blow(sim, enemy, body, 1e6);
  assert.ok(!enemy.alive);
});

// ---- The Sincere Regret, and the Loose Ribbon ----------------------------------

test('a Regret is announced for over two seconds, and takes more while it bows', () => {
  const { sim, body, enemy } = duel('sincere_regret', { gap: 5 });
  const taken = () => {
    const before = enemy.hp;
    blow(sim, enemy, body, 100);
    return before - enemy.hp;
  };
  const upright = taken();
  windUp(sim, enemy, 'sorry_about_this');
  let warned = 0;
  while (enemy.state === 'windup') {
    stepFor(sim, STEP);
    warned += STEP;
  }
  assert.ok(warned > 2);
  while (enemy.state !== 'recover') stepFor(sim, STEP);
  assert.ok(Math.abs(taken() / upright - LIVE_MONSTERS.sincere_regret.bows.softer) < 0.02);
});

test('a Ribbon stays where it was laid, and is no place to stand', () => {
  const { sim, body, enemy, landed } = duel('loose_ribbon', { gap: 6 });
  windUp(sim, enemy, 'cordoned_off');
  settle(sim, enemy);
  body.setPosition(4, 6, 0);
  finish(sim, enemy, 0.8);
  assert.deepEqual(landed, []);
  assert.ok(sim.fields.zones.length > 5);
  body.setPosition(0, 6, 0);
  stepFor(sim, 1.2);
  assert.ok(landed.length > 0);
});

// ---- The Second-in-Possession ------------------------------------------------

test('what the first of them does the second does after it', () => {
  const { sim, enemy } = duel('second_in_possession', { gap: 2.4 });
  for (const [first, second] of [['first_refusal', 'second_refusal'], ['joint_and_several', 'and_several']]) {
    windUp(sim, enemy, first);
    for (let i = 0; i < 120 && enemy.move === first; i += 1) stepFor(sim, STEP);
    assert.equal(enemy.move, second);
    finish(sim, enemy, 3);
  }
});

for (const [kind, moveId] of [['second_in_possession', 'both_at_once'], ['the_receiver', 'every_hand_there_is']]) {
  test(`${moveId} is made at half Health, and hits somebody who stands about in it`, () => {
    const { sim, enemy, landed } = duel(kind, { gap: 4 });
    only(enemy);
    enemy.aggro = true;
    enemy.hp = enemy.maxHp * 0.49;
    stepFor(sim, 0.2);
    assert.equal(enemy.move, moveId);
    finish(sim, enemy, 8);
    assert.ok(landed.length > 0);
  });
}

test('the same seed gives the same fight', () => {
  const run = () => {
    const { sim } = queue({ seed: 'twice' });
    stepFor(sim, 8);
    return hashSim(sim);
  };
  assert.equal(run(), run());
});
