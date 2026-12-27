// Backstage, the room a run of The Season is begun from: its marks, desk, clock, dummy and doors.

import test from 'node:test';
import assert from 'node:assert/strict';

import { copyIntent, createIntent } from '../../src/core/intent.js';
import { fullLook } from '../../src/game/looks.js';
import { objectiveFacts, objectiveOf } from '../../src/game/objective.js';
import { ADDENDUM_SPONSORS } from '../../src/game/content/live/addenda.js';
import { CLASSES } from '../../src/game/content/index.js';
import { LEAVE_SECONDS, SEASON_CLASSES, seasonContestant } from '../../src/game/season.js';
import { careerOf, newFile, readFile, settle as settleFile } from '../../src/game/seasonFile.js';
import { createSim } from '../../src/game/sim.js';
import { TERM_SECONDS } from '../../src/game/term.js';
import { hashSim } from '../../src/game/stateHash.js';
import { arenasFor } from '../../src/world/floors/chambers.js';
import { roomAtWorld } from '../../src/world/dungeon.js';
import { press, settle } from './helpers.mjs';

const player = (cls = 'bouncer', file = newFile()) => seasonContestant({ name: 'Pat', race: 'human', look: fullLook({ body: 0, color: 0 }), cls, file });
const backstage = ({ cls, file, seed = 'boards', ...more } = {}) => createSim({ seed, map: 'season', backstage: true, contestant: player(cls, file), ...more });
const station = (sim, kind, cls) => sim.floor.interactables.stations.find((each) => each.station === kind && (!cls || each.cls === cls));
const doorsOf = (sim) => sim.floor.interactables.doors.filter(({ way }) => way === 'out');

/** Stand south of a thing, or at `dx`, `dz` from it, and press Interact. */
function use(sim, { x, z }, [dx, dz] = [0, 1]) {
  settle(sim);
  sim.game.local().body.setPosition(x + dx, z + dz);
  press(sim, 'interactPressed');
  sim.game.step();
}
const become = (sim, cls) => use(sim, station(sim, 'mark', cls));
function order(sim, command) {
  const said = [];
  const offs = ['commandDone', 'commandRejected'].map((type) => sim.game.events.on(type, (event) => said.push(event.reason ?? 'done')));
  sim.game.local().intent.command = command;
  sim.game.step();
  settle(sim);
  for (const off of offs) off?.();
  return said[0];
}
const atDesk = (sim) => {
  const { x, z } = station(sim, 'file');
  sim.game.local().body.setPosition(x + 1, z);
  settle(sim);
};
function goThrough(sim, contract = 0) {
  use(sim, doorsOf(sim).find((door) => door.contract === contract), [0, 0.9]);
  for (let i = 0; i <= LEAVE_SECONDS * 60 + 2 && sim.game.season.backstage; i += 1) settle(sim);
}

test('it has a mark for every class, a desk, a clock, a dummy and a door for every sponsor, and all can be walked to', () => {
  assert.deepEqual(arenasFor('backstage'), ['backstage']);
  const sim = backstage();
  const { stations } = sim.floor.interactables;
  assert.deepEqual(stations.filter((each) => each.station === 'mark').map(({ cls }) => cls).sort(), Object.keys(SEASON_CLASSES).sort());
  assert.deepEqual(sim.game.season.contracts.map(({ reward }) => reward), ADDENDUM_SPONSORS.map((sponsor) => ({ kind: 'addendum', sponsor })));
  assert.equal(sim.floor.dummies.length, 1);
  assert.equal(sim.rooms.byId(0).state, 'safe');
  assert.ok(doorsOf(sim).every(({ barred }) => !barred));
  const { layout, navGrid, dummies } = sim.floor;
  for (const to of [...stations, ...doorsOf(sim), ...dummies]) {
    const end = navGrid.findPath(layout.start, to, { allowPartial: true }).points.at(-1);
    assert.ok(Math.hypot(end.x - to.x, end.z - to.z) < 1.3, `${to.cls ?? to.station ?? to.id} can be reached`);
  }
  for (const a of stations) for (const b of stations) assert.ok(a === b || Math.hypot(a.x - b.x, a.z - b.z) >= 2, 'one thing to a press');
});

