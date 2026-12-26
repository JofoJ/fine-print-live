import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { openDb } from '../../server/db.js';

const SERVER = join(import.meta.dirname, '..', '..', 'server');
const INDEXES = ['sessions_by_account', 'sessions_by_expiry'];

function tempFile(t) {
  const folder = mkdtempSync(join(tmpdir(), 'fpl-db-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  return join(folder, 'live.db');
}

/** Every query of the server's programs, as [file, text]. `db.js` only makes the tables. */
function queries() {
  return readdirSync(SERVER).filter((file) => file.endsWith('.js') && file !== 'db.js').flatMap((file) => {
    const source = readFileSync(join(SERVER, file), 'utf8');
    const found = [...source.matchAll(/\.prepare\(\s*(['`])(.*?)\1/gs)].map(([, , sql]) => [file, sql]);
    assert.equal(found.length, source.split('.prepare(').length - 1, `${file} has a query this test cannot read`);
    return found;
  });
}

const planOf = (db, sql) => db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all().map(({ detail }) => detail);
const schemaOf = (db) => db.prepare('SELECT type, name, sql FROM sqlite_schema ORDER BY name').all();
const versionOf = (db) => db.prepare('PRAGMA user_version').get().user_version;
const indexesOf = (db) => schemaOf(db).map(({ name }) => name).filter((name) => INDEXES.includes(name));
const everything = (db) => Object.fromEntries(['accounts', 'sessions', 'contestants', 'worlds', 'world_members']
  .map((table) => [table, db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()]));

/** What a server from before the indexes leaves: two accounts, a world of both, and `signIns` for each. */
function makeOld(path, signIns = 3) {
  const db = openDb(path);
  for (const name of indexesOf(db)) db.exec(`DROP INDEX ${name}`);
  db.exec(`PRAGMA user_version = 2;
    INSERT INTO accounts VALUES (1, 'jake', 'x', 1), (2, 'ben', 'y', 2);
    INSERT INTO contestants VALUES (1, 1, 'Mags', 'human', '{}', 3, '{}'), (2, 2, 'Dov', 'human', '{}', 4, '{}');
    INSERT INTO worlds VALUES (1, 'K7PXMR', '{"floor":2}', 5, 6, 7, 'key', '[1]', 8);
    INSERT INTO world_members VALUES (1, 1, 1, 1, '{"level":3}', 9), (1, 2, 2, 2, NULL, 10);`);
  const add = db.prepare('INSERT INTO sessions VALUES (?, ?, ?)');
  for (let i = 0; i < signIns * 2; i += 1) add.run(`hash ${i}`, 1 + (i % 2), 1000 + i);
  return db;
}

test('no query of the server reads a whole table', () => {
  const db = openDb();
  const all = queries();
  assert.ok(all.length > 20);
  const scans = all.filter(([, sql]) => planOf(db, sql).some((step) => step.startsWith('SCAN')));
  assert.deepEqual(scans, []);
});

test('sign-ins are found by account and by the time they lapse', () => {
  const db = openDb();
  for (const [index, where] of [['sessions_by_account', 'account_id ='], ['sessions_by_expiry', 'expires_at <=']]) {
    const asked = queries().filter(([, sql]) => sql.startsWith('DELETE FROM sessions') && sql.includes(where));
    assert.equal(asked.length, 1);
    assert.match(planOf(db, asked[0][1]).join('\n'), new RegExp(`^SEARCH sessions USING (COVERING )?INDEX ${index} `));
  }
});

test('a database from before the indexes gains them once and keeps every row', (t) => {
  const path = tempFile(t);
  const old = makeOld(path, 50);
  assert.deepEqual([versionOf(old), indexesOf(old)], [2, []]);
  const before = everything(old);
  old.close();

  const first = openDb(path);
  assert.deepEqual([versionOf(first), indexesOf(first)], [3, INDEXES]);
  assert.deepEqual(everything(first), before);
  assert.equal(first.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  const schema = schemaOf(first);
  // SQLite counts every change to the tables or indexes here.
  const changes = first.prepare('PRAGMA schema_version').get().schema_version;
  first.close();

  const second = openDb(path);
  assert.equal(second.prepare('PRAGMA schema_version').get().schema_version, changes);
  assert.deepEqual(schemaOf(second), schema);
  assert.deepEqual(everything(second), before);
  second.close();
});

test('two programs that both bring a database up to date do not trip over each other', (t) => {
  const path = tempFile(t);
  const old = makeOld(path);
  // The other one has made them since this one looked.
  old.exec('CREATE INDEX sessions_by_account ON sessions(account_id); CREATE INDEX sessions_by_expiry ON sessions(expires_at);');
  old.close();
  const db = openDb(path);
  assert.deepEqual([versionOf(db), indexesOf(db)], [3, INDEXES]);
  db.close();
});

test('a database from a later server is opened and left as it is', (t) => {
  const path = tempFile(t);
  const later = openDb(path);
  later.exec('CREATE INDEX of_a_later_server ON accounts(created_at); PRAGMA user_version = 99;');
  const schema = schemaOf(later);
  later.close();
  const db = openDb(path);
  assert.equal(versionOf(db), 99);
  assert.deepEqual(schemaOf(db), schema);
  db.close();
});
