// The vote of The Season, what it sends into the next fight, and the dares of its sponsors.

import test from 'node:test';
import assert from 'node:assert/strict';

import { CLAUSE_IDS } from '../../src/game/content/live/clauses.js';
import { CROWD_ACTS } from '../../src/game/content/live/crowdActs.js';
import { DARES } from '../../src/game/content/live/dares.js';
import { ADDENDUM_SPONSORS } from '../../src/game/content/live/addenda.js';
import { sideOf } from '../../src/game/crowd.js';
import { houseOf } from '../../src/game/house.js';
import { fullLook } from '../../src/game/looks.js';
import { STOPS, VOTED, drawSeason, nextRoom, seasonContestant } from '../../src/game/season.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { killMonsters, monstersIn, press } from './helpers.mjs';

/** A season in a fight that has begun, with nothing sent in and nobody dared but as given. */
function fight({ seed = 'crowd', lean = null, act = null, dare = null } = {}) {
  const contestant = seasonContestant({ name: 'Pat', race: 'human', look: fullLook({ body: 0, color: 0 }), cls: 'bouncer' });
  const sim = createSim({ seed, map: 'season', contestant });
  const { game } = sim;
  sim.step = (seconds) => { for (let i = 0; i < Math.round(seconds * 60); i += 1) game.step(); };
  for (let i = 0; i < 120 && sim.rooms.byId(0).state !== 'live'; i += 1) game.step();
  assert.equal(sim.rooms.byId(0).state, 'live');
  sim.body = game.local().body;
  sim.heard = [];
  for (const type of ['voteClosed', 'crowdActed', 'dareMade', 'dareMet', 'dareLost', 'encoreReady']) game.events.on(type, (event) => sim.heard.push([type, event]));
  Object.assign(game.season, {
    vote: lean === null ? null : { lean },
    act: act && { id: act, wait: 0, left: 0, landed: false, landing: false },
    dare: dare && { id: dare, count: 0, time: 0, state: 'open' },
  });
  return sim;
}
const hurt = (sim, damage) => sim.game.events.emit('contestantHit', { id: sim.game.localId, damage });
const names = (sim) => sim.heard.map(([type]) => type);

test('a vote is held only in a fight with a fight after it, so none lands on a boss', () => {
  for (const stop of VOTED) assert.deepEqual([STOPS[stop], STOPS[stop + 1]], ['fight', 'fight']);
  for (let i = 0; i < 40; i += 1) {
    let season = drawSeason(`votes ${i}`, 1);
    for (let stop = 0; stop < STOPS.length; stop += 1) {
      assert.equal(season.vote !== null, VOTED.includes(stop));
      assert.equal(season.act !== null, VOTED.includes(stop - 1));
      if (STOPS[stop] !== 'fight') assert.deepEqual([season.vote, season.act, season.dare], [null, null, null], STOPS[stop]);
      if (stop + 1 === STOPS.length) break;
      const verdict = season.vote ? 'lightning' : null;
      season = nextRoom(`votes ${i}`, { ...season, verdict, leaving: { seconds: 0, contract: 0 } });
      assert.equal(season.verdict, null);
    }
    assert.deepEqual([0, 1, 2].map((floor) => season.dares.filter((stop) => Math.floor(stop / 8) === floor).length), [2, 2, 2]);
    assert.ok(!season.dares.includes(0), 'nobody is dared in the first room');
  }
});

test('a close fight sways the crowd to help, and an easy one to trouble', () => {
  const sim = fight({ lean: 0 });
  hurt(sim, sim.body.maxHp * 0.25);
  assert.ok(sim.game.season.vote.lean > 0.2);
  assert.equal(sideOf(sim.game.season.vote), 'help');

  const easy = fight({ lean: 0 });
  easy.game.events.emit('kill', { sourceId: easy.game.localId, targetId: null, x: 0, z: 0 });
  killMonsters(easy, 0);
  easy.game.step();
  assert.deepEqual(names(easy), ['voteClosed']);
  assert.equal(easy.heard[0][1].side, 'trouble');

  const low = fight({ lean: 0 });
  low.body.hp = low.body.maxHp * 0.2;
  low.step(1);
  assert.ok(low.game.season.vote.lean > 0.1);

  const idle = fight({ lean: 0 });
  idle.game.local().audience.idle = 9;
  idle.step(0.5);
  assert.ok(idle.game.season.vote.lean < 0);
});

