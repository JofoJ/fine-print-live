// The four sponsors who came to The Season second, the Endorsements, and who backs a run.
import test from 'node:test';
import assert from 'node:assert/strict';

import { RNG } from '../../src/core/rng.js';
import { pickAddendum } from '../../src/game/botSeason.js';
import { changeSheet } from '../../src/game/contestants.js';
import { ADDENDA, ADDENDUM_SPONSORS, HELD_SLOTS, JOINT, ENDORSEMENT, addendumById, arePartners, readAddendum } from '../../src/game/content/live/addenda.js';
import { ODD_KEYS } from '../../src/game/content/live/formats.js';
import { derive } from '../../src/game/derive.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { modsOf } from '../../src/game/power.js';
import { givenUp } from '../../src/game/price.js';
import { FLOOR_STOPS, SEASON_STOPS, drawSeason, mightOf, nextRoom } from '../../src/game/season.js';
import { drawAddenda } from '../../src/game/seasonRewards.js';
import { newSheet } from '../../src/game/sheet.js';
import { hasStatus } from '../../src/game/statuses.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor, withLoadout } from './helpers.mjs';

const holding = (...ids) => Object.fromEntries(ids.map((id) => [addendumById(id).slot, { id, rarity: id in ADDENDA ? 0 : JOINT }]));

/** An open room with a contestant who holds these, and what is hit and set off in it. */
function holder(ids, { sheet = {}, slots = null } = {}) {
  const sim = practiceSim();
  openRoom(sim);
  const me = local(sim);
  if (slots) withLoadout(sim, slots);
  changeSheet(me.body.ctx, me, { ...me.sheet, ...sheet, addenda: holding(...ids) });
  const seen = { hit: [], gearWentOff: [], crateLeft: [] };
  for (const [type, list] of Object.entries(seen)) sim.game.events.on(type, (event) => list.push(event));
  return { sim, me, hits: seen.hit, went: seen.gearWentOff, crates: seen.crateLeft };
}
const near = (value, wanted, within = 0.05) => assert.ok(Math.abs(value - wanted) <= within, `${value} is not ${wanted}`);
/** As if a fight began in the room they stand in. */
function live(sim) {
  sim.rooms.roomAt = () => ({ id: 0 });
  sim.game.events.emit('roomLive', { roomId: 0 });
}
const strike = ({ sim, me }, target, more = {}) => sim.combat.hurt(target, { amount: 100, type: 'blunt', source: me.body, x: 0, z: 0, ...more })?.damage ?? 0;
const cast = (sim) => sim.game.events.emit('skillCast', { id: 'c1', skillId: 'halt_mortal', slot: 0, x: 0, z: 0 });

test('five sponsors back a run, the one who was signed with among them, and each has a Joint Venture with another', () => {
  const met = new Set();
  for (let i = 0; i < 40; i += 1) {
    const sponsor = ADDENDUM_SPONSORS[i % 8];
    let run = drawSeason(`backers ${i}`, 1, { sponsor });
    const { backers } = run;
    assert.equal(backers[0], sponsor);
    assert.equal(new Set(backers).size, 5);
    for (const id of backers) assert.ok(backers.some((other) => arePartners(id, other)), id);
    while (run.stop + 1 < SEASON_STOPS) {
      for (const { reward } of run.contracts) if (reward.sponsor) { assert.ok(backers.includes(reward.sponsor)); met.add(reward.sponsor); }
      run = nextRoom(`backers ${i}`, { ...run, leaving: { seconds: 0, contract: 0 } });
    }
  }
  assert.equal(met.size, 8);
});

