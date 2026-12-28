import test from 'node:test';
import assert from 'node:assert/strict';

import { changeSheet } from '../../src/game/contestants.js';
import { CLASSES, GEAR } from '../../src/game/content/index.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { fullLook } from '../../src/game/looks.js';
import { objectiveFacts, objectiveOf } from '../../src/game/objective.js';
import {
  ARRIVAL, FIRST_AID, LAST_SAFE, LEAVE_SECONDS, REST, SAFE_STOP, SEASON_CLASSES, SEASON_STOPS, STOPS, drawSeason, floorOf, nextRoom, seasonContestant,
} from '../../src/game/season.js';
import { shopStock } from '../../src/game/shop.js';
import { buildNavGrid, createSim } from '../../src/game/sim.js';
import { CollisionWorld } from '../../src/world/collision.js';
import { hashSim } from '../../src/game/stateHash.js';
import { ADDENDUM_SPONSORS } from '../../src/game/content/live/addenda.js';
import { ARENAS, arenaById, buildChamber } from '../../src/world/floors/chambers.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { layoutFloor } from '../../src/world/floorLayout.js';
import { killMonsters, monstersIn, press, settle, takeOffer as takeFromDesk } from './helpers.mjs';
import { waitingFor } from '../../src/render/hud/stationSigns.js';
import { milestonesOf, pickPerk } from '../../src/game/subscriberPerks.js';

const player = (cls = 'bouncer') => seasonContestant({ name: 'Pat', race: 'human', look: fullLook({ body: 0, color: 0 }), cls });
const season = (cls, { seed = 'season', ...more } = {}) => createSim({ seed, map: 'season', contestant: player(cls), ...more });
/** A sim whose first room is this arena: the seeds are tried until one draws it. */
function simIn(arena, cls = 'bouncer', options = {}) {
  for (let i = 0; i < 400; i += 1) {
    const { stops, contracts } = drawSeason(`arena ${i}`, 1);
    if (stops[0] === arena && contracts.length === 3) return season(cls, { seed: `arena ${i}`, ...options });
  }
  throw new Error(`no seed starts in ${arena}`);
}
const waysOut = (sim) => sim.floor.interactables.doors.filter(({ way }) => way === 'out');

/** Take the first of what a room lays out, if anything. */
function takeOffer(sim) {
  const [offer] = sim.floor.interactables.offers;
  if (!offer) return;
  settle(sim);
  takeFromDesk(sim, offer);
}

/** Past the Curtain of the mini-boss's room or the boss's, which they start outside. */
function stepIn(sim) {
  if (sim.rooms.byId(0).state !== 'hold') return;
  const { x, z, side } = sim.floor.interactables.doors.find(({ way }) => way === 'in');
  const [dx, dz] = { north: [0, -1], west: [-1, 0] }[side];
  sim.game.local().body.setPosition(x + dx * 1.5, z + dz * 1.5);
  settle(sim);
}

function clearChamber(sim, { take = true } = {}) {
  stepIn(sim);
  for (let i = 0; i < 20 && !['cleared', 'safe'].includes(sim.rooms.byId(0).state); i += 1) {
    const { goal } = sim.rooms.byId(0);
    if (goal?.left) goal.left = 1 / 60; // Its clock runs out.
    killMonsters(sim, 0);
    sim.game.step();
  }
  assert.match(sim.rooms.byId(0).state, /^(cleared|safe)$/);
  if (take) takeOffer(sim);
}

/** On, by the first door of each room, until this stop, counting from 0. */
function goTo(sim, stop) {
  sim.game.step();
  while (sim.game.season.stop < stop) goOn(sim);
}

/** Set the body down at a way out, the first unless told, and open it. */
function openWayOut(sim, door = waysOut(sim)[0]) {
  const { body } = sim.game.local();
  const inward = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[door.side];
  settle(sim);
  body.setPosition(door.x + inward[0] * 0.9, door.z + inward[1] * 0.9);
  press(sim, 'interactPressed');
  sim.game.step();
}

function goOn(sim) {
  clearChamber(sim);
  openWayOut(sim);
  for (let i = 0; i <= LEAVE_SECONDS * 60 + 2; i += 1) settle(sim);
}

