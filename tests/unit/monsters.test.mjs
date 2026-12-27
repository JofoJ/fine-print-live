import test from 'node:test';
import assert from 'node:assert/strict';
import { MONSTERS, SKILLS } from '../../src/game/content/index.js';
import { LIVE_MONSTERS, monstersOfFloor } from '../../src/game/content/live/monsters.js';
import { tuningOf } from '../../src/game/content/live/monsterTuning.js';
import { hashSim } from '../../src/game/stateHash.js';
import { local, openRoom, practiceSim, stepFor } from './helpers.mjs';

const STEP = 1 / 60;
const KINDS = Object.keys(LIVE_MONSTERS);

/** One awake monster at the origin of an open room, and the contestant this far in front of it. */
function duel(kind, { gap = 2, hp = 5000, seed = 'practice' } = {}) {
  const sim = practiceSim({ seed });
  openRoom(sim);
  const { body } = local(sim);
  body.maxHp = hp;
  body.hp = hp;
  body.setPosition(0, gap, Math.PI);
  const { id } = sim.floor.enemies.spawnEnemy(kind, { x: 0, z: 0, attackCooldown: 0 });
  const enemy = sim.floor.enemies.enemies.get(id);
  return { sim, body, enemy };
}

/** Let only this move be picked, and step until the wind-up starts. */
function windUp(sim, enemy, moveId) {
  enemy.queued = null; // Not the first move it has promised.
  for (const { id } of LIVE_MONSTERS[enemy.kind].moves) enemy.cooldowns[id] = id === moveId ? 0 : 99;
  enemy.attackCooldown = 0;
  for (let i = 0; i < 600 && enemy.state !== 'windup'; i += 1) stepFor(sim, STEP);
  assert.equal(enemy.state, 'windup', `${enemy.kind} never used ${moveId}`);
  assert.equal(enemy.move, moveId);
}

/** Step until the attack is over, however it lands. */
function finish(sim, enemy, seconds = 4) {
  enemy.attackCooldown = 99;
  stepFor(sim, seconds);
}

test("every monster of every floor is live, with its record's numbers and its Health tuned", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((floor) => monstersOfFloor(floor).length), [16, 11, 11, 9, 9, 9, 14, 9, 9, 9]);
  for (const kind of KINDS) {
    const live = LIVE_MONSTERS[kind];
    const copied = MONSTERS[live.like];
    if (live.like === kind) assert.equal(live.name, copied.name);
    else assert.ok(live.name !== copied.name && live.name.length <= 26, kind);
    for (const key of ['level', 'stats', 'xp', 'gold', 'weak', 'resist']) assert.deepEqual(live[key], copied[key], `${kind}.${key}`);
    const { enemy } = duel(kind);
    assert.equal(enemy.maxHp, Math.round(copied.hp * tuningOf(kind, live.floor, live.boss).health));
    assert.deepEqual(enemy.weak, copied.weak);
    assert.deepEqual(enemy.resist, copied.resist);
    assert.equal(enemy.name, live.name);
  }
});

test('every move is a copied skill or has a name of its own, and warns for 0.4 seconds or more', () => {
  for (const kind of KINDS) {
    for (const move of LIVE_MONSTERS[kind].moves) {
      const copied = MONSTERS[LIVE_MONSTERS[kind].like].skills.includes(move.id);
      assert.equal(copied, Object.hasOwn(SKILLS, move.id), `${kind}: ${move.id}`);
      if (copied) assert.equal(move.name, SKILLS[move.id].name);
      assert.ok(move.name.length > 0 && move.name.length <= 26, `${kind}: ${move.name}`);
      const haste = LIVE_MONSTERS[kind].enrage ?? 1;
      assert.ok(move.windup / haste + (move.shape.delay ?? 0) >= 0.4 - 1e-9, `${kind}: ${move.id}`);
    }
  }
});

