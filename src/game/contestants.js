import { createIntent } from '../core/intent.js';

/**
 * One entry of `game.contestants`: who it is, what it wants, where it stands
 * and what it can do. `stats` is the body's own object; the level is on the body.
 */
export function createContestant({ id, body }) {
  return {
    id,
    intent: createIntent(),
    body,
    stats: body.stats,
    known: ['pointy-end', 'walk-it-off'],
    loadout: ['pointy-end', 'walk-it-off', null, null],
    cooldowns: {},
    cast: null,
  };
}