test('every arena has one, two or three ways out, and Backstage one for each sponsor, all in view and with their contracts', () => {
  for (const { id, kind, leave } of ARENAS) {
    if (kind === 'backstage') assert.equal(leave.length, ADDENDUM_SPONSORS.length);
    else assert.ok(leave.length >= 1 && leave.length <= 3, id);
    for (let contracts = 0; contracts <= leave.length; contracts += 1) {
      const { doors } = buildChamber({ arena: id, monsters: ['intern'], contracts, seed: id });
      const ways = doors.filter(({ way }) => way === 'out');
      assert.equal(doors.length, ways.length + 1, id);
      assert.deepEqual(ways.map(({ contract }) => contract).sort(), contracts ? Array.from({ length: contracts }, (_, i) => i) : [null], id);
      // A door's side is the way into the room, so these are in the north wall and the west one.
      assert.ok(ways.every(({ side, width }) => ['south', 'east'].includes(side) && width === 2), id);
      for (const a of doors) for (const b of doors) assert.ok(a === b || Math.hypot(a.x - b.x, a.z - b.z) > 3.5, `${id}: two doors to a press`);
    }
  }
});

/** The grid of a room on its own, as `loadFloor` makes one. */
function gridOf(dungeon) {
  const layout = layoutFloor(dungeon);
  const collision = new CollisionWorld();
  collision.setBounds(layout.bounds);
  collision.addMany(layout.colliders);
  return buildNavGrid(collision, layout.bounds, dungeon);
}

test('every arena can be walked from its way in to each way out, and to every post', () => {
  for (const { id, kind, leave } of ARENAS) {
    const dungeon = buildChamber({ arena: id, monsters: kind === 'safe' ? [] : ['intern', 'intern', 'intern'], contracts: leave.length, seed: id });
    assert.equal(dungeon.rooms.length, 1, id);
    const layout = layoutFloor(dungeon);
    assert.deepEqual([layout.start.x, layout.start.z], [dungeon.entry.x, dungeon.entry.z], id);
    const posts = dungeon.plans.get(0).spawnSlots;
    assert.ok(kind === 'safe' || posts.length >= 3, `${id} has a post for each of three`);
    const navGrid = gridOf(dungeon);
    for (const to of [...posts, ...dungeon.doors, ...layout.plans.get(0).stations ?? []]) {
      const { points } = navGrid.findPath(dungeon.entry, to, { allowPartial: true });
      const end = points.at(-1);
      assert.ok(end && Math.hypot(end.x - to.x, end.z - to.z) < 1.2, `${id}: ${to.x},${to.z} can be reached`);
    }
  }
});

test('a run is three floors, each of five fights, a mini-boss, a safe room and a boss, all in different rooms and the same from the same seed', () => {
  const run = drawSeason('a', 1);
  assert.equal(SEASON_STOPS, 24);
  assert.equal(new Set(run.stops).size, 24);
  assert.deepEqual(STOPS.slice(0, 8), ['fight', 'fight', 'fight', 'keeper', 'safe', 'fight', 'fight', 'boss']);
  run.stops.forEach((id, stop) => assert.deepEqual([arenaById(id).floor, arenaById(id).kind], [floorOf(stop), STOPS[stop]], id));
  assert.deepEqual([3, 4, 7].map((place) => run.stops[place]), ['performance_review', 'break_room', 'corner_office']);
  assert.deepEqual([7, 15, 23].map((stop) => run.stops[stop]), ['corner_office', 'bridge', 'big_top']);
  assert.deepEqual(run, drawSeason('a', 1));
  assert.notDeepEqual(run.stops, drawSeason('a', 2).stops);
});