test('what was voted for is known at the doors, suits them all, and is never the same twice', () => {
  for (let i = 0; i < 30; i += 1) {
    const sim = fight({ seed: `verdict ${i}`, lean: i % 2 ? 0.5 : -0.5 });
    const side = i % 2 ? 'help' : 'trouble';
    const others = Object.values(CROWD_ACTS).filter((act) => act.side === side).map(({ id }) => id);
    sim.game.season.sent = others.slice(0, 2);
    sim.game.season.vote.lean = i % 2 ? 1 : -1;
    killMonsters(sim, 0);
    sim.game.step();
    const { verdict, contracts, vote } = sim.game.season;
    if (verdict === null) continue; // Nothing left suits.
    assert.equal(vote, null);
    assert.equal(CROWD_ACTS[verdict].side, side);
    assert.ok(!others.slice(0, 2).includes(verdict));
    for (const { clause } of contracts) assert.ok(!CROWD_ACTS[verdict].clashes.includes(clause), `${verdict} with ${clause}`);
  }
  for (const { id, clashes, name } of Object.values(CROWD_ACTS)) {
    assert.ok(clashes.every((clause) => CLAUSE_IDS.includes(clause)), id);
    assert.ok(name.length <= 26, name);
  }
});

test('trouble does not land on anyone under a quarter of their Health, and help does', () => {
  const sim = fight({ act: 'walk_ons' });
  sim.body.hp = sim.body.maxHp * 0.24;
  const before = monstersIn(sim, 0).length;
  sim.step(0.5);
  assert.deepEqual([sim.game.season.act.landed, monstersIn(sim, 0).length], [false, before]);
  sim.body.hp = sim.body.maxHp * 0.25;
  sim.game.step();
  assert.deepEqual([sim.game.season.act.landed, monstersIn(sim, 0).length], [true, before + 2]);

  const helped = fight({ act: 'jeers' });
  helped.body.hp = 1;
  helped.game.step();
  assert.ok(helped.game.season.act.landed);
});

test('each kind of help does what it says', () => {
  const lit = fight({ act: 'lightning' });
  const before = monstersIn(lit, 0).map(({ hp }) => hp);
  lit.game.step();
  monstersIn(lit, 0).forEach(({ hp }, i) => assert.ok(hp < before[i]));

  const jeered = fight({ act: 'jeers' });
  jeered.game.step();
  for (const { statuses } of monstersIn(jeered, 0)) assert.ok(statuses.demoralized.time > 5);

  const clapped = fight({ act: 'applause' });
  clapped.game.local().encore.charge = 0.6;
  clapped.game.step();
  assert.equal(clapped.game.local().encore.charge, 1);
  assert.ok(names(clapped).includes('encoreReady'));

  const thrown = fight({ act: 'potion' });
  const count = () => thrown.game.local().sheet.items.healing_potion;
  const had = count();
  thrown.step(3);
  assert.ok(count() > had || thrown.pickups.items.some(({ itemId }) => itemId === 'healing_potion'));
});

test('each kind of trouble does what it says, and pays', () => {
  for (const [id, rule] of [['blackout', 'dark'], ['spilled_drinks', 'soaked']]) {
    const sim = fight({ act: id });
    assert.equal(houseOf(sim.game)[rule], false);
    sim.step(0.1);
    assert.deepEqual([houseOf(sim.game)[rule], houseOf(sim.game).watched], [true, 2]);
    if (rule === 'soaked') assert.ok(sim.body.statuses.soaked);
    sim.game.season.act.left = 1 / 60;
    sim.step(0.1);
    assert.deepEqual([houseOf(sim.game)[rule], houseOf(sim.game).watched], [false, 1]);
  }

  const sim = fight({ act: 'crowd_favorite' });
  const before = new Map(monstersIn(sim, 0).map(({ id, maxHp }) => [id, maxHp]));
  sim.game.step();
  const [favorite, ...rest] = monstersIn(sim, 0).filter((enemy) => enemy.favorite > 0);
  assert.equal(rest.length, 0);
  assert.equal(favorite.maxHp, Math.round(before.get(favorite.id) * 1.5));
  const { pay } = sim.rooms.byId(0);
  const gold = () => pay.gold.reduce((sum, { amount }) => sum + amount, 0);
  const had = gold();
  sim.game.events.emit('kill', { targetId: favorite.id, kind: favorite.kind, sourceId: sim.game.localId, x: 0, z: 0 });
  assert.ok(gold() >= had + 30);

  const crowded = fight({ act: 'walk_ons' });
  const known = new Set(monstersIn(crowded, 0).map(({ id }) => id));
  crowded.game.step();
  const walkOns = monstersIn(crowded, 0).filter(({ id }) => !known.has(id));
  assert.deepEqual(walkOns.map(({ unpaid }) => Boolean(unpaid)), [false, false]);
});

test('what the crowd kills does not count as an easy win', () => {
  const sim = fight({ act: 'lightning', lean: 0 });
  for (const enemy of monstersIn(sim, 0)) enemy.hp = 1;
  const seen = [];
  sim.game.events.on('kill', () => seen.push(sim.game.season.vote?.lean));
  sim.game.step();
  assert.ok(seen.length > 0 && seen.every((lean) => lean === 0));
});

