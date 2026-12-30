// The gear of Floor 15: what is its alone. What every floor's has in common is asked in
// buildGear.test.mjs and crateGear.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';

import { GEAR, PERKS } from '../../src/game/content/index.js';
import { BOOKED_ATTACKS, BOOKED_PERKS, BOOKED_PIECES, BOOKED_WEAPONS } from '../../src/game/content/live/bookedGear.js';
import { ODD_KEYS } from '../../src/game/content/live/formats.js';
import { changeSheet } from '../../src/game/contestants.js';
import { derive } from '../../src/game/derive.js';
import { PRIZES } from '../../src/game/oddPerks.js';
import { addGear, sheetAtLevel, wearNew } from '../../src/game/sheet.js';
import { hashSim } from '../../src/game/stateHash.js';
import { rateOf } from '../../src/game/swings.js';
import { gearLines } from '../../src/shell/panels/words.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor } from './helpers.mjs';

const sum = (stats) => Object.values(stats).reduce((all, each) => all + each, 0);
const ALL = [...BOOKED_PIECES, ...Object.values(BOOKED_WEAPONS)];
const FAR = 9e6;

/** An open room with a contestant of level 61 that wears these, and lists of what goes off. */
function wearer(...ids) {
  const sim = practiceSim();
  openRoom(sim);
  sim.combat.rng = null; // No critical hits, so that one hit is worth what the next is.
  const me = local(sim);
  const sheet = sheetAtLevel({ race: 'human', cls: 'electrician', level: 61 });
  changeSheet(me.body.ctx, me, ids.reduce((so, id) => wearNew(addGear(so, id), id, { swap: true }).sheet, { ...me.sheet, ...sheet }));
  me.body.hp = me.body.maxHp;
  me.body.mp = me.body.maxMp;
  const seen = { zoneSpawned: [], gearWentOff: [], hit: [], applauded: [], sentBack: [], wheelWon: [] };
  for (const [name, list] of Object.entries(seen)) sim.game.events.on(name, (event) => list.push(event));
  return { sim, me, seen };
}
const strike = (sim, me, target, amount = 1000) => sim.combat.hurt(target, { amount, type: 'blunt', source: me.body, x: 0, z: 0, bypassGuard: true });
/** Somebody hits the contestant, whose own time of not being hit is over. */
function struck(sim, me, amount, more = {}) {
  me.body.hurtInvuln = 0;
  return sim.combat.hurt(me.body, { amount, type: 'blunt', x: me.body.x, z: me.body.z + 1, bypassGuard: true, ...more })?.damage;
}
const cast = (sim, { x, z } = { x: 0, z: 0 }, aim = { aimX: 0, aimZ: 3 }) => sim.game.events.emit('skillCast', { id: 'c1', skillId: 'forked_lightning', slot: 0, x, z, ...aim });
const near = (value, wanted, by = 0.02) => assert.ok(Math.abs(value - wanted) <= by, `${value}, and not ${wanted}`);

test('eleven pieces and a weapon, all live, with one epic for the last room', () => {
  assert.equal(ALL.length, 12);
  assert.deepEqual(BOOKED_PIECES.filter(({ rarity }) => rarity === 'epic').map(({ id }) => id), ['prize_wheel']);
  assert.equal(BOOKED_PIECES.filter(({ rarity }) => rarity === 'rare').length, 8, 'one for the crate of each of the eight places');
  assert.equal(new Set(ALL.map(({ perk }) => perk)).size, 12);
  for (const { id, name, perk } of ALL) {
    assert.ok(GEAR[id].live && name.length <= 26, id);
    assert.ok(PERKS[perk].live && gearLines(id).some((line) => PERKS[perk].text.startsWith(line)), id);
    assert.ok(PERKS[perk].text.length <= 145, `${id}: ${PERKS[perk].text.length}`);
  }
  const names = Object.values(GEAR).filter(({ live }) => live).map(({ name }) => name);
  for (const { name } of ALL) assert.equal(names.filter((other) => other === name).length, 1, name);
});

