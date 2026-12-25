// What has happened in a run, kept from floor to floor: `game.record`, a sorted list of
// unique strings, and nothing else. `f3:beat:ringmaster` is a boss or a mini-boss beaten,
// `f3:cleared:the_midway` a room cleared, by its name, and `f1:favour:desmond_papers:done` a
// favour finished. The number is the floor's. It is part of the state's hash, and goes into a
// save whole, so there is a limit to how long it and each entry may be.

/** Each part is an id of the game's, some of which have a hyphen, or a name as slugOf writes it. */
const ENTRY = /^f[1-9]\d?(:[a-z0-9_-]+){2,}$/;
/** Of a save's 32 KB this takes 20 at the very most. Eighteen floors come to 366 entries at most, as reckoned in worldSave.test.mjs. */
export const RECORD_LIMITS = Object.freeze({ entries: 400, letters: 48 });

const isEntry = (id) => typeof id === 'string' && id.length <= RECORD_LIMITS.letters && ENTRY.test(id);

/** A room's name as an entry writes it: 'Cubicle Farm, Row A' is 'cubicle_farm_row_a'. */
export const slugOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

export const beatEntry = (floor, kind) => `f${floor}:beat:${kind}`;
export const clearedEntry = (floor, roomName) => `f${floor}:cleared:${slugOf(roomName)}`;
export const favourEntry = (floor, favourId) => `f${floor}:favour:${favourId}:done`;

export function hasRecord(game, id) {
  return game.record.includes(id);
}

/**
 * Write an entry, in its place, and tell of it. One that is there already, or for which there is no
 * more room, is left alone. Returns whether it is new. The entry that takes the last of the room is
 * told of as `recordFull` too, once a run, since a record only grows: whatever comes after it is lost.
 */
export function writeRecord(game, id) {
  if (!isEntry(id)) throw new TypeError(`Not a record: ${String(id)}`);
  if (hasRecord(game, id) || game.record.length >= RECORD_LIMITS.entries) return false;
  const after = game.record.findIndex((other) => other > id);
  game.record.splice(after < 0 ? game.record.length : after, 0, id);
  game.events.emit('recordWritten', { id });
  if (game.record.length === RECORD_LIMITS.entries) game.events.emit('recordFull', { id, entries: RECORD_LIMITS.entries });
  return true;
}

/**
 * The same, for the middle of a fight: one that is no entry is left out, and nothing is thrown.
 * `record.test.mjs` goes over all that the content has, so that none is ever left out.
 */
export const noteDown = (game, id) => isEntry(id) && writeRecord(game, id);

/** A record as it comes from a save, in order and each entry once, or null for one that is no record. */
export function readRecord(raw) {
  if (!Array.isArray(raw) || !raw.every(isEntry)) return null;
  const record = [...new Set(raw)].sort();
  return record.length <= RECORD_LIMITS.entries ? record : null;
}

/** Write down each boss and mini-boss that falls, and each room that is cleared. */
export function installRecord({ game, rooms, events }) {
  events.on('kill', ({ targetId, kind }) => {
    if (kind && rooms.enemies?.enemies.get(targetId)?.boss) noteDown(game, beatEntry(game.floorNumber, kind));
  });
  events.on('roomCleared', ({ roomId }) => {
    const name = rooms.dungeon.rooms[roomId]?.name; // A generated floor's rooms have none.
    if (name) noteDown(game, clearedEntry(game.floorNumber, name));
  });
}
