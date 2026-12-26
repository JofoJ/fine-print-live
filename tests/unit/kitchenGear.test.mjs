// The gear of Floor 14: what is its alone. What every floor's has in common is asked in
// buildGear.test.mjs and crateGear.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';

import { GEAR, PERKS } from '../../src/game/content/index.js';
import { ODD_KEYS } from '../../src/game/content/live/formats.js';
import { KITCHEN_ATTACKS, KITCHEN_PERKS, KITCHEN_PIECES, KITCHEN_WEAPONS } from '../../src/game/content/live/kitchenGear.js';
import { changeSheet } from '../../src/game/contestants.js';
import { derive } from '../../src/game/derive.js';
import { addGear, sheetAtLevel, wearNew } from '../../src/game/sheet.js';
import { hashSim } from '../../src/game/stateHash.js';
import { rateOf } from '../../src/game/swings.js';
import { gearLines } from '../../src/shell/panels/words.js';
import { buildTheGiantsKitchen } from '../../src/world/floors/theGiantsKitchen.js';
import { dummyAt, local, openRoom, practiceSim, press, stepFor } from './helpers.mjs';

const sum = (stats) => Object.values(stats).reduce((all, each) => all + each, 0);
const ALL = [...KITCHEN_PIECES, ...Object.values(KITCHEN_WEAPONS)];
const FAR = 9e6;

/** An open room with a contestant of level 59 that wears these, and lists of what goes off. */
function wearer(...ids) {
  const sim = practiceSim();
  openRoom(sim);
  sim.combat.rng = null; // No critical hits, so that one hit is worth what the next is.
  const me = local(sim);
  const sheet = sheetAtLevel({ race: 'human', cls: 'electrician', level: 59 });
  changeSheet(me.body.ctx, me, ids.reduce((so, id) => wearNew(addGear(so, id), id, { swap: true }).sheet, { ...me.sheet, ...sheet }));
  me.body.hp = me.body.maxHp;
  const [zones, went, hits, echoes] = [[], [], [], []];
  sim.game.events.on('zoneSpawned', (zone) => zones.push(zone));
  sim.game.events.on('gearWentOff', (event) => went.push(event));
  sim.game.events.on('hit', (hit) => hits.push(hit));
  sim.game.events.on('echoed', (event) => echoes.push(event));
  return { sim, me, zones, went, hits, echoes };
}
const strike = (sim, me, target, amount = 1000) => sim.combat.hurt(target, { amount, type: 'blunt', source: me.body, x: 0, z: 0, bypassGuard: true });
/** Somebody hits the contestant, whose own time of not being hit is over. */
function struck(sim, me, amount) {
  me.body.hurtInvuln = 0;
  return sim.combat.hurt(me.body, { amount, type: 'blunt', x: me.body.x, z: me.body.z + 1, bypassGuard: true })?.damage;
}
const cast = (sim, skillId) => sim.game.events.emit('skillCast', { id: 'c1', skillId, slot: 0, x: 0, z: 0, aimX: 0, aimZ: 3 });
const near = (value, wanted, by = 0.02) => assert.ok(Math.abs(value - wanted) <= by, `${value}, and not ${wanted}`);

test('eleven pieces and a weapon, all live, with one epic for the way out', () => {
  assert.equal(ALL.length, 12);
  assert.deepEqual(KITCHEN_PIECES.filter(({ rarity }) => rarity === 'epic').map(({ id }) => id), ['loose_footstep']);
  assert.equal(new Set(ALL.map(({ perk }) => perk)).size, 12);
  for (const { id, name, perk } of ALL) {
    assert.ok(GEAR[id].live && name.length <= 26, id);
    assert.ok(PERKS[perk].live && gearLines(id).some((line) => PERKS[perk].text.startsWith(line)), id);
    assert.ok(PERKS[perk].text.length <= 145, `${id}: ${PERKS[perk].text.length}`);
  }
});

test('seven do what nothing did before them, one key each, and no perk has the keys of an older one', () => {
  const NEW = ['crowded', 'fall', 'far', 'kept', 'large', 'small', 'tread'];
  const odd = Object.values(KITCHEN_PERKS).flatMap((perk) => Object.keys(perk).filter((key) => ODD_KEYS.includes(key)));
  assert.deepEqual(odd.sort(), [...NEW, 'rollHit'].sort());
  const shapeOf = ({ id: _id, name: _name, text: _text, live: _live, triggers = [], leaves = [], ...rest }) => [
    ...Object.keys(rest), ...triggers.map(({ on, bolts }) => `${on}${bolts ? ' bolts' : ''}`), ...leaves.map(({ id }) => id),
  ].sort().join();
  const mine = ALL.map(({ perk }) => perk);
  const older = Object.values(GEAR).filter(({ perk }) => perk && !mine.includes(perk)).map(({ perk }) => PERKS[perk]);
  for (const perk of older) assert.ok(!NEW.some((key) => perk[key]), perk.id);
  for (const id of mine) assert.ok(!older.some((perk) => shapeOf(perk) === shapeOf(PERKS[id])), `${id} is an older perk again`);
});

