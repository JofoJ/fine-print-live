// The server's one SQLite file. Each migration runs once, in order; `PRAGMA user_version`
// counts how many have run. Add to the end of the list and never edit one that has shipped.

import { fdatasync, openSync } from 'node:fs';
import { join } from 'node:path';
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
  // `save` is the World as JSON. `visit_accounts` is a JSON list of the accounts in the visit.
  `CREATE TABLE worlds (id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE, save TEXT NOT NULL,
    saves INTEGER NOT NULL, created_at INTEGER NOT NULL, played_at INTEGER NOT NULL,
    visit_key TEXT, visit_accounts TEXT, visit_until INTEGER);
  CREATE TABLE world_members (world_id INTEGER NOT NULL REFERENCES worlds(id) ON DELETE CASCADE,
    account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    contestant_id INTEGER NOT NULL REFERENCES contestants(id),
    number INTEGER NOT NULL, sheet TEXT, joined_at INTEGER NOT NULL,
    PRIMARY KEY (world_id, number), UNIQUE (world_id, account_id));
  CREATE INDEX world_members_by_account ON world_members(account_id);`,
  // A reset ends an account's sign-ins, and a start drops the lapsed ones. `IF NOT EXISTS`, as the
  // reset script may be bringing the same file up to date.
  `CREATE INDEX IF NOT EXISTS sessions_by_account ON sessions(account_id);
  CREATE INDEX IF NOT EXISTS sessions_by_expiry ON sessions(expires_at);`,
];

function migrate(db) {
  const done = db.prepare('PRAGMA user_version').get().user_version;
  for (let version = done; version < MIGRATIONS.length; version += 1) {
    // One transaction each, so a failed migration leaves nothing half made.
    db.exec(`BEGIN; ${MIGRATIONS[version]} PRAGMA user_version = ${version + 1}; COMMIT;`);
  }
}

/** DB_PATH, or the file under `data/` in this project. */
export function databasePath() {
  return process.env.DB_PATH || join(import.meta.dirname, '..', 'data', 'fine-print-live.db');
}

export function openDb(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON');
  // The reset script is a second program on the same file: wait for its write rather than fail.
  db.exec('PRAGMA busy_timeout = 5000');
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  migrate(db);
  return db;
}

/**
 * For the server, which answers everybody and passes on play in one thread: a write no longer holds it until
 * the disk has it. What was written is put on the disk from beside it instead, every `everyMs`. If the server
 * dies nothing is lost, as the system has it. If the whole machine does, the last moments may be, and the file
 * is sound all the same. Only for the server: a connection opened by anybody else still waits. Gives a function that stops it.
 */
export function flushBeside(db, path, { everyMs = 1000, flush = fdatasync } = {}) {
  db.exec('PRAGMA synchronous = NORMAL');
  // Each write goes to the end of this file first. It is there as long as `db` is open, and so is this.
  const log = openSync(`${path}-wal`, 'r');
  let out = false;
  const timer = setInterval(() => {
    if (out) return; // a disk slower than this is not asked twice
    out = true;
    flush(log, (error) => {
      out = false;
      if (error) console.error('The database could not be put on the disk.', error);
    });
  }, everyMs);
  timer.unref();
  return () => clearInterval(timer);
}