test('six do what nothing did before them, one key each, and no perk has the keys of an older one', () => {
  const NEW = ['applause', 'firsts', 'lap', 'other', 'sendback', 'wheel'];
  const odd = Object.values(BOOKED_PERKS).flatMap((perk) => Object.keys(perk).filter((key) => ODD_KEYS.includes(key)));
  assert.deepEqual(odd.sort(), [...NEW, 'swingHaste'].sort());
  const shapeOf = ({ id: _id, name: _name, text: _text, live: _live, triggers = [], leaves = [], ...rest }) => [
    ...Object.keys(rest), ...triggers.map(({ on, bolts }) => `${on}${bolts ? ' bolts' : ''}`), ...leaves.map(({ id }) => id),
  ].sort().join();
  const mine = ALL.map(({ perk }) => perk);
  const older = Object.values(GEAR).filter(({ perk }) => perk && !mine.includes(perk)).map(({ perk }) => PERKS[perk]);
  for (const perk of older) assert.ok(!NEW.some((key) => perk[key]) && !mine.some((id) => PERKS[id].name === perk.name), perk.id);
  for (const id of mine) assert.ok(!older.some((perk) => shapeOf(perk) === shapeOf(PERKS[id])), `${id} is an older perk again`);
});

test("no piece is a longer step from Floor 14 than Floor 14's were from Floor 13", () => {
  const most = (floor, rarity, isWeapon) => Math.max(...Object.values(GEAR)
    .filter((gear) => gear.floor === floor && !gear.exclusive && !gear.keepsake && gear.rarity === rarity && Boolean(gear.attack) === isWeapon).map(({ stats }) => sum(stats)));
  for (const [rarity, isWeapon] of [['uncommon', false], ['rare', false], ['epic', false], ['rare', true]]) {
    const [before, last, now] = [13, 14, 15].map((floor) => most(floor, rarity, isWeapon));
    assert.ok(now - last <= last - before && now > last, `${rarity}: ${before}, ${last}, ${now}`);
  }
});

test('the scissors: within a tenth of the hatpin, and each enemy a swing hits shortens cooldowns once', () => {
  const own = rateOf({ ...BOOKED_ATTACKS.ribbon_scissors, type: 'sharp' });
  const best = rateOf(GEAR.titan_hatpin.attack);
  assert.ok(own >= best * 0.95 && own <= best * 1.1, `${own}, ${best}`);
  const { sim, me, seen } = wearer('ribbon_scissors');
  dummyAt(sim, 0, 1, FAR);
  dummyAt(sim, 0.3, 1, FAR);
  me.cooldowns.forked_lightning = 9;
  press(sim, 'attackPressed');
  let steps = 0; // A cooldown stands still while a hit is felt.
  for (let before = 9, i = 0; i < 30; i += 1) {
    sim.game.step();
    if (me.cooldowns.forked_lightning < before) steps += 1;
    before = me.cooldowns.forked_lightning;
  }
  assert.equal(seen.hit.length, 4, 'both, twice');
  near(me.cooldowns.forked_lightning, 9 - steps / 60 - 2 * 0.05, 0.02);
});

test('the crown: a fifth more to anybody but the one hit last', () => {
  const { sim, me } = wearer('runner_up_crown');
  const [one, two] = [dummyAt(sim, 0, 3, FAR), dummyAt(sim, 1, 3, FAR)];
  const first = strike(sim, me, one).damage;
  const again = strike(sim, me, one).damage;
  near(first / again, 1.2);
  assert.equal(strike(sim, me, two).damage, first);
  assert.equal(strike(sim, me, one).damage, first);
  assert.equal(strike(sim, me, one).damage, again);
});

test('the ribbon: the first hit on each enemy is harder and takes a second off, once for each', () => {
  const { sim, me } = wearer('first_ribbon');
  const [one, two] = [dummyAt(sim, 0, 3, FAR), dummyAt(sim, 1, 3, FAR)];
  me.cooldowns.forked_lightning = 9;
  const first = strike(sim, me, one).damage;
  assert.equal(me.cooldowns.forked_lightning, 8);
  near(first / strike(sim, me, one).damage, 1.45);
  assert.equal(me.cooldowns.forked_lightning, 8);
  strike(sim, me, two);
  assert.equal(me.cooldowns.forked_lightning, 7);
  one.alive = false;
  stepFor(sim, 0.1);
  assert.deepEqual(sim.oddPerks.met.c1, [two.id], 'nobody is kept on the list who is gone');
});

