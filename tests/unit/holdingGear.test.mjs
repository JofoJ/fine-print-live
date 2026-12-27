// The gear of Floor 12: what is its alone. What every floor's has in common is asked in
// buildGear.test.mjs and crateGear.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';

import { CLASSES, GEAR, PERKS } from '../../src/game/content/index.js';
import { HOLDING_ATTACKS, HOLDING_PERKS, HOLDING_PIECES, HOLDING_WEAPONS } from '../../src/game/content/live/holdingGear.js';
import { changeSheet } from '../../src/game/contestants.js';
import { derive } from '../../src/game/derive.js';
import { suitsClass } from '../../src/game/gearFit.js';
import { addGear, sheetAtLevel, wearNew } from '../../src/game/sheet.js';
import { hashSim } from '../../src/game/stateHash.js';
import { rateOf } from '../../src/game/swings.js';
import { OddPerkView } from '../../src/render/oddPerkView.js';
import { gearLines } from '../../src/shell/panels/words.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor } from './helpers.mjs';

const sum = (stats) => Object.values(stats).reduce((all, each) => all + each, 0);

/** An open room with a contestant of level 51 that wears these, and a list of what goes off. */
function wearer(...ids) {
  const sim = practiceSim();
  openRoom(sim);
  sim.combat.rng = null; // No critical hits, so that one hit is worth what the next is.
  const me = local(sim);
  const sheet = sheetAtLevel({ race: 'human', cls: 'electrician', level: 51 });
  changeSheet(me.body.ctx, me, ids.reduce((so, id) => wearNew(addGear(so, id), id, { swap: true }).sheet, { ...me.sheet, ...sheet }));
  const zones = [];
  const went = [];
  sim.game.events.on('zoneSpawned', (zone) => zones.push(zone));
  sim.game.events.on('gearWentOff', (event) => went.push(event));
  return { sim, me, zones, went };
}
const FAR = 9e6;
/** What a hit of 100 comes to, and none of what it leaves. */
const strike = (sim, me, target) => sim.combat.hurt(target, { amount: 1000, type: 'blunt', source: me.body, x: 0, z: 0, bypassGuard: true, proc: true }).damage;
/** What the contestant takes from a hit that is worth the same each time. */
function takes(sim, me) {
  me.body.hp = me.body.maxHp;
  me.body.hurtInvuln = 0;
  return sim.combat.hurt(me.body, { amount: 100, type: 'blunt', x: me.body.x, z: me.body.z + 1, bypassGuard: true })?.damage;
}
const cast = (sim, skillId, aim = {}) => sim.game.events.emit('skillCast', { id: 'c1', skillId, slot: 0, x: 0, z: 0, aimX: 0, aimZ: 0, ...aim });
const near = (a, b) => Math.abs(a / b - 1) < 0.02;

test('seven pieces and a weapon, all live, a rare for the key and one epic for the way out', () => {
  assert.equal(HOLDING_PIECES.length + Object.keys(HOLDING_WEAPONS).length, 8);
  assert.deepEqual(HOLDING_PIECES.filter(({ rarity }) => rarity === 'epic').map(({ id }) => id), ['held_over_deed']);
  for (const { id, name, perk } of [...HOLDING_PIECES, ...Object.values(HOLDING_WEAPONS)]) {
    assert.ok(GEAR[id].live && name.length <= 26, id);
    assert.ok(PERKS[perk].live && gearLines(id).some((line) => PERKS[perk].text.startsWith(line)), id);
  }
});

test('no piece is only numbers: each perk waits for something, or changes what a hit does', () => {
  const does = ['stance', 'rain', 'limelight', 'cover', 'alternate', 'claim', 'triggers', 'joined'];
  const used = Object.values(HOLDING_PERKS).map((perk) => does.filter((key) => perk[key]));
  assert.deepEqual(used.map(({ length }) => length), used.map(() => 1));
  assert.equal(new Set(used.flat()).size, 8);
});

test('no piece is a longer step from Floor 11 than Floor 11\'s were from Floor 10', () => {
  const most = (floor, rarity, isWeapon) => Math.max(...Object.values(GEAR)
    .filter((gear) => gear.floor === floor && !gear.exclusive && gear.rarity === rarity && Boolean(gear.attack) === isWeapon).map(({ stats }) => sum(stats)));
  for (const [rarity, isWeapon] of [['uncommon', false], ['rare', false], ['epic', false], ['rare', true]]) {
    const [ten, eleven, twelve] = [10, 11, 12].map((floor) => most(floor, rarity, isWeapon));
    assert.ok(twelve - eleven <= eleven - ten && twelve > eleven, `${rarity}: ${ten}, ${eleven}, ${twelve}`);
  }
  const best = Math.max(...Object.values(GEAR).filter(({ floor, attack }) => floor === 11 && attack).map(({ attack }) => rateOf(attack)));
  for (const attack of Object.values(HOLDING_ATTACKS)) assert.ok(rateOf({ ...attack, type: 'blunt' }) <= best * 1.05);
});

