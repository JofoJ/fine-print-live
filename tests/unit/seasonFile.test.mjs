// What a run of The Season leaves for the next: the file itself, Reruns, Rematches, Retainers and other ways to start.

import test from 'node:test';
import assert from 'node:assert/strict';

import { CLASSES, GEAR, ITEMS } from '../../src/game/content/index.js';
import { ADDENDA } from '../../src/game/content/live/addenda.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { RETAINERS } from '../../src/game/content/live/retainers.js';
import { SEASON_CLASSES } from '../../src/game/content/live/seasonClasses.js';
import { fullLook } from '../../src/game/looks.js';
import { ENCOUNTERS, STOPS, drawSeason, mayMeet, nextRoom, seasonContestant } from '../../src/game/season.js';
import { ROYALTIES, WARES, bring, buy, newFile, pickRerun, readFile, setStart, settle, startOf, whyNotBuy } from '../../src/game/seasonFile.js';
import { withReruns } from '../../src/game/seasonRewards.js';
import { createSim } from '../../src/game/sim.js';
import { hashSim } from '../../src/game/stateHash.js';
import { cardLine, roomLine } from '../../src/shell/fileLines.js';
import { createSeasonFileStore } from '../../src/shell/seasonFileStore.js';
import { killMonsters, monstersIn, press, takeOffer } from './helpers.mjs';

const START = Object.freeze({ cls: 'bouncer', subscribers: 0, skills: { halt_mortal: 0, ward_of_warding: 0 }, addenda: {} });
const ended = (more = {}) => ({ won: false, stop: 3, arena: 'somewhere', by: 'chair', mayMeet: true, sheet: START, settled: null, ...more });

function season({ seed = 'file', cls = 'bouncer', file = undefined, live = true } = {}) {
  const sim = createSim({ seed, map: 'season', contestant: seasonContestant({ name: 'Pat', race: 'human', look: fullLook({ body: 0, color: 0 }), cls, file }) });
  sim.step = (seconds) => { for (let i = 0; i < Math.round(seconds * 60); i += 1) sim.game.step(); };
  sim.me = sim.game.local();
  sim.heard = [];
  for (const type of ['runEnded', 'rematchWon', 'offersRedrawn', 'offerTaken']) sim.game.events.on(type, (event) => sim.heard.push([type, event]));
  for (let i = 0; live && i < 120 && sim.rooms.byId(0).state !== 'live'; i += 1) sim.game.step();
  return sim;
}
/** Bring the contestant down, by a monster of the room or by nobody. */
function fall(sim, by = monstersIn(sim, 0)[0]) {
  sim.combat.hurt(sim.me.body, { amount: 9999, type: 'blunt', source: by, x: 0, z: 0, bypassGuard: true });
  for (let i = 0; i < 900 && sim.game.gameState !== 'results'; i += 1) sim.game.step();
  assert.equal(sim.game.gameState, 'results');
}
const taking = (sim, offer) => takeOffer(sim, offer);

test('a run pays by its subscribers, more for a finish and a Rematch, and the first loss never less than buys something', () => {
  const pay = (file, more) => settle(file, ended(more)).earned.royalties;
  assert.equal(pay(newFile(), {}), ROYALTIES.firstLoss);
  assert.ok(Object.values(WARES).some(({ price }) => price <= ROYALTIES.firstLoss));
  const old = { ...newFile(), runs: 1 };
  assert.equal(pay(old, {}), 0);
  assert.equal(pay(old, { sheet: { ...START, subscribers: 401 } }), 5);
  assert.equal(pay(old, { sheet: { ...START, subscribers: 400 }, settled: 'chair' }), 9);
  assert.equal(pay(old, { won: true, by: null, sheet: { ...START, subscribers: 2400 } }), 34);
  assert.equal(pay({ ...old, finishes: { bouncer: 1 } }, {}), ROYALTIES.firstLoss, 'the first loss may come after a finish');
});