test('Interact at a mark makes them that class, just as a run with it begins', () => {
  for (const cls of Object.keys(SEASON_CLASSES)) {
    const sim = backstage({ cls: cls === 'bouncer' ? 'courier' : 'bouncer' });
    become(sim, cls);
    const straight = createSim({ seed: 'boards', map: 'season', contestant: player(cls) }).game.local();
    const me = sim.game.local();
    assert.deepEqual(me.sheet, straight.sheet, cls);
    assert.deepEqual(me.firstSheet, straight.firstSheet, cls);
    assert.equal(me.body.maxHp, straight.body.maxHp, cls);
  }
});

test('a door begins the run its sponsor pays for: the very one that would have begun without the room', () => {
  for (const [contract, sponsor] of ADDENDUM_SPONSORS.entries()) {
    const sim = backstage();
    assert.equal(sim.game.state().season.stop, 0);
    // What was done in here leaves nothing behind.
    use(sim, station(sim, 'clock'), [0, -1]);
    become(sim, 'pyrotechnician');
    const [dummy] = sim.floor.dummies;
    for (let i = 0; i < 40; i += 1) {
      sim.game.local().body.setPosition(dummy.x, dummy.z + 1, Math.PI);
      if (i % 2) press(sim, 'attackPressed');
      else press(sim, 'skillPressed', 0);
      sim.game.step();
    }
    goThrough(sim, contract);
    const straight = createSim({ seed: 'boards', map: 'season', contestant: player('pyrotechnician'), sponsor, term: true });
    const { began, term, ...run } = sim.game.season;
    const { began: from, term: whole, ...same } = straight.game.season;
    assert.ok(began > from && term && whole);
    assert.deepEqual(run, same);
    assert.equal(sim.game.floorSeed, straight.game.floorSeed);
    assert.equal(sim.game.state().season.stop, 1);
    const [me, them] = [sim.game.local(), straight.game.local()];
    assert.deepEqual(me.sheet, them.sheet);
    assert.deepEqual([me.body.hp, me.body.mp, me.cooldowns, me.audience], [them.body.hp, them.body.mp, them.cooldowns, them.audience]);
    assert.equal(sim.game.slain, 0);
  }
});

test('skills in another order go on with them, and another run begins with the sponsor and the Term as they were', () => {
  const sim = backstage();
  use(sim, station(sim, 'clock'), [0, -1]);
  const [first, second] = sim.game.local().sheet.loadout;
  assert.equal(order(sim, { type: 'setLoadout', slots: [second, first, null, null] }), 'done');
  goThrough(sim, 2);
  assert.deepEqual(sim.game.local().sheet.loadout, [second, first, null, null]);
  sim.game.local().body.hp = 0;
  sim.game.local().body.dead = true;
  sim.game.events.emit('contestantDied', { id: 'c1', x: 0, z: 0 });
  for (let i = 0; i < 400 && sim.game.gameState !== 'results'; i += 1) settle(sim);
  assert.equal(sim.game.gameState, 'results');
  press(sim, 'interactPressed');
  sim.game.step();
  const { run, sponsor, term, backstage: again } = sim.game.season;
  assert.deepEqual([run, sponsor, term !== null, again], [2, ADDENDUM_SPONSORS[2], true, null]);
});

test('a press at a mark, the desk or the clock is never taken by a door', () => {
  const sim = backstage();
  const { stations } = sim.floor.interactables;
  for (const { station: kind, cls, x, z } of stations) {
    for (const [dx, dz] of [[1.3, 0], [0, 1.3], [0, -1.3], [-1.3, 0]]) {
      const reached = sim.floor.interactables.thingInReach({ id: sim.game.localId, statuses: {}, dead: false, x: x + dx, z: z + dz });
      if (roomAtWorld(sim.floor.dungeon, x + dx, z + dz)) assert.equal(reached?.station, kind, `${cls ?? kind} from ${dx}, ${dz}`);
    }
  }
});

