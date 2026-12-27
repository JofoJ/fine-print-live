import test from 'node:test';
import assert from 'node:assert/strict';

import { CLASSES, GEAR, PERKS } from '../../src/game/content/index.js';
import { BUILD_GEAR, CLASS_WAYS } from '../../src/game/content/live/buildGear.js';
import { changeSheet } from '../../src/game/contestants.js';
import { derive } from '../../src/game/derive.js';
import {
  betterThanWorn, firstBuildPiece, isBuildPiece, leaningPiece, needsBuild, piecesOf, suitsClass, suitsSheet, worthOf,
} from '../../src/game/gearFit.js';
import { RNG } from '../../src/core/rng.js';
import { newSheet, sheetAtLevel, wearNew, addGear } from '../../src/game/sheet.js';
import { shopStock } from '../../src/game/shop.js';
import { hashSim } from '../../src/game/stateHash.js';
import { gearLines } from '../../src/shell/panels/words.js';
import { dummyAt, floorSim, local, openRoom, practiceSim, press, stepFor } from './helpers.mjs';

const live = Object.values(CLASSES).filter((cls) => cls.live).map(({ id }) => id);
const wearing = (sheet, ...ids) => ids.reduce((so, id) => wearNew(addGear(so, id), id, { swap: true }).sheet, sheet);
const signed = (cls, sheet = newSheet('human')) => ({ ...sheet, cls });

/** An open room with a contestant that wears these, and a list of what goes off. */
function wearer(cls, ...ids) {
  const sim = practiceSim();
  openRoom(sim);
  const me = local(sim);
  changeSheet(me.body.ctx, me, wearing(signed(cls, me.sheet), ...ids));
  const went = [];
  const hits = [];
  sim.game.events.on('gearWentOff', (event) => went.push(event));
  sim.game.events.on('hit', (event) => hits.push(event));
  return { sim, me, went, hits };
}

test('every piece that makes a way of playing is live, says what it does, and suits some class', () => {
  assert.ok(Object.keys(BUILD_GEAR).length >= 8);
  for (const [id, { perk, ways, name }] of Object.entries(BUILD_GEAR)) {
    assert.ok(GEAR[id].live, id);
    assert.ok(name.length <= 22 && PERKS[perk].name.length <= 26, id);
    assert.ok(gearLines(id).some((line) => /your?|whoever/i.test(line)), id);
    assert.ok(live.some((cls) => suitsClass(id, cls)), `${id} suits nobody`);
    assert.ok(ways.every((way) => Object.values(CLASS_WAYS).flat().includes(way)), id);
  }
});

test('every class has a piece to change how it plays from Floor 2 on', () => {
  assert.deepEqual(Object.keys(CLASS_WAYS).sort(), live.toSorted());
  for (const cls of live) {
    const sheet = signed(cls);
    assert.ok(needsBuild(sheet), cls);
    const id = firstBuildPiece(new RNG(7), sheet, 2);
    assert.ok(isBuildPiece(id) && suitsClass(id, cls) && GEAR[id].floor === 2, `${cls}: ${id}`);
    assert.ok(!needsBuild(addGear(sheet, id)));
  }
  assert.ok(!needsBuild(newSheet('human')), 'nobody without a class');
});

test('about two pieces in three suit the class, and none is owned already', () => {
  const pool = piecesOf(3, 'rare');
  for (const cls of ['electrician', 'barber', 'bouncer']) {
    const rng = new RNG(11);
    let suited = 0;
    for (let i = 0; i < 600; i += 1) suited += suitsClass(leaningPiece(rng, signed(cls), pool), cls) ? 1 : 0;
    assert.ok(suited > 340 && suited < 460, `${cls}: ${suited} in 600`);
    let sheet = signed(cls);
    for (const id of pool) sheet = id === 'mirror_plate' ? sheet : addGear(sheet, id);
    assert.equal(leaningPiece(rng, sheet, pool), 'mirror_plate');
    assert.equal(leaningPiece(rng, addGear(sheet, 'mirror_plate'), pool), null);
  }
});

test('a shop puts out four pieces for the class and two others, one of them a build, none owned', () => {
  const contestant = { id: 'c1', sheet: signed('electrician') };
  const from = (runSeed, sheet = contestant.sheet) => shopStock(2, { runSeed, contestant: { ...contestant, sheet } }).gear;
  const gear = from(5);
  assert.equal(gear.length, 6);
  assert.equal(gear.filter((id) => suitsClass(id, 'electrician')).length, 4);
  assert.ok(gear.some((id) => isBuildPiece(id) && suitsClass(id, 'electrician')));
  assert.ok(gear.every((id) => GEAR[id].rarity !== 'common'));
  assert.deepEqual(from(5), gear);
  assert.ok([6, 7, 8].some((seed) => from(seed).join() !== gear.join()));
  const after = from(5, addGear(contestant.sheet, gear[0]));
  assert.ok(!after.includes(gear[0]) && after.length === 6);
  const unsigned = from(5, newSheet());
  assert.equal(unsigned.length, 6, 'six of anything, for one with no class');
  assert.ok(unsigned.every((id) => GEAR[id].rarity !== 'common'));
});

