import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { accountForToken, register } from '../../server/accounts.js';
import { openDb } from '../../server/db.js';
import { addContestant } from '../../server/roster.js';
import {
  MAX_SAVES_AHEAD, MAX_WORLDS, VISIT_MS, claimVisit, createWorld, endVisit, enterTogether, enterWorld, joinWorld,
  keepVisit, leaveWorld, listWorlds, lookUpWorld, memberOf, readWorldCode, saveVisit,
} from '../../server/worlds.js';
import { GEAR } from '../../src/game/content/index.js';
import { contentMark } from '../../src/game/contentMark.js';
import { MAX_LEVEL, newSheet, pointsEarned } from '../../src/game/sheet.js';
import { createSim } from '../../src/game/sim.js';
import { newWorld, saveOf } from '../../src/game/worldSave.js';
import { FLOORS } from '../../src/world/floors/index.js';

const NOW = 1_800_000_000_000;
const HOUR = 3_600_000;
const LAST = Math.max(...Object.keys(FLOORS).map(Number));

/** An account with one contestant. `username` is never a contestant's name. */
async function person(db, username, name) {
  const result = await register(db, { username, password: 'correct horse' }, NOW);
  const { id } = accountForToken(db, result.value.token, NOW);
  const added = addContestant(db, id, { name, race: 'human', look: { body: 0, color: 0 } }, NOW);
  return { id, contestant: added.value.id };
}

/** Jake and Ben, and a world of Jake's. */
async function setUp() {
  const db = openDb();
  const jake = await person(db, 'jake_account', 'Mags');
  const ben = await person(db, 'ben_account', 'Dov');
  const { code } = createWorld(db, jake.id, { contestant: jake.contestant, seed: '7' }, NOW).value;
  return { db, jake, ben, code };
}

const join_ = (db, who, code, now = NOW) => joinWorld(db, who.id, { code, contestant: who.contestant }, now);
const enter = (db, who, code, now = NOW, mark = contentMark()) => enterWorld(db, who.id, { code, mark }, now);
const visitOf = (db, who, code, now = NOW) => enter(db, who, code, now).value;
const enterBoth = (db, both, code, now = NOW, mark = contentMark()) => (
  enterTogether(db, code, both.map(({ id }) => id), { mark }, now)
);
const sheetAt = (level) => ({ ...newSheet('human'), level, unspent: pointsEarned(level) });
const saveFrom = (visit, saves, changes = {}, members = []) => (
  { world: { ...visit.world, saves, ...changes }, members }
);
const send = (db, who, visit, save, now = NOW) => saveVisit(db, who.id, { code: visit.code, key: visit.key, save }, now);
const keep = (db, who, visit, now = NOW) => keepVisit(db, who.id, { code: visit.code, key: visit.key }, now);
const end = (db, who, visit, save = null, now = NOW) => (
  endVisit(db, who.id, { code: visit.code, key: visit.key, save }, now)
);
const claim = (db, who, visit, next, now = NOW) => (
  claimVisit(db, who.id, { code: visit.code, key: visit.key, next }, now)
);
/** As a page ends its visit that has claimed it under `next` and heard no answer. */
const endInDoubt = (db, who, visit, next, save = null) => (
  endVisit(db, who.id, { code: visit.code, key: visit.key, next, save }, NOW)
);
const rowOf = (db, code) => db.prepare('SELECT * FROM worlds WHERE code = ?').get(code);
const stored = (db, code) => JSON.parse(rowOf(db, code).save);
const sheetOf = (db, who) => db.prepare('SELECT sheet FROM world_members WHERE account_id = ?').get(who.id).sheet;
const numberOf = (db, who) => db.prepare('SELECT number FROM world_members WHERE account_id = ?').get(who.id).number;
const put = (db, code, world) => db.prepare('UPDATE worlds SET save = ? WHERE code = ?')
  .run(typeof world === 'string' ? world : JSON.stringify(world), code);
const refused = (error, message) => ({ ok: false, error, message });
const NO_WORLD = refused('no_world', 'No world has that code.');
const REPLACED = refused('replaced', 'This world was opened somewhere else.');
const OTHER_ACCOUNT = refused('other_account', 'This world was opened by another account.');
const OLD = refused('old', 'That save is older than the one on file.');
const NEWER = refused('newer', 'Reload the page to go in.');
/** Two keys a page might make: 18 bytes as base64url. */
const A = 'A'.repeat(24);
const B = 'b_-4'.repeat(6);
const inUse = (name) => refused('in_use', `${name} is in there now. One visit at a time.`);

test('a code is read however it is typed', () => {
  assert.equal(readWorldCode(' k7p-x mr '), 'K7PXMR');
  for (const bad of ['K7PXM', 'K7PXMRR', 'K7PXM0', '', null, undefined, 7, {}]) assert.equal(readWorldCode(bad), null);
});

test('a world is made, saved and gone back to', async () => {
  const { db, jake, code } = await setUp();
  assert.match(code, /^[ABCDEFGHJKMNPQRSTVWXYZ23456789]{6}$/);
  const visit = visitOf(db, jake, code);
  assert.deepEqual(visit.world, newWorld('7'));
  assert.equal(visit.local, 0);
  assert.equal(visit.code, code);
  assert.deepEqual(visit.members.map(({ number, name, race, sheet }) => [number, name, race, sheet.level]),
    [[1, 'Mags', 'human', 1]]);
  assert.equal(sheetOf(db, jake), null); // The first save stores it, not the going in.
  const save = saveFrom(visit, 1, { rooms: ['Suggestions'] }, [{ number: 1, sheet: sheetAt(3) }]);
  assert.equal(send(db, jake, visit, save).ok, true);
  assert.equal(end(db, jake, visit).ok, true);
  const again = visitOf(db, jake, code);
  assert.deepEqual(again.world.rooms, ['Suggestions']);
  assert.equal(again.members[0].sheet.level, 3);
  const [listed] = listWorlds(db, jake.id, NOW);
  assert.deepEqual({ ...listed, me: { ...listed.me, look: null } }, {
    code, seed: '7', floor: 1, finished: false, cleared: 1,
    me: { name: 'Mags', race: 'human', look: null, level: 3 }, others: [], inUseBy: null, playedAt: NOW,
  });
  assert.equal(Object.keys(listed.me.look).length, 10);
});

test('what a game saves is taken and gives the same game back', async () => {
  const { db, jake, code } = await setUp();
  const visit = visitOf(db, jake, code);
  const sim = createSim({ save: visit.world, contestants: visit.members });
  const { world, members } = saveOf(sim);
  const save = { world: { ...world, saves: 1 }, members };
  assert.equal(send(db, jake, visit, JSON.parse(JSON.stringify(save))).ok, true);
  const again = visitOf(db, jake, code);
  assert.deepEqual(saveOf(createSim({ save: again.world, contestants: again.members })), save);
});

