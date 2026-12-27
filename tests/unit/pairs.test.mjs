// The second table at the Career Fair: what it says of every pair, in what order, and when it calls.

import test from 'node:test';
import assert from 'node:assert/strict';

import { TABLE_PAGE, contractDue, deskCalls, isOpenTo, secondOffer, secondTable } from '../../src/game/careers.js';
import { COMBOS } from '../../src/game/combos.js';
import { CLASSES, DEPTS, SKILLS } from '../../src/game/content/index.js';
import { COUNTERSIGNS } from '../../src/game/content/live/countersigns.js';
import { factLine, pairFacts, pairLine } from '../../src/game/pairs.js';
import { RACE_IDS } from '../../src/game/races.js';
import { newSheet, secondSkillFloor, secondSkills, sheetAtLevel } from '../../src/game/sheet.js';
import { createSim } from '../../src/game/sim.js';
import { drawMark, markOf } from '../../src/render/contractMarks.js';
import { PAIR_PLACES, pairStart } from '../../src/shell/pairBuilds.js';

const LIVE = Object.values(CLASSES).filter(({ live }) => live).map(({ id }) => id);
const PAIRS = LIVE.flatMap((cls) => LIVE.filter((second) => second !== cls).map((second) => [cls, second]));

/** What a class's records say, read as text and not as pairs.js reads them. */
const skillsAsText = (cls) => JSON.stringify(CLASSES[cls].skills.map((id) => SKILLS[id]));
const signAsText = (cls) => JSON.stringify(COUNTERSIGNS[cls]);
const puts = (text, status) => new RegExp(`"kind":"status","id":"${status}","seconds":[\\d.]+,"to":"target"`).test(text);
const deals = (text, type) => text.includes(`"kind":"damage","type":"${type}"`);
const HELPS = {
  pull: /"kind":"pull"/, hasten: /"kind":"hasten"/, slow: /"kind":"slow"/, interrupt: /"kind":"interrupt"/, rush: /"kind":"rush"/,
  decoy: /"kind":"decoy"/, mending: /"kind":"heal"/, share: /"share":/, bars: /"(mp|sp)":[1-9]/, flagged: /"id":"flagged"/,
  shielded: /"id":"shielded"/, hyped: /"id":"hyped"/,
};

test('all 552 pairs have a line, and every line that could be said of one is true of it', () => {
  assert.equal(PAIRS.length, 552);
  for (const [first, second] of PAIRS) {
    const facts = pairFacts(first, second);
    assert.ok(facts.length > 0 && pairLine(first, second), `${first} and ${second}`);
    for (const fact of facts) {
      const name = `${first} and ${second}: ${fact.kind}`;
      const [maker, user] = fact.by === 'first' ? [first, second] : [second, first];
      const combo = COMBOS.find(({ id }) => id === fact.kind);
      if (combo) {
        assert.ok(combo.factor >= 1, `${name}: nothing to recommend`);
        assert.ok(puts(skillsAsText(maker), combo.on) || puts(signAsText(maker), combo.on), `${name}: ${maker} never does`);
        assert.ok(deals(skillsAsText(user), combo.type) || deals(signAsText(user), combo.type), `${name}: ${user} never does`);
      } else if (fact.kind === 'apart') {
        assert.ok(deals(skillsAsText(first), fact.types[0]) && deals(skillsAsText(second), fact.types[1]) && fact.types[0] !== fact.types[1], name);
      } else assert.match(signAsText(maker), HELPS[fact.kind], name);
      const line = factLine(fact);
      assert.ok(line.length <= 64 && !/undefined|null/.test(line), `${name}: ${line}`);
    }
  }
});