test('two or three doors to each fight, no two alike, one a sponsor\'s, and First Aid on one of every two sets', () => {
  const kinds = { early: new Set(), late: new Set() };
  for (let i = 0; i < 80; i += 1) {
    let run = drawSeason(`doors ${i}`, 1);
    const met = [run.contract.inside];
    const aided = [];
    let lessons = 0;
    while (run.stop + 1 < SEASON_STOPS) {
      const { contracts, contract, stop } = run;
      const next = stop + 1;
      const rewards = contracts.map(({ reward }) => reward);
      if (STOPS[next] === 'fight') {
        assert.ok([2, 3].includes(contracts.length));
        const inside = contracts.map((each) => each.inside);
        assert.equal(new Set(inside).size, contracts.length, 'no two have the same monsters');
        assert.ok(!inside.some((group) => met.includes(group)), 'nor any met before');
        const paid = rewards.map(({ kind, sponsor = '' }) => kind + sponsor);
        assert.equal(new Set(paid).size, rewards.length, `no two pay the same: ${paid}`);
        assert.ok(rewards.some(({ kind }) => kind === 'addendum'));
        assert.ok(next > 1 || !rewards.some(({ kind }) => kind === 'upgrade'));
        for (const { kind, amount } of rewards) {
          kinds[next < 20 ? 'early' : 'late'].add(kind);
          if (kind === 'gold') assert.ok(amount > 0 && amount % 5 === 0);
        }
        if (rewards.some(({ kind }) => kind === 'first_aid')) aided.push(next);
      }
      if (contract.reward.kind === 'coaching') lessons += 1;
      run = nextRoom(`doors ${i}`, { ...run, leaving: { seconds: 0, contract: (i + stop) % contracts.length } });
      met.push(run.contract.inside);
    }
    assert.ok(lessons <= 2, 'there are two slots to teach for');
    assert.equal(aided.length, 6);
    [[1, 2], [5, 6], [9, 10], [13, 14], [17, 18], [21, 22]].forEach((pair, at) => assert.ok(pair.includes(aided[at])));
    assert.deepEqual(run.contracts, []);
  }
  assert.deepEqual([...kinds.early].sort(), ['addendum', 'coaching', 'first_aid', 'gold', 'parcel', 'upgrade']);
  assert.deepEqual([...kinds.late].sort(), ['addendum', 'coaching', 'first_aid', 'upgrade'], 'no gold with nowhere left to spend it');
});

test('every door before a mini-boss leads to it and pays a rarity more, or two before a boss with a floor after it; one leads to a safe room, and one to the last boss', () => {
  let run = drawSeason('stops', 1);
  const seen = [run.contracts];
  while (run.stop + 1 < SEASON_STOPS) {
    run = nextRoom('stops', { ...run, leaving: { seconds: 0, contract: 0 } });
    seen.push(run.contracts);
  }
  for (const [stop, premium] of [[3, 1], [7, 2], [11, 1], [15, 2], [19, 1]]) {
    const doors = seen[stop - 1];
    assert.ok(doors.length >= 2, `stop ${stop}`);
    assert.ok(doors.every((door) => door.premium === premium && door.monsters.join() === doors[0].monsters.join()));
    assert.notEqual(doors[0].reward.sponsor, doors[1].reward.sponsor);
  }
  assert.deepEqual([3, 11, 19].map((stop) => seen[stop].map(({ reward, monsters }) => [reward.kind, reward.place, monsters])),
    [[['rest', 'Break Room', []]], [['rest', 'Interior Stateroom', []]], [['rest', 'First Aid Tent', []]]]);
  assert.deepEqual(seen[22].map(({ reward }) => [reward.kind, reward.place]), [['release', 'The Big Top']]);
  assert.ok(seen[22][0].monsters.includes('ringmaster'));
});

test('the stairs lead from a boss to the next floor, with its theme, its monsters and its shop, and 35% of Health', () => {
  const sim = season('bouncer');
  const arrived = [];
  sim.game.events.on('seasonFloor', ({ floor }) => arrived.push(floor));
  goTo(sim, 7);
  assert.equal(sim.game.floorNumber, 1);
  clearChamber(sim);
  const { body } = sim.game.local();
  body.hp = 1;
  openWayOut(sim);
  for (let i = 0; i <= LEAVE_SECONDS * 60 + 2 && sim.game.season.stop === 7; i += 1) sim.game.step();
  assert.deepEqual([sim.game.season.stop, sim.game.floorNumber, arrived], [8, 2, [2]]);
  assert.equal(sim.floor.dungeon.theme, FLOORS[2].theme);
  assert.ok(Math.abs(body.hp - (1 + body.maxHp * ARRIVAL)) < 2, `${body.hp} of ${body.maxHp}`);
  assert.ok(monstersIn(sim, 0).every(({ kind }) => LIVE_MONSTERS[kind].floor === 2));
  const { gear } = shopStock(2, { runSeed: sim.game.runSeed, contestant: sim.game.local(), season: sim.game.season });
  assert.ok(gear.length > 0 && gear.every((id) => GEAR[id].floor === 2));
});

test('the mini-boss and the boss are looked at from outside, and the door shuts once somebody goes in', () => {
  for (const kind of ['keeper', 'boss']) {
    const sim = season('bouncer');
    goTo(sim, STOPS.indexOf(kind));
    for (let i = 0; i < 60; i += 1) settle(sim);
    assert.equal(sim.rooms.byId(0).state, 'hold', kind);
    assert.equal(objectiveOf(objectiveFacts(sim)).id, 'enter');
    stepIn(sim);
    assert.equal(sim.rooms.byId(0).state, 'live', kind);
    assert.match(objectiveOf(objectiveFacts(sim)).text, /^Beat the /);
    assert.ok(sim.floor.interactables.doors.every(({ barred }) => barred));
  }
});

