// Countersigned: what a skill of one contract does for the next one of the other. The rule asks
// for no pair by name, so each countersign with each shape of skill stands for all of them.

import test from 'node:test';
import assert from 'node:assert/strict';

import { CLASSES, SKILLS } from '../../src/game/content/index.js';
import { COUNTERSIGNS, GLOW_SECONDS } from '../../src/game/content/live/countersigns.js';
import { contractOf, countersignFor } from '../../src/game/countersign.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { hasStatus } from '../../src/game/statuses.js';
import { PAIR_CLASSES, PAIR_PLACES, pairContestant, pairStart } from '../../src/shell/pairBuilds.js';
import { FLOORS } from '../../src/world/floors/index.js';

const LOOK = { body: 1, color: 2 };
const LIVE = Object.values(CLASSES).filter(({ live }) => live).map(({ id }) => id);

/** The practice room with a pair in it, and one dummy where it is wanted. No other stands about. */
function bench(cls, second, { dummy = { x: 0, z: 2.2 }, race = 'human' } = {}) {
  const sim = createSim({
    seed: 'countersign', fixture: true, contestant: { name: 'Pat', race, look: LOOK, cls, second, level: 55 },
  });
  const { game, combat } = sim;
  const me = game.local();
  for (const { id } of sim.floor.dummies) combat.removeTarget(id);
  sim.floor.dummies.length = 0;
  me.body.setPosition(0, 0);
  me.body.facing = 0;
  const foe = dummy && combat.spawnDummy({ x: me.body.x + dummy.x, z: me.body.z + dummy.z });
  const signs = [];
  const log = [];
  game.events.on('countersigned', (event) => { signs.push({ tick: game.tick, ...event }); log.push('countersigned'); });
  game.events.on('hit', () => log.push('hit'));
  game.events.on('zoneSpawned', () => log.push('field'));
  game.events.on('waveSpawned', () => log.push('field'));
  game.events.on('projectileSpawned', () => log.push('field'));
  game.events.on('effectsLanded', ({ skillId }) => log.push(skillId));
  /** Press a skill as its key would, and wait until the cast is over. */
  const cast = (skillId, { wait = true } = {}) => {
    me.sheet = { ...me.sheet, loadout: [skillId, null, null, null] };
    me.cooldowns = {};
    me.body.mp = me.body.maxMp;
    me.body.stamina = me.body.maxStamina;
    me.intent.hasAim = true;
    me.intent.aimX = me.body.x;
    me.intent.aimZ = me.body.z + 2.2;
    me.intent.skillPressed[0] = true;
    game.step();
    for (let i = 0; wait && me.cast && i < 240; i += 1) game.step();
  };
  const glow = (id, time = GLOW_SECONDS) => { me.countersign = { cls: id, time }; };
  return { sim, me, foe, signs, log, cast, glow };
}

/** One live skill of each shape and side there is, of a class of its own. */
const SHAPES = [...new Map(Object.values(SKILLS)
  .filter(({ live, cls, hits }) => live && cls && hits !== 'downed')
  .map((skill) => {
    const { kind, range = null, delay = 0, duration = 0 } = skill.shape;
    return [`${kind}${kind === 'circle' && range > 0 ? ' at a range' : ''}${delay ? ' that waits' : ''}${duration ? ' that lies' : ''}${skill.strikes ? ' in strikes' : ''}, ${skill.hits}`, skill];
  })).entries()];

test('every live class has a countersign, in words short enough for a card', () => {
  assert.deepEqual(Object.keys(COUNTERSIGNS).sort(), [...LIVE].sort());
  for (const { cls, does } of Object.values(COUNTERSIGNS)) assert.ok(does.length > 10 && does.length <= 80, `${cls}: ${does.length}`);
});