test("no piece is a longer step from Floor 13 than Floor 13's were from Floor 12", () => {
  const most = (floor, rarity, isWeapon) => Math.max(...Object.values(GEAR)
    .filter((gear) => gear.floor === floor && !gear.exclusive && !gear.keepsake && gear.rarity === rarity && Boolean(gear.attack) === isWeapon).map(({ stats }) => sum(stats)));
  for (const [rarity, isWeapon] of [['uncommon', false], ['rare', false], ['epic', false], ['rare', true]]) {
    const [twelve, thirteen, fourteen] = [12, 13, 14].map((floor) => most(floor, rarity, isWeapon));
    assert.ok(fourteen - thirteen <= thirteen - twelve && fourteen > thirteen, `${rarity}: ${twelve}, ${thirteen}, ${fourteen}`);
  }
});

test('each of the seven rooms has a rare of its own in its crate', () => {
  const { rooms, plans } = buildTheGiantsKitchen({ seed: 'crates' });
  const crates = rooms.filter(({ role }) => role === 'combat').map(({ id }) => plans.get(id).chestSlots.flatMap(({ loot }) => loot.gear ?? []));
  assert.equal(crates.length, 7);
  assert.equal(new Set(crates.flat()).size, 7);
  for (const gear of crates) assert.deepEqual(gear.map((id) => [GEAR[id].floor, GEAR[id].rarity]), [[14, 'rare']]);
});

test('the hatpin: a step from the older weapons at its point, and a tenth more from far off', () => {
  const best = Math.max(...Object.values(GEAR).filter(({ floor, attack }) => floor === 12 && attack).map(({ attack }) => rateOf(attack))) * 1.05 ** 2;
  const own = rateOf({ ...KITCHEN_ATTACKS.titan_hatpin, type: 'sharp' });
  const { from, to, dealt } = KITCHEN_PERKS.keep_your_distance.far;
  const at = (off) => own * (1 + (dealt - 1) * Math.min(1, Math.max(0, (off - from) / (to - from))));
  assert.ok(at(1) < best && at(2.4) >= best * 0.95 && at(2.4) <= best * 1.1, `${at(1)}, ${at(2.4)}, ${best}`);
});

test('the hatpin: the further off, the harder, up to four paces', () => {
  const { sim, me } = wearer('titan_hatpin');
  const hit = (z) => strike(sim, me, dummyAt(sim, 0, z, FAR)).damage;
  const close = hit(1);
  near(hit(2.5) / close, 1.1);
  near(hit(4) / close, 1.2);
  near(hit(9) / close, 1.2);
  // A skill's ground hurts by way of a source that says whose it is, and not where they are.
  const { id, side, mods, statuses } = me.body;
  const foe = dummyAt(sim, 0, 4, FAR);
  sim.combat.hurt(foe, { amount: 100, type: 'fire', source: { id, side, mods, statuses }, x: 0, z: 4 });
  assert.ok(foe.hp < FAR);
});

test('the crown: each enemy near by makes hits harder and its wearer larger, five at most', () => {
  const { sim, me } = wearer('scale_crown');
  const foe = dummyAt(sim, 0, 9, FAR);
  const alone = strike(sim, me, foe).damage;
  assert.equal(sim.oddPerks.sizeOf('c1'), 1);
  const sizes = [];
  for (let i = 1; i <= 6; i += 1) {
    dummyAt(sim, Math.sin(i) * 3, Math.cos(i) * 3, FAR);
    near(strike(sim, me, foe).damage / alone, 1 + 0.07 * Math.min(5, i));
    sizes.push(sim.oddPerks.sizeOf('c1'));
  }
  assert.ok(sizes[0] > 1 && sizes[4] <= 1.25 + 1e-9 && sizes[5] === sizes[4]);
  assert.equal(me.body.radius, wearer().me.body.radius, 'only the picture of them');
});

