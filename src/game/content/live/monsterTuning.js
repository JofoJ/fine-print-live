// How hard the monsters are: the numbers to turn when a fight is too long, too short or too
// cruel. All are multipliers of what the content gives, and 1 leaves it as it is.
//
// FLOORS: `health` and `damage` are the ordinary monsters'; `boss` is for whatever has a
// Health bar at the top of the screen, mini-bosses among them.
// KINDS: Health alone, on top of the floor's. The main game's bosses last some twenty
// swings, which in real time is as many seconds: these make them last a minute or two.

import { deepFreeze } from '../../../core/freeze.js';

export const MONSTER_TUNING = deepFreeze({
  FLOORS: {
    1: { health: 1, damage: 1, boss: { health: 1, damage: 1 } },
    2: { health: 1.6, damage: 1, boss: { health: 1, damage: 1 } },
    3: { health: 2.2, damage: 1, boss: { health: 1, damage: 1 } },
  },
  KINDS: {
    mall_cop: 2.4,
    combo_meal: 3.5,
    ride_operator: 5.5,
    ringmaster: 5.5,
  },
});

/** The Health and damage multipliers of a kind. */
export function tuningOf(kind, floor, boss) {
  const { boss: forBoss, ...ordinary } = MONSTER_TUNING.FLOORS[floor];
  const { health, damage } = boss ? forBoss : ordinary;
  return { health: health * (MONSTER_TUNING.KINDS[kind] ?? 1), damage };
}