test('a blank seed is given one, and a bad one is refused', async () => {
  const { db, jake } = await setUp();
  for (const seed of [undefined, null, '', '   ']) {
    const { code } = createWorld(db, jake.id, { contestant: jake.contestant, seed }, NOW).value;
    assert.match(stored(db, code).seed, /^\d+$/);
  }
  assert.deepEqual(createWorld(db, jake.id, { contestant: jake.contestant, seed: 'no!' }, NOW),
    refused('invalid', 'Seed must be 1–40 letters, digits, spaces, hyphens or underscores.'));
});

test('somebody else\'s contestant, and no contestant at all, are refused', async () => {
  const { db, jake, ben, code } = await setUp();
  const invalid = refused('invalid', 'Pick one of your contestants.');
  for (const contestant of [jake.contestant, 999, undefined, 'x', {}]) {
    assert.deepEqual(createWorld(db, ben.id, { contestant, seed: '1' }, NOW), invalid);
    assert.deepEqual(joinWorld(db, ben.id, { code, contestant }, NOW), invalid);
  }
});

test('two of one account\'s worlds may use one contestant', async () => {
  const { db, jake } = await setUp();
  assert.equal(createWorld(db, jake.id, { contestant: jake.contestant, seed: '1' }, NOW).ok, true);
  assert.equal(listWorlds(db, jake.id, NOW).length, 2);
});

test('the list has the last played first', async () => {
  const { db, jake, code } = await setUp();
  const second = createWorld(db, jake.id, { contestant: jake.contestant, seed: '1' }, NOW + 1).value.code;
  assert.deepEqual(listWorlds(db, jake.id, NOW).map((w) => w.code), [second, code]);
  visitOf(db, jake, code, NOW + 2);
  assert.deepEqual(listWorlds(db, jake.id, NOW).map((w) => w.code), [code, second]);
});

test('a code shows a world to anybody who has it, and joining it does the rest', async () => {
  const { db, jake, ben, code } = await setUp();
  assert.deepEqual(lookUpWorld(db, ben.id, { code }, NOW).value,
    { code, floor: 1, finished: false, names: ['Mags'], member: false });
  assert.deepEqual(join_(db, ben, code.toLowerCase()), { ok: true, value: { code } });
  assert.deepEqual(lookUpWorld(db, ben.id, { code }, NOW).value,
    { code, floor: 1, finished: false, names: ['Mags', 'Dov'], member: true, saves: 0 });
  assert.deepEqual(listWorlds(db, jake.id, NOW)[0].others, ['Dov']);
  assert.equal(numberOf(db, ben), 2);
  assert.deepEqual(join_(db, ben, code), refused('invalid', 'You are in that world already.'));
});

test('only a member is told the number of the save on file', async () => {
  const { db, jake, ben, code } = await setUp();
  const { key, world } = visitOf(db, jake, code);
  assert.equal(endVisit(db, jake.id, { code, key, save: { world: { ...world, saves: 6 }, members: [] } }, NOW).ok, true);
  assert.equal(lookUpWorld(db, jake.id, { code }, NOW).value.saves, 6);
  assert.equal(Object.hasOwn(lookUpWorld(db, ben.id, { code }, NOW).value, 'saves'), false);
});

test('no such code, or not a member, is no world', async () => {
  const { db, ben, code } = await setUp();
  const bad = { code: 'AAAAAA', key: 'x' };
  assert.deepEqual(lookUpWorld(db, ben.id, { code: 'AAAAAA' }, NOW), NO_WORLD);
  assert.deepEqual(joinWorld(db, ben.id, { code: 'AAAAAA', contestant: ben.contestant }, NOW), NO_WORLD);
  for (const act of [leaveWorld, enterWorld, keepVisit, saveVisit, endVisit]) {
    assert.deepEqual(act(db, ben.id, bad, NOW), NO_WORLD);
    assert.deepEqual(act(db, ben.id, { code, key: 'x' }, NOW), NO_WORLD);
  }
});

test('a page of another version is told to reload, and changes nothing', async () => {
  const { db, jake, ben, code } = await setUp();
  const visit = visitOf(db, jake, code);
  const before = rowOf(db, code);
  for (const mark of ['old', '', null, 7, {}, [contentMark()]]) {
    assert.deepEqual(enter(db, jake, code, NOW + HOUR, mark), NEWER);
    assert.deepEqual(enter(db, ben, code, NOW + HOUR, mark), NO_WORLD); // A stranger learns nothing by it.
  }
  assert.deepEqual(enterWorld(db, jake.id, { code }, NOW + HOUR), NEWER);
  assert.deepEqual(rowOf(db, code), before);
  assert.equal(keep(db, jake, visit).ok, true);
});

test('a page already in goes on saving after the server is updated', async () => {
  const { db, jake, code } = await setUp();
  const { key, world } = visitOf(db, jake, code);
  const old = { code, key, mark: 'old' };
  assert.equal(keepVisit(db, jake.id, old, NOW).ok, true);
  assert.equal(saveVisit(db, jake.id, { ...old, save: { world: { ...world, saves: 1 }, members: [] } }, NOW).ok, true);
  assert.equal(endVisit(db, jake.id, { ...old, save: { world: { ...world, saves: 2 }, members: [] } }, NOW).ok, true);
  assert.equal(stored(db, code).saves, 2);
});

test('another account\'s visit keeps one out until it lapses', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  visitOf(db, jake, code);
  assert.deepEqual(enter(db, ben, code, NOW + VISIT_MS - 1), inUse('Mags'));
  assert.equal(listWorlds(db, ben.id, NOW)[0].inUseBy, 'Mags');
  assert.equal(listWorlds(db, jake.id, NOW)[0].inUseBy, null);
  assert.equal(listWorlds(db, ben.id, NOW + VISIT_MS)[0].inUseBy, null);
  assert.equal(enter(db, ben, code, NOW + VISIT_MS).ok, true);
});

test('keeping a visit renews it', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  const visit = visitOf(db, jake, code);
  assert.equal(keep(db, jake, visit, NOW + 60_000).ok, true);
  assert.deepEqual(enter(db, ben, code, NOW + 60_000 + VISIT_MS - 1), inUse('Mags'));
});