test('an Endorsement takes no slot, any number are held, and one at most is among three until the slots run out', () => {
  const endorsements = Object.values(ADDENDA).filter(({ endorsement }) => endorsement);
  assert.equal(endorsements.length, 24);
  for (const { id, slot } of endorsements) assert.deepEqual([slot, HELD_SLOTS[id], readAddendum({ id, rarity: 0 }).slot], [id, ENDORSEMENT, ENDORSEMENT]);
  const sheet = { ...newSheet('human'), addenda: holding('old_money', 'full_volume', 'more_of_you') };
  const { mods, maxHp } = derive(sheet);
  assert.deepEqual([mods.comboMult, mods.aoeMult], [1.15, 1.15]);
  near(maxHp / derive({ ...sheet, addenda: {} }).maxHp, 1.08, 0.01);
  for (let seed = 0; seed < 40; seed += 1) {
    const drawn = drawAddenda(new RNG(seed), 'murn', [{ interest: {}, addenda: {} }]);
    assert.equal(drawn.filter(({ id }) => ADDENDA[id].endorsement).length, 1);
    const full = Object.fromEntries(Object.values(ADDENDA).filter(({ sponsor, endorsement }) => sponsor === 'murn' && !endorsement).map(({ id, slot }) => [slot, { id, rarity: 2 }]));
    assert.equal(drawAddenda(new RNG(seed), 'murn', [{ interest: {}, addenda: full }]).length, 3, 'and then it is all of them');
  }
  assert.equal(givenUp({ addenda: holding('old_money') }).id, 'old_money', 'a door that asks for an Addendum takes one');
  const offers = [{ addendum: { id: 'old_money', rarity: 0 } }, { addendum: { id: 'loose_connection', rarity: 0 } }, { addendum: { id: 'damp_handshake', rarity: 2 } }];
  assert.equal(pickAddendum(offers, { addenda: holding('weight_of_gold') }), offers[1], 'a bot fills a slot first');
  assert.equal(pickAddendum(offers, { addenda: holding('weight_of_gold', 'recoil') }), offers[0], 'and then takes the Endorsement');
});

test('the Grubbs: a dodge leaves Poisoned behind, ailments make hits count for more, and a fight begins with a dose', () => {
  const bottle = holder(['dropped_bottle']);
  const foe = dummyAt(bottle.sim, 0.8, 0, 5000);
  press(bottle.sim, 'dodgePressed');
  stepFor(bottle.sim, 0.3);
  assert.ok(hasStatus(foe, 'poisoned'));
  const effects = holder(['side_effects']);
  const [well, ill] = [dummyAt(effects.sim, 1, 0, 5000), dummyAt(effects.sim, 0, 1, 5000)];
  for (const id of ['soaked', 'bleeding']) effects.sim.combat.applyStatus(ill, id, 5);
  near(strike(effects, ill) / strike(effects, well), 1.2, 0.02);
  const dose = holder(['morning_dose']);
  dose.me.body.hp = 10;
  live(dose.sim);
  stepFor(dose.sim, 1);
  near(dose.me.body.hp - 10, dose.me.body.maxHp * 0.06, 1);
});

test('Madame Ossuary: every enemy loses a share of its Health as a fight begins, and a boss a third of that', () => {
  const will = holder(['reading_of_the_will']);
  const [foe, boss] = [dummyAt(will.sim, 2, 0, 1000), dummyAt(will.sim, 0, 2, 1000)];
  boss.boss = true;
  live(will.sim);
  stepFor(will.sim, 1);
  assert.deepEqual([foe.hp, boss.hp], [880, 960]);
  const bone = holder(['bone_to_pick']);
  const [close, far] = [dummyAt(bone.sim, 1.5, 0, 5000), dummyAt(bone.sim, 3, 0, 5000)];
  press(bone.sim, 'dodgePressed');
  stepFor(bone.sim, 0.3);
  assert.deepEqual([hasStatus(close, 'bleeding'), hasStatus(far, 'bleeding')], [true, false], 'one bone, at the nearest');
});

