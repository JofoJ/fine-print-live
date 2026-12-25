// Saved worlds: what has been done in each, who its members are, and who is in it now. One
// visit at a time holds a secret key, and only its page may save. A call that can be refused
// answers { ok: true, value } or { ok: false, error, message }. `now` is milliseconds, passed in.
// `docs/superpowers/specs/2026-12-24-saved-worlds-design.md` has the why.

import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

import { contentMark } from '../src/game/contentMark.js';
import { fullLook } from '../src/game/looks.js';
import {
  MAX_MEMBERS, checkSeed, newWorld, readSave, readSheet, sheetToGoIn, withoutMember,
} from '../src/game/worldSave.js';
import { FLOORS } from '../src/world/floors/index.js';
import { CODE_LETTERS } from './rooms.js';

export const VISIT_MS = 90_000;
export const MAX_WORLDS = 20;
/** A page counts one up at each checkpoint, so one that could send nothing for a day is far under this. */
export const MAX_SAVES_AHEAD = 100_000;
const CODE_LENGTH = 6; // One longer than a game without an account, so the two cannot be confused.

const done = (value = {}) => ({ ok: true, value });
const fail = (error, message) => ({ ok: false, error, message });
const invalid = (message) => fail('invalid', message);
const noWorld = () => fail('no_world', 'No world has that code.');
const inUse = (name) => fail('in_use', `${name} is in there now. One visit at a time.`);
const replaced = () => fail('replaced', 'This world was opened somewhere else.');
const otherAccount = () => fail('other_account', 'This world was opened by another account.');
const newer = () => fail('newer', 'Reload the page to go in.');
const waitForLast = () => fail('wait', 'The last of that run has not reached the server yet.');
const unreadableSave = () => invalid('That save cannot be read.');

/** The code as typed, or null. */
export function readWorldCode(value) {
  const code = typeof value === 'string' ? value.replace(/[\s-]/g, '').toUpperCase() : '';
  return code.length === CODE_LENGTH && [...code].every((letter) => CODE_LETTERS.includes(letter)) ? code : null;
}

