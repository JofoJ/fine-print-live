// What changes with how many contestants there are.

/** What each contestant after the first adds to every monster's Health, as a share of it. */
export const HEALTH_PER_EXTRA = 0.6;

export function healthFactor(count) {
  return 1 + HEALTH_PER_EXTRA * Math.max(0, count - 1);
}

/** One has left: what still stands was sized for them too. Health and its maximum shrink together. */
export function resizeMonsters(monsters, countBefore, countNow) {
  const share = healthFactor(countNow) / healthFactor(countBefore);
  for (const monster of monsters) {
    if (!monster.alive) continue;
    monster.maxHp = Math.max(1, Math.round(monster.maxHp * share));
    monster.hp = Math.min(monster.maxHp, Math.max(1, Math.round(monster.hp * share)));
  }
}