test('Unit 7: a crate goes off a moment after the dodge that left it, and a crowd makes each hit count for more', () => {
  const door = holder(['left_on_the_doorstep']);
  const foe = dummyAt(door.sim, 0.8, 0, 5000);
  press(door.sim, 'dodgePressed');
  stepFor(door.sim, 0.6);
  assert.deepEqual([door.crates.length, door.went.length, foe.hp], [1, 0, 5000]);
  stepFor(door.sim, 0.5);
  assert.ok(door.went.length === 1 && foe.hp < 5000 && hasStatus(foe, 'burning'));
  const bulk = holder(['bulk_rate']);
  const first = dummyAt(bulk.sim, 1, 0, 50000);
  const alone = strike(bulk, first);
  for (let i = 0; i < 7; i += 1) dummyAt(bulk.sim, i, 3, 5000);
  near(strike(bulk, first) / alone, 1.3, 0.02);
  const gets = holder(['everyone_gets_one']);
  const all = Array.from({ length: 6 }, (_, i) => dummyAt(gets.sim, i - 3, 4, 5000));
  live(gets.sim);
  stepFor(gets.sim, 2);
  assert.ok(all.every((each) => hasStatus(each, 'burning')));
});

test('Murn: gold in hand is damage in a swing, and Flagged is what the rest leave', () => {
  const swing = (gold) => {
    const rich = holder(['weight_of_gold'], { sheet: { gold } });
    return strike(rich, dummyAt(rich.sim, 1, 0, 5000), { comboStep: 0 });
  };
  near(swing(200) / swing(0), 1.12, 0.02);
  near(swing(4000) / swing(0), 1.24, 0.02);
  const fee = holder(['late_fee']);
  const foes = [1, 2, 3].map((x) => dummyAt(fee.sim, x, 0, 5000));
  cast(fee.sim);
  stepFor(fee.sim, 0.3);
  assert.deepEqual(foes.map((foe) => hasStatus(foe, 'flagged')), [true, true, false]);
  const balance = holder(['opening_balance']);
  const foe = dummyAt(balance.sim, 5, 0, 5000);
  live(balance.sim);
  stepFor(balance.sim, 1);
  assert.ok(hasStatus(foe, 'flagged'));
});

test('the new Joint Ventures each do what they say', () => {
  const bone = holder(['cut_to_the_bone']);
  const cut = dummyAt(bone.sim, 1, 0, 5000);
  strike(bone, cut);
  assert.ok(!hasStatus(cut, 'bleeding'));
  strike(bone, cut, { crit: true });
  assert.ok(hasStatus(cut, 'bleeding'));

  const tax = holder(['estate_tax']);
  const [low, boss] = [dummyAt(tax.sim, 1, 0, 1000), dummyAt(tax.sim, 0, 1, 1000)];
  boss.boss = true;
  for (const each of [low, boss]) { each.hp = 210; strike(tax, each); }
  assert.deepEqual([low.alive, boss.alive], [false, true]);

  const steam = (ids) => {
    const cooker = holder(ids);
    const wet = dummyAt(cooker.sim, 1, 0, 5000);
    cooker.sim.combat.applyStatus(wet, 'soaked', 5);
    return strike(cooker, wet, { type: 'fire' });
  };
  near(steam(['pressure_cooker']) / steam([]), 2, 0.05);

  const leak = holder(['gas_leak', 'recoil']);
  const choking = dummyAt(leak.sim, 0.8, 0, 5000);
  press(leak.sim, 'dodgePressed');
  stepFor(leak.sim, 0.3);
  assert.ok(hasStatus(choking, 'poisoned'));

  const twice = holder(['buy_one_get_one', 'opening_salvo']);
  dummyAt(twice.sim, 3, 0, 5000);
  live(twice.sim);
  stepFor(twice.sim, 2);
  assert.equal(twice.went.length, 2, 'one enemy, and two shells on it');

  const mended = (fighting) => {
    const { sim, me: { body } } = holder(['bedside_manner']);
    sim.rooms.countsAsLive = () => fighting;
    body.hp = 10;
    sim.combat.applyStatus(body, 'shielded', 4, { source: body });
    stepFor(sim, 4.2);
    return (body.hp - 10) / body.maxHp;
  };
  near(mended(true), 0.06, 0.02);
  assert.equal(mended(false), 0, 'and there is no mending outside a fight');
});

