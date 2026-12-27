// A Full House, and the perks of the milestones from 10,000 subscribers up.

import test from 'node:test';
import assert from 'node:assert/strict';
import { restingViewers } from '../../src/game/audience.js';
import { changeSheet } from '../../src/game/contestants.js';
import { GEAR, PERKS } from '../../src/game/content/index.js';
import { canPay, costOf } from '../../src/game/costs.js';
import { HOUSE } from '../../src/game/fullHouse.js';
import { derive } from '../../src/game/derive.js';
import { newSheet } from '../../src/game/sheet.js';
import { createSim } from '../../src/game/sim.js';
import { skillById } from '../../src/game/skills.js';
import { slotsOf } from '../../src/game/sponsors.js';
import { hashSim } from '../../src/game/stateHash.js';
import { MILESTONES, milestonesOf } from '../../src/game/subscriberPerks.js';
import { perkFact } from '../../src/shell/panels/words.js';
import { enterRoom, joinAt, killMonsters, local, monstersIn, settle, stepFor } from './helpers.mjs';

const near = (a, b, by = 0.02) => assert.ok(Math.abs(a - b) <= by * Math.max(1, Math.abs(b)), `${a}, not ${b}`);
const heardBy = (sim, type) => {
  const heard = [];
  sim.game.events.on(type, (payload) => heard.push(payload));
  return heard;
};

/** In a live room of the first floor with these perks. Its monsters stand still and cannot be beaten. */
function inFight(perks = [], { name = 'Open Plan', still = true } = {}) {
  const sim = createSim({ seed: 'house', map: 'office' });
  const me = local(sim);
  changeSheet(me.body.ctx, me, { ...me.sheet, subscriberPerks: perks });
  const { id } = sim.floor.dungeon.rooms.find((room) => room.name === name);
  enterRoom(sim, id);
  const foes = monstersIn(sim, id);
  if (still) for (const foe of foes) Object.assign(foe, { hp: 1e6, maxHp: 1e6 });
  me.body.hurtInvuln = 1e6;
  return { sim, me, id, foes };
}
/** Fill the house or empty it, and keep it so for a step. */
function house({ sim, me }, full) {
  me.audience.excitement = full ? 40 : 0;
  me.audience.viewers = full ? 1e6 : 0;
  sim.game.step();
  assert.equal(me.audience.full, full);
}
const hit = ({ sim, me }, target, amount = 1000) => {
  target.hp = target.maxHp;
  return sim.combat.hurt(target, { amount, type: 'blunt', source: me.body, x: me.body.x, z: me.body.z, bypassGuard: true }).damage;
};
const hitMe = ({ sim, me }, amount = 20) => {
  me.body.hurtInvuln = 0;
  me.body.dodge = null;
  const before = me.body.hp;
  sim.combat.hurt(me.body, { amount, type: 'blunt', source: null, x: me.body.x + 1, z: me.body.z });
  return before - me.body.hp;
};

test('eight more milestones, to the last floor there is, with three to choose from at each', () => {
  const late = MILESTONES.slice(5);
  assert.deepEqual(late.map(({ at }) => at), [10000, 25000, 50000, 100000, 175000, 300000, 500000, 800000]);
  const ids = late.flatMap(({ perks }) => perks);
  assert.equal(new Set(ids).size, 24);
  for (const id of ids) {
    assert.ok(PERKS[id].live, id);
    assert.ok(PERKS[id].name.length <= 26, PERKS[id].name);
  }
  for (const { perks } of late) assert.equal(perks.filter((id) => PERKS[id].text.includes('Full House')).length, 1, `${perks}`);
  const open = milestonesOf({ subscribers: 68532, subscriberPerks: [], formats: [] }).slice(5).filter(({ reached }) => reached);
  assert.equal(open.length, 3);
});