test('every dare comes from a sponsor with Addenda, and reads as one line', () => {
  for (const { sponsor, text, pays } of Object.values(DARES)) {
    assert.ok(ADDENDUM_SPONSORS.includes(sponsor));
    assert.ok(text.length <= 28, text);
    assert.ok(['encore', 'gold', 'first_aid', 'favor'].includes(pays.kind));
  }
  assert.deepEqual([...new Set(Object.values(DARES).map(({ sponsor }) => sponsor))].sort(), [...ADDENDUM_SPONSORS].sort());
});

test('a dare that counts is met at its number, once, and pays', () => {
  const sim = fight({ dare: 'dodge' });
  const { events, localId } = sim.game;
  events.emit('evaded', { id: localId });
  assert.deepEqual(names(sim), []);
  events.emit('evaded', { id: localId });
  events.emit('evaded', { id: localId });
  assert.deepEqual(names(sim), ['dareMet']);
  assert.equal(sim.game.local().encore.charge, 0.5);
});

test('two kills count together only within three seconds', () => {
  const sim = fight({ dare: 'double' });
  const kill = () => sim.game.events.emit('kill', { sourceId: sim.game.localId, targetId: null, x: 0, z: 0 });
  kill();
  sim.step(3.2);
  kill();
  assert.deepEqual(names(sim), []);
  sim.step(1);
  kill();
  assert.deepEqual(names(sim), ['dareMet']);
});

test('going without a hit starts over with each one, and pays gold', () => {
  const sim = fight({ dare: 'untouched' });
  for (const enemy of monstersIn(sim, 0)) sim.combat.applyStatus(enemy, 'stunned', 60);
  const { gold } = sim.game.local().sheet;
  sim.step(9);
  sim.game.events.emit('contestantHit', { id: sim.game.localId, damage: 1 });
  sim.step(9);
  assert.deepEqual(names(sim), []);
  sim.step(1.1);
  assert.deepEqual(names(sim), ['dareMet']);
  assert.equal(sim.game.local().sheet.gold, gold + 40);
});

test('what is to be left alone is judged as the room clears, and lost at once', () => {
  const lost = fight({ dare: 'bare_hands' });
  let swung = false;
  for (let i = 0; i < 90; i += 1) {
    press(lost, 'attackPressed');
    lost.game.step();
    swung ||= lost.body.attack !== null;
  }
  assert.ok(swung);
  assert.deepEqual(names(lost), [], 'an attack is no skill');
  lost.game.events.emit('skillCast', { id: lost.game.localId, skillId: 'halt_mortal' });
  assert.deepEqual(names(lost), ['dareLost']);

  for (const [share, end] of [[0.5, 'dareMet'], [0.6, 'dareLost']]) {
    const sim = fight({ dare: 'brink' });
    sim.body.hp = sim.body.maxHp * share;
    killMonsters(sim, 0);
    sim.game.step();
    assert.deepEqual(names(sim), [end]);
  }
});

test('a favor makes that sponsor\'s next three Addenda a rarity up, once', () => {
  const rarities = (favors) => {
    const sim = fight({ seed: 'favor' });
    const { season } = sim.game;
    season.favors = favors;
    season.contract.reward = { kind: 'addendum', sponsor: 'duchess' };
    killMonsters(sim, 0);
    sim.game.step();
    assert.ok(!season.favors.includes('duchess'));
    return sim.floor.interactables.offers.map(({ addendum }) => addendum.rarity);
  };
  const plain = rarities([]);
  const better = rarities(['duchess']);
  assert.equal(plain.length, 3);
  assert.ok(better.every((rarity, i) => rarity >= plain[i]) && better.some((rarity, i) => rarity > plain[i]), `${plain} then ${better}`);
});

test('a trap that beats a monster meets the dare that asks for it', () => {
  const sim = fight({ dare: 'trap' });
  sim.game.events.emit('trapTriggered', { enemiesKilled: 0 });
  assert.deepEqual(names(sim), []);
  sim.game.events.emit('trapTriggered', { enemiesKilled: 1 });
  assert.deepEqual(names(sim), ['dareMet']);
});

test('a dare is made two seconds in, and never one that cannot be met', () => {
  const made = new Set();
  for (let i = 0; i < 40; i += 1) {
    const sim = fight({ seed: `dared ${i}` });
    sim.game.season.dare = { id: null, wait: 2 };
    const { sheet } = sim.game.local();
    sheet.items.healing_potion = 0;
    sim.step(1.9);
    assert.deepEqual(names(sim), []);
    sim.step(0.2);
    if (sim.game.season.dare === null) continue;
    made.add(sim.game.season.dare.id);
  }
  assert.ok(made.size >= 4, [...made].join());
  assert.ok(!made.has('dry'), 'there was no potion to leave');
  assert.ok(!made.has('combos'), 'nobody has set one off yet');
});

test('a season with all of it plays the same twice', () => {
  const play = () => {
    const sim = fight({ seed: 'twice', lean: 0, act: 'walk_ons', dare: 'overkill' });
    sim.step(2);
    killMonsters(sim, 0);
    sim.step(1);
    return hashSim(sim);
  };
  assert.equal(play(), play());
});
