// The server's one SQLite file. Each migration runs once, in order; `PRAGMA user_version`
// counts how many have run. Add to the end of the list and never edit one that has shipped.

import { DatabaseSync } from 'node:sqlite';

const MIGRATIONS = [
  `CREATE TABLE accounts (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL, created_at INTEGER NOT NULL);
  CREATE TABLE sessions (token_hash TEXT PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
  CREATE TABLE contestants (id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    name TEXT NOT NULL, race TEXT NOT NULL, look TEXT NOT NULL, created_at INTEGER NOT NULL,
    data TEXT NOT NULL DEFAULT '{}');
  CREATE INDEX contestants_by_account ON contestants(account_id);`,
];

function migrate(db) {
  const done = db.prepare('PRAGMA user_version').get().user_version;
  for (let version = done; version < MIGRATIONS.length; version += 1) {
    // One transaction each, so a failed migration leaves nothing half made.
    db.exec(`BEGIN; ${MIGRATIONS[version]} PRAGMA user_version = ${version + 1}; COMMIT;`);
  }
}

export function openDb(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON');
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  migrate(db);
  return db;
}