test('a visit of two is closed to each of them alone and to a third', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  const eve = await person(db, 'eve_account', 'Wren');
  join_(db, eve, code);
  const visit = enterBoth(db, [jake, ben], code).value;
  assert.deepEqual(enter(db, jake, code), inUse('Dov'));
  assert.deepEqual(enter(db, ben, code), inUse('Mags'));
  assert.deepEqual(enter(db, eve, code), inUse('Mags'));
  assert.deepEqual(enterBoth(db, [jake, eve], code), inUse('Dov'));
  assert.deepEqual(leaveWorld(db, ben.id, { code }, NOW), inUse('Mags'));
  assert.equal(listWorlds(db, jake.id, NOW)[0].inUseBy, 'Dov');
  assert.equal(keep(db, jake, visit).ok, true);
  assert.equal(keep(db, ben, visit).ok, true);
  assert.equal(rowOf(db, code).visit_key, visit.key);
});

/** Jake and Ben in one visit, with a first save that has a sheet for each. */
async function playingTogether() {
  const world = await setUp();
  const { db, jake, ben, code } = world;
  join_(db, ben, code);
  const visit = enterBoth(db, [jake, ben], code).value;
  assert.equal(send(db, jake, visit, saveFrom(visit, 1, {}, sheetsAt(2, 3))).ok, true);
  return { ...world, visit };
}
const sheetsAt = (jakes, bens) => [{ number: 1, sheet: sheetAt(jakes) }, { number: 2, sheet: sheetAt(bens) }];
const levels = (db, ...both) => both.map((who) => JSON.parse(sheetOf(db, who)).level);

test('the same two go in again at once, and what their old pages still send is refused', async () => {
  const { db, jake, ben, code, visit } = await playingTogether();
  const again = enterBoth(db, [ben, jake], code, NOW + 1000);
  assert.equal(again.ok, true, again.message);
  assert.notEqual(again.value.key, visit.key);
  assert.deepEqual(again.value.members.map(({ name, sheet }) => [name, sheet.level]), [['Dov', 3], ['Mags', 2]]);
  const before = rowOf(db, code);
  // As one hears it whose world was opened in another tab.
  for (const who of [jake, ben]) {
    assert.deepEqual(send(db, who, visit, saveFrom(visit, 2, {}, sheetsAt(8, 9))), REPLACED);
    assert.deepEqual(keep(db, who, visit), REPLACED);
    assert.deepEqual(claim(db, who, visit, A), REPLACED);
    assert.deepEqual(end(db, who, visit, saveFrom(visit, 3, {}, sheetsAt(8, 9))), REPLACED);
  }
  assert.deepEqual(rowOf(db, code), before);
  assert.deepEqual(levels(db, jake, ben), [2, 3]);
  assert.equal(send(db, jake, again.value, saveFrom(again.value, 2, {}, sheetsAt(4, 5))).ok, true);
});

test('one of the two with a third is kept out by the other, and by nobody once he has left', async () => {
  const { db, jake, ben, code, visit } = await playingTogether();
  const eve = await person(db, 'eve_account', 'Wren');
  join_(db, eve, code);
  assert.deepEqual(enterBoth(db, [jake, eve], code), inUse('Dov'));
  assert.equal(end(db, ben, visit).ok, true);
  assert.equal(enterBoth(db, [jake, eve], code).ok, true);
});

test('two enter together, in the order asked for, and either may save', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  const { value: visit } = enterBoth(db, [ben, jake], code);
  assert.deepEqual(Object.keys(visit).sort(), ['code', 'key', 'members', 'world']);
  assert.equal(visit.code, code);
  assert.deepEqual(visit.world, newWorld('7'));
  assert.deepEqual(visit.members.map(({ number, name, race, sheet }) => [number, name, race, sheet.level]),
    [[2, 'Dov', 'human', 1], [1, 'Mags', 'human', 1]]);
  for (const { look } of visit.members) assert.equal(Object.keys(look).length, 10);
  assert.equal(send(db, jake, visit, saveFrom(visit, 1, {}, sheetsAt(2, 3))).ok, true);
  assert.deepEqual(send(db, ben, visit, saveFrom(visit, 1, {}, sheetsAt(4, 5))), OLD); // The first of a number is kept.
  assert.deepEqual(levels(db, jake, ben), [2, 3]);
  assert.equal(send(db, ben, visit, saveFrom(visit, 2, {}, sheetsAt(4, 5))).ok, true);
  assert.deepEqual(levels(db, jake, ben), [4, 5]);
});

test('of two who enter together, one far behind goes in one level under the highest', async () => {
  const { db, jake, ben, code } = await setUp();
  const visit = visitOf(db, jake, code);
  end(db, jake, visit, saveFrom(visit, 1, {}, [{ number: 1, sheet: sheetAt(9) }]));
  join_(db, ben, code);
  assert.deepEqual(enterBoth(db, [jake, ben], code).value.members.map(({ sheet }) => sheet.level), [9, 8]);
});

test('two do not enter with a stranger, from another version, or a world that is finished', async () => {
  const { db, jake, ben, code } = await setUp();
  const before = rowOf(db, code);
  assert.deepEqual(enterBoth(db, [jake, ben], code), NO_WORLD);
  assert.deepEqual(enterBoth(db, [jake, ben], code, NOW, 'old'), NO_WORLD);
  assert.deepEqual(enterBoth(db, [jake, ben], 'AAAAAA'), NO_WORLD);
  join_(db, ben, code);
  assert.deepEqual(enterBoth(db, [jake, ben], code, NOW, 'old'), NEWER);
  assert.deepEqual(rowOf(db, code), before);
  put(db, code, { ...newWorld('7'), floor: LAST, finished: true });
  assert.deepEqual(enterBoth(db, [jake, ben], code), refused('finished', 'That world is finished.'));
});

test('two may not enter while a third is in there, and may once that visit lapses', async () => {
  const { db, jake, ben, code } = await setUp();
  const eve = await person(db, 'eve_account', 'Wren');
  join_(db, ben, code);
  join_(db, eve, code);
  const visit = visitOf(db, eve, code);
  assert.deepEqual(enterBoth(db, [jake, ben], code, NOW + VISIT_MS - 1), inUse('Wren'));
  assert.equal(keep(db, eve, visit).ok, true);
  assert.equal(enterBoth(db, [jake, ben], code, NOW + VISIT_MS).ok, true);
  assert.deepEqual(keep(db, eve, visit), REPLACED);
});

test('one of the two who was in there alone in another tab does not block the table', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  const alone = visitOf(db, ben, code);
  assert.equal(enterBoth(db, [jake, ben], code).ok, true);
  assert.deepEqual(keep(db, ben, alone), REPLACED);
});