test('the clock puts the Term on and off, and time in here is never on it', () => {
  const sim = backstage({ term: true });
  assert.equal(sim.game.season.backstage.term, true);
  use(sim, station(sim, 'clock'), [0, -1]);
  assert.equal(sim.game.season.backstage.term, false);
  use(sim, station(sim, 'clock'), [0, -1]);
  goThrough(sim);
  assert.ok(sim.game.season.term.left > TERM_SECONDS - 1);
});

test('the dummy pays nothing, stands up again, and nobody runs dry on it', () => {
  const sim = backstage({ cls: 'stunt_double' });
  const me = sim.game.local();
  const [{ id, x, z }] = sim.floor.dummies;
  sim.combat.byId(id).hp = 1;
  me.body.mp = 0;
  me.body.setPosition(x, z + 1, Math.PI);
  press(sim, 'attackPressed');
  for (let i = 0; i < 60; i += 1) sim.game.step();
  assert.equal(sim.combat.byId(id).alive, false);
  assert.equal(sim.game.slain, 0);
  assert.deepEqual([me.sheet.xp, me.sheet.gold, me.sheet.subscribers], [me.firstSheet.xp, me.firstSheet.gold, me.firstSheet.subscribers]);
  assert.ok(me.body.mp > 0);
  for (let i = 0; i < 240; i += 1) settle(sim);
  assert.equal(sim.combat.byId(id).alive, true);
});

test('the desk spends Royalties, and what it changes is worn at once', () => {
  const file = readFile({ ...newFile(), runs: 3, royalties: 36, learned: { bouncer: ['stonewall'] }, lost: ['second_opinion', 'polite_absence'], rerun: 'second_opinion' });
  const sim = backstage({ file });
  const me = sim.game.local();
  assert.equal(order(sim, { type: 'buyWare', ware: 'catering' }), 'away');
  atDesk(sim);
  assert.equal(order(sim, { type: 'buyWare', ware: 'nonsense' }), 'no_such');
  assert.equal(order(sim, { type: 'bringRetainer', retainer: 'catering' }), 'none');
  assert.equal(order(sim, { type: 'setStart', cls: 'bouncer', weapon: true }), 'none');
  const potions = me.sheet.items.healing_potion;
  assert.equal(order(sim, { type: 'buyWare', ware: 'catering' }), 'done');
  assert.equal(me.sheet.items.healing_potion, potions + 1);
  assert.equal(order(sim, { type: 'buyWare', ware: 'catering' }), 'owned');
  assert.equal(order(sim, { type: 'buyWare', ware: 'skill_pyrotechnician' }), 'untaught');
  assert.equal(order(sim, { type: 'buyWare', ware: 'weapon_bouncer' }), 'done');
  assert.equal(me.sheet.equipped.weapon, SEASON_CLASSES.bouncer.other);
  assert.equal(order(sim, { type: 'setStart', cls: 'bouncer', weapon: false }), 'done');
  assert.equal(me.sheet.equipped.weapon, SEASON_CLASSES.bouncer.weapon);
  assert.equal(order(sim, { type: 'buyWare', ware: 'skill_bouncer' }), 'short');
  assert.equal(order(sim, { type: 'bringRetainer', retainer: null }), 'done');
  assert.equal(me.sheet.items.healing_potion, potions);
  assert.equal(order(sim, { type: 'rerun', addendum: 'polite_absence' }), 'done');
  assert.equal(order(sim, { type: 'rerun', addendum: 'jet_lag' }), 'none');
  assert.deepEqual([me.file.rerun, me.file.owned, me.file.retainer], ['polite_absence', ['catering', 'weapon_bouncer'], null]);
  goThrough(sim);
  assert.equal(order(sim, { type: 'buyWare', ware: 'catering' }), 'away', 'and nowhere else');
});