/** All of `work` or none of it: the reset script is a second program on the same file. */
function together(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/** Stored JSON, or null: one bad record must not take a whole list with it. */
function parsed(json) {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** What a list shows of a stored world, taken from the raw record so that a newer one is listed too. */
function glance(json) {
  const raw = parsed(json);
  const floor = Number.isSafeInteger(raw?.floor) ? raw.floor : null;
  const finished = raw?.finished === true;
  // One finished before a further floor was there goes on to it, so it is shown at that floor.
  const goesOn = finished && floor !== null && Boolean(FLOORS[floor + 1]);
  return {
    seed: typeof raw?.seed === 'string' ? raw.seed : null,
    floor: goesOn ? floor + 1 : floor,
    finished: finished && !goesOn,
    cleared: Array.isArray(raw?.rooms) ? raw.rooms.length : 0,
  };
}

/**
 * A record this server can read and has the floor of, or null. Any other is never written over:
 * `readSave` drops the ids it does not know, and one from a server ahead of this one is full of them.
 */
function knownWorld(raw) {
  const world = readSave(raw);
  return world && FLOORS[world.floor] ? world : null;
}

const worldByCode = (db, code) => {
  const read = readWorldCode(code);
  return read === null ? undefined : db.prepare('SELECT * FROM worlds WHERE code = ?').get(read);
};

/** By number, each with the contestant it plays. */
const membersOf = (db, worldId) => db.prepare(`SELECT m.account_id, m.number, m.sheet, c.name, c.race, c.look
  FROM world_members m JOIN contestants c ON c.id = m.contestant_id WHERE m.world_id = ? ORDER BY m.number`)
  .all(worldId);

/** The world and this account's place in it, or null for a stranger or a code that is nobody's. */
function placeIn(db, accountId, code) {
  const row = worldByCode(db, code);
  if (!row) return null;
  const members = membersOf(db, row.id);
  const me = members.find((each) => each.account_id === accountId);
  return me ? { row, members, me } : null;
}

const visitors = (row) => parsed(row.visit_accounts) ?? [];

/** The name of another account's contestant in a visit that has not lapsed, or null. */
function otherInside(row, members, accountId, now) {
  if (!(now < row.visit_until)) return null;
  const inside = visitors(row);
  return members.find((each) => each.account_id !== accountId && inside.includes(each.account_id))?.name ?? null;
}

const storeWorld = (db, worldId, world) => db.prepare('UPDATE worlds SET save = ? WHERE id = ?')
  .run(JSON.stringify(world), worldId);

const closeVisit = (db, worldId) => db.prepare(
  'UPDATE worlds SET visit_key = NULL, visit_accounts = NULL, visit_until = NULL WHERE id = ?',
).run(worldId);

/**
 * The world with every number that no member has taken out of it. A visit that loaded it before
 * somebody left still names them, and the next to join is given their number.
 */
function onlyMembers(world, members) {
  let so = world;
  for (let number = 1; number <= MAX_MEMBERS; number += 1) {
    if (!members.some((each) => each.number === number)) so = withoutMember(so, number);
  }
  return so;
}

/** Why this account cannot take on another world with this contestant, or null. */
function cannotSign(db, accountId, contestant) {
  const mine = Number.isSafeInteger(contestant)
    && db.prepare('SELECT 1 FROM contestants WHERE id = ? AND account_id = ?').get(contestant, accountId);
  if (!mine) return invalid('Pick one of your contestants.');
  const { held } = db.prepare('SELECT COUNT(*) AS held FROM world_members WHERE account_id = ?').get(accountId);
  return held < MAX_WORLDS ? null : fail('world_limit', `That account already has ${MAX_WORLDS} worlds.`);
}

const addMember = (db, worldId, accountId, contestant, number, now) => db.prepare(`INSERT INTO world_members
  (world_id, account_id, contestant_id, number, joined_at) VALUES (?, ?, ?, ?, ?)`)
  .run(worldId, accountId, contestant, number, now);

function newCode(db) {
  for (;;) {
    const code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
    if (!worldByCode(db, code)) return code;
  }
}

/** A list and not an answer, as `listContestants` gives: nothing here can be refused. */
export function listWorlds(db, accountId, now) {
  const rows = db.prepare(`SELECT worlds.* FROM worlds JOIN world_members ON world_members.world_id = worlds.id
    WHERE world_members.account_id = ? ORDER BY worlds.played_at DESC, worlds.id DESC`).all(accountId);
  return rows.map((row) => {
    const members = membersOf(db, row.id);
    const me = members.find((each) => each.account_id === accountId);
    const level = parsed(me.sheet)?.level;
    return {
      code: row.code,
      ...glance(row.save),
      me: { name: me.name, race: me.race, look: fullLook(JSON.parse(me.look)), level: Number.isSafeInteger(level) ? level : 1 },
      others: members.filter((each) => each !== me).map(({ name }) => name),
      inUseBy: otherInside(row, members, accountId, now),
      playedAt: row.played_at,
    };
  });
}

/** `contestant` is the id of one on file. A blank seed is given one. */
export function createWorld(db, accountId, { contestant, seed }, now) {
  const blank = seed === undefined || seed === null || (typeof seed === 'string' && seed.trim() === '');
  const asked = blank ? String(randomInt(2 ** 32)) : seed;
  const problem = checkSeed(asked);
  if (problem) return invalid(problem);
  return together(db, () => {
    const no = cannotSign(db, accountId, contestant);
    if (no) return no;
    const code = newCode(db);
    const added = db.prepare('INSERT INTO worlds (code, save, saves, created_at, played_at) VALUES (?, ?, 0, ?, ?)')
      .run(code, JSON.stringify(newWorld(asked.trim())), now, now);
    addMember(db, added.lastInsertRowid, accountId, contestant, 1, now);
    return done({ code });
  });
}

export function lookUpWorld(db, accountId, { code }) {
  const row = worldByCode(db, code);
  if (!row) return noWorld();
  const members = membersOf(db, row.id);
  const { floor, finished } = glance(row.save);
  return done({
    code: row.code,
    floor,
    finished,
    names: members.map(({ name }) => name),
    member: members.some((each) => each.account_id === accountId),
  });
}

export function joinWorld(db, accountId, { code, contestant }, now) {
  return together(db, () => {
    const row = worldByCode(db, code);
    if (!row) return noWorld();
    const members = membersOf(db, row.id);
    if (members.some((each) => each.account_id === accountId)) return invalid('You are in that world already.');
    if (members.length >= MAX_MEMBERS) return fail('full', 'Eight contestants have signed that world already.');
    // No number is given in a record that cannot be read, which may still name its last holder.
    const world = knownWorld(parsed(row.save));
    if (!world) return newer();
    const no = cannotSign(db, accountId, contestant);
    if (no) return no;
    let number = 1;
    while (members.some((each) => each.number === number)) number += 1;
    storeWorld(db, row.id, withoutMember(world, number)); // Whoever had it before may still be named.
    addMember(db, row.id, accountId, contestant, number, now);
    return done({ code: row.code });
  });
}

/** The sheet goes with the member, and the world with its last one. */
export function leaveWorld(db, accountId, { code }, now) {
  return together(db, () => {
    const place = placeIn(db, accountId, code);
    if (!place) return noWorld();
    const { row, members, me } = place;
    const other = otherInside(row, members, accountId, now);
    if (other !== null) return inUse(other);
    db.prepare('DELETE FROM world_members WHERE world_id = ? AND account_id = ?').run(row.id, accountId);
    if (members.length === 1) {
      db.prepare('DELETE FROM worlds WHERE id = ?').run(row.id);
      return done();
    }
    if (visitors(row).includes(accountId)) closeVisit(db, row.id);
    // A record this server cannot read is left as it is.
    const world = knownWorld(parsed(row.save));
    if (world) storeWorld(db, row.id, withoutMember(world, me.number));
    return done();
  });
}

/**
 * Opens a visit, with a new key, and gives what the page needs to build the world. `mark` is the
 * page's `contentMark`. Only going in asks for it: a page that is in goes on saving after an update.
 * `after` is the number of the last save the page sent. Until it is on file no visit is opened, as that
 * would end the one it is to come by.
 */
export function enterWorld(db, accountId, { code, mark, after = null }, now) {
  return together(db, () => {
    const place = placeIn(db, accountId, code);
    if (!place) return noWorld();
    if (mark !== contentMark()) return newer();
    const { row, members, me } = place;
    const other = otherInside(row, members, accountId, now);
    if (other !== null) return inUse(other);
    if (Number.isSafeInteger(after) && after > row.saves) return waitForLast();
    const world = knownWorld(parsed(row.save));
    const sheets = members.map(({ sheet, race }) => (sheet === null ? null : readSheet(parsed(sheet), race)));
    const lost = members.some(({ sheet }, i) => sheet !== null && sheets[i] === null);
    if (!world || lost) return newer();
    if (world.finished && !FLOORS[world.floor + 1]) return fail('finished', 'That world is finished.');
    const top = Math.max(1, ...sheets.map((sheet) => sheet?.level ?? 1));
    const key = randomBytes(18).toString('base64url');
    db.prepare('UPDATE worlds SET visit_key = ?, visit_accounts = ?, visit_until = ?, played_at = ? WHERE id = ?')
      .run(key, JSON.stringify([accountId]), now + VISIT_MS, now, row.id);
    const { number, name, race, look } = me;
    const sheet = sheetToGoIn(sheets[members.indexOf(me)], race, top);
    return done({
      code: row.code, key, world, members: [{ number, name, race, look: fullLook(JSON.parse(look)), sheet }], local: 0,
    });
  });
}

const sameKey = (given, held) => typeof given === 'string' && held !== null
  && Buffer.byteLength(given) === Buffer.byteLength(held) && timingSafeEqual(Buffer.from(given), Buffer.from(held));

/**
 * Runs `work` for the holder of the current visit, lapsed or not. Its page may have changed accounts under it, and is
 * told so, as the visit still stands. That takes the right key: without it a stranger hears no more than of any code.
 */
function inVisit(db, accountId, { code, key }, work) {
  return together(db, () => {
    const row = worldByCode(db, code);
    const holdsKey = row !== undefined && sameKey(key, row.visit_key);
    if (holdsKey && !visitors(row).includes(accountId)) return otherAccount();
    const place = placeIn(db, accountId, code);
    if (!place) return noWorld();
    return holdsKey ? work(place) : replaced();
  });
}

const renew = (db, worldId, now) => db.prepare('UPDATE worlds SET visit_until = ? WHERE id = ?')
  .run(now + VISIT_MS, worldId);

/** Checks the whole of a save before writing any of it. */
function write(db, { row, members }, save, now) {
  // What is on file may be newer than this server, so it is looked at first.
  const stored = knownWorld(parsed(row.save));
  if (!stored) return newer();
  const world = knownWorld(save?.world);
  if (!world || !Array.isArray(save.members)) return unreadableSave();
  if (world.seed !== stored.seed) return invalid('That save is from another world.');
  if (world.saves <= row.saves) return fail('old', 'That save is older than the one on file.');
  if (world.saves > row.saves + MAX_SAVES_AHEAD) return unreadableSave();
  const inside = visitors(row);
  const sheets = [];
  for (const entry of save.members) {
    if (!Number.isSafeInteger(entry?.number)) return unreadableSave();
    const member = members.find((each) => each.number === entry.number && inside.includes(each.account_id));
    if (!member) continue;
    if (member.sheet !== null && !readSheet(parsed(member.sheet), member.race)) return newer();
    const sheet = readSheet(entry.sheet, member.race);
    if (!sheet) return unreadableSave();
    sheets.push([JSON.stringify(sheet), row.id, member.number]);
  }
  db.prepare('UPDATE worlds SET save = ?, saves = ?, played_at = ? WHERE id = ?')
    .run(JSON.stringify(onlyMembers(world, members)), world.saves, now, row.id);
  const update = db.prepare('UPDATE world_members SET sheet = ? WHERE world_id = ? AND number = ?');
  for (const values of sheets) update.run(...values);
  renew(db, row.id, now);
  return done();
}

export function keepVisit(db, accountId, { code, key }, now) {
  return inVisit(db, accountId, { code, key }, ({ row }) => {
    renew(db, row.id, now);
    return done();
  });
}

/** `save` is what `saveOf` gives. */
export function saveVisit(db, accountId, { code, key, save }, now) {
  return inVisit(db, accountId, { code, key }, (place) => write(db, place, save, now));
}

/** The visit ends whether or not its last save is taken, and the answer says if it was not. */
export function endVisit(db, accountId, { code, key, save = null }, now) {
  return inVisit(db, accountId, { code, key }, (place) => {
    const result = save === null ? done() : write(db, place, save, now);
    closeVisit(db, place.row.id);
    return result;
  });
}
