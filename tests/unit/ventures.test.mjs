import test from 'node:test';
import assert from 'node:assert/strict';

import { RNG } from '../../src/core/rng.js';
import { pickAddendum } from '../../src/game/botSeason.js';
import { changeSheet } from '../../src/game/contestants.js';
import {
  ADDENDA, ADDENDUM_SPONSORS, HELD_SLOTS, JOINT, JOINT_VENTURES, addendumById, readAddendum, venturesFor,
} from '../../src/game/content/live/addenda.js';
import { drawUpgrades, drawWithVenture } from '../../src/game/seasonRewards.js';
import { newSheet } from '../../src/game/sheet.js';
import { hasStatus } from '../../src/game/statuses.js';
import { changeWords } from '../../src/shell/deskWords.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor, withLoadout } from './helpers.mjs';

const holding = (...ids) => Object.fromEntries(ids.map((id) => [addendumById(id).slot, { id, rarity: id in ADDENDA ? 0 : JOINT }]));

/** An open room with a contestant who holds these, and what is hit and set off in it. */
function holder(ids, slots = null) {
  const sim = practiceSim();
  openRoom(sim);
  const me = local(sim);
  if (slots) withLoadout(sim, slots);
  changeSheet(me.body.ctx, me, { ...me.sheet, addenda: holding(...ids) });
  const seen = { hit: [], combo: [], gearWentOff: [] };
  for (const [type, list] of Object.entries(seen)) sim.game.events.on(type, (event) => list.push(event));
  return { sim, me, hits: seen.hit, combos: seen.combo, went: seen.gearWentOff };
}
const near = (value, wanted, within = 0.05) => assert.ok(Math.abs(value - wanted) <= within, `${value} is not ${wanted}`);
/** Roll, and be hit in the middle of it. */
function slipThrough(sim, me) {
  press(sim, 'dodgePressed');
  stepFor(sim, 0.12);
  assert.equal(sim.combat.hurt(me.body, { amount: 5, type: 'blunt', x: 1, z: 0 }), null);
}

test('there are thirteen Joint Ventures, three or more for every sponsor, each of two sponsors who give Addenda', () => {
  const all = Object.values(JOINT_VENTURES);
  assert.equal(all.length, 13);
  assert.equal(new Set(all.map(({ sponsors }) => [...sponsors].sort().join())).size, 13);
  for (const id of ADDENDUM_SPONSORS) assert.ok(all.filter(({ sponsors }) => sponsors.includes(id)).length >= 3, id);
  for (const { id, name, sponsors, does, aside } of all) {
    assert.ok(name.length <= 22 && does.endsWith('.') && aside, id);
    assert.ok(sponsors.length === 2 && sponsors.every((each) => ADDENDUM_SPONSORS.includes(each)), id);
    assert.ok(!(id in ADDENDA), id);
    assert.deepEqual([readAddendum({ id, rarity: JOINT }).kind, readAddendum({ id, rarity: JOINT }).rarity], [HELD_SLOTS.venture, 'joint']);
  }
  assert.deepEqual(changeWords({ id: 'after_you', rarity: JOINT }), { tag: 'new', text: 'Takes no slot of yours. One a run.' });
});

test('one is offered by either sponsor to whoever holds an Addendum of both, and once a run', () => {
  const sheet = (...ids) => ({ ...newSheet('human'), interest: {}, addenda: holding(...ids) });
  const ids = (sponsor, ...sheets) => venturesFor(sponsor, sheets).map(({ id }) => id);
  assert.deepEqual(ids('duchess', sheet('damp_handshake')), []);
  assert.deepEqual(ids('duchess', sheet('damp_handshake', 'missed_appointment')), ['slippery_when_grounded']);
  assert.deepEqual(ids('vex', sheet('damp_handshake', 'missed_appointment')), ['slippery_when_grounded']);
  assert.deepEqual(ids('kindly_void', sheet('damp_handshake', 'missed_appointment')), []);
  assert.deepEqual(ids('duchess', sheet('damp_handshake', 'missed_appointment', 'after_you')), [], 'it has one');
  assert.deepEqual(ids('duchess', sheet('damp_handshake', 'missed_appointment'), sheet('damp_handshake')), [], 'it has to suit everyone');
  for (let seed = 0; seed < 20; seed += 1) {
    const drawn = drawWithVenture(new RNG(seed), 'duchess', [sheet('damp_handshake', 'missed_appointment', 'opening_salvo')]);
    assert.equal(drawn.length, 3);
    assert.ok(['slippery_when_grounded', 'resonant_frequency'].includes(drawn[2].id) && drawn[2].rarity === JOINT);
    assert.ok(drawn.slice(0, 2).every(({ id }) => id in ADDENDA));
  }
  assert.deepEqual(drawUpgrades(new RNG(1), [sheet('after_you')]), [], 'and nothing raises it');
});

