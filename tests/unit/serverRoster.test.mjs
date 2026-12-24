import test from 'node:test';
import assert from 'node:assert/strict';

import { accountForToken, register } from '../../server/accounts.js';
import { openDb } from '../../server/db.js';
import { addContestant, listContestants } from '../../server/roster.js';
import { LOOK_KEYS } from '../../src/game/looks.js';

const NOW = 1_800_000_000_000;
const MARLOW = { name: 'Marlow', race: 'mothfolk', look: { body: 1, color: 2 } };
const BARE = Object.fromEntries(LOOK_KEYS.map((key) => [key, 0]));

async function accountIn(db, username) {
  const result = await register(db, { username, password: 'correct horse' }, NOW);
  return accountForToken(db, result.value.token, NOW).id;
}

async function oneAccount() {
  const db = openDb();
  return { db, accountId: await accountIn(db, 'jake') };
}

test('a new contestant keeps a trimmed name and a whole look', async () => {
  const { db, accountId } = await oneAccount();
  const result = addContestant(db, accountId, { ...MARLOW, name: '  Marlow  ' }, NOW);
  assert.equal(result.ok, true);
  const { id, ...rest } = result.value;
  assert.equal(typeof id, 'number');
  assert.deepEqual(rest, { name: 'Marlow', race: 'mothfolk', look: { ...BARE, body: 1, color: 2 }, createdAt: NOW });
  assert.equal(Object.keys(rest.look).length, 10);
  assert.equal(db.prepare('SELECT data FROM contestants').get().data, '{}');
  assert.deepEqual(listContestants(db, accountId), [result.value]);
});

test('a bad name, race or look is refused', async () => {
  const { db, accountId } = await oneAccount();
  const name = 'Contestant name must be 1–16 letters, digits or spaces.';
  const cases = [
    [{ name: '' }, name],
    [{ name: undefined }, name],
    [{ race: 'elf' }, 'Pick a race.'],
    [{ race: '__proto__' }, 'Pick a race.'],
    [{ look: { body: 9, color: 0 } }, 'Pick a valid look.'],
    [{ look: { body: 0, color: 0, wings: 1 } }, 'Pick a valid look.'],
  ];
  for (const [change, message] of cases) {
    assert.deepEqual(addContestant(db, accountId, { ...MARLOW, ...change }, NOW),
      { ok: false, error: 'invalid', message });
  }
  assert.deepEqual(listContestants(db, accountId), []);
});

test('an account takes eight contestants, listed oldest first', async () => {
  const { db, accountId } = await oneAccount();
  // Later rows get earlier times, so the order cannot come from the row ids.
  for (let n = 8; n >= 1; n -= 1) {
    assert.equal(addContestant(db, accountId, { ...MARLOW, name: `Marlow ${n}` }, NOW + n).ok, true);
  }
  assert.deepEqual(addContestant(db, accountId, MARLOW, NOW + 9),
    { ok: false, error: 'contestant_limit', message: 'That account already has 8 contestants.' });
  assert.deepEqual(listContestants(db, accountId).map((c) => c.name),
    [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `Marlow ${n}`));
});

test('one account never lists another\'s contestants', async () => {
  const { db, accountId } = await oneAccount();
  const other = await accountIn(db, 'robin');
  addContestant(db, accountId, MARLOW, NOW);
  addContestant(db, other, { ...MARLOW, name: 'Wren' }, NOW);
  assert.deepEqual(listContestants(db, accountId).map((c) => c.name), ['Marlow']);
  assert.deepEqual(listContestants(db, other).map((c) => c.name), ['Wren']);
});

test('a look stored with parts missing is listed with all of them', async () => {
  const { db, accountId } = await oneAccount();
  db.prepare('INSERT INTO contestants (account_id, name, race, look, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(accountId, 'Old', 'human', '{"body":2,"color":5}', NOW);
  assert.deepEqual(listContestants(db, accountId)[0].look, { ...BARE, body: 2, color: 5 });
});