test('the first to claim has it, and the other is out', async () => {
  const { db, jake, ben, code, visit } = await playingTogether();
  assert.deepEqual(claim(db, jake, visit, A), { ok: true, value: { saves: 1 } });
  assert.deepEqual(claim(db, ben, visit, B), REPLACED);
  assert.deepEqual(claim(db, ben, visit, A), REPLACED);
  assert.deepEqual(claim(db, jake, visit, A), { ok: true, value: { saves: 1 } }); // Its answer was lost.
  assert.equal(send(db, jake, { code, key: A }, saveFrom(visit, 2)).ok, true);
  assert.deepEqual(claim(db, jake, visit, A), { ok: true, value: { saves: 2 } }); // The number on file by now.
  assert.deepEqual(send(db, ben, visit, saveFrom(visit, 3)), REPLACED);
  assert.deepEqual(end(db, ben, visit), REPLACED);
  assert.deepEqual(send(db, jake, visit, saveFrom(visit, 3)), REPLACED); // The shared key is nobody's now.
  assert.equal(keep(db, jake, { code, key: A }).ok, true);
});

test('a claim renews the visit, asked once or again, even one that had lapsed', async () => {
  const { db, jake, ben, code, visit } = await playingTogether();
  for (const at of [NOW + HOUR, NOW + 2 * HOUR]) {
    assert.equal(claim(db, jake, visit, A, at).ok, true);
    assert.deepEqual(enter(db, ben, code, at + VISIT_MS - 1), inUse('Mags'));
  }
  assert.equal(enter(db, ben, code, NOW + 3 * HOUR).ok, true);
  assert.deepEqual(claim(db, jake, visit, A, NOW + 3 * HOUR), REPLACED);
});

test('one who plays on alone does not touch the sheet of the one who left', async () => {
  const { db, jake, ben, code, visit } = await playingTogether();
  const bens = sheetOf(db, ben);
  claim(db, jake, visit, A);
  assert.equal(send(db, jake, { code, key: A }, saveFrom(visit, 2, {}, sheetsAt(8, 9))).ok, true);
  assert.equal(sheetOf(db, ben), bens);
  assert.deepEqual(levels(db, jake), [8]);
});

test('a stranger cannot claim, nor can one with the wrong key or a new one that is no key', async () => {
  const { db, jake, code, visit } = await playingTogether();
  const eve = await person(db, 'eve_account', 'Wren');
  const before = rowOf(db, code);
  assert.deepEqual(claim(db, eve, { code, key: 'x' }, A), NO_WORLD);
  assert.deepEqual(claim(db, eve, visit, A), OTHER_ACCOUNT);
  assert.deepEqual(claim(db, jake, { code, key: 'x' }, A), REPLACED);
  // The key they share is no claim to it.
  assert.deepEqual(claim(db, jake, { code, key: 'x' }, visit.key), REPLACED);
  for (const next of ['short', `${A}A`, `${A}\n`, `${A.slice(1)}!`, '', undefined, null, 7, {}, [A]]) {
    assert.deepEqual(claim(db, jake, visit, next), refused('invalid', 'That key cannot be read.'), JSON.stringify(next));
  }
  assert.deepEqual(rowOf(db, code), before);
});

test('one of two ends their part, and the other\'s saves go on', async () => {
  const { db, jake, ben, code, visit } = await playingTogether();
  assert.equal(end(db, ben, visit, saveFrom(visit, 2, { rooms: ['Suggestions'] }, sheetsAt(4, 5))).ok, true);
  assert.deepEqual(stored(db, code).rooms, ['Suggestions']);
  assert.deepEqual(send(db, ben, visit, saveFrom(visit, 3, {}, sheetsAt(8, 9))), OTHER_ACCOUNT); // Out of it now.
  assert.deepEqual(send(db, jake, visit, saveFrom(visit, 2, {}, sheetsAt(6, 7))), OLD);
  assert.equal(send(db, jake, visit, saveFrom(visit, 3, {}, sheetsAt(6, 7))).ok, true);
  assert.deepEqual(levels(db, jake, ben), [6, 5]);
  assert.deepEqual(enter(db, ben, code), inUse('Mags'));
  assert.equal(claim(db, jake, visit, A).ok, true);
  assert.equal(end(db, jake, { code, key: A }).ok, true);
  assert.equal(enter(db, ben, code).ok, true);
});

test('one of two ends their part with no save or a refused one, and the visit is over with the second', async () => {
  const { db, jake, ben, code, visit } = await playingTogether();
  assert.deepEqual(end(db, jake, visit, saveFrom(visit, 1)), OLD);
  assert.deepEqual(enter(db, jake, code), inUse('Dov'));
  assert.equal(end(db, ben, visit).ok, true);
  assert.equal(rowOf(db, code).visit_key, null);
  assert.equal(enter(db, jake, code).ok, true);
});

test('a claim that arrives after the same account\'s own end is refused, and the other plays on', async () => {
  const { db, jake, ben, code, visit } = await playingTogether();
  assert.equal(end(db, ben, visit).ok, true);
  assert.deepEqual(claim(db, ben, visit, B), OTHER_ACCOUNT);
  assert.equal(send(db, jake, visit, saveFrom(visit, 2)).ok, true);
  assert.deepEqual(claim(db, jake, visit, A), { ok: true, value: { saves: 2 } });
  assert.equal(send(db, jake, { code, key: A }, saveFrom(visit, 3)).ok, true);
});

test('a visit ends under the key that was claimed, for a page that never heard it was granted', async () => {
  const { db, jake, ben, code, visit } = await playingTogether();
  assert.equal(claim(db, jake, visit, A).ok, true);
  assert.equal(endInDoubt(db, jake, visit, A, saveFrom(visit, 12, {}, sheetsAt(8, 9))).ok, true);
  assert.equal(stored(db, code).saves, 12);
  assert.deepEqual(levels(db, jake), [8]);
  assert.equal(rowOf(db, code).visit_key, null);
  assert.equal(enter(db, ben, code).ok, true);
});

test('a claim that lands after the end that was sent behind it gets nothing, and the other plays on', async () => {
  const { db, jake, ben, code, visit } = await playingTogether();
  assert.equal(endInDoubt(db, jake, visit, A, saveFrom(visit, 12, {}, sheetsAt(8, 9))).ok, true);
  assert.equal(stored(db, code).saves, 12);
  const before = rowOf(db, code);
  assert.deepEqual(claim(db, jake, visit, A), OTHER_ACCOUNT);
  assert.deepEqual(endInDoubt(db, jake, visit, A), OTHER_ACCOUNT);
  assert.deepEqual(rowOf(db, code), before);
  assert.deepEqual(claim(db, ben, visit, B), { ok: true, value: { saves: 12 } });
  assert.deepEqual(claim(db, jake, visit, A), REPLACED);
  assert.equal(send(db, ben, { code, key: B }, saveFrom(visit, 13)).ok, true);
});