test('each countersign lands with each shape of skill: once, in sight, and before the skill does', () => {
  assert.ok(SHAPES.length >= 10, `${SHAPES.length} shapes`);
  for (const [shape, skill] of SHAPES) {
    for (const cls of LIVE.filter((id) => id !== skill.cls)) {
      const name = `${cls} with ${skill.id} (${shape})`;
      const { me, foe, signs, log, cast, glow } = bench(cls, skill.cls);
      glow(cls);
      cast(skill.id);
      assert.equal(signs.length, 1, name);
      const [sign] = signs;
      assert.deepEqual([sign.cls, sign.by, sign.skillId], [cls, skill.cls, skill.id], name);
      const { self } = COUNTERSIGNS[cls];
      if (!self && sign.onFoe) {
        assert.ok(sign.hits >= 1, `${name}: hit nobody`);
        // Nothing of the skill's own comes before it.
        assert.ok(log.indexOf('countersigned') < (log.indexOf(skill.id) + 1 || Infinity), `${name}: ${log}`);
        assert.ok(!log.slice(0, log.indexOf('countersigned')).includes('field'), `${name}: ${log}`);
      }
      if (!self && !['dash', 'blink'].includes(skill.shape.kind)) assert.ok(sign.onFoe, `${name}: missed whoever stood there`);
      assert.equal(me.countersign?.cls, skill.cls, `${name}: what it leaves`);
      assert.ok(Number.isFinite(foe.x) && Number.isFinite(me.body.hp), name);
    }
  }
});

test('one after the other, each signs for the one before, for as long as it is kept up', () => {
  const { me, foe, signs, cast } = bench('lifeguard', 'electrician');
  cast(CLASSES.lifeguard.skills[0]);
  assert.equal(signs.length, 0, 'the first of them has nothing to answer');
  assert.equal(me.countersign.cls, 'lifeguard');
  cast(CLASSES.electrician.skills[0]);
  cast(CLASSES.lifeguard.skills[0]);
  assert.deepEqual(signs.map(({ cls, by }) => [cls, by]), [['lifeguard', 'electrician'], ['electrician', 'lifeguard']]);
  // Two running of one contract: the second has nothing to add.
  cast(CLASSES.lifeguard.skills[0]);
  assert.equal(signs.length, 2);
  assert.ok(foe.id);
});

test('the Tidecaller soaks them, and the lightning that comes with it is Conducted', () => {
  const { sim, foe, cast, glow } = bench('lifeguard', 'electrician');
  const combos = [];
  sim.game.events.on('combo', ({ id }) => combos.push(id));
  glow('lifeguard');
  cast('forked_lightning');
  assert.ok(combos.includes('conducted'), `${combos}`);
  assert.ok(!hasStatus(foe, 'soaked'), 'the water is used up');
});

test('the glow is gone when its time is up, and what is pressed in time counts though it lands late', () => {
  const { sim, me, signs, cast } = bench('lifeguard', 'electrician');
  cast(CLASSES.lifeguard.skills[0]);
  for (let i = 0; i <= GLOW_SECONDS * 60; i += 1) sim.game.step();
  assert.equal(me.countersign, null);
  cast('forked_lightning');
  assert.equal(signs.length, 0);

  const slowest = CLASSES.electrician.skills.map((id) => SKILLS[id]).sort((a, b) => b.windup - a.windup)[0];
  const late = bench('lifeguard', 'electrician');
  late.glow('lifeguard', 0.05);
  late.cast(slowest.id);
  assert.equal(late.signs.length, 1, slowest.id);
});

test('general skills, gear and items neither carry one nor end the glow, and one contract has none', () => {
  const { me, signs, cast, glow } = bench('lifeguard', 'electrician');
  glow('lifeguard');
  cast('stapler');
  assert.deepEqual([signs.length, me.countersign.cls], [0, 'lifeguard']);
  me.sheet = { ...me.sheet, skills: { ...me.sheet.skills, blink_strike: 0 } };
  assert.equal(countersignFor(me, SKILLS.blink_strike), null, 'a skill of a third class');
  assert.equal(contractOf({ cls: 'courier', second: null }, SKILLS.blink_strike), null);

  const alone = bench('lifeguard', null);
  for (const id of CLASSES.lifeguard.skills.slice(0, 3)) alone.cast(id);
  assert.deepEqual([alone.signs.length, alone.me.countersign], [0, null]);
});

