// The gear of Floor 13: what is its alone. What every floor's has in common is asked in
// buildGear.test.mjs and crateGear.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';

import { GEAR, PERKS } from '../../src/game/content/index.js';
import { ODD_KEYS } from '../../src/game/content/live/formats.js';
import { GLASSHOUSE_ATTACKS, GLASSHOUSE_PERKS, GLASSHOUSE_PIECES, GLASSHOUSE_WEAPONS } from '../../src/game/content/live/glasshouseGear.js';
import { changeSheet } from '../../src/game/contestants.js';
import { derive } from '../../src/game/derive.js';
import { addGear, sheetAtLevel, wearNew } from '../../src/game/sheet.js';
import { skillById } from '../../src/game/skills.js';
import { hashSim } from '../../src/game/stateHash.js';
import { rateOf } from '../../src/game/swings.js';
import { gearLines } from '../../src/shell/panels/words.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor } from './helpers.mjs';

const sum = (stats) => Object.values(stats).reduce((all, each) => all + each, 0);
const ALL = [...GLASSHOUSE_PIECES, ...Object.values(GLASSHOUSE_WEAPONS)];

/** An open room with a contestant of level 55 that wears these, and a list of what goes off. */
function wearer(...ids) {
  const sim = practiceSim();
  openRoom(sim);
  sim.combat.rng = null; // No critical hits, so that one hit is worth what the next is.
  const me = local(sim);
  const sheet = sheetAtLevel({ race: 'human', cls: 'electrician', level: 55 });
  changeSheet(me.body.ctx, me, ids.reduce((so, id) => wearNew(addGear(so, id), id, { swap: true }).sheet, { ...me.sheet, ...sheet }));
  me.body.hp = me.body.maxHp;
  const [zones, went, hits] = [[], [], []];
  sim.game.events.on('zoneSpawned', (zone) => zones.push(zone));
  sim.game.events.on('gearWentOff', (event) => went.push(event));
  sim.game.events.on('hit', (hit) => hits.push(hit));
  return { sim, me, zones, went, hits };
}
const FAR = 9e6;
const strike = (sim, me, target, amount = 1000) => sim.combat.hurt(target, { amount, type: 'blunt', source: me.body, x: 0, z: 0, bypassGuard: true });
/** Somebody hits the contestant, whose own time of not being hit is over. */
function struck(sim, me, amount) {
  me.body.hurtInvuln = 0;
  return sim.combat.hurt(me.body, { amount, type: 'blunt', x: me.body.x, z: me.body.z + 1, bypassGuard: true })?.damage;
}
const cast = (sim, skillId) => sim.game.events.emit('skillCast', { id: 'c1', skillId, slot: 0, x: 0, z: 0, aimX: 0, aimZ: 0 });
const swap = (sim) => sim.game.events.emit('barSwapped', { id: 'c1', bar: 1 });

test('eleven pieces and a weapon, all live, with one epic for the way out', () => {
  assert.equal(ALL.length, 12);
  assert.deepEqual(GLASSHOUSE_PIECES.filter(({ rarity }) => rarity === 'epic').map(({ id }) => id), ['folded_years']);
  assert.equal(new Set(ALL.map(({ perk }) => perk)).size, 12);
  for (const { id, name, perk } of ALL) {
    assert.ok(GEAR[id].live && name.length <= 26, id);
    assert.ok(PERKS[perk].live && gearLines(id).some((line) => PERKS[perk].text.startsWith(line)), id);
    assert.ok(PERKS[perk].text.length <= 145, `${id}: ${PERKS[perk].text.length}`);
  }
});

test('five do what nothing did before them, one key each', () => {
  const odd = Object.values(GLASSHOUSE_PERKS).flatMap((perk) => Object.keys(perk).filter((key) => ODD_KEYS.includes(key)));
  assert.deepEqual(odd.sort(), ['again', 'defer', 'late', 'minute', 'undo']);
  const mine = ALL.map(({ perk }) => perk);
  for (const { perk } of Object.values(GEAR)) {
    if (perk && !mine.includes(perk)) assert.ok(!odd.some((key) => PERKS[perk][key]), perk);
  }
});