test('a bot signs for one before anything it has a slot filled for', () => {
  const offers = [{ addendum: { id: 'recoil', rarity: 2 } }, { addendum: { id: 'after_you', rarity: JOINT } }];
  assert.equal(pickAddendum(offers, { addenda: holding('polite_absence') }), offers[1]);
});

test('Slippery When Grounded: a dodge through an attack Soaks those near, and the next hit alone is shock', () => {
  const { sim, me, hits, combos, went } = holder(['slippery_when_grounded']);
  const close = dummyAt(sim, 0, 2.5, 5000);
  const far = dummyAt(sim, 0, 7, 5000);
  press(sim, 'dodgePressed');
  stepFor(sim, 1.5);
  assert.ok(!hasStatus(close, 'soaked') && me.body.charged === null, 'not for a dodge through nothing');
  me.body.setPosition(0, 0);
  slipThrough(sim, me);
  sim.game.step();
  assert.ok(hasStatus(close, 'soaked') && !hasStatus(far, 'soaked'));
  assert.deepEqual(went.map(({ on, type }) => [on, type]), [['evaded', 'shock']]);
  const strike = () => sim.combat.hurt(close, { amount: 10, type: 'blunt', source: me.body, x: 0, z: 0 });
  strike();
  strike();
  assert.deepEqual(hits.map(({ type }) => type), ['shock', 'blunt']);
  assert.deepEqual(combos.map(({ id }) => id), ['conducted']);
});

test('Resonant Frequency: what an Addendum sets off is shock, and conducts, and so does an Encore', () => {
  const roll = (ids) => {
    const { sim, hits, combos } = holder(ids);
    const dummy = dummyAt(sim, 0.8, 0, 5000);
    sim.combat.applyStatus(dummy, 'soaked', 5);
    press(sim, 'dodgePressed');
    stepFor(sim, 0.4);
    return { type: hits[0].type, damage: hits[0].damage, combos: combos.map(({ id }) => id) };
  };
  const alone = roll(['recoil']);
  const joint = roll(['recoil', 'resonant_frequency']);
  assert.deepEqual([alone.type, alone.combos, joint.type, joint.combos], ['blunt', [], 'shock', ['conducted']]);
  near(joint.damage / alone.damage, 1.5);
  assert.equal(holder(['resonant_frequency']).me.derived.burstType, 'shock');
});

test('After You: a hit readies the next dodge, which costs nothing and goes half as far again', () => {
  const gone = (ids, hurt) => {
    const { sim, me } = holder(ids);
    const { body } = me;
    if (hurt) {
      body.dodgeCooldown = 5;
      sim.combat.hurt(body, { amount: 5, type: 'blunt', x: 0, z: -1 });
      stepFor(sim, 1);
    }
    Object.assign(body, { x: 0, z: 0, vx: 0, vz: 0, facing: Math.PI / 2 });
    const { stamina } = body;
    press(sim, 'dodgePressed');
    sim.game.step();
    const paid = stamina - body.stamina;
    while (body.dodge) sim.game.step();
    return { paid, way: Math.hypot(body.x, body.z), owed: body.freeRoll };
  };
  const plain = gone([], false);
  const free = gone(['after_you'], true);
  assert.ok(plain.paid > 0);
  assert.equal(gone(['after_you'], false).paid, plain.paid, 'it takes a hit');
  assert.deepEqual([free.paid, free.owed], [0, 0]);
  near(free.way / plain.way, 1.5);
});

test('Come Closer: one pulled in takes double from the next blast or skill, not from a swing, for 4 seconds', () => {
  const { sim, me } = holder(['come_closer']);
  const dummy = dummyAt(sim, 0, 3, 1e6);
  const { combat } = sim;
  const strike = (more = {}) => combat.hurt(dummy, { amount: 100, type: 'blunt', source: me.body, x: 0, z: 0, ...more }).damage;
  const pull = () => { combat.pulled[`${me.id} ${dummy.id}`] = combat.time; };
  const plain = strike();
  pull();
  assert.equal(strike({ comboStep: 0 }), plain);
  near(strike() / plain, 2);
  assert.equal(strike(), plain, 'once');
  pull();
  const blast = { proc: true, spread: true };
  near(strike(blast) / strike(blast), 2);
  pull();
  stepFor(sim, 4.1);
  assert.equal(strike(), plain);
});

test('and a pull is what the skills and Addenda that pull do', () => {
  const { sim, me } = holder(['gentle_suggestion', 'come_closer'], ['halt_mortal', null, null, null]);
  dummyAt(sim, 0, 1.4, 1e6);
  const marks = () => Object.keys(sim.combat.pulled).length;
  me.body.mp = me.body.maxMp;
  let seen = 0;
  for (let i = 0; i < 400 && !seen; i += 1) { press(sim, 'attackPressed'); sim.game.step(); seen = marks(); }
  assert.equal(seen, 1);
});