test('a skill that is broken off spends nothing: the glow is still there for the next', () => {
  const { sim, me, signs, cast, glow } = bench('lifeguard', 'electrician');
  const [slowest] = CLASSES.electrician.skills.map((id) => SKILLS[id]).sort((a, b) => b.windup - a.windup);
  glow('lifeguard');
  cast(slowest.id, { wait: false });
  assert.equal(me.cast.signing, 'lifeguard');
  me.body.stun?.(0.1);
  me.cast = null;
  sim.game.step();
  assert.deepEqual([signs.length, me.countersign.cls], [0, 'lifeguard']);
});

test('with nobody near it lands round the caster, and what is for the caster where a leap or a blink ends', () => {
  const { me, signs, cast, glow } = bench('lifeguard', 'courier', { dummy: null });
  glow('lifeguard');
  const blink = CLASSES.courier.skills.map((id) => SKILLS[id]).find(({ shape }) => shape.kind === 'blink') ?? SKILLS[CLASSES.courier.skills[0]];
  cast(blink.id);
  assert.deepEqual([signs[0].onFoe, signs[0].x, signs[0].z], [false, me.body.x, me.body.z]);

  const healer = bench('paramedic', 'courier', { dummy: null });
  healer.glow('paramedic');
  healer.cast(blink.id);
  const [zone] = healer.sim.fields.zones;
  assert.ok(zone, 'no ground');
  assert.ok(Math.hypot(zone.x - healer.me.body.x, zone.z - healer.me.body.z) < 0.01);
});

test('it reaches nobody behind a wall', () => {
  const { sim, me, signs, cast, glow } = bench('lifeguard', 'electrician', { dummy: { x: 0, z: 3 } });
sim.collision.addMany([{ type: 'box', x: me.body.x, z: me.body.z + 1.4, halfX: 5, halfZ: 0.15 }]);
  glow('lifeguard');
  cast('forked_lightning');
  assert.deepEqual([signs.length, signs[0].onFoe, signs[0].hits], [1, false, 0]);
});

const FOES = PAIR_PLACES.find(({ id }) => id === 'four').foes;

/** Four of Floor 9's monsters and no dummies, with the bot at the keys. */
function fight(cls, second, { seconds = 90 } = {}) {
  const sim = createSim({
    seed: 'ring', fixture: true, sandbox: false, ai: true, foes: [...FOES], contestant: pairContestant({ cls, second, level: 55 }),
  });
  const me = sim.game.local();
  const monsters = [...sim.floor.enemies.enemies.values()];
  const from = new Set();
  let signs = 0;
  sim.game.events.on('skillCast', ({ skillId }) => from.add(SKILLS[skillId].cls));
  sim.game.events.on('countersigned', () => { signs += 1; });
  let ticks = 0;
  while (ticks < seconds * 60 && me.body.alive && monsters.some(({ alive }) => alive)) {
    sim.game.step();
    ticks += 1;
  }
  return { sim, me, from, signs, ticks, left: monsters.filter(({ alive }) => alive).length };
}

test('a ring of 24 fights, each class once first and once second: won, with both contracts, Countersigned', () => {
  LIVE.forEach((cls, i) => {
    const second = LIVE[(i + 7) % LIVE.length]; // of another division
    const { me, from, signs, left } = fight(cls, second);
    const name = `${cls} and ${second}`;
    assert.ok(me.body.alive && left === 0, `${name}: ${left} left`);
    assert.ok(from.has(cls) && from.has(second), `${name}: cast only from ${[...from]}`);
    assert.ok(signs >= 3, `${name}: ${signs} signed`);
  });
});