test('a Full House is more viewers than the fight alone would draw, and ends with the fight', () => {
  const fight = inFight();
  const { sim, me, id } = fight;
  const told = heardBy(sim, 'fullHouse');
  stepFor(sim, 8);
  assert.equal(me.audience.full, false, 'nobody has done a thing');
  house(fight, true);
  house(fight, false);
  assert.deepEqual(told, [{ id: 'c1', on: true, perks: false }, { id: 'c1', on: false, perks: false }]);
  house(fight, true);
  killMonsters(sim, id);
  settle(sim);
  assert.equal(me.audience.full, false);
  assert.equal(sim.game.state().contestants[0].audience.full, false);
});

test('it stays full for a while under what it took to fill it', () => {
  const { sim, me, foes } = inFight();
  const resting = restingViewers(me.sheet.subscribers);
  const alone = 1 + 0.5 + 0.25 * Math.min(8, foes.length) + (sim.floor.dungeon.rooms[me.audience.roomId].rank ?? 0);
  const at = (more) => {
    me.audience.idle = 0;
    me.audience.viewers = resting * (alone + more);
    me.audience.excitement = more;
    sim.game.step();
    return me.audience.full;
  };
  const { fills, empties } = HOUSE;
  const between = (fills + empties) / 2;
  assert.deepEqual([between, fills + 0.5, between, empties - 0.5, between].map(at), [false, true, true, false, false]);
});

test('Roar of the Crowd and Prime Time: more dealt and less taken, in a Full House alone', () => {
  const fight = inFight(['roar_of_the_crowd', 'prime_time']);
  const [foe] = fight.foes;
  const plain = [hit(fight, foe), hitMe(fight)];
  house(fight, true);
  near(hit(fight, foe) / plain[0], 1.15);
  near(hitMe(fight) / plain[1], 0.8, 0.05);
});

test('Sold Out makes the others half as strong again, and fills sooner', () => {
  const fight = inFight(['roar_of_the_crowd', 'sold_out']);
  const plain = hit(fight, fight.foes[0]);
  house(fight, true);
  near(hit(fight, fight.foes[0]) / plain, 1 + 0.15 * 1.5 + 0.15);
  const { full } = derive({ ...newSheet(), subscriberPerks: ['sold_out'] });
  assert.ok(full.sooner < 1);
  near(full.dealt, 0.15);
});

test('Sustained by Applause mends, and Crowd Surfing dodges for nothing', () => {
  const fight = inFight(['applause', 'crowd_surfing']);
  const { sim, me } = fight;
  const over = (full) => {
    me.body.hp = Math.round(me.body.maxHp / 2);
    const before = me.body.hp;
    for (let i = 0; i < 300; i += 1) house(fight, full);
    return (me.body.hp - before) / me.body.maxHp;
  };
  assert.equal(over(false), 0);
  assert.ok(me.body.dodgePrice() > 0);
  near(over(true), 0.05, 0.02);
  assert.equal(me.body.dodgePrice(), 0);
  house(fight, false);
  sim.game.step();
  assert.ok(me.body.dodgePrice() > 0);
});

test('Standing Ovation: cooldowns a quarter faster, and through hit pauses too', () => {
  for (const paused of [false, true]) {
    const fight = inFight(['standing_ovation']);
    const { sim, me } = fight;
    const over = (full) => {
      house(fight, full);
      me.cooldowns.walk_it_off = 60;
      for (let i = 0; i < 60; i += 1) {
        if (paused) sim.game.hitPause = 1;
        else Object.assign(me.audience, { excitement: full ? 40 : 0, viewers: full ? 1e6 : 0 });
        sim.game.step();
      }
      sim.game.hitPause = 0;
      return 60 - me.cooldowns.walk_it_off;
    };
    near(over(false), 1);
    near(over(true), 1.25);
  }
});