test('a claim that lands once the visit is over for both, or is somebody\'s again, gets nothing', async () => {
  const { db, jake, ben, code, visit } = await playingTogether();
  assert.equal(end(db, ben, visit).ok, true);
  assert.equal(endInDoubt(db, jake, visit, A).ok, true);
  assert.equal(rowOf(db, code).visit_key, null);
  assert.deepEqual(claim(db, jake, visit, A), REPLACED);
  for (const who of [jake, ben]) {
    const again = visitOf(db, who, code);
    assert.deepEqual(claim(db, jake, visit, A), REPLACED);
    assert.deepEqual(endInDoubt(db, jake, visit, A), REPLACED);
    assert.equal(end(db, who, again).ok, true);
  }
});

test('a visit does not end when neither key is right, whoever asks', async () => {
  const { db, jake, ben, code, visit } = await playingTogether();
  assert.equal(claim(db, jake, visit, A).ok, true);
  const before = rowOf(db, code);
  const save = saveFrom(visit, 12, {}, sheetsAt(8, 9));
  for (const next of [B, `${A}A`, '', undefined, null, 7, {}, [A]]) {
    assert.deepEqual(endInDoubt(db, jake, visit, next, save), REPLACED, JSON.stringify(next));
  }
  assert.deepEqual(endInDoubt(db, ben, visit, B, save), REPLACED);
  assert.deepEqual(endInDoubt(db, ben, visit, A, save), REPLACED); // It was granted to Jake.
  const eve = await person(db, 'eve_account', 'Wren');
  assert.deepEqual(endInDoubt(db, eve, visit, A, save), NO_WORLD);
  assert.deepEqual(rowOf(db, code), before);
});

test('a third member who leaves during a lapsed visit of two ends it for neither', async () => {
  const { db, jake, ben, code, visit } = await playingTogether();
  const eve = await person(db, 'eve_account', 'Wren');
  join_(db, eve, code);
  assert.equal(leaveWorld(db, eve.id, { code }, NOW + HOUR).ok, true);
  assert.equal(send(db, jake, visit, saveFrom(visit, 2, {}, sheetsAt(4, 5)), NOW + HOUR).ok, true);
  assert.equal(send(db, ben, visit, saveFrom(visit, 3, {}, sheetsAt(6, 7)), NOW + HOUR).ok, true);
  assert.deepEqual(levels(db, jake, ben), [6, 7]);
});

test('leaving a world with a lapsed visit of two takes one out of it, and the other can still save', async () => {
  const { db, jake, ben, code, visit } = await playingTogether();
  assert.equal(leaveWorld(db, ben.id, { code }, NOW + HOUR).ok, true);
  assert.equal(send(db, jake, visit, saveFrom(visit, 2, naming(2), sheetsAt(4, 5)), NOW + HOUR).ok, true);
  namesNobodyElse(stored(db, code));
  assert.deepEqual(levels(db, jake), [4]);
  assert.equal(end(db, jake, visit).ok, true);
  assert.equal(rowOf(db, code).visit_key, null);
});

test('a member is told of by number, name, race and look, and a stranger is nobody', async () => {
  const { db, jake, ben, code } = await setUp();
  const { look, ...rest } = memberOf(db, jake.id, code.toLowerCase());
  assert.deepEqual(rest, { number: 1, name: 'Mags', race: 'human' });
  assert.deepEqual(look, listWorlds(db, jake.id, NOW)[0].me.look);
  assert.equal(memberOf(db, ben.id, code), null);
  for (const bad of ['AAAAAA', '', undefined, 7]) assert.equal(memberOf(db, jake.id, bad), null);
});

test('a wrong key is told the world was opened elsewhere', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  const visit = visitOf(db, jake, code);
  for (const key of ['x', 'x'.repeat(visit.key.length), undefined, 7]) {
    const wrong = { ...visit, key };
    assert.deepEqual(keep(db, jake, wrong), REPLACED);
    assert.deepEqual(send(db, jake, wrong, saveFrom(visit, 1)), REPLACED);
    assert.deepEqual(end(db, jake, wrong), REPLACED);
  }
  assert.equal(keep(db, jake, visit).ok, true);
});

// The page has changed accounts under the visit, which is still the one who opened it's.
test('the right key in another account\'s hands does nothing, and says so to nobody without it', async () => {
  for (const member of [false, true]) {
    const { db, jake, ben, code } = await setUp();
    if (member) join_(db, ben, code);
    const visit = visitOf(db, jake, code);
    const before = rowOf(db, code);
    const save = saveFrom(visit, 1, { rooms: ['Suggestions'] }, [{ number: 1, sheet: sheetAt(3) }]);
    const later = NOW + 60_000;
    for (const act of [
      (held) => keep(db, ben, held, later), (held) => send(db, ben, held, save, later), (held) => end(db, ben, held, save, later),
    ]) {
      assert.deepEqual(act(visit), OTHER_ACCOUNT, `member ${member}`);
      for (const key of ['x', 'x'.repeat(visit.key.length), undefined, null, 7]) {
        assert.deepEqual(act({ ...visit, key }), member ? REPLACED : NO_WORLD, `member ${member}, key ${key}`);
      }
    }
    assert.deepEqual(rowOf(db, code), before);
    assert.equal(sheetOf(db, jake), null);
    assert.equal(send(db, jake, visit, save, later).ok, true);
    // The key of a visit that is over is nobody's.
    assert.equal(end(db, jake, visit).ok, true);
    assert.deepEqual(keep(db, ben, visit), member ? REPLACED : NO_WORLD);
  }
});

test('a save sent again changes nothing', async () => {
  const { db, jake, code } = await setUp();
  const visit = visitOf(db, jake, code);
  assert.equal(send(db, jake, visit, saveFrom(visit, 1, { rooms: ['Suggestions'] })).ok, true);
  const second = send(db, jake, visit, saveFrom(visit, 1, { rooms: ['Other'] }, [{ number: 1, sheet: sheetAt(3) }]));
  assert.deepEqual(second, OLD);
  assert.deepEqual(stored(db, code).rooms, ['Suggestions']);
  assert.equal(sheetOf(db, jake), null);
});

test('a save that cannot be read, or is another world\'s, changes nothing', async () => {
  const { db, jake, code } = await setUp();
  const visit = visitOf(db, jake, code);
  const before = rowOf(db, code).save;
  const good = saveFrom(visit, 1);
  const unreadable = refused('invalid', 'That save cannot be read.');
  const bad = [
    null, undefined, 7, {}, { world: good.world }, { ...good, members: {} }, { ...good, members: [null] },
    saveFrom(visit, 1, { rooms: 'all' }), { ...good, members: [{ number: 1, sheet: { level: 'high' } }] },
  ];
  for (const save of bad) assert.deepEqual(send(db, jake, visit, save), unreadable, JSON.stringify(save));
  assert.deepEqual(send(db, jake, visit, saveFrom(visit, 1, { seed: '8' })),
    refused('invalid', 'That save is from another world.'));
  assert.equal(rowOf(db, code).save, before);
});