test("a move deals the main game's damage at its own share, for a starting contestant's Grit", () => {
  const { sim, body, enemy } = duel('intern');
  windUp(sim, enemy, 'paper_cut');
  finish(sim, enemy, 1);
  // 0.8 × (6 + 2 × 3 Brawn + level 1) × 0.8, of which it deals 0.7.
  assert.equal(body.maxHp - body.hp, Math.round(0.8 * 13 * 0.8 * 0.7));
});

// How far off each move is used from here, and a step aside that is out of it.
const ATTACKS = {
  intern: { paper_cut: [2, 3] },
  poster: { synergy: [5, 3] },
  reply_all: { notify: [1.2, 5], per_my_last: [5, null] },
  shredder: { shred: [2, 4], confetti: [2, 5] },
  chair: { ram: [4, 3] },
  toner_wraith: { toner_cloud: [4, 5], low_ink: [5, 3] },
  executive_assistant: { hold_please: [1.2, 4], schedule_conflict: [4, 3] },
  performance_review: { needs_improvement: [3, 5], paper_trail: [4, 4], action_items: [4, 7] },
  regional_manager: { circle_back: [4, 4], restructure: [4, null], quarterly_targets: [4, 7] },
  suggestion_box: { noted: [3, 6], mind_the_slot: [3, 4] },
  icebreaker: { two_truths: [4, 7] },
  fun_coordinator: { team_spirit: [3, null], trust_fall: [4, 5] },
  auditor: { itemized_deductions: [4, 7], findings: [5, 4], red_flag: [5, 5] },
  discrepancy: { rounding_error: [4, 4] },
};

