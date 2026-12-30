// The Other Host: his crowd, his Wheel, and the lights that he gives away. otherHost.js. His moves are in bookedMonsters.test.

import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAttack } from '../../src/game/attacks.js';
import { propWorth } from '../../src/game/botShow.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { LIGHT_RADIUS, WHEEL, canKnock, comesTo, isLit } from '../../src/game/otherHost.js';
import { propsNear } from '../../src/game/stageProps.js';
import { hashSim } from '../../src/game/stateHash.js';
import { stepFor } from './helpers.mjs';
import { STEP, duel, only, windUp } from './monsterHelpers.mjs';

const { most: MOST, his: HIS, theirs: THEIRS, again: AGAIN, slows: SLOWS, lights: LIGHTS } = LIVE_MONSTERS.the_other_host.hosts;
const TOLD = ['applause', 'crowdHis', 'crowdYours', 'wheelSpun', 'wheelKnocked', 'wheelStopped', 'lightsGiven', 'summoned'];

/** Him, awake, doing nothing, with the contestant this far off. */
function stage({ gap = 6, seed } = {}) {
  const { sim, body, enemy: host, spawn, landed } = duel('the_other_host', { gap, seed });
  const told = [];
  for (const name of TOLD) sim.game.events.on(name, (event) => told.push({ ...event, name }));
  only(host);
  stepFor(sim, 0.2);
  assert.ok(host.aggro);
  const names = (name) => told.filter((event) => event.name === name);
  const pass = (seconds) => { for (let i = 0; i < seconds * 60; i += 1) { only(host); stepFor(sim, STEP); } };
  const combo = () => sim.game.events.emit('combo', { sourceId: body.id, targetId: host.id, name: 'test' });
  const hit = () => sim.game.events.emit('contestantHit', { id: body.id, sourceId: host.id, damage: 1 });
  return { sim, body, host, spawn, landed, names, pass, combo, hit };
}
const taken = (sim, host, body) => { const { hp } = host; sim.combat.hurt(host, { amount: 100, type: 'toxic', x: body.x, z: body.z, source: body, bypassGuard: true }); return hp - host.hp; };

// ---- The crowd ----------------------------------------------------------------

test('the crowd goes one way for a combo and the other for a hit, and not for the same twice in a moment', () => {
  const { host, combo, hit, pass } = stage();
  combo();
  combo();
  assert.equal(host.show.applause, 1);
  pass(AGAIN + 0.1);
  combo();
  assert.equal(host.show.applause, 2);
  hit();
  assert.equal(host.show.applause, 1);
});

test('a roll through something counts, and one from something of nobody\'s here does not', () => {
  const { sim, body, host } = stage();
  sim.game.events.emit('evaded', { id: body.id, sourceId: 'nobody' });
  assert.equal(host.show.applause, 0);
  sim.game.events.emit('evaded', { id: body.id, sourceId: host.id });
  assert.equal(host.show.applause, 1);
});

test('all for him, he is hurt by a third less for a while, and then it begins again', () => {
  const { sim, body, host, hit, pass, names } = stage();
  const usual = taken(sim, host, body);
  for (let i = 0; i < MOST; i += 1) { hit(); pass(AGAIN + 0.05); }
  assert.equal(names('crowdHis').length, 1);
  assert.ok(Math.abs(taken(sim, host, body) - usual * HIS) <= 1);
  pass(THEIRS);
  assert.equal(host.show.applause, 0);
  assert.equal(taken(sim, host, body), usual);
});

test('all for them, he takes a bow and is open for as long as it lasts', () => {
  const { sim, body, host, combo, pass, names } = stage();
  const usual = taken(sim, host, body);
  for (let i = 0; i < MOST; i += 1) { combo(); if (i < MOST - 1) pass(AGAIN + 0.05); }
  pass(0.8);
  assert.equal(names('crowdYours').length, 1);
  assert.deepEqual([host.move, host.state, host.show.applause], ['takes_his_bow', 'recover', 0]);
  assert.equal(taken(sim, host, body), Math.round(usual * LIVE_MONSTERS.the_other_host.bows.softer));
  combo();
  assert.equal(host.show.applause, 0, 'nobody claps through it');
  pass(6);
  assert.equal(taken(sim, host, body), usual);
});

test('a star that is beaten is worth two', () => {
  const { sim, body, host, spawn } = stage();
  const star = spawn('nightly_hoofer', { x: 4, z: 2 });
  sim.combat.hurt(star, { amount: 1e7, type: 'blunt', x: body.x, z: body.z, source: body, bypassGuard: true });
  assert.equal(host.show.applause, 2);
});

// ---- The Wheel ------------------------------------------------------------------

