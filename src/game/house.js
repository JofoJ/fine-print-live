// The house rules of the room being fought in: what its contract's fine print changes, as
// numbers. Nothing else asks which clause was signed for.

import { CLAUSES, PLAIN_HOUSE } from './content/live/clauses.js';

const SOAKED_SECONDS = 4;

/** The rules in force. A clause is over when its room is clear, so nothing of it is left at the doors. */
export function houseOf(game) {
  const clause = game?.season?.contract.clause;
  if (!clause || game.rooms?.[0]?.state === 'cleared') return PLAIN_HOUSE;
  return CLAUSES[clause].house;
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