test('a loss is remembered: who, where, how often, and what was held, the rarest first', () => {
  const addenda = { attack: { id: 'second_opinion', rarity: 0 }, dodge: { id: 'polite_absence', rarity: 2 }, venture: { id: 'any', rarity: 3 } };
  const sheet = { ...START, addenda, skills: { ...START.skills, stonewall: 3 } };
  const one = settle(newFile(), ended({ sheet })).file;
  assert.deepEqual([one.lost, one.rerun, one.rematch], [['polite_absence', 'second_opinion'], 'polite_absence', 'chair']);
  assert.deepEqual([one.learned, one.downs, one.last], [{ bouncer: ['stonewall'] }, { chair: 1 }, { stop: 3, arena: 'somewhere', by: 'chair' }]);
  const two = settle(one, ended({ stop: 2 })).file;
  assert.deepEqual([two.streak, two.same, two.furthest, two.lost, two.rerun], [2, 2, 3, [], null], 'a Rerun lasts one run');
  const three = settle(two, ended({ by: null })).file;
  assert.deepEqual([three.same, three.rematch, three.downs], [0, 'chair', { chair: 2 }], 'a trap leaves the Rematch as it was');
  assert.equal(settle(three, ended({ by: 'courier', mayMeet: false })).file.rematch, 'chair', 'nor does whoever is behind no door');
  assert.equal(settle(three, ended({ by: 'intern' })).file.rematch, 'intern');
  assert.equal(settle(three, ended({ by: null, settled: 'chair' })).file.rematch, null);
  const won = settle(three, ended({ won: true, by: null, stop: 11 })).file;
  assert.deepEqual([won.streak, won.last, won.finishes, won.furthest, won.rematch], [0, null, { bouncer: 1 }, 11, 'chair']);
});

test('what a browser kept is read back whole, and what makes no sense is left out of it', () => {
  let file = settle({ ...newFile(), royalties: 60 }, ended({ sheet: { ...START, skills: { stonewall: 0 }, addenda: { attack: { id: 'second_opinion', rarity: 1 } } } })).file;
  file = setStart(buy(buy(file, 'skill_bouncer'), 'catering'), 'bouncer', { skill: 'stonewall' });
  assert.deepEqual(readFile(JSON.parse(JSON.stringify(file))), file);
  for (const bad of [null, 7, 'x', [], {}, { runs: -1, royalties: 1.5, owned: 'all', retainer: 'catering', rematch: 'nobody', lost: ['toString', 4], rerun: 'x', last: { stop: 'one' }, learned: { bouncer: ['cinder_bolt'], x: 1 }, starts: { bouncer: null }, downs: { constructor: 2 } }]) {
    const read = readFile(bad);
    assert.deepEqual({ ...read, learned: {}, starts: {} }, newFile());
    assert.deepEqual(startOf(read, 'bouncer'), { weapon: 'starter_club', less: {}, skills: SEASON_CLASSES.bouncer.skills });
  }

  const kept = new Map();
  const store = createSeasonFileStore({ getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) });
  assert.deepEqual(store.read(), newFile());
  store.keep(file);
  assert.deepEqual(store.read(), file);
  kept.set([...kept.keys()][0], '{"version":99}');
  assert.deepEqual(store.read(), newFile());
  const blocked = createSeasonFileStore(null);
  blocked.keep(file);
  assert.deepEqual(blocked.read(), newFile());
});

test('Royalties buy a ware once, and one Retainer comes along at a time', () => {
  const rich = { ...newFile(), royalties: 26 };
  assert.equal(whyNotBuy(rich, 'skill_bouncer'), 'untaught');
  assert.equal(buy(rich, 'toString'), null);
  const one = buy(rich, 'catering');
  assert.deepEqual([one.royalties, one.owned, one.retainer], [16, ['catering'], 'catering']);
  assert.equal(whyNotBuy(one, 'catering'), 'owned');
  assert.equal(whyNotBuy(one, 'second_reading'), 'short');
  const two = buy(one, 'petty_cash');
  assert.equal(two.retainer, 'petty_cash');
  assert.equal(bring(two, 'catering').retainer, 'catering');
  assert.equal(bring(two, null).retainer, null);
  assert.equal(bring(two, 'stunt_insurance').retainer, 'petty_cash', 'not one that is not owned');
  assert.equal(rich.royalties, 26, 'nothing changes the file it was given');
});

test('every ware is a real thing, and no name is too long for its place', () => {
  for (const { id, name, items } of Object.values(RETAINERS)) {
    assert.ok(name.length <= 26 && WARES[id].price > 0, id);
    for (const item of Object.keys(items)) assert.ok(ITEMS[item], item);
  }
  for (const [cls, { weapon, other, skills }] of Object.entries(SEASON_CLASSES)) {
    assert.ok(GEAR[weapon].attack && GEAR[other].attack && weapon !== other, cls);
    assert.ok(skills.every((id) => CLASSES[cls].skills.includes(id)));
  }
});