test('a recording of Backstage and the run after it replays to the same state', () => {
  const play = (record) => {
    const sim = backstage({ file: readFile({ ...newFile(), royalties: 50 }) });
    const tape = record ?? [];
    if (record) {
      for (const intent of tape) {
        copyIntent(sim.game.local().intent, intent);
        sim.game.step();
      }
      return { sim, tape };
    }
    const steps = (frames, write) => {
      for (let i = 0; i < frames; i += 1) {
        const intent = createIntent();
        write?.(intent, i);
        copyIntent(sim.game.local().intent, intent);
        tape.push(copyIntent(createIntent(), intent));
        sim.game.step();
      }
    };
    /** Walk to a point with the stick, and press. */
    const walkTo = ({ x, z }, reach, last) => {
      const path = sim.floor.navGrid.findPath(sim.game.local().body, { x, z }, { allowPartial: true }).points;
      for (const point of path) {
        for (let i = 0; i < 400; i += 1) {
          const { body } = sim.game.local();
          const [dx, dz] = [point.x - body.x, point.z - body.z];
          const gap = Math.hypot(dx, dz);
          if (gap < 0.25 || Math.hypot(x - body.x, z - body.z) < reach) break;
          steps(1, (intent) => Object.assign(intent, { moveX: dx / gap, moveZ: dz / gap }));
        }
      }
      steps(1, last);
    };
    const interact = (intent) => { intent.interactPressed = true; };
    walkTo(station(sim, 'mark', 'lifeguard'), 1.4, interact);
    assert.equal(sim.game.local().sheet.cls, 'lifeguard');
    walkTo(station(sim, 'file'), 1.4, (intent) => { intent.command = { type: 'buyWare', ware: 'weapon_lifeguard' }; });
    assert.deepEqual(sim.game.local().file.owned, ['weapon_lifeguard']);
    walkTo(station(sim, 'clock'), 1.4, interact);
    assert.equal(sim.game.season.backstage.term, true);
    walkTo(doorsOf(sim)[1], 1.4, interact);
    steps(60);
    assert.equal(sim.game.season.stop, 0);
    steps(300, (intent, i) => { intent.attackPressed = i % 20 === 0; intent.moveX = Math.sign((i % 90) - 45) || 1; });
    return { sim, tape };
  };
  const first = play();
  const again = play(first.tape);
  assert.equal(again.sim.game.season.sponsor, ADDENDUM_SPONSORS[1]);
  assert.equal(hashSim(again.sim), hashSim(first.sim));
});

test('a bot goes straight to a door, and plays the run', () => {
  const sim = backstage({ ai: 'person' });
  for (let i = 0; i < 60 * 40 && sim.game.season.backstage; i += 1) sim.game.step();
  assert.equal(sim.game.season.backstage, null);
  assert.equal(sim.game.state().season.stop, 1);
});

test('the objective says what the room is for', () => {
  const sim = backstage();
  assert.equal(objectiveOf(objectiveFacts(sim)).text, 'Pick a mark, then a door');
});

test('runs and the furthest room are kept by class, and an old file starts them at nought', () => {
  const old = readFile({ runs: 5, furthest: 9, finishes: { bouncer: 1 } });
  assert.deepEqual(careerOf(old, 'bouncer'), { runs: 0, finishes: 1, furthest: 0 });
  const { sheet } = createSim({ seed: 'a', map: 'season', contestant: player('roadie') }).game.local();
  const lost = settleFile(old, { won: false, stop: 4, arena: 'row_a', by: 'chair', sheet }).file;
  const { file } = settleFile(lost, { won: false, stop: 2, arena: 'row_a', by: 'chair', sheet });
  assert.deepEqual(careerOf(file, 'roadie'), { runs: 2, finishes: 0, furthest: 4 });
  assert.deepEqual([file.runs, file.furthest], [7, 9]);
  assert.deepEqual(readFile(JSON.parse(JSON.stringify(file))), file);
  assert.deepEqual(readFile({ careers: { roadie: { runs: -1, furthest: 'x' }, nobody: { runs: 1 } } }).careers, { roadie: { runs: 0, furthest: 0 } });
});

test('every class of a season is live, and goes on with two of its own skills and a weapon it can hold', () => {
  for (const [cls, { skills }] of Object.entries(SEASON_CLASSES)) {
    assert.ok(CLASSES[cls].live, cls);
    assert.ok(skills.length === 2 && skills.every((id) => CLASSES[cls].skills.includes(id)), cls);
  }
});
