// Accounts and sign-ins. A sign-in is a random token the player keeps; only its hash is stored.
// `now` is milliseconds, passed in by the caller.

import { createHash, randomBytes } from 'node:crypto';

import { checkPassword, checkUsername } from '../src/game/validation.js';
import { DUMMY_HASH, hashPassword, verifyPassword } from './passwords.js';

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const SQLITE_CONSTRAINT_UNIQUE = 2067;

function fail(error, message) {
  return { ok: false, error, message };
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function signIn(db, accountId, username, now) {
  const token = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)')
    .run(hashToken(token), accountId, now + SESSION_TTL_MS);
  return { ok: true, value: { token, username } };
}

export async function register(db, { username, password }, now) {
  const problem = checkUsername(username) ?? checkPassword(password);
  if (problem) return fail('invalid', problem);
  const passwordHash = await hashPassword(password);
  let added;
  try {
    // The constraint decides, not an earlier lookup: another call can take the name during the hashing.
    added = db.prepare('INSERT INTO accounts (username, password_hash, created_at) VALUES (?, ?, ?)')
      .run(username, passwordHash, now);
  } catch (error) {
    if (error.errcode !== SQLITE_CONSTRAINT_UNIQUE) throw error;
    return fail('username_taken', 'That username is already taken.');
  }
  return signIn(db, added.lastInsertRowid, username, now);
}

export async function login(db, { username, password }, now) {
  const account = typeof username === 'string'
    ? db.prepare('SELECT id, username, password_hash FROM accounts WHERE username = ?').get(username)
    : undefined;
  // An unknown username costs one check too, so the time taken does not give it away.
  const matches = await verifyPassword(typeof password === 'string' ? password : '',
    account?.password_hash ?? DUMMY_HASH);
  if (!account || !matches) return fail('bad_credentials', 'Wrong username or password.');
  return signIn(db, account.id, account.username, now);
}

export function logout(db, token) {
  if (typeof token !== 'string') return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
}

export function accountForToken(db, token, now) {
  if (typeof token !== 'string') return null;
  const tokenHash = hashToken(token);
  const found = db.prepare(`SELECT accounts.id, accounts.username, sessions.expires_at
    FROM sessions JOIN accounts ON accounts.id = sessions.account_id WHERE sessions.token_hash = ?`).get(tokenHash);
  if (!found) return null;
  if (now >= found.expires_at) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  return { id: found.id, username: found.username };
}

/** For the reset script. The caller checks the new password first. */
export async function setPassword(db, username, password) {
  const passwordHash = await hashPassword(password);
  const account = db.prepare('SELECT id FROM accounts WHERE username = ?').get(username);
  if (!account) return false;
  db.prepare('UPDATE accounts SET password_hash = ? WHERE id = ?').run(passwordHash, account.id);
  db.prepare('DELETE FROM sessions WHERE account_id = ?').run(account.id);
  return true;
}