test('the safe room is open from the start; its cot gives 30% of Health once, and its shop and mail slot work', () => {
  const sim = season('bouncer');
  goTo(sim, SAFE_STOP);
  const me = sim.game.local();
  assert.equal(monstersIn(sim, 0).length, 0);
  assert.ok(waysOut(sim).every(({ barred }) => !barred));
  assert.equal(waysOut(sim).length, 2);
  assert.deepEqual(sim.floor.interactables.stations.map(({ station }) => station).sort(), ['cot', 'mail', 'shop']);
  const heard = [];
  for (const type of ['rested', 'restRefused']) sim.game.events.on(type, () => heard.push(type));
  const useCot = () => {
    const cot = sim.floor.interactables.stations.find(({ station }) => station === 'cot');
    me.body.setPosition(cot.x, cot.z + 1.2);
    press(sim, 'interactPressed');
    sim.game.step();
  };
  me.body.hp = 10;
  useCot();
  assert.equal(me.body.hp, 10 + Math.round(me.body.maxHp * REST));
  useCot();
  assert.deepEqual(heard, ['rested', 'restRefused']);
  assert.equal(me.body.hp, 10 + Math.round(me.body.maxHp * REST));

  changeSheet(me.body.ctx, me, { ...me.sheet, gold: 500, parcels: [{ id: 'p', tier: 'priority', from: 'contract' }] });
  const { gear } = shopStock(1, { runSeed: sim.game.runSeed, contestant: me, season: sim.game.season });
  assert.ok(gear.length > 0);
  const send = (station, command) => {
    const at = sim.floor.interactables.stations.find((each) => each.station === station);
    me.body.setPosition(at.x + (station === 'mail' ? 1.2 : 0), at.z + (station === 'mail' ? 0 : 1.2));
    me.intent.command = command;
    sim.game.step();
  };
  send('shop', { type: 'buy', gearId: gear[0] });
  assert.ok(me.sheet.gold < 500);
  assert.ok(me.sheet.gear[gear[0]] > 0);
  send('mail', { type: 'openParcel', parcelId: 'p' });
  assert.equal(me.sheet.parcels.length, 0);
});

test('a season has the first five milestones alone, however many Subscribe in it', () => {
  const sim = season('bouncer');
  const me = sim.game.local();
  const told = [];
  sim.game.events.on('milestoneReached', ({ at }) => told.push(at));
  goTo(sim, 1);
  changeSheet(me.body.ctx, me, { ...me.sheet, subscribers: 9999 });
  stepIn(sim);
  me.audience.roomId = 0;
  me.audience.pending = 50;
  clearChamber(sim);
  assert.ok(me.sheet.subscribers >= 10000);
  assert.deepEqual(told, []);
  assert.deepEqual(milestonesOf(me.sheet).map(({ at }) => at), [100, 400, 1000, 2500, 5000]);
  assert.equal(waitingFor(me.sheet).cot[0], '5 perks');
  assert.equal(pickPerk(me.sheet, 'roar_of_the_crowd').reason, 'no_such');
});

test('a milestone is told of for as long as the Break Room is still to come, and its perk is picked there', () => {
  const sim = season('bouncer');
  const me = sim.game.local();
  const told = [];
  sim.game.events.on('milestoneReached', ({ at }) => told.push(at));
  const pass = (stop, before) => {
    goTo(sim, stop);
    me.audience.pending = 0;
    changeSheet(me.body.ctx, me, { ...me.sheet, subscribers: before });
    stepIn(sim);
    me.audience.roomId = 0;
    me.audience.pending = 50;
    clearChamber(sim);
  };
  pass(1, 99);
  assert.deepEqual(told, [100]);
  goTo(sim, SAFE_STOP);
  const cot = sim.floor.interactables.stations.find(({ station }) => station === 'cot');
  me.body.setPosition(cot.x, cot.z + 1.2);
  me.intent.command = { type: 'pickPerk', perkId: 'tip_jar' };
  sim.game.step();
  assert.deepEqual(me.sheet.subscriberPerks, ['tip_jar']);
  told.length = 0;
  pass(LAST_SAFE + 1, 2499);
  assert.ok(me.sheet.subscribers >= 2500);
  assert.deepEqual(told, [], 'no cot is left to pick it at');
});