test('another way to start is what the run starts with, once it has been bought', () => {
  const learned = { ...newFile(), royalties: 30, learned: { bouncer: ['stonewall'] } };
  const unpaid = setStart(learned, 'bouncer', { weapon: true, skill: 'stonewall' });
  assert.deepEqual(startOf(unpaid, 'bouncer'), startOf(newFile(), 'bouncer'));
  const file = setStart(buy(buy(learned, 'weapon_bouncer'), 'skill_bouncer'), 'bouncer', { skill: 'stonewall' });
  const { me } = season({ file });
  assert.equal(me.derived.attack.weapon, 'tide_staff');
  assert.deepEqual(me.sheet.loadout, ['stonewall', 'ward_of_warding', null, null]);
  assert.equal(setStart(file, 'bouncer', { skill: 'ward_of_warding' }).starts.bouncer.skill, null, 'the second is not the first as well');
  assert.equal(setStart(file, 'bouncer', { skill: 'banish' }).starts.bouncer.skill, null, 'one it was never taught');
  const healer = { ...newFile(), royalties: 15, learned: { stunt_double: ['transfusion'] } };
  assert.equal(whyNotBuy(healer, 'skill_stunt_double'), 'untaught', 'both skills may not give Health back');
});

test('the Arc Lance costs a Healing Potion, and Catering brings one all the same', () => {
  const potions = (file) => season({ cls: 'pyrotechnician', file }).me.sheet.items.healing_potion;
  const lance = buy({ ...newFile(), royalties: 25 }, 'weapon_pyrotechnician');
  assert.deepEqual([potions(newFile()), potions(lance), potions(buy(lance, 'catering')), potions(setStart(lance, 'pyrotechnician', { weapon: false }))], [2, 1, 2, 2]);
});

test('a Retainer brings what it says, in the first run and in the next', () => {
  const owned = Object.keys(RETAINERS);
  const plain = season().me;
  const begun = (retainer) => {
    const sim = season({ file: { ...newFile(), owned, retainer } });
    const facts = () => ({ potions: sim.me.sheet.items.healing_potion, gold: sim.me.sheet.gold, charge: sim.me.encore.charge });
    const first = facts();
    fall(sim, null);
    press(sim, 'interactPressed');
    sim.game.step();
    assert.equal(sim.game.season.run, 2);
    assert.deepEqual(facts(), first, retainer);
    return first;
  };
  assert.equal(begun('catering').potions, plain.sheet.items.healing_potion + 1);
  assert.equal(begun('petty_cash').gold, 60);
  assert.equal(begun('warm_up_act').charge, 0.5);
  assert.deepEqual([plain.sheet.gold, plain.encore.charge], [0, 0]);
});

test('Stunt Insurance pays out once a run', () => {
  const sim = season({ file: { ...newFile(), owned: ['stunt_insurance'], retainer: 'stunt_insurance' } });
  const { body } = sim.me;
  const blow = () => sim.combat.hurt(body, { amount: 9999, type: 'blunt', source: monstersIn(sim, 0)[0], x: 0, z: 0, bypassGuard: true });
  blow();
  assert.deepEqual([body.alive, body.hp], [true, Math.round(body.maxHp * 0.1)]);
  body.hurtInvuln = 0;
  blow();
  assert.equal(body.alive, false);
});

test('a Second Reading swaps what is laid out for another sponsor’s, once', () => {
  const sim = season({ file: { ...newFile(), owned: ['second_reading'], retainer: 'second_reading' } });
  killMonsters(sim, 0);
  sim.step(0.1);
  const { interactables } = sim.floor;
  const sponsorsOf = () => interactables.offers.filter(({ addendum }) => addendum).map(({ addendum }) => ADDENDA[addendum.id].sponsor);
  const shut = () => interactables.doors.some(({ way, barred }) => way === 'out' && barred);
  const [first] = sponsorsOf();
  const swap = interactables.offers.find(({ redraw }) => redraw);
  assert.equal(interactables.offers.length, 4);
  taking(sim, swap);
  assert.equal(interactables.offers.length, 3, 'and there is no second swap');
  assert.ok(interactables.offers.every(({ x, z, from }) => x === swap.x && z === swap.z && from === swap.redraw.sponsor), 'on the same desk');
  assert.ok(sponsorsOf().every((id) => id === swap.redraw.sponsor && id !== first));
  assert.ok(shut(), 'the doors wait for a choice');
  assert.deepEqual(sim.heard.map(([type]) => type), ['offersRedrawn']);
  taking(sim, interactables.offers[0]);
  assert.ok(interactables.offers.length === 0 && !shut());

  const other = season({ file: { ...newFile(), owned: ['second_reading'], retainer: 'second_reading' } });
  killMonsters(other, 0);
  other.step(0.1);
  taking(other, other.floor.interactables.offers[0]);
  assert.equal(other.floor.interactables.offers.length, 0, 'taking one leaves the swap unused');
  assert.deepEqual(other.game.season.redrawn, []);
});

