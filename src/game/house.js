// The house rules of the room being fought in: what its contract's fine print changes, as
// numbers, and over those what the crowd has sent in. Nothing else asks which of either it is.

import { CLAUSES, PLAIN_HOUSE } from './content/live/clauses.js';
import { CROWD_ACTS } from './content/live/crowdActs.js';

const SOAKED_SECONDS = 4;

/** The rules in force. A clause is over when its room is clear, so nothing of it is left at the doors. */
export function houseOf(game) {
  if (!game?.season || game.rooms?.[0]?.state === 'cleared') return PLAIN_HOUSE;
  const { contract: { clause }, act } = game.season;
  const house = clause ? CLAUSES[clause].house : PLAIN_HOUSE;
  return act?.left > 0 ? { ...house, ...CROWD_ACTS[act.id].house } : house;
}

/**
 * Lay the rules on everyone in the fight, once a step before anybody acts: `target.house` for
 * what is asked of a body alone, and Soaked for as long as the floor is wet.
 */
export function updateHouse({ game, combat }) {
  if (!game.season) return;
  const house = houseOf(game);
  for (const target of combat.combatants()) {
    target.house = house;
    if (house.soaked && !target.held && (target.statuses.soaked?.time ?? 0) < SOAKED_SECONDS / 2) combat.applyStatus(target, 'soaked', SOAKED_SECONDS);
  }
}