test('the second table: all that is open to the race, the best of each division first, and no line twice on a page if there is another', () => {
  for (const race of RACE_IDS) {
    for (const cls of LIVE.filter((id) => isOpenTo(race, id))) {
      const sheet = sheetAtLevel({ race, cls, level: 51 });
      const table = secondTable(sheet);
      assert.deepEqual(table.map((each) => each.cls).sort(), secondOffer(sheet).sort());
      const first = table.slice(0, TABLE_PAGE);
      assert.equal(new Set(first.map((each) => CLASSES[each.cls].dept)).size, Object.keys(DEPTS).length, `${race} ${cls}`);
      assert.deepEqual(table.map(({ slot }) => slot === 'dept'), table.map((_, i) => i < TABLE_PAGE));
      for (let at = 0; at < table.length; at += TABLE_PAGE) {
        const page = table.slice(at, at + TABLE_PAGE);
        page.forEach(({ cls: id, line }, i) => {
          const others = pairFacts(cls, id).map(factLine).filter((other) => !page.slice(0, i).some((each) => each.line === other));
          if (others.length) assert.equal(line, others[0], `${cls} and ${id}`);
        });
      }
      assert.deepEqual(secondTable(sheet), table);
    }
  }
});

test('the desk: a first class wherever there is one, a second from Floor 12, and it calls for that on 12, 15 and 18 alone', () => {
  const none = newSheet('human');
  const one = { ...none, cls: 'bouncer' };
  const two = { ...one, second: 'courier' };
  const floors = Array.from({ length: 18 }, (_, i) => i + 1);
  const where = (check) => floors.filter(check);
  assert.deepEqual(where((floor) => contractDue(one, floor)), floors.slice(11));
  assert.deepEqual(where((floor) => deskCalls(one, floor, { fair: true })), [12, 15, 18]);
  assert.deepEqual(where((floor) => deskCalls(none, floor, { fair: floor >= 3 })), floors.slice(2));
  assert.deepEqual(where((floor) => contractDue(two, floor) || deskCalls(two, floor, { fair: true })), []);
});

test('a rehearsal signs as if on a floor there is not yet, for a first contract and then a second', () => {
  const sim = createSim({ seed: 'desk', fixture: true, signsAs: 15, contestant: { name: 'Pat', race: 'human', look: { body: 1, color: 2 }, level: 40 } });
  const [me] = sim.game.contestants;
  for (const cls of ['lifeguard', 'electrician', 'courier']) {
    me.intent.command = { type: 'signClass', cls };
    sim.game.step(1);
  }
  assert.deepEqual([me.sheet.cls, me.sheet.second], ['lifeguard', 'electrician']);
  assert.equal(CLASSES.electrician.skills.filter((id) => me.derived.known.includes(id)).length, 6);
  assert.equal(sim.game.floorNumber, 1);
});

test('the floor said beside each skill of a second class is the one it is taught on', () => {
  for (const cls of LIVE) {
    CLASSES[cls].skills.forEach((id, i) => {
      const at = secondSkillFloor(i);
      assert.ok(secondSkills(cls, at).includes(id), `${id} on ${at}`);
      assert.ok(at === 12 || !secondSkills(cls, at - 1).includes(id), `${id} before ${at}`);
    });
  }
});

test('the first contract is marked round and the second with four corners, and one contract alone has no mark', () => {
  const two = { cls: 'lifeguard', second: 'electrician' };
  assert.deepEqual(['lifeguard', 'electrician', 'courier', null].map((id) => markOf(two, id)), ['round', 'cornered', null, null]);
  assert.equal(markOf({ cls: 'lifeguard', second: null }, 'lifeguard'), null);
  const drawn = (mark) => {
    const rows = [];
    const ctx = { fillStyle: '', fillRect: (...at) => rows.push([ctx.fillStyle, ...at].join()) };
    drawMark(ctx, mark, 20, 20, 1, '#fff');
    return rows.filter((row) => row.startsWith('#fff'));
  };
  assert.notDeepEqual(drawn('round'), drawn('cornered'));
});

test('the page for trying a pair starts at the desk, with nobody else in the room, for whoever has a contract to sign', () => {
  for (const place of PAIR_PLACES) {
    const open = pairStart({ cls: 'bouncer', second: null, level: 61 }, place);
    assert.equal(open.signsAs, 15);
    if (place.practice) assert.deepEqual(open.foes, []);
    else assert.equal(open.start.startAt, 'entrance');
    const signed = pairStart({ cls: 'bouncer', second: 'courier', level: 61 }, place);
    assert.equal(signed.signsAs, undefined);
    assert.deepEqual(place.practice ? signed.foes : signed.start.startAt, place.practice ? place.foes : place.startAt);
  }
});