test("no piece is a longer step from Floor 12 than Floor 12's were from Floor 11", () => {
  const most = (floor, rarity, isWeapon) => Math.max(...Object.values(GEAR)
    .filter((gear) => gear.floor === floor && !gear.exclusive && gear.rarity === rarity && Boolean(gear.attack) === isWeapon).map(({ stats }) => sum(stats)));
  for (const [rarity, isWeapon] of [['uncommon', false], ['rare', false], ['epic', false], ['rare', true]]) {
    const [eleven, twelve, thirteen] = [11, 12, 13].map((floor) => most(floor, rarity, isWeapon));
    assert.ok(thirteen - twelve <= twelve - eleven && thirteen > twelve, `${rarity}: ${eleven}, ${twelve}, ${thirteen}`);
  }
});

test('the scythe: half of its worth comes late, and all of it is a tenth better than a step, for whoever makes both cuts count', () => {
  const best = Math.max(...Object.values(GEAR).filter(({ floor, attack }) => floor === 12 && attack).map(({ attack }) => rateOf(attack))) * 1.05;
  const own = rateOf({ ...GLASSHOUSE_ATTACKS.late_scythe, type: 'sharp' });
  const { share } = GLASSHOUSE_PERKS.grand_entrance.late;
  assert.ok(own < best * 0.65, `${own} at once, ${best}`);
  assert.ok(own * (1 + share * 0.75) <= best, 'three late cuts in four');
  assert.ok(own * (1 + share) > best && own * (1 + share) <= best * 1.12, `${own * (1 + share)}, ${best}`);
});

test('the scythe: a swing cuts its ground again, whoever is on it by then, and wherever its wearer is', () => {
  const { sim, me, zones, hits } = wearer('late_scythe');
  const [there, later] = [dummyAt(sim, 0, 1.4, FAR), dummyAt(sim, 6, 0, FAR)];
  press(sim, 'attackPressed');
  stepFor(sim, 0.7);
  assert.deepEqual(zones.map(({ skillId, delay }) => [skillId, delay]), [['late_cut', 1.1]], 'one swing leaves one');
  assert.deepEqual(hits.map(({ targetId }) => targetId), [there.id]);
  const first = hits[0].damage;
  // They change places, and the wearer goes away.
  Object.assign(there, { x: 6, z: 4, vx: 0, vz: 0 });
  Object.assign(later, { x: 0, z: 1.4, vx: 0, vz: 0 });
  me.body.setPosition(-6, 0, 0);
  stepFor(sim, 1);
  assert.deepEqual(hits.map(({ targetId }) => targetId), [there.id, later.id]);
  assert.ok(Math.abs(hits[1].damage / first - 1) < 0.03, `${first}, ${hits[1].damage}`);
  assert.ok(!hits[1].proc && hits[1].type === 'sharp');
});

test('the scythe: each of the three swings leaves its own, a miss as well, and no other weapon leaves any', () => {
  const swings = (id) => {
    const { sim, zones } = wearer(id);
    let last = null;
    let swung = 0;
    for (let i = 0; i < 150; i += 1) {
      press(sim, 'attackPressed');
      sim.game.step();
      const { attack } = local(sim).body;
      if (attack?.hitDone && attack !== last) { swung += 1; last = attack; }
    }
    return { swung, late: zones.filter(({ skillId }) => skillId === 'late_cut').length };
  };
  const { swung, late } = swings('late_scythe');
  assert.ok(swung >= 3 && late === swung, `${swung}, ${late}`);
  assert.equal(swings('comet_mallet').late, 0);
});

test('Yesterday: a third of a hit comes later, in parts, and all of it comes', () => {
  const plain = wearer();
  const whole = struck(plain.sim, plain.me, 100);
  const { sim, me } = wearer('worn_yesterday');
  const full = me.body.hp;
  const now = struck(sim, me, 100);
  assert.ok(now < whole * 0.7, `${whole}, ${now}`);
  stepFor(sim, 2);
  const half = full - me.body.hp;
  assert.ok(half > now, 'some of it has come');
  stepFor(sim, 3);
  const all = full - me.body.hp;
  assert.ok(all > half && Math.abs(all - now / 0.65) <= 3, `${all}, ${now}`);
  stepFor(sim, 1);
  assert.equal(full - me.body.hp, all, 'and no more');
  assert.deepEqual(sim.oddPerks.owed, {});
});