test('a bot rests, opens its Parcel, picks its perks and shops in the safe room', () => {
  const sim = season('bouncer', { ai: true });
  while (sim.game.season.stop < SAFE_STOP) sim.game.season = nextRoom(sim.game.runSeed, { ...sim.game.season, leaving: { seconds: 0, contract: 0 } });
  sim.restartFloor();
  const me = sim.game.local();
  changeSheet(me.body.ctx, me, { ...me.sheet, gold: 500, subscribers: 1200, parcels: [{ id: 'p', tier: 'priority', from: 'contract' }] });
  me.body.hp = 10;
  const done = [];
  sim.game.events.on('commandDone', ({ type }) => done.push(type));
  for (let i = 0; i < 60 * 60 && sim.game.season.stop === SAFE_STOP; i += 1) sim.game.step();
  assert.ok(sim.game.season.stop > SAFE_STOP, 'and goes on');
  assert.ok(me.body.hp > 10, 'rested');
  assert.equal(me.sheet.subscriberPerks.length, 3);
  for (const type of ['openParcel', 'pickPerk', 'buy']) assert.ok(done.includes(type), type);
});

test('Coaching lays out three of the class\'s skills, and one is learned into the next slot', () => {
  for (const cls of Object.keys(SEASON_CLASSES)) {
    const sim = season(cls);
    const me = sim.game.local();
    Object.assign(sim.game.season.contract, { reward: { kind: 'coaching' }, premium: 1 });
    sim.game.step();
    clearChamber(sim, { take: false });
    const { offers } = sim.floor.interactables;
    assert.equal(offers.length, 3, cls);
    for (const { skillId } of offers) assert.ok(CLASSES[cls].skills.includes(skillId) && !me.sheet.loadout.includes(skillId));
    const { skillId } = offers[0];
    takeOffer(sim);
    assert.equal(me.sheet.loadout[2], skillId);
    assert.equal(me.derived.skillLevels[skillId], 2, 'a better contract teaches it a level up');
    assert.equal(sim.floor.interactables.offers.length, 0);
  }
});

test('a Parcel is signed for and opened later', () => {
  const sim = season('bouncer');
  sim.game.season.contract.reward = { kind: 'parcel' };
  sim.game.step();
  clearChamber(sim);
  assert.deepEqual(sim.game.local().sheet.parcels.map(({ tier, from }) => [tier, from]), [['priority', 'contract']]);
});

test('signing at one door voids the others, and its monsters and reward are those of the next room', () => {
  const sim = season('bouncer');
  sim.game.step();
  clearChamber(sim);
  const { contracts } = sim.game.season;
  assert.equal(waysOut(sim).length, contracts.length);
  const door = waysOut(sim).find(({ contract }) => contract === 1);
  const heard = [];
  sim.game.events.on('contractSigned', ({ contract }) => heard.push(contract));
  openWayOut(sim, door);
  assert.ok(waysOut(sim).every((other) => other === door || (other.barred && other.collider)));
  for (let i = 0; i <= LEAVE_SECONDS * 60 + 2; i += 1) settle(sim);
  assert.deepEqual(heard, [1]);
  assert.deepEqual(sim.game.season.contract, contracts[1]);
  assert.deepEqual(monstersIn(sim, 0).map(({ recordId, kind }) => recordId ?? kind).sort(), [...contracts[1].monsters].sort());
});

test('a cleared room pays what its contract says: gold, or 30% of Health', () => {
  const paid = (reward) => {
    const sim = season('bouncer');
    const me = sim.game.local();
    sim.game.season.contract.reward = reward;
    const heard = [];
    sim.game.events.on('rewardPaid', (event) => heard.push(event));
    sim.game.step();
    me.body.hp = 10;
    const was = me.body.maxHp;
    clearChamber(sim);
    assert.equal(heard.length, 1);
    return { event: heard[0], gold: me.sheet.gold, back: me.body.hp - 10 - (me.body.maxHp - was), maxHp: me.body.maxHp };
  };
  const gold = paid({ kind: 'gold', amount: 40 });
  assert.deepEqual([gold.event.kind, gold.event.amount, gold.gold, gold.back], ['gold', 40, 40, 0]);
  const aid = paid({ kind: 'first_aid' });
  assert.equal(aid.gold, 0);
  assert.equal(aid.back, Math.round(aid.maxHp * FIRST_AID));
  assert.equal(aid.event.amount, aid.back);
});