/** A pair at the door of the High Tide, who comes and goes with the water. */
function atTheTide(cls, second, options = {}) {
  const sim = createSim({ seed: 'tide pair', floor: 10, startAt: 'boss', contestant: pairContestant({ cls, second, level: 44 }), ...options });
  const boss = [...sim.floor.enemies.enemies.values()].find(({ kind }) => kind === 'the_high_tide');
  return { sim, me: sim.game.local(), boss };
}

test('a glow runs its own time while the water turns, and is answered at high water', () => {
  const { sim, me } = atTheTide('lifeguard', 'electrician');
  const signs = [];
  sim.game.events.on('countersigned', ({ cls }) => signs.push([cls, sim.game.tide.phase]));
  sim.tide.restore({ phase: 'rising', clock: 1 });
  me.countersign = { cls: 'lifeguard', time: GLOW_SECONDS };
  for (let step = 0; step < 120; step += 1) sim.game.step();
  assert.equal(sim.game.tide.phase, 'high');
  assert.ok(Math.abs(me.countersign.time - (GLOW_SECONDS - 2)) < 0.01, `${me.countersign.time} s left`);
  me.sheet = { ...me.sheet, loadout: ['forked_lightning', null, null, null] };
  me.body.mp = me.body.maxMp;
  me.intent.skillPressed[0] = true;
  for (let step = 0; step < 90; step += 1) sim.game.step();
  assert.deepEqual(signs, [['lifeguard', 'high']]);
});

test('three pairs with Health to spare beat the High Tide, sign for each other as the water comes and goes, and never reach her while she is out', () => {
  for (const [cls, second] of [['lifeguard', 'electrician'], ['bouncer', 'pyrotechnician'], ['courier', 'notary']]) {
    const name = `${cls} and ${second}`;
    const { sim, me, boss } = atTheTide(cls, second, { ai: true });
    sim.game.mode = 'attract';
    const signedAt = new Set();
    let outs = 0;
    sim.game.events.on('bossEbbed', () => { outs += 1; });
    sim.game.events.on('countersigned', () => signedAt.add(sim.game.tide.phase));
    sim.game.events.on('hit', ({ targetId }) => assert.ok(targetId !== boss.id || !boss.ebbed, `${name}: hit while she was out`));
    for (let step = 0; step < 300 * 60 && boss.alive; step += 1) {
      me.body.hp = me.body.maxHp; // They wear nothing, and this is about the water.
      sim.game.step();
    }
    assert.ok(!boss.alive, `${name}: she has ${Math.round((boss.hp / boss.maxHp) * 100)}% left`);
    assert.ok(outs > 0 && signedAt.has('low') && signedAt.has('high'), `${name}: signed at ${[...signedAt]}`);
  }
});

test('the same fight twice ends in the same state', () => {
  assert.equal(hashSim(fight('roadie', 'rodeo_clown', { seconds: 12 }).sim), hashSim(fight('roadie', 'rodeo_clown', { seconds: 12 }).sim));
});

test('the page for trying a pair can start all of them, everywhere it offers', () => {
  assert.equal(PAIR_CLASSES.length, 24);
  assert.equal(PAIR_PLACES.length, 5);
  for (const cls of PAIR_CLASSES) {
    for (const second of PAIR_CLASSES.filter((id) => id !== cls)) {
      const { contestant, practice, foes } = pairStart({ cls, second, level: 51 }, PAIR_PLACES[0]);
      if (second !== PAIR_CLASSES.find((id) => id !== cls)) continue;
      const me = createSim({ seed: 'pair', fixture: practice, foes, contestant }).game.local();
      assert.deepEqual([me.sheet.cls, me.sheet.second, me.sheet.level, me.sheet.unspent], [cls, second, 51, 0]);
    }
  }
  const { start, practice } = pairStart({ cls: 'bouncer', second: 'courier', level: 72 }, PAIR_PLACES.at(-1));
  assert.deepEqual([start, practice], [{ floor: Math.max(...Object.keys(FLOORS).map(Number)), startAt: 'boss' }, undefined]);
});
