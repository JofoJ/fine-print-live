import { createIntent } from '../core/intent.js';
import { createAudience } from './audience.js';
import { LEARNED } from './skills.js';

const STARTING_SKILLS = Object.freeze(['pointy-end', 'walk-it-off']);
const SLOTS = 4;

/**
 * What a new contestant knows and has in its four slots: the two starting skills,
 * then each skill `stats` are high enough for, while there is a slot left.
 */
export function startingSkills(stats = {}) {
  const earned = Object.entries(LEARNED)
    .filter(([, { stat, at }]) => stat && stats[stat] >= at)
    .map(([id]) => id);
  const known = [...STARTING_SKILLS, ...earned];
  return { known, loadout: Array.from({ length: SLOTS }, (_, slot) => known[slot] ?? null) };
}

/**
 * One entry of `game.contestants`: who it is, what it wants, where it stands
 * and what it can do. `stats` is the body's own object; the level is on the body.
 * `name`, `race` and `look` are who was picked, each null if no one was.
 * `cooldowns` holds the seconds left by skill id. `cast` is null, or { skillId, slot,
 * phase, time, facing, aim, resolved }, where `time` is the seconds into the phase.
 * A cast that dashes also has `dash`: { dirX, dirZ, left } while it moves.
 * `audience` is who watches it: see `audience.js`.
 */
export function createContestant({ id, body, name = null, race = null, look = null }) {
  return {
    id,
    intent: createIntent(),
    body,
    stats: body.stats,
    name,
    race,
    look,
    ...startingSkills(body.stats),
    cooldowns: {},
    cast: null,
    audience: createAudience(),
  };
}