test('a bot takes First Aid when it is hurt, and an Addendum before gold when it is not', () => {
  const picked = (share) => {
    const sim = season('bouncer', { ai: true });
    sim.game.step();
    clearChamber(sim);
    sim.game.season.contracts.forEach((contract, i) => { Object.assign(contract, { clause: null, reward: [{ kind: 'gold', amount: 40 }, { kind: 'first_aid' }, { kind: 'addendum', sponsor: 'vex' }][i] }); });
    assert.equal(sim.game.season.contracts.length, 3);
    const { body } = sim.game.local();
    let signed = null;
    sim.game.events.on('contractSigned', ({ contract }) => { signed = contract; });
    for (let i = 0; i < 60 * 30 && signed === null; i += 1) {
      body.hp = Math.round(body.maxHp * share);
      sim.game.step();
    }
    return signed;
  };
  assert.equal(picked(0.3), 1);
  assert.equal(picked(1), 2);
});

test('a path is found out of a gap that the grid says nobody fits in', () => {
  const sim = simIn('row_a');
  const { navGrid } = sim.floor;
  const at = { x: 13.01, z: 6.12 }; // Between a plant and a partition, where a bot once stood for good.
  assert.ok(sim.collision.isFree(at.x, at.z, 0.25));
  for (const door of waysOut(sim)) {
    const [dx, dz] = { south: [0, 0.8], east: [0.8, 0] }[door.side];
    const path = navGrid.pathOutOf(at, { x: door.x + dx, z: door.z + dz }, 0.25);
    assert.ok(path?.reached, `to ${door.x},${door.z}`);
    assert.ok(path.points.every(({ x, z }) => sim.collision.isFree(x, z, 0.25)));
  }
  // With nowhere to get to, it gives up after one search from each patch of floor.
  let searches = 0;
  const { findPath } = navGrid;
  navGrid.findPath = () => { searches += 1; return { points: [], reached: false }; };
  assert.equal(navGrid.pathOutOf(at, waysOut(sim)[0], 0.25), null);
  navGrid.findPath = findPath;
  assert.ok(searches > 0 && searches < 20, `${searches} searches`);
});

test('a contestant starts inside, the room is live at once and both doors are barred', () => {
  for (const cls of Object.keys(SEASON_CLASSES)) {
    const sim = season(cls);
    const { sheet, body } = sim.game.local();
    assert.deepEqual(sheet.loadout, [...SEASON_CLASSES[cls].skills, null, null]);
    assert.equal(body.hp, body.maxHp);
    sim.game.step();
    assert.equal(sim.rooms.byId(0).state, 'live');
    assert.ok(sim.floor.interactables.doors.every(({ barred, collider }) => barred && collider));
    assert.ok(sim.collision.isFree(body.x, body.z, body.radius), 'clear of the door that shut behind');
  }
  assert.throws(() => createSim({ seed: 'x', map: 'season', contestant: { ...player(), cls: null } }), /class/);
});

test('clearing the room opens the way out alone, and going through it carries Health, MP and cooldowns', () => {
  const sim = season('bouncer');
  const { body, cooldowns, sheet } = sim.game.local();
  sim.game.step();
  clearChamber(sim);
  const [into, out] = ['in', 'out'].map((way) => sim.floor.interactables.doors.find((door) => door.way === way));
  assert.ok(into.barred && into.collider, 'there is no way back');
  assert.ok(!out.barred && out.collider, 'the way out is shut, and opens');
  assert.deepEqual(objectiveOf(objectiveFacts(sim)), { id: 'sign', text: 'Pick a door and sign for it', target: null });

  body.hp = 31;
  body.mp = 7;
  cooldowns[sheet.loadout[0]] = 9;
  const before = sim.floor.dungeon;
  const heard = [];
  for (const type of ['chamberChanged', 'floorChanged']) sim.game.events.on(type, () => heard.push(type));
  openWayOut(sim);
  for (let i = 0; i <= LEAVE_SECONDS * 60 + 2; i += 1) settle(sim);
  assert.notEqual(sim.floor.dungeon, before);
  assert.deepEqual(heard, ['chamberChanged']);
  assert.equal(sim.game.state().season.stop, 2);
  assert.equal(sim.rooms.byId(0).state, 'live');
  assert.equal(body.hp, 31);
  assert.ok(body.mp >= 7 && body.mp < 9, 'nothing but time gave any back');
  assert.ok(cooldowns[sheet.loadout[0]] > 8);
});

