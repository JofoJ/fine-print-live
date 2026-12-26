// The Warm-Up Act: two of them, one microphone and one bar of Health. Whoever has it cannot be touched, and in the air
// anybody can hit it. doubleAct.js.

import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAttack } from '../../src/game/attacks.js';
import { hugOf, openOnes, propWorth } from '../../src/game/botShow.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { hasMic, isLoose } from '../../src/game/doubleAct.js';
import { resizeMonsters } from '../../src/game/party.js';
import { propsNear } from '../../src/game/stageProps.js';
import { hashSim } from '../../src/game/stateHash.js';
import { stepFor } from './helpers.mjs';
import { STEP, duel, only } from './monsterHelpers.mjs';

const { holds: HOLDS, flight: FLIGHT, lost: LOST } = LIVE_MONSTERS.the_warm_up.act;
const TOLD = ['actMeets', 'micThrown', 'micCaught', 'micDropped', 'micFetched', 'kill', 'bossPhase'];
/** Each move of either: how far off whoever stands still for it is, and where whoever steps out of it goes. */
const MOVES = {
  the_warm_up: {
    have_you_heard_it: [4, { x: 9 }], two_men_walk_in: [5, { x: 9.5 }], minds_the_time: [2.4, { z: -6 }], cane_from_the_wings: [4, { x: 6 }], is_this_thing_on: [4, { z: 13.5 }],
  },
  rest_of_the_act: { and_that_was_the_horse: [4, { x: 9 }], wait_for_the_laugh: [5, { z: 1.8 }], falls_over_it: [4, { x: 7 }], a_big_foam_hand: [2.2, { z: -6 }] },
};

const blow = (sim, enemy, body, amount) => { const { hp } = enemy; sim.combat.hurt(enemy, { amount, type: 'blunt', x: body.x, z: body.z, source: body, bypassGuard: true }); return hp - enemy.hp; };

/** Both of them, met, who do nothing but throw it. */
function act({ gap = 8, seed } = {}) {
  const { sim, body, enemy: first } = duel('the_warm_up', { gap, seed });
  const told = [];
  for (const name of TOLD) sim.game.events.on(name, (event) => told.push({ ...event, name }));
  for (let i = 0; i < 120 && !first.other; i += 1) { only(first); stepFor(sim, STEP); }
  const second = sim.floor.enemies.enemies.get(first.other);
  assert.ok(second, 'the other one has walked on');
  for (const each of [first, second]) only(each);
  const names = (name) => told.filter((event) => event.name === name);
  const until = (isSo, seconds = 12) => {
    for (let i = 0; i < seconds * 60 && !isSo(); i += 1) { for (const each of [first, second]) only(each); stepFor(sim, STEP); }
    assert.ok(isSo());
  };
  return { sim, body, first, second, told, names, until, enemies: sim.floor.enemies.enemies };
}

for (const [kind, moves] of Object.entries(MOVES)) {
  for (const [moveId, [gap, aside]] of Object.entries(moves)) {
    test(`${kind}: ${moveId} lands on whoever stands still, and misses whoever steps out`, () => {
      const { mic } = LIVE_MONSTERS[kind].moves.find(({ id }) => id === moveId);
      assert.ok([true, false, undefined].includes(mic));
      const land = (to) => {
        const { sim, body, first, second, until, enemies } = act({ gap });
        const who = kind === 'the_warm_up' ? first : second;
        const landed = [];
        sim.game.events.on('contestantHit', ({ dot, damage }) => { if (!dot) landed.push(damage); });
        if (mic === true) until(() => hasMic(enemies, who));
        if (mic === false) until(() => !hasMic(enemies, who) && first.mic.at !== 'air');
        Object.assign(first.mic, { left: 99, of: 99 });
        Object.assign(first === who ? second : first, { x: 13, z: -13 });
        Object.assign(who, { x: 0, z: 0, attackCooldown: 0, state: 'chase', queued: null });
        if (moveId === 'is_this_thing_on') first.phase = 2;
        body.setPosition(0, gap, Math.PI);
        only(who, moveId);
        for (let i = 0; i < 600 && who.state !== 'windup'; i += 1) stepFor(sim, STEP);
        assert.equal(who.move, moveId);
        while (who.state === 'windup' && who.telegraph < 0.93) stepFor(sim, STEP);
        if (to) body.setPosition(to.x ?? body.x, to.z ?? body.z, 0);
        for (let i = 0; i < (to ? 100 : 180); i += 1) { if (who.state !== 'windup') Object.assign(who, { attackCooldown: 99, queued: null }); stepFor(sim, STEP); }
        return landed;
      };
      assert.ok(land(null).length > 0);
      assert.deepEqual(land(aside), []);
    });
  }
}