test('a save may be so far ahead of the one on file and no further', async () => {
  const { db, jake, code } = await setUp();
  const unreadable = refused('invalid', 'That save cannot be read.');
  const visit = visitOf(db, jake, code);
  assert.equal(send(db, jake, visit, saveFrom(visit, 5)).ok, true);
  const before = rowOf(db, code);
  assert.deepEqual(send(db, jake, visit, saveFrom(visit, 5 + MAX_SAVES_AHEAD + 1)), unreadable);
  assert.deepEqual(rowOf(db, code), before);
  assert.equal(send(db, jake, visit, saveFrom(visit, 5 + MAX_SAVES_AHEAD)).ok, true);
  assert.deepEqual(end(db, jake, visit, saveFrom(visit, 5 + 2 * MAX_SAVES_AHEAD + 1)), unreadable);
  assert.equal(rowOf(db, code).saves, 5 + MAX_SAVES_AHEAD);
  const again = visitOf(db, jake, code);
  assert.equal(end(db, jake, again, saveFrom(again, 5 + 2 * MAX_SAVES_AHEAD)).ok, true);
});

test('a save with a level nobody can be given is refused whole', async () => {
  const { db, jake, code } = await setUp();
  const visit = visitOf(db, jake, code);
  const before = rowOf(db, code);
  assert.deepEqual(send(db, jake, visit, saveFrom(visit, 1, {}, [{ number: 1, sheet: sheetAt(MAX_LEVEL + 1) }])),
    refused('invalid', 'That save cannot be read.'));
  assert.deepEqual(rowOf(db, code), before);
  assert.equal(sheetOf(db, jake), null);
  assert.equal(send(db, jake, visit, saveFrom(visit, 1, {}, [{ number: 1, sheet: sheetAt(MAX_LEVEL) }])).ok, true);
});

test('a save renews the visit', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  const visit = visitOf(db, jake, code);
  send(db, jake, visit, saveFrom(visit, 1), NOW + 60_000);
  assert.deepEqual(enter(db, ben, code, NOW + 60_000 + VISIT_MS - 1), inUse('Mags'));
});

test('a lapsed visit can still save if nobody went in', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  const visit = visitOf(db, jake, code);
  const late = send(db, jake, visit, saveFrom(visit, 1), NOW + HOUR);
  assert.equal(late.ok, true);
  assert.deepEqual(enter(db, ben, code, NOW + HOUR), inUse('Mags'));
});

test('and cannot once somebody did', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  const visit = visitOf(db, jake, code);
  visitOf(db, ben, code, NOW + HOUR);
  assert.deepEqual(send(db, jake, visit, saveFrom(visit, 1), NOW + HOUR), REPLACED);
});

test('the same account takes over from its own other page', async () => {
  const { db, jake, code } = await setUp();
  const first = visitOf(db, jake, code);
  const second = visitOf(db, jake, code);
  assert.notEqual(second.key, first.key);
  assert.deepEqual(keep(db, jake, first), REPLACED);
  assert.equal(keep(db, jake, second).ok, true);
});

test('ending a visit saves and opens the world to others', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  const visit = visitOf(db, jake, code);
  assert.equal(end(db, jake, visit, saveFrom(visit, 1, { rooms: ['Suggestions'] })).ok, true);
  assert.deepEqual(stored(db, code).rooms, ['Suggestions']);
  assert.equal(enter(db, ben, code).ok, true);
  assert.deepEqual(keep(db, jake, visit), REPLACED);
});

const WAIT = refused('wait', 'The last of that run has not reached the server yet.');

test('a page that comes back before its last save waits for it, and the visit it closed still stands', async () => {
  const { db, jake, code } = await setUp();
  const visit = visitOf(db, jake, code);
  assert.equal(send(db, jake, visit, saveFrom(visit, 1)).ok, true);
  const before = rowOf(db, code);
  const again = () => enterWorld(db, jake.id, { code, mark: contentMark(), after: 2 }, NOW);
  assert.deepEqual(again(), WAIT);
  assert.deepEqual(rowOf(db, code), before);
  assert.equal(end(db, jake, visit, saveFrom(visit, 2, { rooms: ['Suggestions'] })).ok, true);
  assert.deepEqual(again().value.world.rooms, ['Suggestions']);
});

test('nobody waits for a save that is on file, nor for what is no number of one', async () => {
  const { db, jake, code } = await setUp();
  const visit = visitOf(db, jake, code);
  assert.equal(send(db, jake, visit, saveFrom(visit, 3)).ok, true);
  for (const after of [3, 2, 0, -1, undefined, null, '4', 4.5, NaN, Infinity, 2 ** 53, true, [4], { saves: 4 }]) {
    assert.equal(enterWorld(db, jake.id, { code, mark: contentMark(), after }, NOW).ok, true, String(after));
  }
});

test('a stranger, an old page and one kept out by a friend hear of that, not of a save to wait for', async () => {
  const { db, jake, ben, code } = await setUp();
  const asBen = (mark = contentMark()) => enterWorld(db, ben.id, { code, mark, after: 9 }, NOW);
  assert.deepEqual(asBen(), NO_WORLD);
  join_(db, ben, code);
  const visit = visitOf(db, jake, code);
  assert.deepEqual(asBen('old'), NEWER);
  assert.deepEqual(asBen(), inUse('Mags'));
  assert.equal(end(db, jake, visit).ok, true);
  assert.deepEqual(asBen(), WAIT);
});

test('a visit ends even when its save is refused, and says why', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  for (const [save, answer] of [
    [{}, refused('invalid', 'That save cannot be read.')],
    [{ world: newWorld('7'), members: [] }, OLD], // saves 0, no higher than what is on file
  ]) {
    const visit = visitOf(db, jake, code);
    assert.deepEqual(end(db, jake, visit, save), answer);
    assert.deepEqual(keep(db, jake, visit), REPLACED);
  }
  assert.equal(enter(db, ben, code).ok, true);
});

