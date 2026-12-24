// What a safe room is for. `stationNear` is how a command asks whether the contestant
// stands at what it needs.

import { applySheet } from './contestants.js';
import { allocateStats } from './sheet.js';

/** How far off a station can be used: as far as Interact works on it. */
export const STATION_REACH = 2;

/** Whether a contestant is within reach of a station of this kind, in the same room as it. */
export function stationNear({ rooms }, { body }, kind) {
  const room = rooms.roomAt(body);
  if (!room || !body.alive) return false;
  return rooms.interactables.stations.some(({ station, roomId, x, z }) => (
    station === kind && roomId === room.id && Math.hypot(body.x - x, body.z - z) < STATION_REACH));
}

/** What Interact does at a station, besides saying that it was used: a cot fills the three bars. */
export function useStation({ events }, { id, body }, station) {
  if (station !== 'cot') return;
  body.refreshBars({ fill: true });
  events.emit('rested', { id });
}

export const SAFE_ROOM_COMMANDS = {
  /** At a cot, or anywhere in a sandbox. */
  spendPoints: (ctx, contestant, { points }) => {
    if (!ctx.game.sandbox && !stationNear(ctx, contestant, 'cot')) return 'away';
    const done = allocateStats(contestant.sheet, points);
    if (!done) return 'points';
    applySheet(ctx, contestant, done.sheet, { learned: done.learned });
    return null;
  },
};
