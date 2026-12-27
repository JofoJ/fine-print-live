// What the card at a door says about the room on hold behind it: who is in it, what
// they are weak to and resist, what is set into its floor and what has been lobbed in.
// Read from state, and changes nothing.

import { LIVE_MONSTERS } from './content/live/monsters.js';
import { RIDERS } from './content/live/riders.js';
import { ITEMS, MONSTERS, hasId } from './content/index.js';
import { SOFTER } from './gravity.js';

const HAZARDS = Object.freeze({ spikes: 'Floor Spikes', blade: 'Swinging Blade' });

const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/** 'bone_golem' as words: for a monster that no table names. */
function wordsOf(kind) {
  return String(kind).split('_').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

/** The entries with the same key as one, each with a `count`, in order of name. */
function counted(entries, keyOf) {
  const groups = new Map();
  for (const entry of entries) {
    const key = keyOf(entry);
    if (groups.has(key)) groups.get(key).count += 1;
    else groups.set(key, { ...entry, count: 1 });
  }
  return [...groups.values()].sort(byName);
}

/** `hasSwitch` is whether the room's gravity can be chosen: only there does it matter which way up a kind is softer. */
function foeOf(monster, hasSwitch) {
  const recordId = monster.recordId ?? monster.kind;
  const record = LIVE_MONSTERS[recordId] ?? (hasId(MONSTERS, recordId) ? MONSTERS[recordId] : null);
  return {
    recordId,
    name: monster.name ?? record?.name ?? monster.bossName ?? wordsOf(monster.kind),
    boss: Boolean(monster.boss),
    ...(monster.rider && { rider: { name: RIDERS[monster.rider].name, does: RIDERS[monster.rider].does } }),
    weak: [...(monster.weak ?? record?.weak ?? [])],
    resist: [...(monster.resist ?? record?.resist ?? [])],
    ...(hasSwitch && record?.softer && (record.softerBy ?? SOFTER) > 1 && { softer: record.softer }),
  };
}

/** Who is inside, as a card lists them, from the ids of monsters that are not there yet. */
export const foesInside = (monsters) => counted(monsters.map((kind) => foeOf({ kind })), ({ recordId }) => recordId);

/**
 * `room` is RoomSystem's. `floor` is the sim's, for its monsters and traps, and `placed`
 * the placed items in the room, as { itemId }.
 */
export function roomCard({ floor, placed = [] }, room) {
  const monsters = [...floor.enemies.enemies.values()].filter(({ alive, roomId }) => alive && roomId === room.id);
  const traps = (floor.traps?.traps ?? []).filter(({ roomId }) => roomId === room.id);
  const hasSwitch = (floor.dungeon?.switches ?? []).some(({ roomId }) => roomId === room.id);
  return {
    roomId: room.id,
    foes: counted(monsters.map((monster) => foeOf(monster, hasSwitch)), ({ recordId, rider }) => (rider ? `${recordId}:${rider.name}` : recordId))
      .sort((a, b) => Number(b.boss) - Number(a.boss) || Number(Boolean(b.rider)) - Number(Boolean(a.rider)) || byName(a, b)),
    hazards: counted(
      traps.map(({ kind, damageType }) => ({ name: HAZARDS[kind] ?? wordsOf(kind), type: damageType })),
      ({ name, type }) => `${name}:${type}`,
    ),
    placed: counted(placed.map(({ itemId }) => ({ itemId, name: ITEMS[itemId]?.name ?? wordsOf(itemId) })), ({ itemId }) => itemId),
    noEscape: Boolean(room.noEscape),
  };
}