test('a level gives the class its points and fills nothing, and teaches no skill', () => {
  const sim = season('pyrotechnician');
  const me = sim.game.local();
  me.body.hp = 20;
  const missing = me.body.maxHp - 20;
  const { smarts } = me.sheet.stats;
  sim.game.step();
  for (let i = 0; i < 2; i += 1) {
    sim.game.season.contract.reward = { kind: 'gold', amount: 5 }; // First Aid would heal, and Coaching teach.
    goOn(sim);
  }
  assert.ok(me.sheet.level > 1);
  assert.equal(me.sheet.unspent, 0);
  assert.equal(me.sheet.stats.smarts, smarts + (me.sheet.level - 1) * 3);
  assert.equal(me.body.maxHp - me.body.hp, missing, 'Health goes up only by as much as its maximum does');
  assert.equal(Object.keys(me.sheet.skills).length, 2);
});

test('what lies about when a contestant leaves goes along', () => {
  const sim = season('bouncer');
  sim.game.step();
  clearChamber(sim);
  const { gold } = sim.game.local().sheet;
  const lying = sim.pickups.coins.reduce((sum, { value }) => sum + value, 0);
  openWayOut(sim);
  for (let i = 0; i <= LEAVE_SECONDS * 60 + 2; i += 1) settle(sim);
  assert.equal(sim.pickups.coins.length, 0);
  assert.ok(sim.game.local().sheet.gold >= gold + lying);
});

test('the last way out ends the run, and the next is another with the sheet it began with', () => {
  const sim = season('stunt_double');
  const { stops } = sim.game.season;
  sim.game.step();
  for (let stop = 1; stop <= SEASON_STOPS; stop += 1) {
    assert.equal(sim.game.state().season.stop, stop);
    if (stop === SEASON_STOPS) {
      clearChamber(sim);
      assert.deepEqual(waysOut(sim).map(({ contract }) => contract), [null]);
      assert.equal(objectiveOf(objectiveFacts(sim)).id, 'way-out');
    }
    goOn(sim);
  }
  assert.equal(sim.game.season.over.won, true);
  assert.equal(sim.game.gameState, 'results');
  press(sim, 'interactPressed');
  sim.game.step();
  sim.game.step();
  assert.equal(sim.game.gameState, 'playing');
  assert.deepEqual({ run: sim.game.season.run, stop: sim.game.season.stop }, { run: 2, stop: 0 });
  assert.notDeepEqual(sim.game.season.stops, stops);
  assert.equal(sim.game.local().sheet.level, 1);
  assert.equal(sim.game.local().sheet.gold, 0);
});

test('going down ends the run, and the card waits until somebody goes again', () => {
  const sim = season('pyrotechnician', { sponsor: 'vex' });
  sim.game.step();
  goOn(sim);
  const { body } = sim.game.local();
  sim.combat.hurt(body, { amount: 9999, type: 'blunt', x: body.x, z: body.z });
  assert.equal(sim.game.gameState, 'deathCard');
  for (let i = 0; i < 60 * 8; i += 1) sim.game.step();
  assert.equal(sim.game.gameState, 'results');
  const { over, stop } = sim.game.state().season;
  assert.deepEqual([over.won, stop], [false, 2]);
  assert.ok(over.seconds > 0 && over.seconds < sim.game.time);
  press(sim, 'interactPressed');
  sim.game.step();
  sim.game.step();
  assert.deepEqual({ run: sim.game.season.run, stop: sim.game.season.stop, over: sim.game.season.over }, { run: 2, stop: 0, over: null });
  assert.equal(sim.game.season.contract.reward.sponsor, 'vex', 'the sponsor picked Backstage pays for this one too');
  assert.equal(body.hp, body.maxHp);
  assert.ok(monstersIn(sim, 0).length > 0);
});

test('a perk that stands somebody up works once in a run, not once in a room', () => {
  const sim = season('bouncer');
  const me = sim.game.local();
  changeSheet(me.body.ctx, me, { ...me.sheet, subscriberPerks: ['renewed_for_a_season'] });
  let stood = 0;
  sim.game.events.on('stoodUp', () => { stood += 1; });
  const fell = () => sim.combat.hurt(me.body, { amount: 9999, type: 'blunt', x: me.body.x, z: me.body.z });
  sim.game.step();
  fell();
  assert.equal(stood, 1);
  goOn(sim);
  for (let i = 0; i < 300 && me.body.alive; i += 1) {
    me.body.hurtInvuln = 0;
    fell();
    sim.game.step();
  }
  assert.equal(stood, 1);
  assert.equal(me.body.alive, false);
});

