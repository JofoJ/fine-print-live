import test from 'node:test';
import assert from 'node:assert/strict';

import { pickDoor, starOf } from '../../src/game/botSeason.js';
import { changeSheet } from '../../src/game/contestants.js';
import { CLAUSES } from '../../src/game/content/live/clauses.js';
import { GOALS, GOAL_IDS } from '../../src/game/content/live/goals.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { fullLook } from '../../src/game/looks.js';
import { objectiveFacts, objectiveOf } from '../../src/game/objective.js';
import { canPay, givenUp, priceName } from '../../src/game/price.js';
import {
  ENCOUNTERS, GUESTS, LEAVE_SECONDS, SEASON_FLOORS, SEASON_STOPS, STOPS, drawSeason, floorOf, nextRoom, raised, seasonContestant,
} from '../../src/game/season.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { risingOf } from '../../src/game/telegraph.js';
import { contractSigns, goalSigns } from '../../src/render/hud/stationSigns.js';
import { arenasFor, buildChamber } from '../../src/world/floors/chambers.js';
import { killMonsters, local, monstersIn, press, stepFor } from './helpers.mjs';

/** A season whose first room has this goal. */
function withGoal(goal, { monsters = ['intern', 'intern'], seed = 'goal', reward = { kind: 'gold', amount: 40 }, ...more } = {}) {
  const contestant = seasonContestant({ name: 'Pat', race: 'human', look: fullLook({ body: 0, color: 0 }), cls: 'bouncer' });
  const sim = createSim({ seed, map: 'season', contestant, ...more });
  const { brings } = GOALS[goal] ?? {};
  Object.assign(sim.game.season.contract, { goal, reward, monsters: [...(brings ? [brings[1]] : []), ...monsters] });
  sim.restartFloor();
  const me = local(sim);
  const heard = [];
  for (const type of ['courierStopped', 'courierLeft', 'reviverBroken', 'groundHeld', 'monsterRose', 'roomCleared', 'rewardPaid', 'pricePaid', 'signRefused', 'contractSigned']) {
    sim.game.events.on(type, (event) => heard.push({ type, ...event }));
  }
  return { sim, me, room: sim.rooms.byId(0), heard, told: (type) => heard.filter((event) => event.type === type) };
}
const slay = (sim, enemy) => sim.combat.hurt(enemy, { amount: 99999, type: 'blunt', source: local(sim).body, x: enemy.x, z: enemy.z, bypassGuard: true });
/** Nobody hurts the contestant for so long. */
function unhurt(sim, seconds) {
  for (let i = 0; i < seconds * 60; i += 1) {
    local(sim).body.hurtInvuln = 1;
    sim.game.step();
  }
}

test('each goal says what it is, and those with somebody to go for bring a monster that does it', () => {
  assert.equal(GOAL_IDS.length, 3);
  for (const { name, text, objective, brings, seconds, clashes } of Object.values(GOALS)) {
    assert.ok(name.length <= 26 && !text.endsWith('.') && objective.length < 60, name);
    assert.ok(clashes.every((id) => id in CLAUSES), name);
    assert.ok(Boolean(brings) !== Boolean(seconds), name);
    if (!brings) continue;
    for (const floor of SEASON_FLOORS) {
      const { errand, revives, floor: home } = LIVE_MONSTERS[brings[floor]];
      assert.ok((errand || revives) && home === floor, `${name} on Floor ${floor}`);
    }
  }
});

test('each floor has eight groups or more before its safe room, as many after it and four rated ones, all of its own monsters', () => {
  for (const floor of SEASON_FLOORS) {
    const { early, late, rated } = ENCOUNTERS[floor];
    assert.ok(early.length >= 8 && late.length >= 8 && rated.length === 4, `Floor ${floor}`);
    const all = [...early, ...late, ...rated];
    assert.equal(new Set(all.map((group) => group.join())).size, all.length);
    for (const group of [...all, GUESTS[floor]]) assert.ok(group.every((kind) => LIVE_MONSTERS[kind].floor === floor && !LIVE_MONSTERS[kind].boss), group.join());
    for (const group of rated) assert.ok(LIVE_MONSTERS[group[0]].poise, group.join());
  }
});

