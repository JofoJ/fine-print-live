// A contestant who goes down while another stands is not out of the show: once nobody is
// fighting, it gets up. If all are down, the run's own death rules apply instead.

import { roomAtWorld } from '../world/dungeon.js';

const UP_AFTER = 1.5; // seconds after the last fight
const UP_SHARE = 0.3; // of its maximum Health

/** One step for every contestant that is down. Runs after rooms clear. */
export function updateDowned(ctx, contestants, dt) {
  const { rooms, combat } = ctx;
  const standing = contestants.find(({ body }) => body.alive);
  if (!standing) return;
  const fighting = rooms.rooms.some(({ state }) => state === 'live');
  for (const contestant of contestants) {
    const { body } = contestant;
    if (body.alive || fighting) {
      contestant.downTime = 0;
      continue;
    }
    contestant.downTime += dt;
    if (contestant.downTime < UP_AFTER) continue;
    contestant.downTime = 0;
    // Not in a room that would go live round it: beside whoever stands.
    const room = rooms.dungeon ? rooms.byId(roomAtWorld(rooms.dungeon, body.x, body.z)?.id) : null;
    if (room && !['safe', 'cleared'].includes(room.state)) body.setPosition(standing.body.x, standing.body.z);
    combat.revive(body, UP_SHARE);
  }
}