test('a Rerun takes the place of one of the three, at common, unless it was drawn anyway', () => {
  const drawn = [{ id: 'second_opinion', rarity: 1 }, { id: 'curtain_call', rarity: 0 }, { id: 'first_impression', rarity: 2 }];
  const ids = (things) => things.map(({ addendum }) => addendum.id);
  assert.deepEqual(withReruns(drawn, [newFile()]), drawn.map((addendum) => ({ addendum })));
  const back = withReruns(drawn, [{ ...newFile(), rerun: 'damp_handshake' }]);
  assert.deepEqual(ids(back), ['second_opinion', 'curtain_call', 'damp_handshake']);
  assert.deepEqual(back[2], { addendum: { id: 'damp_handshake', rarity: 0 }, rerun: true });
  const met = withReruns(drawn, [{ ...newFile(), rerun: 'first_impression' }]);
  assert.deepEqual([ids(met), met[2]], [ids(drawn.map((addendum) => ({ addendum }))), { addendum: drawn[2], rerun: true }]);
  const both = withReruns(drawn, [{ rerun: 'first_impression' }, { rerun: 'damp_handshake' }]);
  assert.deepEqual(ids(both), ['second_opinion', 'first_impression', 'damp_handshake'], 'each contestant has their own');
});

test('losing leaves a choice of Addenda, and the command that picks one is what goes again', () => {
  const sim = season();
  const { me, game } = sim;
  Object.assign(me.sheet, { addenda: { attack: { id: 'second_opinion', rarity: 2 }, dodge: { id: 'polite_absence', rarity: 0 } } });
  const by = monstersIn(sim, 0)[0].kind;
  fall(sim);
  assert.deepEqual([me.file.runs, me.file.rematch, me.file.rerun], [1, by, 'second_opinion']);
  assert.deepEqual(game.season.over.earned, { [me.id]: { royalties: 10, best: false } });
  me.intent.command = { type: 'rerun', addendum: 'damp_handshake' };
  game.step();
  assert.equal(game.gameState, 'results', 'not one it never held');
  me.intent.command = { type: 'rerun', addendum: 'polite_absence' };
  game.step();
  assert.deepEqual([game.gameState, game.season.run, game.season.rematch, me.downedBy], ['playing', 2, by, null]);
  sim.step(1);
  killMonsters(sim, 0);
  sim.step(0.1);
  const back = sim.floor.interactables.offers.filter(({ rerun }) => rerun);
  assert.deepEqual(back.map(({ addendum }) => addendum.id), ['polite_absence']);
  assert.equal(sim.floor.interactables.offers.length, 3);
});

test('one door in a run leads to a Rematch, at the first set that can, and nothing about anybody in it is stronger', () => {
  const offered = {};
  for (const kind of ['chair', 'shredder', 'auditor', 'performance_review', 'regional_manager']) {
    offered[kind] = [];
    for (let i = 0; i < 30; i += 1) {
      const seed = `rematch ${kind} ${i}`;
      let run = drawSeason(seed, 1, { rematch: kind });
      for (;;) {
        const marked = run.contracts.filter(({ rematch }) => rematch);
        assert.ok(marked.every(({ monsters }) => monsters.includes(kind)));
        if (marked.length > 0) {
          const boss = STOPS[run.stop + 1] !== 'fight';
          assert.equal(marked.length, boss ? run.contracts.length : 1);
          assert.ok(boss || marked[0].price === null, 'everybody can afford one');
          offered[kind].push(run.stop + 1);
        }
        if (run.contracts.length === 0) break;
        const past = run.contracts.findIndex(({ rematch }) => !rematch);
        run = nextRoom(seed, { ...run, leaving: { seconds: 0, contract: Math.max(0, past) } });
      }
    }
    assert.equal(offered[kind].length, 30, `${kind} once a run`);
  }
  for (let i = 0; i < 30; i += 1) {
    let run = drawSeason(`taken ${i}`, 1, { rematch: 'chair' });
    const taken = [];
    while (run.contracts.length > 0) {
      const marked = run.contracts.findIndex(({ rematch }) => rematch);
      if (marked >= 0) taken.push(run.stop + 1);
      run = nextRoom(`taken ${i}`, { ...run, leaving: { seconds: 0, contract: Math.max(0, marked) } });
      assert.equal(run.rematch, marked >= 0 ? 'chair' : null, 'open while they are in there with it, and no longer');
    }
    assert.deepEqual(taken, [1], 'taking it brings no second one');
  }
  assert.deepEqual([...new Set(offered.chair)], [1]);
  assert.ok(offered.auditor.every((stop) => stop === 6));
  assert.deepEqual([...new Set(offered.performance_review)], [STOPS.indexOf('keeper')]);
  assert.deepEqual([...new Set(offered.regional_manager)], [STOPS.indexOf('boss')]);
  assert.ok([1, 2, 3].every((floor) => ENCOUNTERS[floor].late.flat().every(mayMeet)) && !mayMeet('courier') && !mayMeet(null));
});