/** Spin it, and have it on its way to stop at this one. */
function spun(setting, id) {
  const { sim, host } = setting;
  host.hp = Math.min(host.hp, host.maxHp - 1); // He has no use for it before the fight has begun.
  windUp(sim, host, 'round_it_goes');
  for (let i = 0; i < 240 && host.show.wheel.phase !== 'slowing'; i += 1) stepFor(sim, STEP);
  const { wheel } = host.show;
  const at = WHEEL.findIndex((each) => each.id === id);
  wheel.to += (((at - comesTo(wheel)) % 4) + 4) % 4 * (Math.PI / 2);
  assert.equal(WHEEL[comesTo(wheel)].id, id);
  return wheel;
}

test('it stands behind him, slows in plain sight, and stops at what it was on its way to', () => {
  const setting = stage();
  const { host, names, pass } = setting;
  const wheel = spun(setting, 'refreshments');
  assert.ok(Math.hypot(wheel.x - host.homeX, wheel.z - host.homeZ) > 3);
  let last = wheel.angle;
  let pace = Infinity;
  for (let i = 0; i < 6; i += 1) {
    pass(SLOWS / 8);
    assert.ok(wheel.angle > last && wheel.angle - last < pace + 1e-6);
    [pace, last] = [wheel.angle - last, wheel.angle];
  }
  pass(SLOWS / 2);
  assert.equal(names('wheelStopped')[0].prize, 'refreshments');
});

test('what it stops at happens to everybody, him as well', () => {
  const mended = stage();
  Object.assign(mended.body, { hp: mended.body.maxHp / 2 });
  mended.host.hp = Math.round(mended.host.maxHp * 0.8);
  const [bodyWas, hostWas] = [mended.body.hp, mended.host.hp];
  spun(mended, 'refreshments');
  mended.pass(SLOWS + 0.2);
  assert.ok(mended.body.hp > bodyWas && mended.host.hp > hostWas);

  const wet = stage();
  spun(wet, 'bucket');
  wet.pass(SLOWS + 0.2);
  assert.ok(wet.body.statuses.soaked && wet.host.statuses.soaked);

  const loud = stage();
  spun(loud, 'more_feeling');
  loud.pass(SLOWS + 0.2);
  assert.ok(loud.body.statuses.hyped && loud.host.statuses.hyped);

  const pie = stage();
  spun(pie, 'custard');
  pie.pass(SLOWS + 0.2);
  assert.equal(pie.sim.fields.zones.filter(({ skillId }) => skillId === 'custard').length, 2);
  const { hp } = pie.host;
  const before = pie.landed.length;
  pie.pass(1.4);
  assert.ok(pie.landed.length > before && pie.host.hp < hp);
});

test('a blow at the Wheel knocks it on by one, once, and only as it slows', () => {
  const setting = stage();
  const { body, host, names, pass } = setting;
  assert.equal(canKnock(host.show), false);
  const wheel = spun(setting, 'custard');
  body.setPosition(wheel.x, wheel.z + 1.4, Math.PI);
  assert.ok(propWorth(host.roomId ?? null, body, [host]), 'the bot would sooner not have custard');
  const swing = () => resolveAttack(body.ctx, {
    source: body, record: { id: 'swing', hits: 'foes', shape: { kind: 'circle', range: 0, radius: 1.5 }, effects: [{ kind: 'damage', type: 'blunt', amount: 1 }] },
    origin: { x: body.x, z: body.z }, facing: body.facing,
  });
  swing();
  swing();
  assert.equal(names('wheelKnocked').length, 1);
  assert.equal(WHEEL[comesTo(wheel)].id, 'more_feeling');
  assert.equal(propWorth(host.roomId ?? null, body, [host]), null);
  pass(SLOWS + 0.2);
  assert.equal(names('wheelStopped')[0].prize, 'more_feeling');
  assert.equal(propsNear(host).length, 0);
});

// ---- The lights ------------------------------------------------------------------

test('at half his Health he gives the lights away, and one that is left is always on him', () => {
  const { sim, body, host, names } = stage();
  sim.combat.hurt(host, { amount: host.maxHp * 0.55, type: 'blunt', x: body.x, z: body.z, source: body, bypassGuard: true, dot: true });
  for (let i = 0; i < 60 * 8 && !host.show.dark; i += 1) stepFor(sim, STEP);
  assert.deepEqual([host.show.dark, names('lightsGiven').length, host.show.lights.length], [true, 1, LIGHTS]);
  for (let i = 0; i < 240; i += 1) { stepFor(sim, STEP); assert.ok(Math.hypot(host.show.lights[0].x - host.x, host.show.lights[0].z - host.z) < 0.3); }
  assert.equal(isLit(host.show, host), true);
  assert.equal(isLit(host.show, { x: host.x + 40, z: host.z }), false);
});

test('in the light what they do counts twice', () => {
  const { host, body, combo } = stage();
  Object.assign(host.show, { dark: true, lights: [{ x: body.x, z: body.z }] });
  assert.ok(LIGHT_RADIUS > 1);
  combo();
  assert.equal(host.show.applause, 2);
});

test('the same seed has the same show', () => {
  const run = () => { const { sim, host } = stage({ gap: 4, seed: 'show' }); host.cooldowns = {}; stepFor(sim, 15); return hashSim(sim); };
  assert.equal(run(), run());
});
