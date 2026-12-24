import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  SESSION_TTL_MS, accountForToken, login, logout, register, setPassword,
} from '../../server/accounts.js';
import { openDb } from '../../server/db.js';
import { DUMMY_HASH, hashPassword, verifyPassword } from '../../server/passwords.js';

const NOW = 1_800_000_000_000;
const PASSWORD = 'correct horse';
const TAKEN = { ok: false, error: 'username_taken', message: 'That username is already taken.' };
const WRONG = { ok: false, error: 'bad_credentials', message: 'Wrong username or password.' };

async function signedUp(username = 'jake') {
  const db = openDb();
  const result = await register(db, { username, password: PASSWORD }, NOW);
  assert.equal(result.ok, true, result.message);
  return { db, token: result.value.token };
}

test('registering signs the account in', async () => {
  const db = openDb();
  const result = await register(db, { username: 'Jake', password: PASSWORD }, NOW);
  assert.equal(result.ok, true);
  assert.match(result.value.token, /^[0-9a-f]{64}$/);
  assert.equal(result.value.username, 'Jake');
  const account = accountForToken(db, result.value.token, NOW);
  assert.equal(account.username, 'Jake');
  assert.equal(typeof account.id, 'number');
});

test('the database holds neither the password nor the token', async () => {
  const { db, token } = await signedUp();
  const stored = JSON.stringify([
    db.prepare('SELECT * FROM accounts').all(), db.prepare('SELECT * FROM sessions').all(),
  ]);
  assert.ok(!stored.includes(PASSWORD));
  assert.ok(!stored.includes(token));
  assert.match(db.prepare('SELECT password_hash FROM accounts').get().password_hash, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
});

test('each hash has its own salt, and only its own password matches it', async () => {
  const [first, second] = await Promise.all([hashPassword(PASSWORD), hashPassword(PASSWORD)]);
  assert.notEqual(first, second);
  assert.equal(await verifyPassword(PASSWORD, first), true);
  assert.equal(await verifyPassword('wrong horse', first), false);
  assert.equal(await verifyPassword(PASSWORD, DUMMY_HASH), false);
  assert.match(DUMMY_HASH, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
});

test('a username is taken whatever its case', async () => {
  const { db } = await signedUp('jake');
  assert.deepEqual(await register(db, { username: 'JAKE', password: PASSWORD }, NOW), TAKEN);
});

test('two registrations of one name at once make one account', async () => {
  const db = openDb();
  const results = await Promise.all(['jake', 'JAKE']
    .map((username) => register(db, { username, password: PASSWORD }, NOW)));
  assert.equal(results.filter(({ ok }) => ok).length, 1);
  assert.deepEqual(results.find(({ ok }) => !ok), TAKEN);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM accounts').get().n, 1);
});

test('any other database failure is not reported as a taken name', async () => {
  const db = openDb();
  db.exec("CREATE TRIGGER shut BEFORE INSERT ON accounts BEGIN SELECT RAISE(ABORT, 'shut'); END");
  await assert.rejects(register(db, { username: 'jake', password: PASSWORD }, NOW), /shut/);
});

test('a bad username or password is refused', async () => {
  const db = openDb();
  assert.deepEqual(await register(db, { username: 'ab', password: PASSWORD }, NOW),
    { ok: false, error: 'invalid', message: 'Username must be 3–20 letters, digits or underscores.' });
  assert.deepEqual(await register(db, { username: 'jake', password: 'short' }, NOW),
    { ok: false, error: 'invalid', message: 'Password must be 8–72 characters.' });
  for (const value of [undefined, null, 5, {}, ['jake']]) {
    assert.equal((await register(db, { username: value, password: PASSWORD }, NOW)).error, 'invalid');
    assert.equal((await register(db, { username: 'jake', password: value }, NOW)).error, 'invalid');
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM accounts').get().n, 0);
});

test('signing in takes the right password, and does not say which half was wrong', async () => {
  const { db } = await signedUp('jake');
  const good = await login(db, { username: 'JAKE', password: PASSWORD }, NOW);
  assert.equal(good.ok, true);
  assert.equal(good.value.username, 'jake');
  assert.equal(accountForToken(db, good.value.token, NOW).username, 'jake');
  assert.deepEqual(await login(db, { username: 'jake', password: 'wrong horse' }, NOW), WRONG);
  assert.deepEqual(await login(db, { username: 'nobody', password: PASSWORD }, NOW), WRONG);
  for (const value of [undefined, null, 5, {}, ['jake']]) {
    assert.deepEqual(await login(db, { username: value, password: PASSWORD }, NOW), WRONG);
    assert.deepEqual(await login(db, { username: 'jake', password: value }, NOW), WRONG);
  }
});

test('a sign-in lasts thirty days, and its row goes when it is found expired', async () => {
  const { db, token } = await signedUp();
  assert.equal(SESSION_TTL_MS, 30 * 24 * 60 * 60 * 1000);
  assert.equal(accountForToken(db, token, NOW + SESSION_TTL_MS - 1).username, 'jake');
  assert.equal(accountForToken(db, token, NOW + SESSION_TTL_MS), null);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 0);
});

test('signing out ends one sign-in and leaves the others', async () => {
  const { db, token } = await signedUp();
  const second = (await login(db, { username: 'jake', password: PASSWORD }, NOW)).value.token;
  logout(db, token);
  for (const value of ['', 'nope', undefined, null, 5, {}]) {
    logout(db, value);
    assert.equal(accountForToken(db, value, NOW), null);
  }
  assert.equal(accountForToken(db, token, NOW), null);
  assert.equal(accountForToken(db, second, NOW).username, 'jake');
});

test('a new password replaces the old one and ends every sign-in', async () => {
  const { db, token } = await signedUp();
  assert.equal(await setPassword(db, 'JAKE', 'battery staple'), true);
  assert.equal(accountForToken(db, token, NOW), null);
  assert.deepEqual(await login(db, { username: 'jake', password: PASSWORD }, NOW), WRONG);
  assert.equal((await login(db, { username: 'jake', password: 'battery staple' }, NOW)).ok, true);
  assert.equal(await setPassword(db, 'nobody', 'battery staple'), false);
});

test('a sign-in that overlaps a reset gets no token for the old password', async () => {
  const { db } = await signedUp();
  const newHash = await hashPassword('battery staple');
  // `login` has read the old hash and is checking it. The reset lands now, as the reset script's
  // would from its own process.
  const pending = login(db, { username: 'jake', password: PASSWORD }, NOW);
  db.prepare('UPDATE accounts SET password_hash = ?').run(newHash);
  db.prepare('DELETE FROM sessions').run();
  assert.deepEqual(await pending, WRONG);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 0);
});

test('a reset that cannot end the sign-ins changes nothing', async () => {
  const { db, token } = await signedUp();
  db.exec("CREATE TRIGGER stuck BEFORE DELETE ON sessions BEGIN SELECT RAISE(ABORT, 'stuck'); END");
  await assert.rejects(setPassword(db, 'jake', 'battery staple'), /stuck/);
  assert.equal(accountForToken(db, token, NOW).username, 'jake');
  assert.equal((await login(db, { username: 'jake', password: PASSWORD }, NOW)).ok, true);
});

test('resetting with a username or password that is not a string does nothing', async () => {
  const { db, token } = await signedUp();
  for (const value of [undefined, null, 5, {}, ['jake']]) {
    assert.equal(await setPassword(db, value, 'battery staple'), false);
    assert.equal(await setPassword(db, 'jake', value), false);
  }
  assert.equal(accountForToken(db, token, NOW).username, 'jake');
  assert.equal((await login(db, { username: 'jake', password: PASSWORD }, NOW)).ok, true);
});

test('a database file is kept in WAL mode and opens again as it was', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'fpl-db-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const path = join(folder, 'live.db');
  const first = openDb(path);
  await register(first, { username: 'jake', password: PASSWORD }, NOW);
  first.close();
  const again = openDb(path);
  assert.equal(again.prepare('PRAGMA journal_mode').get().journal_mode, 'wal');
  assert.equal(again.prepare('PRAGMA foreign_keys').get().foreign_keys, 1);
  assert.equal(again.prepare('PRAGMA user_version').get().user_version, 1);
  assert.equal((await login(again, { username: 'jake', password: PASSWORD }, NOW)).ok, true);
  again.close();
});
