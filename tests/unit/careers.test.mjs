import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProfile, classFit, classOffer, reasonLine } from '../../src/game/careers.js';
import { CLASSES, DEPTS } from '../../src/game/content/index.js';
import { createSim } from '../../src/game/sim.js';
import { newSheet } from '../../src/game/sheet.js';
import { createStats } from '../../src/game/stats.js';

function build(race, points, skills, counters = {}) {
  const sheet = newSheet(race);
  const stats = createStats();
  for (const [name, value] of Object.entries(points)) stats[name] += value;
  return { ...sheet, stats, skills: { ...sheet.skills, ...skills }, counters };
}

const tank = build('gargoyle', { grit: 16, brawn: 11, reflex: 6 },
  { make_a_scene: 50, stapler: 60, filing_cabinet: 30, walk_it_off: 10 }, { guards: 45 });
const healer = build('mothfolk', { smarts: 20, grit: 8, reflex: 5 }, { walk_it_off: 120, cpr_probably: 12, stapler: 40 });
const pyro = build('human', { smarts: 24, reflex: 6, grit: 3 }, { hot_coffee: 100, fire_drill: 40, extension_cord: 20 });
const ids = (sheet) => classOffer(sheet).map(({ cls }) => cls);
const slots = (sheet) => classOffer(sheet).map(({ slot }) => slot);

test('a build is read as its points, the departments its skills touch and its habits', () => {
  const profile = buildProfile(tank);
  assert.equal(profile.placed.grit, 16);
  assert.equal(profile.share.grit, 16 / 33);
  assert.equal(profile.role.logistics, 95 / 195);
  assert.equal(profile.role.trades, 90 / 195);
  assert.deepEqual(profile.habit.guards, { count: 45, meter: 1 });
  assert.equal(profile.habit.blunt.meter, 0.75);
  const stats = (2 * (16 / 33) + 11 / 33) / 3;
  assert.ok(Math.abs(classFit(profile, 'bouncer').fit - (0.5 * stats + 0.3 * (95 / 195) + 0.2)) < 1e-12);
});

test('the offers of the main game, for the same sheets', () => {
  assert.deepEqual(ids(newSheet('human')), ['bouncer', 'line_cook', 'notary', 'paramedic', 'temp']);
  assert.deepEqual(slots(newSheet('human')), ['fit', 'fit', 'fit', 'sideways', 'race']);
  assert.deepEqual(ids(newSheet('mothfolk')), ['bouncer', 'line_cook', 'notary', 'paramedic', 'roadie']);
  assert.deepEqual(slots(newSheet('mothfolk')), ['fit', 'fit', 'fit', 'sideways', 'fit']);
  assert.deepEqual(ids(tank), ['bouncer', 'forklift_operator', 'barber', 'stunt_double', 'crossing_guard']);
  assert.deepEqual(classOffer(tank)[0].reasons, [
    { kind: 'habit', habit: 'taunts', count: 50 }, { kind: 'stat', stat: 'grit', points: 16 },
  ]);
  assert.deepEqual(ids(healer).slice(0, 3), ['paramedic', 'lifeguard', 'grief_counselor']);
  assert.deepEqual(classOffer(pyro)[0], {
    cls: 'pyrotechnician', slot: 'fit', reasons: [{ kind: 'stat', stat: 'smarts', points: 24 }, { kind: 'role', dept: 'trades' }],
  });
});

test('every race, and a guest without one, is offered five different live classes, and the same five again', () => {
  for (const race of ['human', 'mallrat', 'gargoyle', 'mothfolk', 'bog_goblin', null]) {
    for (const sheet of [newSheet(race), { ...tank, race }, { ...healer, race }, { ...pyro, race }]) {
      const before = structuredClone(sheet);
      const offer = classOffer(sheet);
      assert.equal(new Set(offer.map(({ cls }) => cls)).size, 5);
      for (const { cls } of offer) {
        assert.ok(CLASSES[cls].live, cls);
        assert.ok(!CLASSES[cls].races || CLASSES[cls].races.includes(race), `${cls} for ${race}`);
      }
      assert.deepEqual(classOffer(sheet), offer);
      assert.deepEqual(sheet, before);
    }
  }
});

test('every department has two live classes or more, and every live one a colour and a line on how it plays', () => {
  for (const dept of Object.keys(DEPTS)) {
    assert.ok(Object.values(CLASSES).filter((cls) => cls.live && cls.dept === dept).length >= 2, dept);
  }
  for (const { id, live, color, plays } of Object.values(CLASSES)) {
    if (live) assert.ok(/^#[0-9a-f]{6}$/.test(color) && plays.length > 20, id);
  }
});

test('a reason has a line in plain words', () => {
  assert.equal(reasonLine({ kind: 'stat', stat: 'smarts', points: 1 }), 'You put 1 point into Smarts.');
  assert.equal(reasonLine({ kind: 'role', dept: 'trades' }), 'You already play like Arsenal.');
  assert.equal(reasonLine({ kind: 'habit', habit: 'heals', count: 12 }), 'On file: 12 heals.');
  assert.ok(reasonLine({ kind: 'none' }).length > 0);
});

function practice() {
  const sim = createSim({ seed: 'sign', fixture: true, contestant: { name: 'Pat', race: 'human', look: { body: 1, color: 2 } } });
  const events = [];
  for (const type of ['classSigned', 'commandRejected', 'skillLearned']) {
    sim.game.events.on(type, (event) => events.push({ type, ...event }));
  }
  const sign = (cls) => {
    sim.game.local().intent.command = { type: 'signClass', cls };
    sim.game.step(1);
  };
  return { sim, events, sign };
}

test('signing gives the bonus, the perk and the first two skills, once and for good', () => {
  const { sim, events, sign } = practice();
  const before = sim.game.local().derived;
  sign('bouncer');
  const { sheet, derived } = sim.game.local();
  assert.equal(sheet.cls, 'bouncer');
  assert.equal(derived.stats.grit, before.stats.grit + CLASSES.bouncer.stats.grit);
  assert.ok(derived.perks.includes('thick_neck'));
  assert.ok(derived.known.includes('halt_mortal') && derived.known.includes('ward_of_warding'));
  assert.ok(sheet.loadout.includes('halt_mortal'));
  assert.ok(events.some(({ type, cls }) => type === 'classSigned' && cls === 'bouncer'));
  sign('courier');
  assert.equal(sim.game.local().sheet.cls, 'bouncer');
  assert.deepEqual(events.at(-1), { id: 'c1', type: 'signClass', reason: 'signed' });
});

test('nobody signs for a class that does not exist, that is not live, or away from the Career Fair', () => {
  const { sim, events, sign } = practice();
  sign('dog_walker');
  sign('constructor');
  sign(undefined);
  assert.deepEqual(events.map(({ reason }) => reason), ['class', 'class', 'class']);
  sim.game.sandbox = false;
  sign('bouncer');
  assert.equal(events.at(-1).reason, 'away');
  assert.equal(sim.game.local().sheet.cls, null);
});