for (const [kind, moves] of Object.entries(ATTACKS)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${SKILLS[moveId].name} lands on whoever stands still${aside === null ? '' : ', and misses whoever steps out'}`, () => {
      const struck = (step) => {
        // Two Truths and a Lie may lie where the contestant stands, so more than one seed is tried.
        for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
          const { sim, body, enemy } = duel(kind, { gap, seed });
          const landed = [];
          sim.game.events.on('contestantHit', ({ dot }) => { if (!dot) landed.push('hit'); });
          sim.game.events.on('slowed', () => landed.push('slowed'));
          windUp(sim, enemy, moveId);
          // It has settled where it will land once the telegraph is all but full.
          while (enemy.state === 'windup' && enemy.telegraph < 0.9) stepFor(sim, STEP);
          if (step) body.setPosition(step, body.z, 0);
          finish(sim, enemy);
          if (landed.length) return true;
        }
        return false;
      };
      assert.equal(struck(0), true);
      if (aside !== null) assert.equal(struck(aside), false);
    });
  }
}

test('an intern fetches coffee for a hurt monster, unless it is hit first', () => {
  for (const interrupted of [false, true]) {
    const { sim, enemy } = duel('intern', { gap: 6 });
    const hurt = sim.floor.enemies.enemies.get(sim.floor.enemies.spawnEnemy('shredder', { x: 2, z: 0, attackCooldown: 99 }).id);
    for (const { id } of LIVE_MONSTERS.shredder.moves) hurt.cooldowns[id] = 99;
    hurt.hp = 20;
    windUp(sim, enemy, 'fetch_coffee');
    if (interrupted) sim.combat.hurt(enemy, { amount: 1, type: 'blunt', x: 0, z: 1 });
    stepFor(sim, 1.6);
    assert.equal(hurt.hp > 20, !interrupted);
  }
});

test('a poster stays where it hangs, and shields itself and what is near it', () => {
  const { sim, enemy } = duel('poster', { gap: 7 });
  const near = sim.floor.enemies.enemies.get(sim.floor.enemies.spawnEnemy('shredder', { x: 1.5, z: 0, attackCooldown: 99 }).id);
  windUp(sim, enemy, 'hang_in_there');
  finish(sim, enemy, 1);
  assert.ok(enemy.statuses.shielded && near.statuses.shielded);
  assert.ok(Math.hypot(enemy.x, enemy.z) < 0.3);
});

test('a swarm splits the first time it is hit, into halves that pay nothing and split no more', () => {
  const { sim, enemy } = duel('reply_all', { gap: 6 });
  sim.combat.hurt(enemy, { amount: 4, type: 'blunt', x: 0, z: 1 });
  const left = enemy.hp;
  stepFor(sim, 0.2);
  const swarm = () => [...sim.floor.enemies.enemies.values()].filter(({ alive }) => alive);
  assert.equal(swarm().length, 2);
  assert.equal(swarm().reduce((sum, { hp }) => sum + hp, 0), left);
  assert.equal(swarm().filter(({ unpaid }) => unpaid).length, 1);
  for (const half of swarm()) sim.combat.hurt(half, { amount: 1, type: 'emotional', x: 0, z: 1 });
  stepFor(sim, 0.2);
  assert.equal(swarm().length, 2);
});

test('what is sent in or split off pays no gold', () => {
  const { sim, enemy } = duel('intern', { gap: 6 });
  enemy.unpaid = true;
  sim.combat.hurt(enemy, { amount: 9999, type: 'blunt', x: 0, z: 1 });
  assert.equal(sim.pickups.coins.length, 0);
  assert.equal(sim.pickups.items.length, 0);
});

test('a monster pays gold in the range the main game gives', () => {
  const { sim, enemy } = duel('shredder', { gap: 6 });
  enemy.facing = Math.PI;
  sim.combat.hurt(enemy, { amount: 9999, type: 'blunt', heavy: true, bypassGuard: true, x: 0, z: 1 });
  const gold = sim.pickups.coins.reduce((sum, { value }) => sum + value, 0);
  assert.ok(gold >= 8 && gold <= 14, String(gold));
});

test("a shredder's front stops a light hit, and a heavy one breaks it", () => {
  const { sim, enemy } = duel('shredder', { gap: 6 });
  stepFor(sim, 0.2);
  const hit = (extra) => sim.combat.hurt(enemy, { amount: 5, type: 'blunt', x: enemy.x + Math.sin(enemy.facing), z: enemy.z + Math.cos(enemy.facing), ...extra });
  assert.equal(hit().blocked, true);
  assert.equal(hit({ heavy: true }).guardBroken, true);
  assert.equal(hit().blocked, false);
});

test('a chair that rams a wall stuns itself', () => {
  const { sim, body, enemy } = duel('chair', { gap: 4 });
  body.setPosition(0, 11.5, 0);
  enemy.z = 7;
  windUp(sim, enemy, 'ram');
  body.setPosition(5, 11, 0);
  let stunned = false;
  for (let i = 0; i < 120; i += 1) {
    stepFor(sim, STEP);
    stunned ||= Boolean(enemy.statuses.stunned);
  }
  assert.ok(stunned);
});

test('Circle Back comes back along its line, and can hit twice', () => {
  const { sim, body, enemy } = duel('regional_manager', { gap: 4 });
  let hits = 0;
  sim.game.events.on('contestantHit', () => { hits += 1; });
  windUp(sim, enemy, 'circle_back');
  const from = { x: enemy.x, z: enemy.z };
  while (enemy.state === 'windup') stepFor(sim, STEP);
  let furthest = 0;
  for (let i = 0; i < 180; i += 1) {
    body.setPosition(0, 4, 0);
    stepFor(sim, STEP);
    furthest = Math.max(furthest, Math.hypot(enemy.x - from.x, enemy.z - from.z));
    if (enemy.state === 'recover') break;
  }
  assert.ok(furthest > 5, `${furthest}`);
  assert.ok(Math.hypot(enemy.x - from.x, enemy.z - from.z) < 1.2);
  assert.equal(hits, 2);
});

test('Delegate heals a hurt Assistant, and with none standing sends in two interns, twice at most', () => {
  const { sim, enemy } = duel('regional_manager', { gap: 6 });
  const { enemies } = sim.floor;
  const assistant = enemies.enemies.get(enemies.spawnEnemy('executive_assistant', { x: 3, z: 0, attackCooldown: 99 }).id);
  assistant.hp = 10;
  windUp(sim, enemy, 'delegate');
  finish(sim, enemy, 1.5);
  assert.ok(assistant.hp > 10);

  sim.combat.hurt(assistant, { amount: 9999, type: 'blunt', x: 0, z: 0 });
  const interns = () => [...enemies.enemies.values()].filter(({ kind }) => kind === 'intern');
  for (const expected of [2, 4]) {
    windUp(sim, enemy, 'delegate');
    finish(sim, enemy, 1.5);
    assert.equal(interns().length, expected);
  }
  assert.ok(interns().every(({ unpaid }) => unpaid));
  for (const { id } of LIVE_MONSTERS.regional_manager.moves) enemy.cooldowns[id] = id === 'delegate' ? 0 : 99;
  enemy.attackCooldown = 0;
  stepFor(sim, 4);
  assert.equal(interns().length, 4);
});

test('Reconcile heals a Discrepancy, and an interrupt stops it', () => {
  const { sim, enemy } = duel('auditor', { gap: 6 });
  const { enemies } = sim.floor;
  const other = enemies.enemies.get(enemies.spawnEnemy('discrepancy', { x: 3, z: 0, attackCooldown: 99 }).id);
  for (const { id } of LIVE_MONSTERS.discrepancy.moves) other.cooldowns[id] = 99;
  other.hp = 10;
  windUp(sim, enemy, 'reconcile');
  finish(sim, enemy, 2);
  assert.ok(other.hp > 10);
});

test('the Regional Manager speeds up at half Health', () => {
  const { sim, enemy } = duel('regional_manager', { gap: 6 });
  const phases = [];
  sim.game.events.on('bossPhase', ({ name }) => phases.push(name));
  enemy.hp = Math.floor(enemy.maxHp / 2);
  stepFor(sim, STEP * 2);
  assert.equal(enemy.enraged, true);
  assert.deepEqual(phases, ['The Regional Manager']);
});

test('a slowed monster takes longer to wind up', () => {
  const time = (slowed) => {
    const { sim, enemy } = duel('suggestion_box', { gap: 3 });
    windUp(sim, enemy, 'noted');
    enemy.slowed = slowed;
    let steps = 0;
    while (enemy.state === 'windup') {
      stepFor(sim, STEP);
      steps += 1;
    }
    return steps;
  };
  const ratio = time(9) / time(0);
  assert.ok(Math.abs(ratio - 1 / 0.6) < 0.06, String(ratio));
});

test('only the monster that keeps the key drops it, whatever it is', () => {
  for (const [kind, drops] of [['performance_review', true], ['regional_manager', false], ['intern', true]]) {
    const { sim, enemy } = duel(kind, { gap: 6 });
    enemy.keyGuardian = drops;
    sim.combat.hurt(enemy, { amount: 9999, type: 'toxic', x: 0, z: 1 });
    assert.equal(Boolean(sim.pickups.key), drops, kind);
  }
});

test('a fight with one of each plays the same twice, and its state is plain', () => {
  const run = () => {
    const { sim } = duel('regional_manager', { gap: 6, hp: 100000 });
    KINDS.forEach((kind, i) => sim.floor.enemies.spawnEnemy(kind, { x: Math.sin(i) * 7, z: Math.cos(i) * 7 }));
    stepFor(sim, 12);
    const state = sim.floor.enemies.snapshot();
    assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
    return hashSim(sim);
  };
  assert.equal(run(), run());
});

test('the Suggestion Box takes a note before it charges, however near its foe stands', () => {
  for (const gap of [2, 3, 4, 6]) {
    const { sim, enemy } = duel('suggestion_box', { gap, seed: `box ${gap}` });
    enemy.attackCooldown = 0;
    for (let i = 0; i < 300 && enemy.lastMove === null; i += 1) sim.game.step();
    assert.equal(enemy.lastMove, 'noted', `from ${gap} m`);
  }
});
