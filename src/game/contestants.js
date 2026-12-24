import { createIntent } from '../core/intent.js';
import { SKILLS } from './skills.js';

const SLOTS = 4;

/**
 * What a new contestant knows and has in its four slots: the skills of level 1,
 * then each skill `stats` are high enough for, while there is a slot left.
 */
export function startingSkills(stats = {}) {
  const records = Object.values(SKILLS);
  const first = records.filter(({ learnAt }) => learnAt === 1);
  const earned = records.filter(({ learnStat }) => learnStat && stats[learnStat.stat] >= learnStat.at);
  const known = [...first, ...earned].map(({ id }) => id);
  return { known, loadout: Array.from({ length: SLOTS }, (_, slot) => known[slot] ?? null) };
}

/** The entry of `game.contestants` whose body this is, or undefined: a monster, or a dummy. */
export function contestantOf(game, body) {
  return game?.contestants.find((entry) => entry.body === body);
}

/**
 * One entry of `game.contestants`: who it is, what it wants, where it stands
 * and what it can do. `stats` is the body's own object; the level is on the body.
 * `name`, `race` and `look` are who was picked, each null if no one was.
 * `cooldowns` holds the seconds left by skill id. `cast` is null, or { skillId, slot,
 * phase, time, facing, aim, resolved, castId }, where `time` is the seconds into the phase.
 * A cast that dashes also has `dash`: { dirX, dirZ, left, castId } while it moves.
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
  };
}