test('Flash Photography stuns whoever is near as it starts, once', () => {
  const fight = inFight(['flash_photography']);
  const { sim, me, foes } = fight;
  const [close, far] = foes;
  Object.assign(close, { x: me.body.x + 1, z: me.body.z });
  Object.assign(far, { x: me.body.x + 40, z: me.body.z });
  const stunned = heardBy(sim, 'statusApplied');
  house(fight, true);
  house(fight, true);
  const ids = stunned.filter(({ id }) => id === 'stunned').map(({ targetId }) => targetId);
  assert.ok(ids.includes(close.id) && !ids.includes(far.id));
  assert.equal(new Set(ids).size, ids.length);
});

test('Lightning Round strikes the nearest three every ten seconds of one', () => {
  const fight = inFight(['lightning_round']);
  const { sim, me, foes } = fight;
  foes.forEach((foe, i) => Object.assign(foe, { x: me.body.x + 1 + i * 0.2, z: me.body.z }));
  const bolts = heardBy(sim, 'gearWentOff');
  for (let i = 0; i < 60 * 9; i += 1) house(fight, true);
  assert.equal(bolts.length, 0);
  for (let i = 0; i < 60 * 12; i += 1) {
    foes.forEach((foe, n) => Object.assign(foe, { x: me.body.x + 1 + n * 0.2, z: me.body.z }));
    house(fight, true);
  }
  assert.equal(bolts.length, 2);
  assert.equal(bolts[0].type, 'shock');
  assert.ok(bolts[0].points.length >= 1 && bolts[0].points.length <= 3);
});

test('Merch Golem pays for who was watching as a room is cleared', () => {
  const paid = (perks, viewers) => {
    const { sim, me, id } = inFight(perks, { still: false });
    let gold = 0;
    const { spawnCoins } = sim.pickups;
    sim.pickups.spawnCoins = (x, z, count = 4, more = {}) => { gold += count * (more.value ?? 1); return spawnCoins.call(sim.pickups, x, z, count, more); };
    killMonsters(sim, id);
    me.audience.viewers = viewers;
    settle(sim);
    return gold;
  };
  assert.equal(paid(['merch_golem'], 1e9) - paid([], 1e9), 100, 'a hundred at most');
  const some = paid(['merch_golem'], 6000) - paid([], 6000);
  assert.ok(some > 20 && some < 35, `${some}`);
});

test('Stunt Insurance: the first hit of a fight does nothing, and the next one does', () => {
  const fight = inFight(['stunt_insurance']);
  const told = heardBy(fight.sim, 'hitWaived');
  assert.equal(hitMe(fight), 0);
  assert.equal(told.length, 1);
  assert.ok(hitMe(fight) > 0);
  assert.equal(told.length, 1);
  assert.ok(hitMe(inFight()) > 0);
});

test('Arcane Volume License takes a fifth off what costs MP, on the bar and in the bill', () => {
  const { me } = inFight(['volume_license']);
  const spell = skillById('cpr_probably');
  assert.equal(spell.pays, 'mp');
  assert.equal(costOf(spell, me.body), Math.round(spell.cost * 0.8));
  me.body.mp = Math.round(spell.cost * 0.8);
  assert.equal(canPay(spell, me), true);
  me.body.mp -= 1;
  assert.equal(canPay(spell, me), false);
  const swing = { pays: 'stamina', cost: 20 };
  assert.equal(costOf(swing, me.body), 20);
});

test('Meet and Greet doubles favor, and A Fourth Signature has room for one more', () => {
  const favor = (perks) => {
    const { sim, me } = inFight(perks);
    me.sheet = { ...me.sheet, sponsors: [{ id: 'vex', favor: 0, deliveries: 0 }] };
    sim.game.events.emit('evaded', { id: me.id });
    return me.sheet.sponsors[0].favor;
  };
  near(favor(['meet_and_greet']) / favor([]), 2);
  const sheet = { ...newSheet(), subscribers: 100000 };
  assert.equal(slotsOf(sheet), 3);
  assert.equal(slotsOf({ ...sheet, subscriberPerks: ['fourth_signature'] }), 4);
});