test('the applause: three in one moment, and not three in a row', () => {
  const { sim, me, seen } = wearer('canned_applause');
  const foes = [0, 1, 2].map((x) => dummyAt(sim, x, 3, FAR));
  const { maxHp } = me.body;
  me.body.hp = Math.round(maxHp / 2);
  me.body.mp = 0;
  for (const foe of foes) {
    strike(sim, me, foe);
    stepFor(sim, 0.4);
  }
  for (let i = 0; i < 5; i += 1) strike(sim, me, foes[0]);
  assert.equal(seen.applauded.length, 0);
  stepFor(sim, 0.4);
  const { hp, mp } = me.body;
  foes.forEach((foe) => strike(sim, me, foe));
  assert.equal(seen.applauded.length, 1);
  near(me.body.hp - hp, maxHp * 0.03, 1);
  near(me.body.mp - mp, 8, 0.01);
  foes.forEach((foe) => strike(sim, me, foe));
  assert.equal(seen.applauded.length, 1, 'not again at once');
  stepFor(sim, 2.1);
  foes.forEach((foe) => strike(sim, me, foe));
  assert.equal(seen.applauded.length, 2);
});

test('the boots: a mark where the skill was used, and a blast there for whoever goes and comes back', () => {
  const { sim, me, seen } = wearer('victory_boots');
  const foe = dummyAt(sim, 0, 3, FAR);
  const at = (x, z) => { me.body.setPosition(x, z, 0); stepFor(sim, 0.05); };
  at(0, 0);
  me.body.mp = 0;
  cast(sim);
  assert.deepEqual(seen.zoneSpawned.map(({ skillId, x, z }) => [skillId, x, z]), [['lap_mark', 0, 0]]);
  stepFor(sim, 0.5);
  at(1.5, 0);
  at(0, 0);
  assert.equal(foe.hp, FAR, 'that was not away');
  at(3, 0);
  assert.equal(foe.hp, FAR);
  const before = me.body.mp;
  at(0, 0);
  assert.ok(foe.hp < FAR);
  assert.deepEqual(seen.gearWentOff.map(({ on }) => on), ['lap']);
  assert.ok(me.body.mp - before >= 10);
  const { hp } = foe;
  at(3, 0);
  at(0, 0);
  assert.equal(foe.hp, hp, 'the mark is used up');
  cast(sim);
  assert.equal(seen.zoneSpawned.length, 1, 'and the next one is five seconds after');
  stepFor(sim, 5);
  cast(sim);
  assert.equal(seen.zoneSpawned.length, 2);
  stepFor(sim, 6.2);
  assert.ok(!sim.fields.zones.length && !sim.oddPerks.laps.c1);
});

test('the armor: half of a hit goes back where it came from, once in four seconds', () => {
  const plain = wearer();
  const whole = struck(plain.sim, plain.me, 60);
  const { sim, me, seen } = wearer('second_prize_armor');
  me.body.setPosition(0, 0, 0);
  const foe = dummyAt(sim, 5, 0, FAR);
  const by = { source: { ...foe, mods: undefined }, type: 'fire', x: foe.x, z: foe.z };
  near(struck(sim, me, 60, by) / whole, 0.5, 0.12);
  assert.equal(seen.sentBack.length, 1);
  assert.equal(foe.hp, FAR, 'it has to get there');
  stepFor(sim, 0.8);
  assert.deepEqual(seen.hit.map(({ targetId, type }) => [targetId, type]), [[foe.id, 'fire']]);
  const second = struck(sim, me, 60, by);
  assert.ok(second > 0.75 * whole, `${second} of ${whole}`);
  assert.equal(seen.sentBack.length, 1);
  stepFor(sim, 4);
  struck(sim, me, 60, by);
  assert.equal(seen.sentBack.length, 2);
  stepFor(sim, 4.1);
  struck(sim, me, 90 * me.body.maxHp, by);
  assert.ok(!me.body.alive && seen.sentBack.length === 2, 'it is not for the last one');
});