/** The Encore of whoever holds this, in a room with these about, until it is over. */
function encoreOf(id, foes, sheet = {}) {
  const act = holder([id], { sheet });
  const targets = foes.map(([x, z, hp = 5000]) => { const foe = dummyAt(act.sim, x, z, 5000); foe.hp = hp; return foe; });
  act.sim.rooms.countsAsLive = () => true;
  act.me.encore.charge = 1;
  press(act.sim, 'encorePressed');
  stepFor(act.sim, 4);
  assert.equal(act.me.encore.act, null, 'it ended');
  return { ...act, targets, lost: targets.map((foe, i) => (foes[i][2] ?? 5000) - foe.hp) };
}

test('the new Encores: Last Orders mends, Final Viewing takes more from the hurt, Bulk Delivery is two dozen, Hostile Takeover goes by gold', () => {
  const orders = holder(['last_orders']);
  orders.sim.rooms.countsAsLive = () => true;
  orders.me.body.hp = 10;
  orders.me.encore.charge = 1;
  const foe = dummyAt(orders.sim, 2, 0, 5000);
  press(orders.sim, 'encorePressed');
  stepFor(orders.sim, 1);
  assert.ok(orders.me.body.hp >= 10 + orders.me.body.maxHp * 0.2 - 1 && hasStatus(foe, 'poisoned'));

  const viewing = encoreOf('final_viewing', [[3, 0], [0, 3, 2500]]);
  const first = (act, target) => act.hits.find(({ targetId, dot }) => targetId === target.id && !dot).damage;
  near(first(viewing, viewing.targets[1]) / first(viewing, viewing.targets[0]), 1.5, 0.03);

  const delivery = encoreOf('bulk_delivery', [[3, 0], [0, 3], [3, 3]]);
  assert.ok(delivery.hits.filter(({ dot }) => !dot).length >= 18, 'six at each');

  const broke = encoreOf('hostile_takeover', [[3, 0]]);
  const rich = encoreOf('hostile_takeover', [[3, 0]], { gold: 400 });
  near(rich.lost[0] / broke.lost[0], 2, 0.05);
});

test('monsters are tougher and hit harder on each floor of a season, and not on the show’s floors', () => {
  const sim = practiceSim({});
  const [me] = sim.game.contestants;
  const meets = (floor) => {
    sim.game.season = floor ? { ...drawSeason('might', 1), stop: (floor - 1) * FLOOR_STOPS.length } : null;
    const monster = sim.floor.enemies.spawnEnemy('intern', { x: 0, z: 0 });
    Object.assign(me.body, { hp: me.body.maxHp, hurtInvuln: 0 });
    const { damage } = sim.combat.hurt(me.body, { amount: 20, type: 'blunt', source: sim.floor.enemies.enemies.get(monster.id) });
    sim.game.season = null;
    return [monster.maxHp / LIVE_MONSTERS.intern.hp, damage];
  };
  const [show, first, second, third] = [0, 1, 2, 3].map(meets);
  assert.deepEqual(show, first);
  assert.ok(first[0] < second[0] && second[0] < third[0], 'Health');
  assert.ok(first[1] < second[1] && second[1] < third[1], 'hits');
  const last = { stop: SEASON_STOPS - 1 };
  assert.ok(mightOf(last, true).health < mightOf(last, false).health, 'a boss goes up by less');
});

test('no field of a perk means one thing in an Addendum and another in odd gear', () => {
  const fields = new Set(Object.values(ADDENDA).flatMap(({ perks }) => perks).flatMap((perk) => Object.keys(perk)));
  assert.ok(fields.has('perFoe') && ODD_KEYS.includes('crowded'));
  assert.deepEqual(ODD_KEYS.filter((key) => fields.has(key)), []);
  assert.deepEqual(ODD_KEYS.filter((key) => key in modsOf(null)), []);
});
