// What the Prop Master has out for a run: he keeps one of everything that was ever used on the
// contestants, and fights with what they have met. The bosses that a run has beaten are in its
// record, as `f3:beat:ringmaster`; each has one move here, in PROPS, by the boss it is from.
//
// The kit is a list of those bosses' kinds. It follows from the record and the run's seed, so
// it is the same after a save and is never in one.

import { RNG, deriveSeed } from '../core/rng.js';

/** Every boss there is a prop of, and the move of the Prop Master's that it is. */
export const PROPS = Object.freeze({
  performance_review: 'prop_red_pen',
  regional_manager: 'prop_golf_cart',
  mall_cop: 'prop_whistle',
  combo_meal: 'prop_conga_line',
  ride_operator: 'prop_fair_carts',
  ringmaster: 'prop_follow_light',
  the_index: 'prop_drawers',
  head_librarian: 'prop_bookcase',
  customs_officer: 'prop_gloves',
  autopilot: 'prop_gravity',
  toll_troll: 'prop_lamp_post',
  chairdragon: 'prop_dragon',
  factory_reset: 'prop_spare_arms',
  out_of_order: 'prop_claw',
  headliner: 'prop_same_song',
  kingpin: 'prop_searchlights',
});

/** What he makes do with against somebody who has beaten nobody, or next to nobody. */
export const STOCK = Object.freeze(['ringmaster', 'regional_manager', 'chairdragon']);
export const MOST = 5;

const BEATEN = /^f(\d+):beat:([a-z0-9_-]+)$/;

/** The bosses he has a prop of, that this record says were beaten, as [floor, kind]. */
function beatenIn(record) {
  return record.map((entry) => BEATEN.exec(entry)).filter((found) => found && Object.hasOwn(PROPS, found[2]))
    .map(([, floor, kind]) => [Number(floor), kind]);
}

/** The kinds of boss whose props he has out: at most one of a floor and MOST in all, and never fewer than STOCK has. */
export function kitFrom(record, seed) {
  const rng = new RNG(deriveSeed(seed, 'props'));
  const kit = [];
  const floors = new Set();
  for (const [floor, kind] of rng.shuffle(beatenIn([...record].sort()))) {
    if (floors.has(floor) || kit.length >= MOST) continue;
    floors.add(floor);
    kit.push(kind);
  }
  for (const kind of STOCK) if (kit.length < STOCK.length && !kit.includes(kind)) kit.push(kind);
  return kit;
}

/** Whether a move is one that this monster may make: any, but a prop that is not out. It settles what is out the first time it is asked. */
export function hasOut(game, enemy, { prop }) {
  if (!prop) return true;
  enemy.kit ??= kitFrom(game.record ?? [], game.runSeed);
  return enemy.kit.includes(prop);
}