test('from Floor 2 the first room cleared gives one with a class a piece that goes on, and the bosses one each', () => {
  const play = (seed, cls) => {
    const sim = floorSim({ map: 'office', floor: 2, seed });
    const me = local(sim);
    changeSheet(me.body.ctx, me, wearing(signed(cls, me.sheet), 'ember_charm', 'whetstone_pendant', 'force_vest', 'hover_slippers', 'psychic_circlet'));
    const gained = [];
    sim.game.events.on('gearGained', (event) => gained.push(event));
    const clear = (role) => {
      const { id } = sim.floor.dungeon.rooms.find((room) => room.role === role && sim.rooms.byId(room.id).state !== 'cleared');
      sim.rooms.byId(id).state = 'cleared';
      sim.game.events.emit('roomCleared', { roomId: id, elite: false, rank: null, boss: false, hazardKills: 0 });
    };
    for (const role of ['combat', 'combat', 'key', 'exit']) clear(role);
    return gained;
  };
  const gained = play('one', 'barber');
  assert.equal(gained.length, 3);
  assert.ok(isBuildPiece(gained[0].gearId) && suitsClass(gained[0].gearId, 'barber') && gained[0].worn);
  assert.ok(gained.slice(1).every(({ gearId }) => GEAR[gearId].rarity === 'rare'));
  assert.equal(new Set(gained.map(({ gearId }) => gearId)).size, 3);
  assert.deepEqual(play('one', 'barber'), gained);
});

test('a third swing leaves its status, from a blade and from what is thrown', () => {
  for (const weapon of ['dull_dagger', 'ooze_sprayer']) {
    const { sim, me } = wearer('pyrotechnician', weapon, 'ember_jar');
    const dummy = dummyAt(sim, 0, 1.2, 5000);
    const has = [];
    for (let i = 0; i < 400 && !dummy.statuses.burning; i += 1) {
      press(sim, 'attackPressed');
      sim.game.step();
      has.push(me.body.attack?.step ?? null);
    }
    assert.ok(dummy.statuses.burning, weapon);
    assert.ok(has.includes(0) && has.includes(1) && has.includes(2), weapon);
  }
});

test('a dodge leaves thunder where it began, and not twice at once', () => {
  const { sim, went, hits } = wearer('courier', 'thunder_sandals');
  dummyAt(sim, 0.8, 0, 5000);
  press(sim, 'dodgePressed');
  stepFor(sim, 0.3);
  assert.deepEqual(went.map(({ on, type }) => [on, type]), [['dodge', 'shock']]);
  assert.ok(hits.length === 1 && hits[0].proc && hits[0].damage > 0 && !hits[0].combo);
});

test('what is killed goes off and may set off the next, five times at most', () => {
  const { sim, me, went } = wearer('pyrotechnician', 'loud_crown');
  const row = Array.from({ length: 9 }, (_, i) => dummyAt(sim, i * 2.2 - 8, 5, 1));
  sim.combat.hurt(row[0], { amount: 50, type: 'blunt', source: me.body, x: 0, z: 0 });
  stepFor(sim, 3);
  assert.equal(went.length, 5);
  assert.equal(row.filter(({ alive }) => alive).length, 3);
});

test('a skill sends a bolt of the class\'s own type at the nearest, twice a second at most', () => {
  const { sim, went } = wearer('exterminator', 'probation_familiar');
  dummyAt(sim, 0, 3, 5000);
  dummyAt(sim, 0, 6, 5000);
  const cast = () => sim.game.events.emit('skillCast', { id: 'c1', skillId: 'stapler', slot: 0, x: 0, z: 0 });
  cast();
  cast();
  stepFor(sim, 0.4);
  assert.deepEqual(went.map(({ type, points }) => [type, points]), [['toxic', [{ x: 0, z: 3 }]]]);
  stepFor(sim, 0.3);
  cast();
  stepFor(sim, 0.3);
  assert.equal(went.length, 2);
});

test('a heal hurts whoever is near and never heals again for it', () => {
  const { sim, me, went, hits } = wearer('grief_counselor', 'second_halo');
  dummyAt(sim, 1.5, 0, 5000);
  assert.ok(me.derived.mods.partyLeech > 0);
  me.body.hp = 10;
  sim.combat.heal(me.body, 20);
  stepFor(sim, 3);
  assert.equal(went.length, 1);
  assert.equal(hits.length, 1);
  assert.equal(me.body.hp, 30);
});