test('every move of the two is tested here', () => {
  for (const [kind, moves] of Object.entries(MOVES)) assert.deepEqual(LIVE_MONSTERS[kind].moves.map(({ id }) => id).sort(), Object.keys(moves).sort());
});

test('nothing touches whoever has the microphone, and what the other loses both have lost', () => {
  const { sim, body, first, second, enemies } = act();
  assert.equal(hasMic(enemies, first), true);
  const { hp } = first;
  assert.equal(blow(sim, first, body, 500), 0);
  const lost = blow(sim, second, body, 500);
  assert.ok(lost > 0);
  stepFor(sim, STEP * 2);
  assert.deepEqual([first.hp, second.hp], [hp - lost, hp - lost]);
});

test('it goes from one to the other in its time, and is never with both', () => {
  const { first, second, names, until, enemies } = act();
  until(() => first.mic.at === 'air', HOLDS[0] + 3);
  assert.deepEqual([hasMic(enemies, first), hasMic(enemies, second)], [false, false]);
  until(() => first.mic.at === 'second', FLIGHT + 1);
  assert.deepEqual([hasMic(enemies, first), hasMic(enemies, second)], [false, true]);
  until(() => first.mic.at === 'first', HOLDS[0] + FLIGHT + 4);
  assert.deepEqual([names('micThrown').length, names('micCaught').length], [2, 2]);
});

test('hit out of the air it lies there, and both can be hit until one has fetched it', () => {
  const { sim, body, first, second, names, until, enemies } = act();
  until(() => isLoose(first), HOLDS[0] + 3);
  assert.equal(propsNear(first)[0].prop, 'mic');
  body.setPosition(first.mic.x, first.mic.z + 0.8, Math.PI);
  assert.ok(propWorth(first.roomId ?? null, body, [first, second]), 'the bot goes for it');
  assert.equal(propWorth(first.roomId ?? null, body, [first, second], 'never'), null);
  resolveAttack(body.ctx, {
    source: body, record: { id: 'swing', hits: 'foes', shape: { kind: 'circle', range: 0, radius: 1.6 }, effects: [{ kind: 'damage', type: 'blunt', amount: 1 }] },
    origin: { x: body.x, z: body.z }, facing: body.facing,
  });
  assert.equal(names('micDropped').length, 1);
  assert.deepEqual([hasMic(enemies, first), hasMic(enemies, second)], [false, false]);
  assert.ok(first.statuses.stunned && second.statuses.stunned);
  assert.ok(blow(sim, first, body, 100) > 0 && blow(sim, second, body, 100) > 0);
  until(() => names('micFetched').length === 1, LOST + 1);
  assert.notEqual(hasMic(enemies, first), hasMic(enemies, second));
});

test('they fall together, are one kill that is paid for, and are told of one phase', () => {
  const { sim, body, first, second, names } = act();
  const paid = () => names('kill').filter(({ unpaid }) => !unpaid).length;
  blow(sim, second, body, second.maxHp * 0.6);
  stepFor(sim, 1);
  assert.equal(names('bossPhase').length, 1);
  for (let i = 0; i < 40 && first.alive; i += 1) { for (const each of [first, second]) blow(sim, each, body, second.maxHp); stepFor(sim, STEP * 2); }
  stepFor(sim, 0.5);
  assert.deepEqual([first.alive, second.alive], [false, false]);
  assert.ok(paid() >= 1);
});

test('one of two contestants leaves: both have shrunk alike, and nobody is hurt by it', () => {
  const { sim, body, first, second } = act();
  blow(sim, second, body, second.maxHp * 0.2);
  stepFor(sim, STEP * 2);
  const share = first.hp / first.maxHp;
  resizeMonsters([first, second], 2, 1);
  stepFor(sim, STEP * 3);
  assert.equal(first.hp, second.hp);
  assert.equal(first.maxHp, second.maxHp);
  assert.ok(Math.abs(first.hp / first.maxHp - share) < 0.01, `${first.hp / first.maxHp} of ${share}`);
});

test('the bot hits whoever is open', () => {
  const { first, second, sim, enemies, body } = act();
  assert.deepEqual(openOnes({ enemies }, [first, second]).map(({ id }) => id), [second.id]);
  assert.equal(hugOf({ enemies }, body), null);
  assert.ok(sim);
});

test('the same seed has the same act', () => {
  const run = () => { const { sim } = act({ gap: 4, seed: 'act' }); stepFor(sim, 10); return hashSim(sim); };
  assert.equal(run(), run());
});