test('Yesterday: a kill lets its wearer off the rest, and what was put off is never the end of them', () => {
  const { sim, me } = wearer('worn_yesterday');
  struck(sim, me, 100);
  const { hp } = me.body;
  strike(sim, me, dummyAt(sim, 0, 3, 1));
  stepFor(sim, 5);
  assert.equal(me.body.hp, hp);
  struck(sim, me, 100);
  me.body.hp = 2;
  stepFor(sim, 5);
  assert.equal(me.body.hp, 1);
  assert.ok(me.body.alive);
});

test('the boots: a dodge leaves ground that Slows and hurts, and not twice at once', () => {
  const { sim, zones } = wearer('moments_notice');
  const [on, off] = [dummyAt(sim, 0, -1, FAR), dummyAt(sim, 0, -6, FAR)];
  press(sim, 'dodgePressed');
  stepFor(sim, 0.8);
  press(sim, 'dodgePressed');
  stepFor(sim, 0.8);
  assert.deepEqual(zones.map(({ skillId, x, z }) => [skillId, x, z]), [['slow_minute', 0, 0]]);
  assert.ok(on.slowed > 0 && on.hp < FAR);
  assert.ok(!(off.slowed > 0) && off.hp === FAR);
});

test('the Nick of Time: nearly gone, one has the Health of four seconds ago, once in forty-five', () => {
  const { sim, me } = wearer('nick_of_time');
  const undone = [];
  sim.game.events.on('undone', (event) => undone.push(event));
  const { maxHp } = me.body;
  me.body.hp = Math.round(maxHp * 0.8);
  stepFor(sim, 5);
  const before = me.body.hp;
  me.body.hp = Math.round(maxHp * 0.5);
  stepFor(sim, 1);
  assert.equal(undone.length, 0, 'half is not nearly gone');
  me.body.hp = Math.round(maxHp * 0.2);
  stepFor(sim, 0.1);
  assert.equal(undone.length, 1);
  assert.equal(me.body.hp, before);
  stepFor(sim, 6);
  me.body.hp = Math.round(maxHp * 0.2);
  stepFor(sim, 1);
  assert.equal(undone.length, 1, 'not yet');
  assert.ok(me.body.hp < maxHp * 0.3);
});

test('the Nick of Time: whoever has been low all along has nothing to go back to, and has not spent it', () => {
  const { sim, me } = wearer('nick_of_time');
  me.body.hp = 5;
  sim.oddPerks.was = {};
  stepFor(sim, 5);
  assert.equal(me.body.hp, 5);
  assert.equal(sim.oddPerks.waits['c1 undo'], undefined);
});

test('the folded years: a change of bars does the last skill over at twice its strength, where its wearer faces, for nothing', () => {
  const { sim, me, hits } = wearer('folded_years');
  const [ahead, behind] = [dummyAt(sim, 0, 3, FAR), dummyAt(sim, 0, -3, FAR)];
  const echoes = [];
  sim.game.events.on('echoed', (event) => echoes.push(event));
  me.body.facing = 0;
  swap(sim);
  stepFor(sim, 0.5);
  assert.equal(echoes.length, 0, 'there is no last skill yet');
  changeSheet(me.body.ctx, me, { ...me.sheet, skills: { ...me.sheet.skills, forked_lightning: 0 }, loadout: ['forked_lightning', null, null, null] });
  press(sim, 'skillPressed', 0);
  stepFor(sim, 1.2);
  const own = hits.filter(({ targetId }) => targetId === ahead.id).reduce((all, { damage }) => all + damage, 0);
  assert.ok(own > 0, 'it was cast');
  const { mp } = me.body;
  hits.length = 0;
  me.body.facing = Math.PI;
  swap(sim);
  sim.game.step();
  assert.ok(me.body.mp >= mp - 0.01);
  stepFor(sim, 1.2);
  assert.deepEqual(echoes.map(({ skillId }) => skillId), ['forked_lightning']);
  const again = hits.filter(({ targetId }) => targetId === behind.id).reduce((all, { damage }) => all + damage, 0);
  assert.ok(Math.abs(again - own * 2) <= 2, `${again} for ${own}, but for rounding`);
  swap(sim);
  stepFor(sim, 1);
  assert.equal(echoes.length, 1, 'once in three seconds');
  stepFor(sim, 3);
  swap(sim);
  stepFor(sim, 1);
  assert.equal(echoes.length, 2);
});