test('a run meets nobody twice, one door near the end of each floor is rated, and the goals and prices on its doors vary', () => {
  const goals = new Set();
  const prices = new Set();
  let asking = 0;
  let sets = 0;
  for (let i = 0; i < 120; i += 1) {
    const seed = `goals ${i}`;
    let run = drawSeason(seed, 1);
    assert.equal(run.contract.goal, null, 'the first room is only to be cleared');
    while (run.stop + 1 < SEASON_STOPS) {
      const next = run.stop + 1;
      const { contracts } = run;
      if (STOPS[next] === 'fight') {
        sets += 1;
        const asked = contracts.map(({ goal }) => goal).filter(Boolean);
        asking += asked.length > 0 ? 1 : 0;
        assert.equal(new Set(asked).size, asked.length, 'no goal is on two doors');
        assert.ok(!run.contract.goal || !asked.includes(run.contract.goal), 'nor is what was just done');
        assert.equal(contracts.filter(({ rated }) => rated).length, [6, 13, 14, 21, 22].includes(next) ? 1 : 0);
        assert.ok(contracts.filter(({ price }) => price).length <= 1);
        for (const { goal, price, reward, monsters } of contracts) {
          if (goal) goals.add(goal);
          if (GOALS[goal]?.brings) assert.equal(monsters[0], GOALS[goal].brings[floorOf(next)]);
          if (!price) continue;
          prices.add(`${price.kind} ${floorOf(next)}`);
          assert.ok(next >= 2);
          assert.ok(!(price.kind === 'gold' && reward.kind === 'gold') && !(price.kind === 'health' && reward.kind === 'first_aid'));
          if (price.kind === 'addendum') assert.equal(reward.kind, 'addendum');
        }
      }
      run = nextRoom(seed, { ...run, leaving: { seconds: 0, contract: i % contracts.length } });
    }
    const fights = run.met.filter((_, stop) => STOPS[stop] === 'fight');
    assert.equal(new Set(fights).size, 15);
  }
  assert.deepEqual([...goals].sort(), [...GOAL_IDS].sort());
  assert.deepEqual([...prices].sort(), ['addendum 2', 'addendum 3', 'gold 1', 'gold 2', 'gold 3', 'health 1', 'health 2', 'health 3']);
  assert.ok(asking / sets > 0.6, `${asking} of ${sets} sets have a goal on a door`);
});

test('ground is held for 30 seconds: others keep coming, worth nothing, and whoever is left goes with the clock', () => {
  const { sim, room, told } = withGoal('hold');
  stepFor(sim, 0.1);
  assert.match(objectiveOf(objectiveFacts(sim)).text, /^Last another 30 seconds$/);
  killMonsters(sim, 0);
  unhurt(sim, 1);
  assert.equal(room.state, 'live', 'an empty room is still to be held');
  unhurt(sim, 12);
  const come = monstersIn(sim, 0);
  assert.equal(come.length, 3, 'no more than three at once');
  assert.ok(come.every(({ unpaid, aggro }) => unpaid && aggro));
  assert.equal(told('groundHeld').length, 0);
  const { slain } = sim.game;
  unhurt(sim, 18);
  assert.equal(told('groundHeld').length, 1);
  assert.equal(room.state, 'cleared');
  assert.equal(sim.game.slain, slain, 'nobody killed those');
  assert.equal(told('rewardPaid')[0].amount, 40);
});

test('the Courier makes three stops and leaves by a way out, fighting nobody, and takes nothing that was promised', () => {
  const { sim, me, room, told } = withGoal('courier', { monsters: ['intern'] });
  stepFor(sim, 0.05);
  const courier = starOf(monstersIn(sim, 0));
  assert.equal(courier.name, 'Interoffice Courier');
  assert.equal(courier.errand.stops.length, 4);
  assert.equal(goalSigns([courier])[0].lines[0].text, '3 STOPS LEFT');
  assert.match(objectiveOf(objectiveFacts(sim)).text, /^Stop the Courier/);
  slay(sim, monstersIn(sim, 0).find(({ kind }) => kind === 'intern'));
  const { hp } = me.body;
  let seconds = 0;
  for (; told('courierLeft').length === 0 && seconds < 60; seconds += 1) stepFor(sim, 1);
  assert.ok(seconds >= 8 && seconds <= 30, `gone after ${seconds} s`);
  const door = sim.floor.interactables.doors.find(({ way }) => way === 'out');
  const [{ x, z }] = told('courierLeft');
  assert.ok(Math.hypot(x - door.x, z - door.z) < 1.6, 'by the door');
  assert.equal(me.body.hp, hp);
  stepFor(sim, 0.1);
  assert.equal(room.state, 'cleared');
  assert.deepEqual([told('courierStopped').length, told('rewardPaid')[0].amount], [0, 40]);
});