test('a save touches only the sheets it names, and only of those in the visit', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  const bens = JSON.stringify(sheetAt(2));
  db.prepare('UPDATE world_members SET sheet = ? WHERE account_id = ?').run(bens, ben.id);
  const visit = visitOf(db, jake, code);
  assert.deepEqual(visit.members.map((m) => m.number), [1]);
  const save = saveFrom(visit, 1, {}, [{ number: 1, sheet: sheetAt(4) }, { number: 2, sheet: sheetAt(9) }]);
  assert.equal(send(db, jake, visit, save).ok, true);
  assert.equal(sheetOf(db, ben), bens);
  assert.equal(JSON.parse(sheetOf(db, jake)).level, 4);
  assert.equal(send(db, jake, visit, saveFrom(visit, 2)).ok, true);
  assert.equal(JSON.parse(sheetOf(db, jake)).level, 4);
});

test('a latecomer enters one level under the highest', async () => {
  const { db, jake, ben, code } = await setUp();
  const visit = visitOf(db, jake, code);
  end(db, jake, visit, saveFrom(visit, 1, {}, [{ number: 1, sheet: sheetAt(9) }]));
  join_(db, ben, code);
  const [dov] = visitOf(db, ben, code).members;
  assert.equal(dov.sheet.level, 8);
  assert.equal(dov.sheet.unspent, pointsEarned(8));
  assert.equal(sheetOf(db, ben), null);
});

test('leaving deletes the sheet, frees the number and drops it from the offers; the last one out takes the world', async () => {
  const { db, jake, ben, code } = await setUp();
  const eve = await person(db, 'eve_account', 'Wren');
  join_(db, ben, code);
  // A piece the game still has, or the offer is dropped on reading.
  const offers = [{ room: 'Suggestions', pieces: [Object.keys(GEAR)[0]], for: [1, 2], taken: [] }];
  put(db, code, { ...newWorld('7'), offers, cots: [{ number: 1, room: 'Suggestions' }] });
  assert.equal(leaveWorld(db, jake.id, { code }, NOW).ok, true);
  assert.deepEqual(listWorlds(db, jake.id, NOW), []);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM world_members WHERE account_id = ?').get(jake.id).n, 0);
  assert.deepEqual(stored(db, code).offers[0].for, [2]);
  assert.deepEqual(stored(db, code).cots, []);
  join_(db, eve, code);
  assert.equal(numberOf(db, eve), 1);
  leaveWorld(db, ben.id, { code }, NOW);
  leaveWorld(db, eve.id, { code }, NOW);
  assert.deepEqual(lookUpWorld(db, jake.id, { code }, NOW), NO_WORLD);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM worlds').get().n, 0);
});

/** The parts of a world that name member `number`: an offer, a cot and a coin's owner. */
const naming = (number) => ({
  offers: [{ room: 'Suggestions', pieces: [Object.keys(GEAR)[0]], for: [1, number], taken: [number] }],
  cots: [{ number, room: 'Suggestions' }],
  gold: [{ room: null, x: 1, z: 2, value: 5, owner: number }],
});
const namesNobodyElse = (world) => {
  assert.deepEqual([world.offers[0].for, world.offers[0].taken], [[1], []]);
  assert.deepEqual(world.cots, []);
  assert.equal(world.gold[0].owner, null);
};

test('a late save does not write back somebody who has left', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  const visit = visitOf(db, jake, code);
  assert.equal(leaveWorld(db, ben.id, { code }, NOW + HOUR).ok, true);
  assert.equal(send(db, jake, visit, saveFrom(visit, 1, naming(2)), NOW + HOUR).ok, true);
  namesNobodyElse(stored(db, code));
});

test('a newcomer takes nothing from whoever had the number before', async () => {
  const { db, jake, ben, code } = await setUp();
  const eve = await person(db, 'eve_account', 'Wren');
  join_(db, ben, code);
  put(db, code, { ...newWorld('7'), ...naming(2) });
  db.prepare('DELETE FROM world_members WHERE account_id = ?').run(ben.id);
  assert.equal(join_(db, eve, code).ok, true);
  assert.equal(numberOf(db, eve), 2);
  namesNobodyElse(stored(db, code));
  assert.equal(listWorlds(db, jake.id, NOW).length, 1);
});

test('nobody leaves a world that is in use', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  visitOf(db, jake, code);
  assert.deepEqual(leaveWorld(db, ben.id, { code }, NOW), inUse('Mags'));
  assert.equal(numberOf(db, ben), 2);
});

test('leaving with a visit of one\'s own open ends it', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  visitOf(db, jake, code);
  assert.equal(leaveWorld(db, jake.id, { code }, NOW).ok, true);
  assert.equal(rowOf(db, code).visit_key, null);
  assert.equal(enter(db, ben, code).ok, true);
});

test('a finished world opens once there is a further floor', async () => {
  const { db, jake, code } = await setUp();
  put(db, code, { ...newWorld('7'), floor: LAST - 1, finished: true });
  // Shown at the floor that going in leads to, where nothing has been done yet.
  const [{ floor, finished, cleared }] = listWorlds(db, jake.id, NOW);
  assert.deepEqual([floor, finished, cleared], [LAST, false, 0]);
  const looked = lookUpWorld(db, jake.id, { code }, NOW).value;
  assert.deepEqual([looked.floor, looked.finished], [LAST, false]);
  const visit = enter(db, jake, code);
  assert.equal(visit.ok, true);
  assert.equal(visit.value.world.finished, true); // As stored: the game moves it on.
});

test('a world finished on the last floor is shown so and stays shut', async () => {
  const { db, jake, code } = await setUp();
  put(db, code, { ...newWorld('7'), floor: LAST, finished: true });
  assert.equal(listWorlds(db, jake.id, NOW)[0].finished, true);
  assert.equal(lookUpWorld(db, jake.id, { code }, NOW).value.finished, true);
  assert.deepEqual(enter(db, jake, code), refused('finished', 'That world is finished.'));
});

test('eight contestants fill a world', async () => {
  const { db, ben, code } = await setUp();
  for (let n = 2; n <= 8; n += 1) {
    const id = db.prepare('INSERT INTO accounts (username, password_hash, created_at) VALUES (?, ?, ?)')
      .run(`extra_${n}`, 'x', NOW).lastInsertRowid;
    const contestant = addContestant(db, id, { name: `Extra ${n}`, race: 'human', look: { body: 0, color: 0 } }, NOW).value.id;
    assert.equal(join_(db, { id, contestant }, code).ok, true);
  }
  assert.deepEqual(join_(db, ben, code), refused('full', 'Eight contestants have signed that world already.'));
});

test('an account has twenty worlds at most, made or joined', async () => {
  const { db, jake, ben, code } = await setUp();
  for (let n = 0; n < MAX_WORLDS; n += 1) {
    assert.equal(createWorld(db, ben.id, { contestant: ben.contestant, seed: '1' }, NOW).ok, true);
  }
  const limit = refused('world_limit', 'That account already has 20 worlds.');
  assert.deepEqual(createWorld(db, ben.id, { contestant: ben.contestant, seed: '1' }, NOW), limit);
  assert.deepEqual(join_(db, ben, code), limit);
  assert.equal(listWorlds(db, jake.id, NOW).length, 1);
});

