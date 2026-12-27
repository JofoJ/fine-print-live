// Who holds what on Floor 12, who comes for it, and by what numbers. Which room is whose is the
// floor's own drawing (world/floors/holdingOver.js); the rule is game/holding.js.

import { deepFreeze } from '../../../core/freeze.js';
import { HOLDING_HANDS } from './people/holdingOver.js';

/**
 * Who is where: holdingMonsters.js says what each is like. `rooms` is by a room's name, `movers` come to a
 * green that a notice names, `more` is the one more when two greens are stood on at once, and `holdouts`
 * keep one that was lost.
 */
export const HOLDING_MONSTERS = deepFreeze({
  rooms: {
    'The Lower Green': ['next_in_line', 'careful_porter', 'next_in_line', 'deputized_goose'],
    'Keepside Green': ['deputized_goose', 'the_autocue', 'deputized_goose', 'loose_ribbon'],
    'Makeshift Green': ['the_autocue', 'sincere_regret', 'next_in_line', 'careful_porter'],
    'The Turnip Barn': ['careful_porter', 'misfiled_turnip', 'misfiled_turnip', 'deputized_goose'],
    'The Revolving Mill': ['the_autocue', 'next_in_line', 'next_in_line', 'loose_ribbon'],
    'The Lost Flock': ['deputized_goose', 'deputized_goose', 'loose_ribbon', 'misfiled_turnip'],
    'The Lit Beans': ['misfiled_turnip', 'the_autocue', 'next_in_line', 'sincere_regret'],
    'The Show Castle, Let': ['next_in_line', 'next_in_line', 'sincere_regret', 'next_in_line', 'loose_ribbon'],
    'The Rigging Yard': ['the_autocue', 'careful_porter', 'loose_ribbon', 'next_in_line'],
    'The Toll House': ['second_in_possession'],
    'The Deed Hall': ['the_receiver'],
  },
  movers: ['careful_porter', 'next_in_line', 'next_in_line', 'deputized_goose'],
  more: 'next_in_line',
  holdouts: ['next_in_line', 'loose_ribbon', 'careful_porter'],
});

/**
 * The towns that can be lost, by the id the world has them by, each with the `green` that is fought for
 * it, the `machine` that is started when it is held, and who of it remembers being helped: `person` as in
 * content/live/people, which has the list, and `record` what the run wrote down then.
 */
export const HELD_TOWNS = deepFreeze({
  lower_town: {
    name: 'The Lower Town', green: 'the_lower_green', machine: 'weather', hands: HOLDING_HANDS.weather,
  },
  keepside: {
    name: 'Keepside', green: 'keepside_green', machine: 'spot', hands: HOLDING_HANDS.spot,
  },
  makeshift: {
    name: 'Makeshift', green: 'makeshift_green', machine: 'crane', hands: HOLDING_HANDS.crane,
  },
});

/** What each machine is called, and what it does for whoever holds it, in so many words. */
export const MACHINES = deepFreeze({
  weather: { name: 'The Weather, Second-Hand', does: 'Rest at the cot in the Lower Town and leave Refreshed.' },
  spot: { name: 'The Follow Spot', does: 'Shows who is in every place to be won, and turns an Autocue round to read for you.' },
  crane: { name: 'The Big Crane', does: 'Sets you down at the next town that is held.' },
});

/**
 * `after` is the country rooms won that each notice comes after. One is answered within `seconds`, of
 * which none pass while anybody is in a fight. The movers come to a green once everybody has stood on one
 * for `stand` seconds, or somebody has for `wait`. Whoever backs out of that has at least `grace` seconds
 * to go back in. `needed` is how many hands hold a green by themselves, for each notice: the last asks for
 * one more than the rooms of a town give. None has more than `most`.
 */
export const HOLDING_TUNING = deepFreeze({ after: [2, 4, 5], seconds: 75, stand: 2.5, wait: 20, grace: 20, needed: [2, 2, 3], most: 3 });

const work = (id, shape, effects) => ({
  id, name: MACHINES[id].name, hits: 'foes', heavy: false, hitPause: 0, shake: 0, shape: { kind: 'circle', range: 0, ...shape }, effects,
});

/**
 * What the machines do. `rest` is what being Refreshed gives as the next fight begins, in seconds, and `turns`
 * for how many an Autocue is on the side of the contestants then, while the Follow Spot is. In the
 * last fight one that is held `soaks` whoever is sent for, `dazzles` the boss, or sets down a line of
 * washing at each quarter of its Health. One that is lost does the `receiver`'s work: a circle on the
 * floor by a contestant, which is drawn for `delay` seconds before anything comes of it, `first` after so
 * many seconds of the fight and then `again` after so many more.
 */
export const MACHINE_TUNING = deepFreeze({
  rest: { hyped: 10, shielded: 10 },
  turns: 9,
  soaks: 9,
  dazzles: { first: 16, again: 26, seconds: 2 },
  washing: { at: [0.75, 0.5, 0.25], away: [2.2, 3, 1.6] },
  receiver: {
    weather: { first: 7, again: 17, record: work('weather', { radius: 2.3, delay: 1.5, duration: 4, tick: 1 }, [{ kind: 'status', id: 'soaked', seconds: 3 }]) },
    spot: { first: 12, again: 19, record: work('spot', { radius: 1.8, delay: 1.5 }, [{ kind: 'slow', seconds: 2 }]) },
    crane: { first: 17, again: 23, record: work('crane', { radius: 1.7, delay: 1.7 }, [{ kind: 'damage', type: 'blunt', amount: 40, flat: true }]) },
  },
});