test('winning a Rematch pays at the end of the run and closes it', () => {
  const sim = season({ file: { ...newFile(), runs: 3, rematch: 'chair' }, live: false });
  const { game, me } = sim;
  Object.assign(game.season, { contract: { ...game.season.contract, monsters: ['intern', 'chair', 'chair'], rematch: true } });
  sim.loadFloor();
  sim.step(1);
  const marked = monstersIn(sim, 0).filter(({ rematch }) => rematch);
  const other = monstersIn(sim, 0).find(({ kind, rematch }) => kind === 'chair' && !rematch);
  assert.deepEqual(marked.map(({ kind }) => kind), ['chair']);
  assert.equal(marked[0].maxHp, other.maxHp);
  assert.equal(marked[0].maxHp >= LIVE_MONSTERS.chair.hp, true);
  killMonsters(sim, 0);
  assert.deepEqual(sim.heard.filter(([type]) => type === 'rematchWon').map(([, { kind, royalties }]) => [kind, royalties]), [['chair', ROYALTIES.rematch]]);
  fall(sim, null);
  assert.equal(me.file.rematch, null);
  assert.ok(game.season.over.earned[me.id].royalties >= ROYALTIES.rematch);
});

test('the same file and the same Intents give the same run', () => {
  const file = { ...newFile(), runs: 2, rematch: 'chair', lost: ['damp_handshake'], rerun: 'damp_handshake', owned: ['second_reading'], retainer: 'second_reading' };
  const play = () => {
    const sim = createSim({ seed: 'twice', map: 'season', ai: 'person', contestant: seasonContestant({ name: 'Pat', race: 'human', look: fullLook({ body: 0, color: 0 }), cls: 'bouncer', file }) });
    for (let i = 0; i < 60 * 60; i += 1) sim.game.step();
    return hashSim(sim);
  };
  assert.equal(play(), play());
  assert.deepEqual([file.rerun, file.rematch], ['damp_handshake', 'chair'], 'and the file handed in is left alone');
});

test('Clause only remembers what happened', () => {
  const vars = { name: 'Pat', won: false, kind: 'fight', best: false };
  const lost = (more) => ({ ...newFile(), runs: 4, streak: 1, same: 1, furthest: 6, downs: { chair: 1 }, last: { stop: 3, arena: 'a', by: 'chair' }, ...more });
  assert.equal(cardLine(lost(), vars), null);
  assert.match(cardLine(lost({ same: 2 }), vars), /Feral Swivel Chair/);
  assert.match(cardLine(lost({ streak: 5 }), vars), /^5 /);
  assert.ok(cardLine(lost({ last: { stop: 1, arena: 'a', by: null } }), vars));
  assert.match(cardLine(lost({ runs: 6 }), { ...vars, best: true }), /^Room 3\./);
  assert.match(cardLine(lost({ downs: { regional_manager: 3 }, last: { stop: 11, arena: 'z', by: 'regional_manager' } }), { ...vars, kind: 'boss' }), /3/);
  assert.ok(cardLine({ ...newFile(), runs: 1, finishes: { bouncer: 1 } }, { ...vars, won: true }));
  assert.match(cardLine({ ...newFile(), runs: 4, finishes: { bouncer: 1, stunt_double: 1 } }, { ...vars, won: true }), /^2 finishes/);

  const at = { name: 'Pat', stop: 2, arena: 'b', rematch: null };
  assert.equal(roomLine(newFile(), at), null);
  assert.equal(roomLine(lost(), at), null);
  assert.equal(roomLine(lost(), { ...at, arena: 'a' }).event, 'fileBack');
  assert.equal(roomLine(lost(), { ...at, stop: 7 }).event, 'fileFurther');
  assert.equal(roomLine(lost(), { ...at, stop: 8 }), null, 'once a run');
  assert.match(roomLine(lost(), { ...at, rematch: 'auditor' }).text, /the Auditor|The Auditor/);
  assert.equal(pickRerun(lost(), 'damp_handshake').rerun, null);
});