test('the slippers: small for two seconds after a dodge, and not again at once', () => {
  const plain = wearer();
  const whole = struck(plain.sim, plain.me, 60);
  const { sim, me } = wearer('pixie_slippers');
  assert.equal(struck(sim, me, 60), whole);
  press(sim, 'dodgePressed');
  stepFor(sim, 0.9);
  assert.ok(sim.oddPerks.sizeOf('c1') < 0.7);
  near(struck(sim, me, 60) / whole, 0.6, 0.03);
  stepFor(sim, 1.4);
  assert.equal(sim.oddPerks.sizeOf('c1'), 1);
  assert.equal(struck(sim, me, 60), whole);
  press(sim, 'dodgePressed');
  stepFor(sim, 0.9);
  assert.equal(sim.oddPerks.sizeOf('c1'), 1, 'not yet');
});

test('the boots: whoever the dodge goes through is hit once, and cooldowns are shorter for it', () => {
  const { sim, me, hits } = wearer('oversized_boots');
  const foe = dummyAt(sim, 0, 1.2, FAR);
  const off = dummyAt(sim, 5, -5, FAR);
  me.cooldowns.forked_lightning = 9;
  me.intent.moveZ = 1;
  press(sim, 'dodgePressed');
  stepFor(sim, 0.7);
  assert.deepEqual(hits.map(({ targetId }) => targetId), [foe.id]);
  assert.equal(off.hp, FAR);
  assert.ok(me.cooldowns.forked_lightning < 9 - 0.7 - 0.3);
});

test('the coat: what a heal has left over is kept, up to a quarter, and comes back hit by hit', () => {
  const { sim, me } = wearer('ogre_coat');
  const { maxHp } = me.body;
  sim.combat.heal(me.body, 9 * maxHp);
  assert.equal(me.body.hp, maxHp);
  const store = sim.oddPerks.kept.c1;
  assert.equal(store, Math.round(maxHp / 4));
  const taken = struck(sim, me, Math.round(maxHp / 10));
  assert.ok(taken > 0);
  assert.equal(me.body.hp, maxHp, 'all of it is back');
  assert.equal(sim.oddPerks.kept.c1, store - taken);
  for (let i = 0; i < 6; i += 1) struck(sim, me, Math.round(maxHp / 10));
  assert.equal(sim.oddPerks.kept.c1, 0);
  assert.ok(me.body.hp < maxHp, 'and no more than was kept');
});

test('the coat: it does not save anybody from a hit that is the end of them, and nobody else keeps a thing', () => {
  const { sim, me } = wearer('ogre_coat');
  sim.combat.heal(me.body, 9 * me.body.maxHp);
  struck(sim, me, 90 * me.body.maxHp);
  assert.ok(!me.body.alive);
  const plain = wearer();
  plain.sim.combat.heal(plain.me.body, 900);
  assert.deepEqual(plain.sim.oddPerks.kept, {});
});

test('the medal: what is killed falls on the nearest, the harder the larger it was, and on nobody far off', () => {
  const { sim, me, hits } = wearer('giant_medal');
  const [small, large] = [dummyAt(sim, 0, 2, 100), dummyAt(sim, 9, 9, 4000)];
  const [close, further] = [dummyAt(sim, 1.5, 2, FAR), dummyAt(sim, -4, 2, FAR)];
  small.hp = 1;
  strike(sim, me, small);
  stepFor(sim, 0.5);
  assert.equal(FAR - close.hp, 25);
  assert.equal(further.hp, FAR);
  close.hp = FAR;
  strike(sim, me, large, 1e6);
  stepFor(sim, 0.5);
  assert.equal(close.hp, FAR, 'too far off to be fallen on');
  assert.ok(hits.filter(({ proc }) => proc).every(({ targetId }) => targetId === close.id));
});

test('the medal: one that is felled by it falls in its own right, a moment later', () => {
  const { sim, me } = wearer('giant_medal');
  const line = [0, 1, 2, 3].map((i) => dummyAt(sim, i * 2, 3, 100));
  line.forEach((foe) => { foe.hp = 20; });
  strike(sim, me, line[0]);
  assert.equal(line.filter(({ alive }) => alive).length, 3);
  stepFor(sim, 0.2);
  assert.equal(line.filter(({ alive }) => alive).length, 0);
});

test('the thunder: every fifth aimed skill is done over at full strength, and a ring says which', () => {
  const { sim, me, echoes } = wearer('drawn_thunder');
  dummyAt(sim, 0, 3, FAR);
  for (let i = 1; i <= 4; i += 1) {
    cast(sim, 'forked_lightning');
    assert.ok(!me.echo, `${i}`);
    assert.equal(sim.oddPerks.isNextLarge('c1'), i === 4);
  }
  cast(sim, 'walk_it_off');
  assert.ok(!me.echo && sim.oddPerks.isNextLarge('c1'), 'one done to friends does not count, and does not spend it');
  cast(sim, 'forked_lightning');
  assert.deepEqual([me.echo.skillId, me.echo.share], ['forked_lightning', 1]);
  stepFor(sim, 1.5);
  assert.deepEqual(echoes.map(({ skillId }) => skillId), ['forked_lightning']);
  assert.ok(!sim.oddPerks.isNextLarge('c1'));
});