test('a world this server cannot read is listed, not entered and not written over', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  const visit = visitOf(db, jake, code);
  const newer = JSON.stringify({ ...newWorld('7'), v: 99, floor: LAST + 1 });
  put(db, code, newer);
  assert.deepEqual(send(db, jake, visit, saveFrom(visit, 1)), NEWER);
  assert.equal(rowOf(db, code).save, newer);
  assert.deepEqual(enter(db, jake, code), NEWER);
  const [listed] = listWorlds(db, jake.id, NOW);
  assert.deepEqual([listed.code, listed.seed, listed.floor, listed.me.name], [code, '7', LAST + 1, 'Mags']);
  assert.equal(leaveWorld(db, ben.id, { code }, NOW + HOUR).ok, true);
  assert.equal(rowOf(db, code).save, newer);
  put(db, code, 'not JSON');
  assert.deepEqual(enter(db, jake, code), NEWER);
  assert.deepEqual([listWorlds(db, jake.id, NOW)[0].seed, listWorlds(db, jake.id, NOW)[0].floor], [null, null]);
  assert.equal(lookUpWorld(db, jake.id, { code }, NOW).ok, true);
});

test('an unfinished world on a floor this server has not got is newer', async () => {
  const { db, jake, code } = await setUp();
  put(db, code, { ...newWorld('7'), floor: LAST + 1 });
  assert.deepEqual(enter(db, jake, code), NEWER);
});

/** A world from a server with a further floor, as stored text: its gear and items are unknown here. */
const fromAhead = (changes = {}) => JSON.stringify({
  ...newWorld('7'),
  floor: LAST + 1,
  offers: [{ room: 'Vault', pieces: ['gear_from_ahead'], for: [1, 2], taken: [] }],
  items: [{ room: null, x: 1, z: 2, itemId: 'item_from_ahead' }],
  addedLater: true,
  ...changes,
});
const memberCount = (db) => db.prepare('SELECT COUNT(*) AS n FROM world_members').get().n;

test('nobody joins a world this server cannot read', async () => {
  for (const record of [fromAhead(), fromAhead({ finished: true }), fromAhead({ v: 99, floor: 1 }), 'not JSON']) {
    const { db, ben, code } = await setUp();
    put(db, code, record);
    assert.deepEqual(join_(db, ben, code), NEWER, record);
    assert.equal(rowOf(db, code).save, record);
    assert.equal(memberCount(db), 1);
  }
});

test('leaving a world on a floor this server has not got leaves the record as it was', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  put(db, code, fromAhead());
  assert.equal(leaveWorld(db, ben.id, { code }, NOW).ok, true);
  assert.equal(rowOf(db, code).save, fromAhead());
  assert.equal(memberCount(db), 1);
  assert.deepEqual(enter(db, jake, code), NEWER);
});

test('a visit from before cannot save over a world on a floor this server has not got', async () => {
  const { db, jake, code } = await setUp();
  const visit = visitOf(db, jake, code);
  put(db, code, fromAhead());
  const save = saveFrom(visit, 1, {}, [{ number: 1, sheet: sheetAt(3) }]);
  assert.deepEqual(send(db, jake, visit, save), NEWER);
  assert.deepEqual(send(db, jake, visit, {}), NEWER); // What is on file is looked at first.
  assert.deepEqual(end(db, jake, visit, save), NEWER);
  assert.equal(rowOf(db, code).save, fromAhead());
  assert.equal(sheetOf(db, jake), null);
});

test('a save on a floor this server has not got is refused', async () => {
  const { db, jake, code } = await setUp();
  const visit = visitOf(db, jake, code);
  const before = rowOf(db, code).save;
  assert.deepEqual(send(db, jake, visit, saveFrom(visit, 1, { floor: 99 })),
    refused('invalid', 'That save cannot be read.'));
  assert.equal(rowOf(db, code).save, before);
});

test('a sheet this server cannot read is newer, and is left as it is', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  const visit = visitOf(db, jake, code);
  const odd = JSON.stringify({ ...sheetAt(2), level: 'two' });
  db.prepare('UPDATE world_members SET sheet = ? WHERE account_id = ?').run(odd, jake.id);
  assert.deepEqual(send(db, jake, visit, saveFrom(visit, 1, {}, [{ number: 1, sheet: sheetAt(3) }])), NEWER);
  assert.deepEqual(enter(db, jake, code), NEWER);
  end(db, jake, visit);
  assert.deepEqual(enter(db, ben, code), NEWER);
  assert.equal(sheetOf(db, jake), odd);
});

test('a list never holds a username', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  visitOf(db, ben, code);
  const answers = [
    listWorlds(db, jake.id, NOW), lookUpWorld(db, jake.id, { code }, NOW), enter(db, jake, code),
    memberOf(db, jake.id, code), enterBoth(db, [jake, ben], code), enterBoth(db, [jake, ben], code),
  ];
  assert.ok(!JSON.stringify(answers).includes('_account'));
});

test('a deleted account takes its memberships with it', async () => {
  const { db, jake, ben, code } = await setUp();
  join_(db, ben, code);
  visitOf(db, jake, code);
  db.prepare('DELETE FROM accounts WHERE id = ?').run(jake.id);
  assert.deepEqual(lookUpWorld(db, ben.id, { code }, NOW).value.names, ['Dov']);
  assert.equal(enter(db, ben, code).ok, true);
});

test('a database from before worlds gains them and keeps its accounts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'worlds-'));
  try {
    const path = join(dir, 'old.db');
    const old = new DatabaseSync(path);
    // The first migration as it shipped.
    old.exec(`CREATE TABLE accounts (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL, created_at INTEGER NOT NULL);
      CREATE TABLE sessions (token_hash TEXT PRIMARY KEY,
        account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
      CREATE TABLE contestants (id INTEGER PRIMARY KEY,
        account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        name TEXT NOT NULL, race TEXT NOT NULL, look TEXT NOT NULL, created_at INTEGER NOT NULL,
        data TEXT NOT NULL DEFAULT '{}');
      CREATE INDEX contestants_by_account ON contestants(account_id);
      INSERT INTO accounts (username, password_hash, created_at) VALUES ('jake', 'x', 1);
      PRAGMA user_version = 1;`);
    old.close();
    const db = openDb(path);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM accounts').get().n, 1);
    assert.deepEqual(listWorlds(db, 1, NOW), []);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