test('it can get to the way out of every room, whatever its stops', () => {
  for (const id of arenasFor('fight')) {
    for (const seed of ['a', 'b']) {
      const { sim, told } = withGoal('courier', { monsters: ['poster'], seed });
      sim.game.season.stops[0] = id;
      sim.restartFloor();
      unhurt(sim, 32);
      assert.equal(told('courierLeft').length, 1, `${id}, ${seed}`);
    }
  }
});

test('a Courier that is stopped raises the reward, once', () => {
  const { sim, told } = withGoal('courier', { monsters: ['intern'] });
  stepFor(sim, 0.05);
  slay(sim, starOf(monstersIn(sim, 0)));
  assert.equal(told('courierStopped').length, 1);
  assert.deepEqual([sim.game.season.contract.premium, sim.game.season.contract.reward.amount], [1, 60]);
  killMonsters(sim, 0);
  stepFor(sim, 0.5);
  assert.equal(told('rewardPaid')[0].amount, 60);
  assert.equal(raised({ premium: 0, reward: { kind: 'gold', amount: 40 } }, 2).reward.amount, 90);
});

test('while Perseverance stands whoever falls is up again in 5 seconds at half Health; once it is broken they stay down', () => {
  const { sim, me, room, told } = withGoal('revive');
  stepFor(sim, 0.05);
  const framed = starOf(monstersIn(sim, 0));
  assert.equal(goalSigns([framed])[0].lines[0].text, 'BREAK THIS FIRST');
  const [first] = monstersIn(sim, 0).filter(({ kind }) => kind === 'intern');
  const { x, z } = first;
  const { xp } = room.pay;
  slay(sim, first);
  const paid = room.pay.xp;
  assert.ok(paid > xp);
  assert.deepEqual(risingOf(framed).map((area) => [area.x, area.z, area.helps]), [[x, z, true]]);
  unhurt(sim, 4.8);
  assert.equal(told('monsterRose').length, 0);
  unhurt(sim, 0.4);
  assert.equal(told('monsterRose').length, 1);
  const again = monstersIn(sim, 0).find(({ unpaid }) => unpaid);
  assert.ok(Math.abs(again.hp - again.maxHp / 2) <= 1);
  slay(sim, again);
  assert.equal(room.pay.xp, paid, 'it is worth nothing twice');
  slay(sim, framed);
  assert.equal(told('reviverBroken').length, 1);
  me.body.hurtInvuln = 1;
  unhurt(sim, 7);
  assert.equal(told('monsterRose').length, 1);
  assert.equal(monstersIn(sim, 0).length, 1);
  killMonsters(sim, 0);
  stepFor(sim, 0.1);
  assert.equal(room.state, 'cleared');
});

test('a star of the show stays down, and so does half a swarm', () => {
  const { sim } = withGoal('revive', { monsters: ['fun_coordinator', 'reply_all'] });
  stepFor(sim, 0.05);
  const framed = starOf(monstersIn(sim, 0));
  slay(sim, monstersIn(sim, 0).find(({ kind }) => kind === 'fun_coordinator'));
  assert.equal(framed.fallen.length, 0);
  const swarm = monstersIn(sim, 0).find(({ kind }) => kind === 'reply_all');
  Object.assign(swarm, { size: 'small', canSplit: false });
  slay(sim, swarm);
  assert.equal(framed.fallen.length, 0);
});

/** At a door out of the first room, with this price on it, and what a press does. */
function atPrice(price, { hp = 1, gold = 0, addenda = {} } = {}) {
  const given = withGoal(null);
  const { sim, me } = given;
  stepFor(sim, 0.05);
  Object.assign(sim.game.season.contracts[0], { price });
  killMonsters(sim, 0);
  stepFor(sim, 0.1);
  changeSheet(me.body.ctx, me, { ...me.sheet, gold, addenda });
  sim.pickups.coins.length = 0;
  me.body.hp = Math.round(me.body.maxHp * hp);
  const door = sim.floor.interactables.doors.find(({ contract }) => contract === 0);
  const [dx, dz] = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[door.side];
  me.body.setPosition(door.x + dx * 0.9, door.z + dz * 0.9);
  press(sim, 'interactPressed');
  sim.game.step();
  return given;
}