test('the wheel: a blast, Health, MP and time, in turn, one every two seconds', () => {
  const { sim, me, seen } = wearer('prize_wheel');
  const foe = dummyAt(sim, 0, 3, FAR);
  const { maxHp } = me.body;
  me.body.hp = Math.round(maxHp / 2);
  me.body.mp = 0;
  const next = () => { stepFor(sim, 2.1); return { hp: me.body.hp, mp: me.body.mp }; };
  cast(sim);
  cast(sim);
  assert.deepEqual(seen.wheelWon.map(({ prize }) => prize), ['blast']);
  let was = next();
  assert.ok(foe.hp < FAR);
  cast(sim);
  near(me.body.hp - was.hp, maxHp * 0.08, 1);
  was = next();
  cast(sim);
  near(me.body.mp - was.mp, 20, 0.01);
  next();
  me.cooldowns.forked_lightning = 9;
  cast(sim);
  assert.equal(me.cooldowns.forked_lightning, 7);
  next();
  cast(sim);
  assert.deepEqual(seen.wheelWon.map(({ prize }) => prize), [...PRIZES, 'blast']);
});

test('the tiara, the luck, the goldfish, the jars and the slippers: what they say is what they do', () => {
  const { sim, me } = wearer('cosmic_tiara');
  const foe = dummyAt(sim, 0, 3, FAR);
  const plain = strike(sim, me, foe).damage;
  sim.combat.applyStatus(foe, 'demoralized', 5, {});
  near(strike(sim, me, foe).damage / plain, 1.11);

  const afterKill = (...ids) => {
    const { sim: hunt, me: hunter } = wearer(...ids);
    hunter.cooldowns.forked_lightning = 9;
    strike(hunt, hunter, dummyAt(hunt, 0, 3, 1));
    return hunter.cooldowns.forked_lightning;
  };
  near(afterKill() - afterKill('years_luck'), 0.8, 0.01);

  const fish = wearer('immortal_goldfish');
  struck(fish.sim, fish.me, 90 * fish.me.body.maxHp);
  assert.ok(fish.me.body.alive, 'once');
  const { hp, maxHp } = fish.me.body;
  strike(fish.sim, fish.me, dummyAt(fish.sim, 0, 3, 1));
  near(fish.me.body.hp - hp, maxHp * 0.04, 1);
  struck(fish.sim, fish.me, 90 * maxHp);
  assert.ok(!fish.me.body.alive, 'and not twice');

  assert.equal(derive(wearer('lifetime_ambrosia').me.sheet).itemMult, 1.35);
  const quick = wearer('third_slippers');
  quick.me.cooldowns.forked_lightning = 9;
  press(quick.sim, 'dodgePressed');
  stepFor(quick.sim, 0.1);
  assert.ok(quick.me.cooldowns.forked_lightning > 8.8, 'a dodge of nothing is worth nothing');
  struck(quick.sim, quick.me, 40);
  near(quick.me.cooldowns.forked_lightning, 8.9 - 1.75, 0.05);
});

test('all of it is in the state, plays the same twice, and is gone from the next floor', () => {
  const run = (...ids) => {
    const { sim, me } = wearer(...ids);
    const foes = [0, 1].map((x) => dummyAt(sim, x, 1.5, FAR));
    cast(sim, me.body);
    foes.forEach((foe) => strike(sim, me, foe));
    struck(sim, me, 40);
    stepFor(sim, 0.1);
    return sim;
  };
  const worn = ['runner_up_crown', 'second_prize_armor', 'victory_boots', 'prize_wheel', 'canned_applause'];
  const sim = run(...worn);
  assert.equal(hashSim(sim), hashSim(run(...worn)));
  const { hitLast, clapped, wheel, waits } = sim.oddPerks.snapshot();
  assert.ok(hitLast.c1 && clapped.c1.ids.length === 2 && wheel.c1 === 1 && waits['c1 sendback'] > 0 && waits['c1 lap'] > 0, JSON.stringify({ hitLast, clapped, wheel, waits }));
  assert.equal(run('first_ribbon').oddPerks.snapshot().met.c1.length, 2);
  sim.game.events.emit('floorChanged', {});
  const { hitLast: a, clapped: b, wheel: c, laps: d, met: e } = sim.oddPerks;
  assert.deepEqual([a, b, c, d, e], [{}, {}, {}, {}, {}]);
});
