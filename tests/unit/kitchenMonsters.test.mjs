// Floor 14, The Giant's Kitchen: each move warns, hits who stands in it and nobody else; and each monster's own
// trait. How Second Helping is cleared up and beaten is helpings.test.

import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MONSTERS, monstersOfFloor } from '../../src/game/content/live/monsters.js';
import { hashSim } from '../../src/game/stateHash.js';
import { isCovered } from '../../src/game/cook.js';
import { covers, sweepsOf, telegraphOf } from '../../src/game/telegraph.js';
import { newWorld } from '../../src/game/worldSave.js';
import { MEMBERS, enterRoom, local, monstersIn, stepFor, worldSim } from './helpers.mjs';
import { coverWith } from './kitchenHelpers.mjs';
import { STEP, duel, finish, only, settle, strike, windUp } from './monsterHelpers.mjs';

/** Each move: how far off whoever stands still for it is, and where whoever steps out of it goes. */
const MOVES = {
  knighted_silverfish: { tilts_at_you: [6, { x: 4 }], a_point_of_honour: [2, { x: 4 }] },
  larder_moth: { dusting_of_flour: [5, { x: 7 }], drops_a_little_more: [5, { x: 6 }], beats_about_the_bulb: [1.4, { z: 6 }] },
  loose_peppercorn: { rolls_in_uninvited: [3, { x: 4 }], freshly_ground: [1.2, { z: 6 }] },
  unset_jelly: { wobbles_over: [5, { x: 5 }], spreads_itself: [1.8, { z: 7 }] },
  unattached_lid: { puts_a_lid_on_it: [4, { x: 5 }], rattles_at_you: [1.6, { z: -5 }] },
  bitter_gingerbread: { swings_what_is_left: [1.8, { z: -5 }], parts_with_an_arm: [6, { x: 5 }] },
  overworked_whisk: { to_soft_peaks: [2.6, { z: 7 }], lightly_beaten: [1.7, { z: -5 }], gets_into_a_corner: [3, { x: 4 }] },
  resident_mouse: {
    forked_tongue: [3.6, { x: 4 }], twice_forked: [3.6, { x: 4 }], thrice_with_feeling: [4, { x: 5 }], under_glass: [6, { x: 6 }], mind_the_tail: [2, { z: 7 }],
    rest_of_the_set: [6, { x: 9 }],
  },
  second_helping: {
    gravy_down_the_middle: [6, { x: 5 }], and_down_both_sides: [6, { x: 6 }], lets_off_steam: [5, { z: 13 }], mind_the_spoon: [6, { x: 6 }], too_near_the_crust: [2, { z: 8 }],
    somebody_elses_spoon: [6, { x: 9.5 }],
  },
};
/** What crosses the room, comes after somebody or sends for others is tested by itself. */
const APART = ['best_china', 'arise_sir_fish', 'four_of_the_twenty'];
/** One that keeps the facing of the move before it does not turn: how far aside it lands. */
const STILL = { and_down_both_sides: 2.6 };
/** Another move comes right after these. Only what is in the first one is counted. */
const SOON = { forked_tongue: 0.9, twice_forked: 0.7 };
const HERE = monstersOfFloor(14);
const ELSEWHERE = Object.values(LIVE_MONSTERS).filter(({ floor }) => floor !== 14);
const blow = (sim, enemy, body, amount, type = 'emotional', more = {}) => sim.combat.hurt(enemy, { amount, type, x: body.x, z: body.z, source: body, bypassGuard: true, ...more });
const told = (sim, name) => {
  const events = [];
  sim.game.events.on(name, (event) => events.push(event));
  return events;
};

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${moveId} lands on whoever stands still, and misses whoever steps out`, () => {
      assert.ok(strike(kind, moveId, { gap, aside: STILL[moveId] ? { x: STILL[moveId] } : null, seconds: 3 }).length > 0);
      assert.deepEqual(strike(kind, moveId, { gap, aside, seconds: SOON[moveId] ?? 1.6 }), []);
    });
  }
}

test('every move of the floor is tested here or told apart', () => {
  const tested = Object.values(MOVES).flatMap((moves) => Object.keys(moves));
  assert.deepEqual(HERE.flatMap(({ moves }) => moves.map(({ id }) => id)).sort(), [...tested, ...APART].sort());
});

test('nothing on the floor lands in less than 0.4 seconds, everything is weak to something, and no two to the same', () => {
  for (const { id, enrage, moves, weak } of HERE) {
    assert.ok(weak.length > 0, id);
    for (const { id: moveId, windup, shape } of moves) assert.ok(windup / (enrage ?? 1) + (shape.delay ?? 0) >= 0.4, `${id}: ${moveId}`);
  }
  assert.equal(new Set(HERE.map(({ weak, resist }) => `${weak} ${resist}`)).size, HERE.length);
});

test('nine kinds, two of them bosses, with names of 26 characters at most that nobody else in the game has', () => {
  assert.equal(HERE.length, 9);
  assert.deepEqual(HERE.filter(({ boss }) => boss).map(({ id }) => id), ['resident_mouse', 'second_helping']);
  const here = HERE.flatMap(({ id, name, moves }) => [{ id, name }, ...moves]);
  const taken = new Set(ELSEWHERE.flatMap(({ id, name, moves }) => [id, name, ...moves.flatMap((move) => [move.id, move.name])]));
  taken.delete('second_helping'); // A move of the ship's has that id, and the name without its article. No monster has either.
  for (const { id, name } of here) {
    assert.ok(name.length <= 26, name);
    assert.ok(!taken.has(id) && !taken.has(name), `${id}: ${name}`);
  }
  assert.equal(new Set(here.map(({ id }) => id)).size, here.length);
  assert.equal(new Set(here.map(({ name }) => name)).size, here.length);
  for (const { level, boss } of HERE) assert.ok(boss ? level === 51 || level === 54 : level >= 46 && level <= 48);
});

test('the vermin run from the Cook, and the food does not', () => {
  assert.deepEqual(HERE.filter(({ scuttles }) => scuttles).map(({ id }) => id), ['knighted_silverfish', 'larder_moth', 'resident_mouse']);
  assert.deepEqual(HERE.filter(({ boarded }) => boarded).map(({ id, boarded }) => [id, boarded]), [['resident_mouse', 4]]);
});

// ---- Vermin ------------------------------------------------------------------

test('the Silverfish goes on past whoever steps aside, and takes half as much again until it has turned round', () => {
  const { sim, body, enemy } = duel('knighted_silverfish', { gap: 5 });
  const taken = () => { const { hp } = enemy; blow(sim, enemy, body, 100); return hp - enemy.hp; };
  only(enemy);
  const usual = taken();
  windUp(sim, enemy, 'tilts_at_you');
  settle(sim, enemy);
  body.setPosition(3, 5, 0);
  while (enemy.state !== 'recover') stepFor(sim, STEP);
  assert.ok(enemy.z > 9, `${enemy.z}`);
  assert.equal(taken(), Math.round(usual * 1.5));
});

test('the Moth goes to whoever is burning, however far, and to a fire on the floor if nobody is', () => {
  const alone = duel('larder_moth', { gap: 6 });
  only(alone.enemy);
  stepFor(alone.sim, 2);
  assert.ok(Math.hypot(alone.enemy.x - alone.body.x, alone.enemy.z - alone.body.z) > 3.5, 'it keeps off');
  alone.sim.combat.applyStatus(alone.body, 'burning', 30);
  stepFor(alone.sim, 3);
  assert.ok(Math.hypot(alone.enemy.x - alone.body.x, alone.enemy.z - alone.body.z) < 1.4, 'it comes to the light');

  const { sim, enemy, body } = duel('larder_moth', { gap: 6 });
  only(enemy);
  const fire = {
    id: 'fire', hits: 'foes', shape: { kind: 'circle', range: 0, radius: 1, duration: 20, tick: 1 }, effects: [{ kind: 'damage', type: 'fire', amount: 1 }],
  };
  sim.fields.spawnZone({ source: body, record: fire, x: -6, z: -3 });
  stepFor(sim, 5);
  assert.ok(Math.hypot(enemy.x + 6, enemy.z + 3) < 1.6);
});

// ---- Food --------------------------------------------------------------------

test('a Peppercorn that is beaten flies on the way it was hit, and goes off among the others', () => {
  const { sim, body, enemy, spawn } = duel('loose_peppercorn', { gap: 2 });
  const others = [-0.6, 0.6].map((x) => spawn('loose_peppercorn', { x, z: -4 }));
  const beside = spawn('loose_peppercorn', { x: 6, z: 1 });
  for (const each of [enemy, ...others, beside]) only(each);
  sim.combat.applyStatus(others[0], 'stunned', 9);
  sim.combat.applyStatus(others[1], 'stunned', 9);
  sim.combat.applyStatus(beside, 'stunned', 9);
  blow(sim, enemy, body, 1e6, 'blunt');
  finish(sim, enemy, 1);
  for (const each of others) assert.ok(each.hp < each.maxHp * 0.45, `${each.hp} of ${each.maxHp}`);
  assert.equal(beside.hp, beside.maxHp);
  assert.equal(body.hp, body.maxHp);
});

test('one that goes off by itself is spent: it is worth nothing and sends nothing on', () => {
  const { sim, enemy } = duel('loose_peppercorn', { gap: 1.2 });
  const [kills, sent] = [told(sim, 'kill'), told(sim, 'sentOn')];
  windUp(sim, enemy, 'freshly_ground');
  finish(sim, enemy, 1.6);
  assert.deepEqual([enemy.alive, kills[0].unpaid, sent.length], [false, true, 0]);
});

test('the Jelly shrugs off a blunt blow until it is chilled, and then it is the other way about for a while', () => {
  const { sim, body, enemy } = duel('unset_jelly', { gap: 3 });
  only(enemy);
  const taken = (type) => { const { hp } = enemy; blow(sim, enemy, body, 100, type); return hp - enemy.hp; };
  const [plain, blunt] = [taken('emotional'), taken('blunt')];
  assert.ok(blunt < plain * 0.6);
  const [set, loose] = [told(sim, 'jellySet'), told(sim, 'jellyLoose')];
  enemy.slowed = 0.5;
  stepFor(sim, 0.1);
  assert.ok(taken('blunt') > plain * 1.4);
  stepFor(sim, 5);
  assert.equal(loose.length, 0);
  stepFor(sim, 3.5);
  assert.deepEqual([set.length, loose.length], [1, 1]);
  assert.equal(taken('blunt'), blunt);
});

test('the Lid turns whatever comes from in front while it has somebody to stand before, and nothing from behind or alone', () => {
  const { sim, body, enemy, spawn } = duel('unattached_lid', { gap: 2 });
  const friend = spawn('unset_jelly', { x: 0, z: -4 });
  only(enemy);
  only(friend);
  Object.assign(enemy, { facing: 0, state: 'chase' });
  const taken = (from, more) => { const { hp } = enemy; sim.combat.hurt(enemy, { amount: 100, type: 'toxic', ...from, source: body, bypassGuard: true, ...more }); return hp - enemy.hp; };
  assert.equal(taken({ x: 0, z: 2 }), 0);
  assert.equal(taken({ x: 1.6, z: 1 }), 0);
  assert.ok(taken({ x: 0, z: -2 }) > 0);
  stepFor(sim, 0.5);
  Object.assign(enemy, { facing: 0 });
  assert.equal(taken({ x: 0, z: 2 }, { heavy: true }), 0, 'a heavy shot is still a shot');
  assert.ok(taken({ x: 0, z: 2 }, { heavy: true, bypassGuard: false }) > 0, 'a heavy swing knocks it aside');
  assert.ok(taken({ x: 0, z: 2 }) > 0);
  stepFor(sim, 1.5);
  Object.assign(enemy, { facing: 0 });
  assert.equal(taken({ x: 0, z: 2 }), 0);
  blow(sim, friend, body, 1e6);
  assert.ok(taken({ x: 0, z: 2 }) > 0, 'there is nobody left to stand before');
});

test('whoever is quick gets round the Lid', () => {
  const { sim, body, enemy, spawn } = duel('unattached_lid', { gap: 1.6 });
  only(enemy);
  only(spawn('unset_jelly', { x: 0, z: -5 }));
  let behind = false;
  for (let t = 0; t < 2.4 && !behind; t += STEP) {
    const turn = Math.atan2(body.x - enemy.x, body.z - enemy.z) + (4.2 / 1.6) * STEP;
    body.setPosition(enemy.x + Math.sin(turn) * 1.6, enemy.z + Math.cos(turn) * 1.6, 0);
    stepFor(sim, STEP);
    const { hp } = enemy;
    blow(sim, enemy, body, 1);
    behind = enemy.hp < hp;
  }
  assert.ok(behind);
});

test('the Gingerbread throws a piece of itself for each quarter it loses, and is quicker for it', () => {
  const { sim, body, enemy } = duel('bitter_gingerbread', { gap: 6 });
  only(enemy);
  const swings = told(sim, 'enemySwing');
  for (let i = 1; i <= 3; i += 1) {
    enemy.hp = Math.floor(enemy.maxHp * (1 - i * 0.25));
    stepFor(sim, 1.6);
    assert.deepEqual([enemy.crumbs, swings.length], [i, i]);
  }
  body.setPosition(0, 12, 0);
  stepFor(sim, 0.6);
  assert.ok(enemy.moveSpeed > LIVE_MONSTERS.bitter_gingerbread.speed * 1.3);
});

test('the Whisk goes round wider and wider, is seen to, and is dizzy for two seconds', () => {
  const { sim, body, enemy } = duel('overworked_whisk', { gap: 8 });
  body.setPosition(0, 4.4, Math.PI);
  windUp(sim, enemy, 'to_soft_peaks');
  const from = { x: enemy.x, z: enemy.z };
  const [area] = telegraphOf(enemy);
  const out = [];
  while (enemy.state !== 'recover' && enemy.state !== 'stagger') {
    stepFor(sim, STEP);
    if (enemy.state !== 'swing') continue;
    out.push(Math.hypot(enemy.x - from.x, enemy.z - from.z));
    assert.ok(covers(area, enemy));
    assert.equal(sweepsOf(enemy)[0].x, enemy.x);
  }
  assert.ok(Math.max(...out) > 3.6 && out[10] < 1.5, `${Math.max(...out)}`);
  assert.ok(enemy.statuses.stunned, 'it is not dizzy');
  stepFor(sim, 1.8);
  assert.equal(enemy.state, 'stagger');
  stepFor(sim, 0.4);
  assert.notEqual(enemy.state, 'stagger');
});

// ---- The Mouse, and the pie's birds --------------------------------------------

test('plates roll the length of the room with ground between them, and the next row comes down that ground', () => {
  const crossing = (off, phase = 1) => {
    const { sim, body, enemy, landed } = duel('resident_mouse', { gap: 5 });
    windUp(sim, enemy, 'best_china');
    enemy.phase = phase;
    const { alongX, dir, spots } = enemy.fit;
    const { step } = LIVE_MONSTERS.resident_mouse.moves.find(({ id }) => id === 'best_china').shape;
    const lane = spots[0].reduce((best, at) => (Math.abs(at) < Math.abs(best) ? at : best));
    const areas = telegraphOf(enemy);
    assert.equal(areas.length, spots[0].length);
    while (enemy.state === 'windup') stepFor(sim, STEP);
    let rows = 0;
    for (let t = 0; t < 9; t += STEP) {
      const [first] = sim.fields.hazards[0]?.bodies ?? [];
      const isBy = first && ((alongX ? first.x : first.z) - 6) * dir > 1.2;
      const at = lane + (off ?? (isBy ? 0 : 0.5)) * step;
      const [x, z] = alongX ? [6, at] : [at, 6];
      if (t > 0) body.setPosition(x, z, 0);
      const before = landed.length;
      finish(sim, enemy, STEP);
      rows += landed.length - before;
    }
    return rows;
  };
  assert.equal(crossing(0), 1, 'in the first row');
  assert.equal(crossing(0.5), 1, 'in the second');
  assert.equal(crossing(0, 2), 2, 'and there is a third in its second half');
  assert.equal(crossing(0.25), 2, 'and between the two in both');
  assert.equal(crossing(null), 0, 'whoever steps over once the first has gone by meets neither');
});

test('he sends for a Silverfish, one at a time', () => {
  const { sim, enemy } = duel('resident_mouse', { gap: 6 });
  windUp(sim, enemy, 'arise_sir_fish');
  finish(sim, enemy, 1.6);
  const squires = () => [...sim.floor.enemies.enemies.values()].filter(({ kind, alive }) => kind === 'knighted_silverfish' && alive).length;
  assert.equal(squires(), 1);
  only(enemy, 'arise_sir_fish');
  Object.assign(enemy, { state: 'chase', attackCooldown: 0 });
  stepFor(sim, 2);
  assert.equal(squires(), 1);
});

test('four blackbirds come out of the pie and after whoever is there, and can be outrun', () => {
  const { sim, body, enemy, landed } = duel('second_helping', { gap: 7 });
  windUp(sim, enemy, 'four_of_the_twenty');
  while (enemy.state === 'windup') stepFor(sim, STEP);
  assert.equal(sim.fields.projectiles.length, 4);
  finish(sim, enemy, 4);
  assert.ok(landed.length >= 1);
  assert.equal(sim.fields.projectiles.length, 0);
  assert.equal(body.alive, true);
});

test('when the Cook is heard the Mouse runs for the cover; if somebody is under it he is caught, and lies on the board for four seconds', () => {
  const looked = (isTaken) => {
    const { sim, body, enemy } = duel('resident_mouse', { gap: 8 });
    coverWith(sim, [{ x: 4, z: 0 }]);
    for (let i = 0; i < 60 * 13 && !sim.game.cook.open; i += 1) {
      only(enemy);
      if (isTaken) body.setPosition(4, 0, 0);
      else body.setPosition(-1.5, 1, 0);
      stepFor(sim, STEP);
    }
    return { sim, enemy, at: Math.hypot(enemy.x - 4, enemy.z), stunned: enemy.statuses.stunned?.time ?? enemy.statuses.stunned ?? null };
  };
  const free = looked(false);
  assert.ok(free.at < 1.2 && !free.stunned, 'he got under it');
  const { sim, enemy, at, stunned } = looked(true);
  assert.ok(at > 1.2 && stunned, 'he was not caught');
  stepFor(sim, 3.5);
  assert.ok(enemy.statuses.stunned);
  stepFor(sim, 1);
  assert.ok(!enemy.statuses.stunned);
});

/** A room of the floor itself, begun, with so many contestants, and everybody waiting. */
function kitchenRoom(name, count = 1) {
  const sim = worldSim({ world: { ...newWorld('vermin'), floor: 14 }, members: MEMBERS.slice(0, count) });
  sim.game.hasKey = true;
  const { id } = sim.floor.dungeon.rooms.find((room) => room.name === name);
  enterRoom(sim, id);
  const monsters = monstersIn(sim, id).map((each) => sim.combat.byId(each.id));
  for (const monster of monsters) Object.assign(monster, { attackCooldown: 999, hp: 1e6, maxHp: 1e6 });
  return { sim, id, monsters, covers: sim.game.cook.covers.filter(({ roomId }) => roomId === id) };
}
/** Go on until she has looked in. Gives the ids of whoever was caught. */
function untilSheLooks(sim, each = () => {}) {
  let looked = null;
  sim.game.events.on('cookLooks', (event) => { looked ??= event; });
  for (let i = 0; i < 60 * 17 && !looked; i += 1) {
    each();
    for (const { body } of sim.game.contestants) body.hurtInvuln = 1; // To be put somewhere ends it.
    stepFor(sim, STEP);
  }
  return looked.caught;
}

for (const name of ['The Cutlery Drawer', 'The Cookery Books', 'The Cold Shelf', 'The Draining Board']) {
  test(`${name}: a Silverfish or a Moth gets under something, and no food does as it means to`, () => {
    const { sim, id, monsters, covers: spots } = kitchenRoom(name);
    const ran = new Set();
    const caught = untilSheLooks(sim, () => { for (const [who, to] of Object.entries(sim.game.cook.fight?.runs ?? {})) if (to) ran.add(who); });
    const isVermin = ({ kind }) => Boolean(LIVE_MONSTERS[kind].scuttles);
    assert.ok(ran.size > 0 && ran.size <= spots.length, `${ran.size} ran`);
    assert.ok([...ran].every((who) => isVermin(monsters.find((each) => each.id === who))));
    assert.ok(monsters.some((each) => isVermin(each) && !caught.includes(each.id) && isCovered(sim.game.cook, id, each.x, each.z)), 'none of them got there');
  });
}

for (const count of [1, 2]) {
  test(`the Dresser, with ${count}: the Mouse gets under what is free, and is caught if it is not`, () => {
    const free = kitchenRoom('The Dresser, Top Shelf', count);
    const [mouse] = free.monsters;
    const middle = free.sim.game.cook.boards.find(({ roomId }) => roomId === free.id);
    // He is led to within reach of one, by whoever stands on the far side of it.
    const [near] = [...free.covers].sort((a, b) => Math.hypot(a.x - middle.x, a.z - middle.z) - Math.hypot(b.x - middle.x, b.z - middle.z));
    Object.assign(mouse, { x: (near.x + middle.x) / 2, z: (near.z + middle.z) / 2 });
    const hold = ({ sim, x, z }) => sim.game.contestants.forEach(({ body }, i) => body.setPosition(x + i * 0.9, z, 0));
    const caught = untilSheLooks(free.sim, () => hold({ sim: free.sim, x: middle.x, z: middle.z }));
    assert.ok(!caught.includes(mouse.id), 'he was caught with a cover free');
    assert.ok(caught.includes(local(free.sim).id));

    const taken = kitchenRoom('The Dresser, Top Shelf', count);
    // Whoever is there first keeps him out: he is not let near the ones that nobody is at.
    const others = taken.covers.slice(count);
    taken.sim.game.cook.covers = taken.sim.game.cook.covers.filter((cover) => !others.includes(cover));
    const put = untilSheLooks(taken.sim, () => taken.sim.game.contestants.forEach(({ body }, i) => body.setPosition(taken.covers[i].x, taken.covers[i].z, 0)));
    assert.deepEqual(put, [taken.monsters[0].id]);
    assert.ok(taken.monsters[0].statuses.stunned);
    stepFor(taken.sim, 3.8);
    assert.ok(taken.monsters[0].statuses.stunned);
    stepFor(taken.sim, 0.4);
    assert.ok(!taken.monsters[0].statuses.stunned);
  });
}

test('the same fight twice is the same fight', () => {
  const run = (kind) => {
    const { sim, spawn } = duel(kind, { gap: 4 });
    for (const [i, other] of ['knighted_silverfish', 'larder_moth', 'loose_peppercorn', 'unset_jelly', 'unattached_lid', 'bitter_gingerbread', 'overworked_whisk'].entries()) spawn(other, { x: i * 2 - 6, z: -5 });
    stepFor(sim, 20);
    return hashSim(sim);
  };
  for (const kind of ['resident_mouse', 'second_helping']) assert.equal(run(kind), run(kind));
});