test('a door with a price takes it on signing: Health, gold or the least rare Addendum', () => {
  const blood = atPrice({ kind: 'health', share: 0.2 });
  assert.equal(blood.told('contractSigned').length, 1);
  assert.equal(blood.me.body.hp, blood.me.body.maxHp - Math.round(blood.me.body.maxHp * 0.2));
  assert.equal(blood.told('pricePaid')[0].paid, '20% of your Health');

  const gold = atPrice({ kind: 'gold', amount: 60 }, { gold: 100 });
  assert.deepEqual([gold.me.sheet.gold, gold.told('pricePaid')[0].paid], [40, '60 gold']);

  const addenda = { opening: { id: 'opening_salvo', rarity: 0 }, dodge: { id: 'recoil', rarity: 1 }, venture: { id: 'after_you', rarity: 3 }, skill: { id: 'first_impression', rarity: 0 } };
  const swap = atPrice({ kind: 'addendum' }, { addenda });
  assert.deepEqual(Object.keys(swap.me.sheet.addenda).sort(), ['dodge', 'opening', 'venture'], 'of two as common, the one whose slot comes first');
  assert.equal(swap.told('pricePaid')[0].paid, 'First Impression');
  assert.equal(givenUp({ addenda: { venture: addenda.venture } }), null, 'never a Joint Venture');
});

test('a door that nobody can pay for stays shut, takes nothing, and the others still open', () => {
  for (const [price, having] of [[{ kind: 'health', share: 0.2 }, { hp: 0.15 }], [{ kind: 'gold', amount: 60 }, { gold: 59 }], [{ kind: 'addendum' }, {}]]) {
    const { sim, me, told } = atPrice(price, having);
    assert.deepEqual([told('signRefused').length, told('pricePaid').length, told('contractSigned').length], [1, 0, 0], price.kind);
    assert.equal(sim.game.season.leaving, null);
    assert.equal(canPay(price, me), false);
    assert.ok(priceName(price, me).length > 0);
    assert.ok(sim.floor.interactables.doors.filter(({ way }) => way === 'out').every(({ barred, collider }) => !barred && collider));
  }
});

test('what is asked for stands over the door, and a bot signs only for what it can pay and is up to', () => {
  const doors = [0, 1].map((contract) => ({ id: contract, way: 'out', collider: {}, barred: false, contract, x: 0, z: 0 }));
  const reward = { kind: 'addendum', sponsor: 'vex' };
  const priced = { reward, premium: 1, clause: null, goal: 'hold', price: { kind: 'gold', amount: 60 }, rated: false };
  assert.deepEqual(contractSigns({ doors: [doors[0]], contracts: [priced] })[0].lines.map(({ text }) => text), ['COSTS GOLD', 'STAND YOUR GROUND', 'DODGES AND CRITS', 'VEX HALLORAN']);
  const picks = (contract, share, gold = 0) => pickDoor(doors, { contracts: [{ reward, premium: 0, clause: null }, contract] }, {
    body: { hp: share * 100, maxHp: 100 }, sheet: { cls: 'bouncer', gold },
  }).contract;
  assert.deepEqual([picks(priced, 1, 60), picks(priced, 1, 59), picks(priced, 0.5, 60)], [1, 0, 0]);
  const rated = { ...priced, price: null, goal: null, rated: true };
  assert.deepEqual([picks(rated, 1), picks(rated, 0.6)], [1, 0]);
});

test('every goal fits every room, and a bot sees each through, the same twice', () => {
  for (const id of arenasFor('fight')) {
    const { plans } = buildChamber({ arena: id, monsters: ['courier', 'executive_assistant', 'chair', 'chair', 'suggestion_box'], contracts: 3, goal: 'courier', seed: id });
    assert.ok(plans.get(0).spawnSlots.length >= 5, id);
  }
  for (const goal of GOAL_IDS) {
    const play = () => {
      const { sim, room, me } = withGoal(goal, { ai: true });
      for (let i = 0; i < 60 * 90 && room.state !== 'cleared' && me.body.alive; i += 1) sim.game.step();
      assert.equal(room.state, 'cleared', goal);
      return hashSim(sim);
    };
    assert.equal(play(), play(), goal);
  }
});

test('a door is left through as before once its price is paid', () => {
  const { sim, me } = atPrice({ kind: 'health', share: 0.2 });
  const { hp } = me.body;
  stepFor(sim, LEAVE_SECONDS + 0.1);
  assert.equal(sim.game.season.stop, 1);
  assert.ok(me.body.hp <= hp);
});