test('the hat is for two classes at once, and the handshake for any two', () => {
  assert.deepEqual(['lifeguard', 'electrician'].map((cls) => suitsClass('raining_hat', cls)), [true, true]);
  const suited = ['electrician', 'grief_counselor', 'barber', 'courier', 'auctioneer', 'day_trader'].filter((cls) => suitsClass('both_hands', cls));
  assert.equal(suited.length, 6);
});

test('the smock: a second of standing takes a fifth off, and throws back whoever is near, until a step', () => {
  const { sim, me, went } = wearer('force_field_smock');
  const plain = takes(sim, me);
  stepFor(sim, 1.2);
  assert.deepEqual(went, [], 'nobody is near');
  assert.ok(near(takes(sim, me), plain * 0.8), `${plain}, ${takes(sim, me)}`);
  const foe = dummyAt(sim, 0, 1.5, FAR);
  stepFor(sim, 3);
  assert.deepEqual(went.map(({ on }) => on), foe.z < 3.4 ? ['stance', 'stance'] : ['stance']);
  assert.ok(foe.hp < FAR && foe.z > 1.8, `${foe.z}`);
  me.intent.moveX = 1;
  stepFor(sim, 0.2);
  assert.equal(takes(sim, me), plain);
});

test('the hat: rain where the skill is aimed, one skill in five seconds, and it only wets', () => {
  const { sim, zones } = wearer('raining_hat');
  const [under, aside] = [dummyAt(sim, 4, 4, FAR), dummyAt(sim, -4, 0, FAR)];
  cast(sim, 'stapler', { aimX: 4, aimZ: 4 });
  cast(sim, 'stapler', { aimX: -4, aimZ: 0 });
  stepFor(sim, 0.2);
  assert.deepEqual(zones.map(({ skillId, x, z }) => [skillId, x, z]), [['own_rain', 4, 4]]);
  assert.ok(under.statuses.soaked && !aside.statuses.soaked);
  assert.equal(under.hp, FAR);
  stepFor(sim, 5);
  cast(sim, 'stapler', { aimX: -4, aimZ: 0 });
  stepFor(sim, 0.2);
  assert.ok(aside.statuses.soaked);
});

test('the lantern: one hit in eight seconds is put in the light, and everybody hits it harder', () => {
  const { sim, me } = wearer('following_lantern');
  const [first, second] = [dummyAt(sim, 0, 3, FAR), dummyAt(sim, 3, 0, FAR)];
  const hit = (target, source = me.body) => sim.combat.hurt(target, { amount: 1000, type: 'blunt', source, x: 0, z: 0, bypassGuard: true }).damage;
  const plain = strike(sim, me, first);
  hit(first);
  hit(second);
  assert.ok(first.statuses.flagged && !second.statuses.flagged);
  assert.ok(near(strike(sim, me, first), plain * 1.25));
  const partner = { id: 'c9', side: me.body.side, x: 0, z: 0, statuses: {} };
  assert.ok(hit(first, partner) > hit(second, partner) * 1.2);
  stepFor(sim, 4.2);
  assert.ok(!first.statuses.flagged);
  hit(second);
  assert.ok(!second.statuses.flagged, 'not yet');
  stepFor(sim, 4);
  hit(second);
  assert.ok(second.statuses.flagged);
});

test('the boots: more dealt and less taken beside something solid, and not a step away from it', () => {
  const { sim, me } = wearer('wall_backed_boots');
  const foe = dummyAt(sim, 0, 3, FAR);
  stepFor(sim, 0.1);
  const [dealt, taken] = [strike(sim, me, foe), takes(sim, me)];
  const pillar = sim.collision.add({ type: 'circle', x: me.body.x + 1.2, z: me.body.z, radius: 0.4 });
  stepFor(sim, 0.1);
  const [more, less] = [strike(sim, me, foe), takes(sim, me)];
  assert.ok(near(more, dealt * 1.2) && Math.abs(less - taken * 0.85) <= 1, `${dealt}, ${more}; ${taken}, ${less}`);
  sim.collision.remove(pillar);
  sim.collision.add({ type: 'circle', x: me.body.x + 2.2, z: me.body.z, radius: 0.4 });
  stepFor(sim, 0.1);
  assert.deepEqual([strike(sim, me, foe), takes(sim, me)], [dealt, taken]);
});

