// Who holds what on Floor 12, who comes for it, and by what numbers. Which room is whose is the
// floor's own drawing (world/floors/holdingOver.js); the rule is game/holding.js.

import { deepFreeze } from '../../../core/freeze.js';

/**
 * STAND-INS, until the creatures of Floor 12 are here: Floor 9's kinds, and its bosses. This table is
 * the only place that names a monster of the floor. `rooms` is by a room's name, `movers` come to a
 * green that a notice names, `more` is the one more when two greens are stood on at once, and
 * `holdouts` keep one that was lost.
 */
export const HOLDING_MONSTERS = deepFreeze({
  rooms: {
    'The Lower Green': ['bailiff', 'process_server', 'removal_golem', 'bailiff'],
    'Keepside Green': ['dust_sheet', 'auction_gavel', 'dust_sheet', 'process_server'],
    'Makeshift Green': ['flat_packed', 'removal_golem', 'distressed_chair', 'flat_packed'],
    'The Turnip Barn': ['removal_golem', 'distressed_chair', 'distressed_chair', 'flat_packed'],
    'The Revolving Mill': ['auction_gavel', 'flat_packed', 'bailiff', 'dust_sheet'],
    'The Lost Flock': ['process_server', 'dust_sheet', 'dust_sheet', 'bailiff'],
    'The Lit Beans': ['bailiff', 'auction_gavel', 'process_server', 'distressed_chair'],
    'The Show Castle, Let': ['dust_sheet', 'distressed_chair', 'removal_golem', 'distressed_chair', 'dust_sheet'],
    'The Rigging Yard': ['removal_golem', 'flat_packed', 'auction_gavel', 'flat_packed'],
    'The Toll House': ['the_surveyor'],
    'The Deed Hall': ['the_undersigned'],
  },
  movers: ['removal_golem', 'bailiff', 'flat_packed', 'process_server'],
  more: 'bailiff',
  holdouts: ['bailiff', 'removal_golem', 'bailiff'],
});

/**
 * The towns that can be lost, by the id the world has them by, each with the `green` that is fought for
 * it, the `machine` that is started when it is held, and who of it remembers being helped: `person` as in
 * content/live/people, `record` what the run wrote down then.
 */
export const HELD_TOWNS = deepFreeze({
  lower_town: {
    name: 'The Lower Town', green: 'the_lower_green', machine: 'weather',
    hands: [
      { person: 'haven_ostler', record: 'f3:favour:haven_oats:done' },
      { person: 'haven_bridgewarden', record: 'f6:favour:haven_toll:done' },
    ],
  },
  keepside: {
    name: 'Keepside', green: 'keepside_green', machine: 'spot',
    hands: [
      { person: 'haven_post', record: 'f3:favour:haven_letters:done' },
      { person: 'haven_gateguard', record: 'f9:favour:haven_page:done' },
    ],
  },
  makeshift: {
    name: 'Makeshift', green: 'makeshift_green', machine: 'crane',
    hands: [
      { person: 'haven_sexton', record: 'f3:favour:haven_bell:done' },
      { person: 'haven_hedgewitch', record: 'f6:favour:haven_petition:done' },
      { person: 'haven_child', record: 'f3:favour:haven_light:done' },
    ],
  },
});

/** What each machine is called, and what it does for whoever holds it, in so many words. */
export const MACHINES = deepFreeze({
  weather: { name: 'The Weather, Second-Hand', does: 'Rest at the cot in the Lower Town and leave Refreshed.' },
  spot: { name: 'The Follow Spot', does: 'Shows who is in every place that is still to be won.' },
  crane: { name: 'The Big Crane', does: 'Sets you down at the next town that is held.' },
});

/**
 * `after` is the country rooms won that each notice comes after. One is answered within `seconds`, of
 * which none pass while anybody is in a fight. The movers come to a green once everybody has stood on one
 * for `stand` seconds, or somebody has for `wait`. Whoever backs out of that has at least `grace` seconds
 * to go back in. It takes `needed` hands to hold a green, and none has more than `most`.
 */
export const HOLDING_TUNING = deepFreeze({ after: [2, 4, 5], seconds: 75, stand: 2.5, wait: 20, grace: 20, needed: 2, most: 3 });

const work = (id, shape, effects) => ({
  id, name: MACHINES[id].name, hits: 'foes', heavy: false, hitPause: 0, shake: 0, shape: { kind: 'circle', range: 0, ...shape }, effects,
});

/**
 * What the machines do. `rest` is what being Refreshed gives as the next fight begins, in seconds. In the
 * last fight one that is held `soaks` whoever is sent for, `dazzles` the boss, or sets down a line of
 * washing at each quarter of its Health. One that is lost does the `receiver`'s work: a circle on the
 * floor by a contestant, which is drawn for `delay` seconds before anything comes of it, `first` after so
 * many seconds of the fight and then `again` after so many more.
 */
export const MACHINE_TUNING = deepFreeze({
  rest: { hyped: 10, shielded: 10 },
  soaks: 9,
  dazzles: { first: 16, again: 26, seconds: 2 },
  washing: { at: [0.75, 0.5, 0.25], away: [2.2, 3, 1.6] },
  receiver: {
    weather: { first: 7, again: 17, record: work('weather', { radius: 2.3, delay: 1.5, duration: 4, tick: 1 }, [{ kind: 'status', id: 'soaked', seconds: 3 }]) },
    spot: { first: 12, again: 19, record: work('spot', { radius: 1.8, delay: 1.5 }, [{ kind: 'slow', seconds: 2 }]) },
    crane: { first: 17, again: 23, record: work('crane', { radius: 1.7, delay: 1.7 }, [{ kind: 'damage', type: 'blunt', amount: 40, flat: true }]) },
  },
});