test('a change of bars, an item used and a hit taken each set off the gear that waits for them', () => {
  const moments = {
    second_opinion: ['crown_two_minds', 'swap', ({ sim, me }) => {
      me.sheet.spare = ['walk_it_off', null, null, null];
      press(sim, 'swapPressed');
    }],
    excess_contents: ['overpacked_vest', 'item', ({ sim, me }) => {
      changeSheet(me.body.ctx, me, { ...me.sheet, items: { stale_bagel: 2 }, belt: { ...me.sheet.belt, restorative: 'stale_bagel' } });
      me.body.hp = 10; // Nobody eats while they are well.
      press(sim, 'restorativePressed');
    }],
    hull_breach: ['sealed_helmet', 'hurt', ({ sim, me }) => {
      sim.combat.hurt(me.body, { amount: 20, type: 'blunt', x: me.body.x, z: me.body.z + 1 });
    }],
  };
  for (const [perk, [gearId, on, happen]] of Object.entries(moments)) {
    assert.equal(GEAR[gearId].perk, perk);
    const fight = wearer('pyrotechnician', gearId);
    const { sim, me, went, hits } = fight;
    const foe = dummyAt(sim, me.body.x + 1.6, me.body.z, 5000);
    stepFor(sim, 1);
    assert.deepEqual(went, [], `${gearId} waits`);
    happen(fight);
    stepFor(sim, 2.5);
    assert.deepEqual(went.map((event) => event.on), [on], gearId);
    assert.ok(foe.hp < foe.maxHp && hits.every(({ proc }) => proc), gearId);
  }
});

test('burning is not being hit, for gear that waits for a hit', () => {
  const { sim, me, went } = wearer('pyrotechnician', 'sealed_helmet');
  dummyAt(sim, me.body.x + 1.6, me.body.z, 5000);
  sim.combat.hurt(me.body, { amount: 5, type: 'fire', dot: true, x: me.body.x, z: me.body.z });
  stepFor(sim, 1);
  assert.deepEqual(went, []);
});

test('what repeats a skill and what saves an item have a limit', () => {
  const hat = derive(wearing({ ...signed('auctioneer'), level: 18 }, 'repeating_hat'));
  assert.equal(hat.mods.echo, 0.4);
  const both = derive(wearing({ ...signed('pharmacist'), level: 18 }, 'bottomless_bandolier'));
  assert.ok(both.itemSave > 0.44 && both.itemSave <= 0.5);
});

test('what waits to go off is part of the state', () => {
  const runs = [wearer('courier', 'thunder_sandals'), wearer('courier', 'thunder_sandals')];
  for (const { sim } of runs) {
    press(sim, 'dodgePressed');
    sim.game.step();
  }
  assert.equal(hashSim(runs[0].sim), hashSim(runs[1].sim));
  assert.ok(runs[0].sim.gearPowers.snapshot().pending.length === 1);
});

test('a better piece in the pack is named once: as it comes, or as a class makes it so', () => {
  const sheet = wearing(signed('pyrotechnician'), 'hood_of_mystery');
  assert.deepEqual(betterThanWorn(addGear(sheet, 'loud_crown'), 'loud_crown'), { slot: 'head', over: 'hood_of_mystery' });
  assert.equal(betterThanWorn(addGear(sheet, 'rental_helm'), 'rental_helm'), null, 'worse');
  assert.equal(betterThanWorn(sheet, 'hood_of_mystery'), null, 'worn');
  assert.equal(betterThanWorn(addGear(sheet, 'sponsor_plate'), 'sponsor_plate'), null, 'its slot is empty');

  const sim = floorSim({ map: 'office', floor: 2 });
  const me = local(sim);
  const advice = [];
  sim.game.events.on('gearAdvice', (event) => advice.push(event));
  changeSheet(me.body.ctx, me, addGear({ ...sheet, cls: null }, 'psychic_circlet'));
  changeSheet(me.body.ctx, me, { ...me.sheet, cls: 'pyrotechnician' });
  for (let i = 0; i < 2; i += 1) sim.game.events.emit('classSigned', { id: 'c1', cls: 'pyrotechnician', slots: [] });
  assert.deepEqual(advice, [{ id: 'c1', gearId: 'psychic_circlet', slot: 'head', over: 'hood_of_mystery' }]);
});

test('gear suits either class of two, and is judged by the stats of both', () => {
  const pieces = Object.values(GEAR).filter(({ live }) => live).map(({ id }) => id);
  for (const cls of live) {
    for (const second of live) for (const id of pieces) assert.equal(suitsSheet(id, { cls, second }), suitsClass(id, cls) || suitsClass(id, second));
  }
  assert.ok(pieces.every((id) => suitsSheet(id, { cls: 'bouncer' }) === suitsClass(id, 'bouncer') && !suitsSheet(id, { cls: null })));
  // What only a Tidecaller has a use for is worth more to a Bouncer who is one as well.
  const bouncer = sheetAtLevel({ cls: 'bouncer', level: 51 });
  const both = { ...bouncer, second: 'lifeguard' };
  const theirs = pieces.filter((id) => suitsClass(id, 'lifeguard') && !suitsClass(id, 'bouncer') && !GEAR[id].attack);
  const more = theirs.filter((id) => worthOf(both, id) > worthOf(bouncer, id));
  assert.ok(theirs.length > 5 && more.length >= theirs.length * 0.8, `${more.length} of ${theirs.length}`);
});