test('a season replays to the same state from the same seed', () => {
  const play = () => {
    const sim = season('stunt_double', { ai: true, seed: 'replay' });
    const hashes = [];
    for (let tick = 1; tick <= 60 * 60; tick += 1) {
      sim.game.step();
      if (tick % 600 === 0) hashes.push(hashSim(sim));
    }
    return { hashes, stop: sim.game.season.stop, run: sim.game.season.run };
  };
  const first = play();
  assert.deepEqual(first, play());
  assert.ok(first.stop > 0 || first.run > 1, 'it went through a door');
});

test('a bot finishes a run as each class', () => {
  for (const cls of Object.keys(SEASON_CLASSES)) {
    // Three floors are long: the Stunt Double's bot gets to the end of about one run in four.
    const won = ['one', 'two', 'three', 'six', 'eight', 'ten', 'thirteen'].some((seed) => {
      const sim = season(cls, { ai: true, seed });
      while (sim.game.gameState === 'playing' && sim.game.time < 1800) sim.game.step();
      return sim.game.season.over?.won === true;
    });
    assert.ok(won, cls);
  }
});

test('no monster of a season has a Rider: a door says all that is different about a fight', () => {
  for (let i = 0; i < 40; i += 1) {
    const sim = season('bouncer', { seed: `riders ${i}` });
    assert.ok([...sim.floor.enemies.enemies.values()].every(({ rider }) => !rider), `riders ${i}`);
  }
});

test('there is one bar of skills in a season, and nothing on the other', () => {
  for (const cls of Object.keys(SEASON_CLASSES)) {
    const { sheet } = season(cls).game.local();
    assert.deepEqual([sheet.bar, sheet.spare], [0, [null, null, null, null]], cls);
  }
});

test('the show has no season in its state', () => {
  assert.equal(createSim({ seed: 'show', floor: 1 }).game.season, null);
});

test('a dash bends at most 20 degrees to the nearest foe ahead, in a season alone', () => {
  const shoot = (sim, degrees) => {
    const { body, intent } = sim.game.local();
    for (const monster of sim.floor.enemies.enemies.values()) monster.alive = false;
    const angle = (degrees * Math.PI) / 180;
    body.setPosition(0.5, 0.5, 0);
    const { x, z } = body;
    sim.combat.spawnDummy({ x: x + Math.sin(angle) * 1.5, z: z + Math.cos(angle) * 1.5, side: 'monster' });
    Object.assign(intent, { moveX: 0, moveZ: 0, skillPressed: [true, false, false, false] });
    sim.game.step();
    return (sim.game.local().cast.facing * 180) / Math.PI;
  };
  const practice = (inSeason) => {
    const sim = createSim({ seed: 'bend', fixture: true, contestant: player('stunt_double') });
    assert.equal(sim.game.local().sheet.loadout[0], 'blood_price');
    if (inSeason) sim.game.season = drawSeason('bend', 1);
    return sim;
  };
  assert.ok(Math.abs(shoot(practice(true), 18) - 18) < 0.5);
  assert.ok(Math.abs(shoot(practice(true), -18) + 18) < 0.5);
  assert.equal(shoot(practice(true), 24), 0);
  assert.equal(shoot(practice(false), 18), 0);
});

test('a bot with a shot walks round a wall, and does not stand and swing at what it cannot see', () => {
  const sim = simIn('conference_b', 'pyrotechnician', { ai: 'person' });
  settle(sim);
  const [last, ...others] = monstersIn(sim, 0);
  for (const monster of others) monster.alive = false;
  const { body } = sim.game.local();
  body.setPosition(7.73, 12.61);
  Object.assign(last, { x: 13.42, z: 8.21, vx: 0, vz: 0, statuses: { stunned: { time: 60, tick: 0, owed: 0, sourceId: null, mult: 1 } } });
  assert.ok(!sim.floor.navGrid.lineOfSight(body, last), 'there is a wall between them');
  for (let i = 0; i < 60 * 4; i += 1) sim.game.step();
  assert.ok(Math.hypot(body.x - 7.73, body.z - 12.61) > 2, `it stands at ${body.x.toFixed(2)}, ${body.z.toFixed(2)}`);
});