test('Cliffhanger draws twice the viewers to somebody nearly down', () => {
  const watched = (perks) => {
    const { sim, me } = inFight(perks);
    me.body.hp = 1;
    stepFor(sim, 6);
    return me.audience.viewers;
  };
  near(watched(['cliffhanger']) / watched([]), 2, 0.05);
});

test('Finale Clause is for bosses, and Household Name for everybody', () => {
  const dealt = (perks, boss) => {
    const fight = inFight(perks);
    fight.foes[0].boss = boss;
    return hit(fight, fight.foes[0]);
  };
  near(dealt(['finale_clause'], true) / dealt([], true), 1.25);
  near(dealt(['finale_clause'], false) / dealt([], false), 1);
  const plain = derive(newSheet()).mods.dealt;
  const known = derive({ ...newSheet(), subscriberPerks: ['household_name'] }).mods.dealt;
  for (const { attack } of Object.values(GEAR)) if (attack) near(known[attack.type], 1.15 * (plain[attack.type] ?? 1));
});

test('Tenth Caller readies every skill at the tenth kill', () => {
  const { sim, me } = inFight(['tenth_caller']);
  me.cooldowns.walk_it_off = 60;
  const kill = () => sim.game.events.emit('kill', { sourceId: me.id, targetId: 'none', kind: 'none', x: 0, z: 0, unpaid: false });
  for (let i = 0; i < 9; i += 1) kill();
  assert.ok(me.cooldowns.walk_it_off > 50);
  kill();
  assert.equal(me.cooldowns.walk_it_off, 0);
});

test('Renewed Again stands up once more a floor, alone or after the first', () => {
  const stands = (perks) => {
    const { sim, me } = inFight(perks);
    const stood = heardBy(sim, 'stoodUp');
    for (let i = 0; i < 4 && me.body.alive; i += 1) hitMe({ sim, me }, 1e6);
    return stood.length;
  };
  assert.deepEqual([[], ['renewed_again'], ['renewed_for_a_season', 'renewed_again']].map(stands), [0, 1, 2]);
});

test('the rest are what their records say', () => {
  const of = (id) => derive({ ...newSheet(), subscriberPerks: [id] });
  const plain = derive(newSheet());
  assert.equal(of('plot_armor').maxHp, Math.round(plain.maxHp * 1.1));
  assert.equal(of('syndication').mods.echo, 0.12);
  near(of('critical_acclaim').mods.crit, plain.mods.crit + 0.12);
  assert.equal(of('prop_department').itemSave, 0.25);
  assert.equal(of('directors_cut').mods.execute, 1.35);
  assert.equal(of('tour_boots').mods.walkMult, 1.1);
  assert.equal(of('cliffhanger').mods.lowHpDealt, 1.3);
});

test('a card says what a Full House perk does and in what', () => {
  for (const { perks } of MILESTONES.slice(5)) assert.match(perkFact(perks[0]), /Full House/);
});

test('a fight with every late perk replays to the same state', () => {
  const play = () => {
    const sim = createSim({ seed: 'late', map: 'office', ai: true });
    const me = local(sim);
    changeSheet(me.body.ctx, me, { ...me.sheet, subscribers: 900000, subscriberPerks: MILESTONES.map(({ perks }, i) => perks[i % perks.length]) });
    stepFor(sim, 45);
    return hashSim(sim);
  };
  assert.equal(play(), play());
});

test('Stunt Insurance is for whoever comes into the fight after a friend began it, too', () => {
  const { sim, id } = inFight(['stunt_insurance']);
  const friend = joinAt(sim, 'c2', 0, 0);
  changeSheet(friend.body.ctx, friend, { ...friend.sheet, subscriberPerks: ['stunt_insurance'] });
  assert.equal(friend.body.waived, false, 'it was not there as this one began');
  sim.game.events.emit('roomLive', { roomId: id });
  assert.equal(friend.body.waived, true);
});