test('the thunder: one that is to be said twice already does not use the fifth up', () => {
  const { sim, me } = wearer('drawn_thunder');
  for (let i = 0; i < 4; i += 1) cast(sim, 'forked_lightning');
  const own = me.echo = { skillId: 'forked_lightning', facing: 0, aim: { x: 0, z: 3 }, time: 9 };
  cast(sim, 'forked_lightning');
  assert.equal(me.echo, own);
  assert.ok(sim.oddPerks.isNextLarge('c1'));
});

test('the footstep: a hit brings a foot down where it landed, on all who are near, once in four seconds', () => {
  const { sim, me, zones } = wearer('loose_footstep');
  const [on, by, off] = [dummyAt(sim, 0, 5, FAR), dummyAt(sim, 1.5, 5, FAR), dummyAt(sim, 6, 5, FAR)];
  strike(sim, me, on, 10);
  strike(sim, me, off, 10);
  assert.deepEqual(zones.map(({ skillId, x, z }) => [skillId, x, z]), [['tread', 0, 5]]);
  const before = [on.hp, by.hp, off.hp];
  stepFor(sim, 0.4);
  assert.deepEqual([on.hp, by.hp, off.hp], before, 'it can be seen coming');
  stepFor(sim, 0.4);
  assert.ok(on.hp < before[0] && by.hp < before[1] && off.hp === before[2]);
  stepFor(sim, 2);
  assert.equal(zones.length, 1, 'it does not bring down another by itself');
  stepFor(sim, 1.5);
  strike(sim, me, off, 10);
  assert.equal(zones.length, 2);
});

test('the dragon, the monocle, the flask and the ambition: what they say is what they do', () => {
  const { sim, went } = wearer('palm_dragon');
  const foe = dummyAt(sim, 1.6, 0, FAR);
  stepFor(sim, 0.5);
  assert.deepEqual(went, []);
  for (let i = 0; i < 3; i += 1) cast(sim, 'stapler');
  stepFor(sim, 0.6);
  assert.deepEqual(went.map(({ on, type }) => [on, type]), [['cast', 'fire']]);
  assert.ok(foe.hp < FAR);
  assert.deepEqual(derive(wearer('palm_dragon').me.sheet).attack.leaves, [{ id: 'burning', seconds: 5 }]);

  const { sim: sharp, me } = wearer('fine_print_lens');
  const [whole, low] = [dummyAt(sharp, 0, 3, FAR), dummyAt(sharp, 0, 3, FAR)];
  low.hp = FAR * 0.2;
  near(strike(sharp, me, low).damage / strike(sharp, me, whole).damage, 1.45);

  const flask = derive(wearer('family_flask').me.sheet);
  assert.equal(flask.itemMult, 1.35);
  const { sim: sweet, me: keen } = wearer('fun_ambition');
  keen.body.mp = 0;
  strike(sweet, keen, dummyAt(sweet, 0, 3, 1));
  near(keen.body.mp, 6, 0.01);
});

test('all of it is in the state, plays the same twice, and is gone from the next floor', () => {
  const run = (...ids) => {
    const { sim, me } = wearer(...ids);
    dummyAt(sim, 0, 1.5, FAR);
    for (let i = 0; i < 3; i += 1) cast(sim, 'forked_lightning');
    sim.combat.heal(me.body, 500);
    press(sim, 'attackPressed');
    stepFor(sim, 0.7);
    press(sim, 'dodgePressed');
    stepFor(sim, 0.6);
    return sim;
  };
  const worn = ['titan_hatpin', 'pixie_slippers', 'ogre_coat', 'drawn_thunder', 'loose_footstep'];
  const sim = run(...worn);
  assert.equal(hashSim(sim), hashSim(run(...worn)));
  const { tiny, kept, counted, waits } = sim.oddPerks.snapshot();
  assert.ok(tiny.c1 > 0 && kept.c1 > 0 && counted.c1 === 3 && waits['c1 tread'] > 0, JSON.stringify({ tiny, kept, counted, waits }));
  sim.game.events.emit('floorChanged', {});
  assert.deepEqual([sim.oddPerks.tiny, sim.oddPerks.kept, sim.oddPerks.counted], [{}, {}, {}]);
});