test('the folded years: one that carries its caster off, or is done to friends, is no aimed skill, and the one before it stands', () => {
  const { sim, me } = wearer('folded_years');
  for (const skillId of ['stapler', 'walk_it_off']) {
    assert.ok(skillById(skillId));
    cast(sim, skillId);
    swap(sim);
    assert.ok(!me.echo, skillId);
    assert.equal(sim.oddPerks.waits['c1 again'], undefined, 'and nothing is spent');
  }
  cast(sim, 'forked_lightning');
  cast(sim, 'stapler');
  swap(sim);
  assert.deepEqual([me.echo.skillId, me.echo.share], ['forked_lightning', 2]);
});

test('the rest go off at the moment they say', () => {
  const moments = [
    ['brimmed_midnight', 'cast', ({ sim }) => cast(sim, 'stapler')],
    ['hundred_year_nap', 'heal', ({ sim, me }) => { me.body.hp = 10; sim.combat.heal(me.body, 60); }],
    ['early_boots', 'kill', ({ sim, me }) => strike(sim, me, dummyAt(sim, 0.8, 1, 1))],
    ['pocket_eternity', 'item', ({ sim }) => sim.game.events.emit('itemUsed', { id: 'c1', itemId: 'stale_bagel' })],
  ];
  for (const [id, on, happen] of moments) {
    const all = wearer(id);
    const foe = dummyAt(all.sim, 1.6, 0, FAR);
    stepFor(all.sim, 0.5);
    assert.deepEqual(all.went, [], `${id} waits`);
    happen(all);
    stepFor(all.sim, 0.6);
    assert.deepEqual(all.went.map((event) => event.on), [on], id);
    assert.ok(foe.hp < FAR, id);
  }
  assert.ok(derive(wearer('pocket_eternity').me.sheet).itemSave >= 0.22);
});

test('the hour and the crown: what they say is what they do', () => {
  const { sim, me } = wearer('stolen_hour');
  const foe = dummyAt(sim, 0, 3, FAR);
  const [first, second] = [strike(sim, me, foe).damage, strike(sim, me, foe).damage];
  assert.ok(Math.abs(first / second - 1.55) < 0.02, `${first}, ${second}`);
  const { statusSeconds, dotMult, perStatus } = derive(wearer('long_afternoon').me.sheet).mods;
  assert.deepEqual([statusSeconds, dotMult, perStatus], [1.5, 1.35, 0.1]);
});

test('all of it is in the state, and plays the same twice', () => {
  const run = (...ids) => {
    const { sim, me } = wearer(...ids);
    dummyAt(sim, 0, 1.5, FAR);
    cast(sim, 'forked_lightning');
    struck(sim, me, 60);
    press(sim, 'attackPressed');
    stepFor(sim, 0.7);
    press(sim, 'dodgePressed');
    swap(sim);
    stepFor(sim, 0.6);
    return sim;
  };
  const worn = ['late_scythe', 'worn_yesterday', 'moments_notice', 'nick_of_time', 'folded_years'];
  const sim = run(...worn);
  assert.equal(hashSim(sim), hashSim(run(...worn)));
  const { owed, was, last, waits } = sim.oddPerks.snapshot();
  assert.ok(owed.c1.amount > 0 && was.c1.hp.length > 1 && last.c1 === 'forked_lightning');
  assert.ok(waits['c1 minute'] > 0 && waits['c1 again'] > 0);
});
