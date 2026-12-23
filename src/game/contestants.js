import { createIntent } from '../core/intent.js';

/**
 * One entry of `game.contestants`: who it is, what it wants, where it stands
 * and what it can do. `stats` is the body's own object; the level is on the body.
 * `cooldowns` holds the seconds left by skill id. `cast` is null, or { skillId, slot,
 * phase, time, facing, aim, resolved }, where `time` is the seconds into the phase.
 * A cast that dashes also has `dash`: { dirX, dirZ, left } while it moves.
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
