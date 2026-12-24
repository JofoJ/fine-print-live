// The contestants an account has made.

import { fullLook } from '../src/game/looks.js';
import {
  MAX_CONTESTANTS, checkContestantName, checkLook, checkRace,
} from '../src/game/validation.js';

export function listContestants(db, accountId) {
  return db.prepare(`SELECT id, name, race, look, created_at FROM contestants
    WHERE account_id = ? ORDER BY created_at, id`)
    .all(accountId)
    .map(({ id, name, race, look, created_at: createdAt }) => (
      { id, name, race, look: fullLook(JSON.parse(look)), createdAt }
    ));
}

export function addContestant(db, accountId, { name, race, look }, now) {
  const problem = checkContestantName(name) ?? checkRace(race) ?? checkLook(look);
  if (problem) return { ok: false, error: 'invalid', message: problem };
  const { held } = db.prepare('SELECT COUNT(*) AS held FROM contestants WHERE account_id = ?').get(accountId);
  if (held >= MAX_CONTESTANTS) {
    return { ok: false, error: 'contestant_limit', message: `That account already has ${MAX_CONTESTANTS} contestants.` };
  }
  const contestant = { name: name.trim(), race, look: fullLook(look), createdAt: now };
  const added = db.prepare('INSERT INTO contestants (account_id, name, race, look, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(accountId, contestant.name, race, JSON.stringify(contestant.look), now);
  return { ok: true, value: { id: added.lastInsertRowid, ...contestant } };
}