test('the handshake: a skill of another school than the last pays, whether that is a second class\'s or no class\'s', () => {
  const { sim, me } = wearer('both_hands');
  const foe = dummyAt(sim, 0, 3, FAR);
  const plain = strike(sim, me, foe);
  cast(sim, 'stapler');
  assert.equal(strike(sim, me, foe), plain, 'the first of all follows nothing');
  cast(sim, 'stapler');
  assert.equal(strike(sim, me, foe), plain, 'the same school again');
  for (const skillId of ['forked_lightning', CLASSES.lifeguard.skills[0], 'forked_lightning']) {
    cast(sim, skillId);
    assert.ok(near(strike(sim, me, foe), plain * 1.25), skillId);
    stepFor(sim, 3.1);
    assert.equal(strike(sim, me, foe), plain);
  }
});

test('the turnip: an item goes off all round, and some are not used up', () => {
  const { sim, me, went } = wearer('charged_turnip');
  assert.ok(derive(me.sheet).itemSave >= 0.2);
  const foe = dummyAt(sim, 1.6, 0, FAR);
  sim.game.events.emit('itemUsed', { id: 'c1', itemId: 'stale_bagel' });
  stepFor(sim, 0.4);
  assert.deepEqual(went.map(({ on, type }) => [on, type]), [['item', 'shock']]);
  assert.ok(foe.hp < FAR);
});

test('the deed: a skill claims the ground its wearer is on, which hurts who stands there and pays who claimed it', () => {
  const { sim, me, zones } = wearer('held_over_deed');
  const [on, off] = [dummyAt(sim, 0, 2, FAR), dummyAt(sim, 0, 7, FAR)];
  const plain = strike(sim, me, off);
  cast(sim, 'stapler');
  stepFor(sim, 1);
  assert.deepEqual(zones.map(({ skillId, x, z }) => [skillId, x, z]), [['claimed_ground', 0, 0]]);
  assert.ok(on.hp < FAR && near(strike(sim, me, off), plain * 1.25));
  me.body.setPosition(-6, 0, 0);
  assert.equal(strike(sim, me, off), plain, 'it is the ground that pays');
  me.body.setPosition(0, 0, 0);
  stepFor(sim, 4.5);
  assert.equal(strike(sim, me, off), plain, 'and only while it is theirs');
});

test('the crook: whoever it hits is joined to the rest, and its third swing fetches', () => {
  const { sim, me } = wearer('beaming_crook');
  assert.equal(GEAR[me.sheet.equipped.weapon].id, 'beaming_crook');
  const [near1, far] = [dummyAt(sim, 0, 1.4, FAR), dummyAt(sim, 0, 2.4, FAR)];
  const shared = [];
  sim.game.events.on('hitShared', (share) => shared.push(share));
  for (let i = 0; i < 200; i += 1) {
    press(sim, 'attackPressed');
    sim.game.step();
  }
  assert.ok(shared.length > 0 && near1.hp < FAR && far.hp < FAR);
  assert.ok(far.z < 2.4, `${far.z}`);
});

test('a ring says when the boots or the handshake pay, and goes with them', () => {
  const { sim, me } = wearer('wall_backed_boots', 'both_hands');
  const view = new OddPerkView({ game: sim.game, combat: sim.combat, oddPerks: sim.oddPerks, scene: { add() {} }, isHidden: () => false, sparks() {} });
  const isShown = () => { view.update(1 / 60, sim.game.time); return Boolean(view.stands.get('c1')?.visible); };
  stepFor(sim, 0.1);
  assert.equal(isShown(), false);
  sim.oddPerks.changed.c1 = 1;
  assert.equal(isShown(), true);
  sim.oddPerks.changed = {};
  sim.collision.add({ type: 'circle', x: me.body.x + 1.2, z: me.body.z, radius: 0.4 });
  stepFor(sim, 0.1);
  assert.equal(isShown(), true);
  changeSheet(me.body.ctx, me, { ...me.sheet, equipped: {} });
  assert.equal(isShown(), false);
});

test('all of it is in the state, and plays the same twice', () => {
  const run = (...ids) => {
    const { sim, me } = wearer(...ids);
    dummyAt(sim, 0, 1.5, FAR);
    cast(sim, 'stapler');
    sim.combat.hurt([...sim.combat.targets.values()].at(-1), { amount: 10, type: 'blunt', source: me.body, x: 0, z: 0 });
    stepFor(sim, 1.5);
    return sim;
  };
  const worn = ['force_field_smock', 'raining_hat', 'following_lantern', 'wall_backed_boots'];
  assert.equal(hashSim(run(...worn)), hashSim(run(...worn)));
  const { waits, still, covered, school } = run('both_hands', 'force_field_smock', 'following_lantern').oddPerks.snapshot();
  assert.ok(waits['c1 stance'] > 0 && waits['c1 limelight'] > 0 && still.c1 >= 1);
  assert.deepEqual([covered, school], [{}, { c1: '' }]);
});
