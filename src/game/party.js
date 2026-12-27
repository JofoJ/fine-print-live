// What changes with how many contestants there are.

import { LIVE_MONSTERS } from './content/live/monsters.js';

/** What each contestant after the first adds to a monster's Health, as a share of it, unless its kind has a `perExtra` of its own. */
export const HEALTH_PER_EXTRA = 0.6;

export function healthFactor(count, kind = null) {
  return 1 + (LIVE_MONSTERS[kind]?.perExtra ?? HEALTH_PER_EXTRA) * Math.max(0, count - 1);
}

/** One has left: what still stands was sized for them too. Health and its maximum shrink together. */
export function resizeMonsters(monsters, countBefore, countNow) {
  for (const monster of monsters) {
    if (!monster.alive) continue;
    const share = healthFactor(countNow, monster.kind) / healthFactor(countBefore, monster.kind);
    monster.maxHp = Math.max(1, Math.round(monster.maxHp * share));
    monster.hp = Math.min(monster.maxHp, Math.max(1, Math.round(monster.hp * share)));
  }
}
