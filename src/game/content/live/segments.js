// Segments: what the show puts on in a room that has just been cleared. One a floor, drawn
// by the run's seed, and none comes twice in a run until all have been on. A contestant starts one by pressing
// Interact at its sign, or walks on: nothing is owed to one that is left alone. They are the
// show's and not the floor's. The rules are in ../../segments.js.
//
// With company it takes everybody's agreement, but for one that `each` signs alone.
//
// A `deal` is signed and there is nothing to play. Floor 1 has none: it takes a floor to know
// what one is worth. `offer` and `risk` are what the card at the sign says, `goal` what the card says while it
// runs. {braces} are filled from SEGMENT_TUNING for the floor by `segmentWords`.

import { deepFreeze } from '../../../core/freeze.js';

export const SEGMENTS = deepFreeze({
  wager: {
    id: 'wager', name: 'Double or Nothing', color: '#ffc23a', crest: 'coins',
    offer: 'The audience bets you cannot beat {count} more in {seconds} seconds.',
    risk: 'Win and collect {prize} gold each. Lose and it costs you {stake} each.',
    goal: 'Beat all {count} before the clock runs out',
  },
  marks: {
    id: 'marks', name: 'Hit Your Marks', color: '#6fe3ff', crest: 'mark',
    offer: '{count} marks light up, one at a time. Stand on each before it goes dark.',
    risk: '{each} gold a mark, and a Parcel if you miss one at most. Each blows up behind you.',
    goal: 'Get to the lit mark. Then get off it',
  },
  hold: {
    id: 'hold', name: 'Hold the Shot', color: '#ff7ab8', crest: 'camera',
    offer: 'Keep somebody in the light for {need} seconds in all while more walk in.',
    risk: 'Pays a Parcel and {gold} gold each. After {seconds} seconds the show cuts away.',
    goal: 'Keep somebody in the light',
  },
  delivery: {
    id: 'delivery', name: 'Handle With Care', color: '#8ee06a', crest: 'parcel',
    offer: 'Carry {count} boxes across the room, one at a time, while more walk in.',
    risk: '{each} gold a box, and a Parcel for all {count}. A hit, a swing, a skill or a roll drops it.',
    goal: 'Walk it over. Swinging, rolling or being hit drops it',
  },
  rows: {
    id: 'rows', name: 'Clear the Set', color: '#ff6a5a', crest: 'strips',
    offer: 'Strips of the floor light up and go off, {beats} times, faster and faster.',
    risk: '{each} gold a time nobody is caught, and a Parcel if that is all but {misses}. There is nobody to hit.',
    goal: 'Stand between the strips',
  },
  runner: {
    id: 'runner', name: 'Flight Risk', color: '#ffd76a', crest: 'legs',
    offer: 'A strongbox with legs is loose in this room. Lay a hand on it {need} times.',
    risk: '{each} gold a catch, and a Parcel for the last. In {seconds} seconds it finds the way out.',
    goal: 'Run into it. It has to stop for breath',
  },
  recital: {
    id: 'recital', name: 'Read It Back', color: '#9aa8ff', crest: 'plates',
    offer: 'Four plates light up in an order. Then step on them in that order.',
    risk: '{each} gold a round, and a Parcel for all {total}. A wrong plate stings, and it plays again.',
    goal: 'Watch the order. Then step on them in it',
  },
  property: {
    id: 'property', name: 'Unclaimed Property', color: '#c79bff', crest: 'crate', deal: true,
    offer: 'A rare piece of gear for each of you, now.',
    risk: 'Its owner objects: up to {riders} monsters in your next room get Riders.',
    goal: 'Riders apply in the next room',
  },
  liability: {
    id: 'liability', name: 'Mutual Liability', color: '#ff8a3c', crest: 'scales', deal: true, each: true,
    offer: 'Your hits land {percent}% harder until the stairs.',
    risk: 'So does every hit on you. Each contestant signs for themselves.',
    goal: 'Every hit lands harder, both ways',
  },
});

export const SEGMENT_IDS = Object.freeze(Object.keys(SEGMENTS));

/**
 * `{ 1: , 2: , ... }` is by floor, and `after` says which floors have one at all: a floor
 * that is not in it has none. Read the others with `byFloor`, which has an answer for any floor.
 */
export const SEGMENT_TUNING = deepFreeze({
  /** After which cleared room of a floor the sign goes up: the least and the most. */
  after: { 1: [2, 3], 2: [2, 3], 3: [2, 3], 4: [2, 3], 5: [2, 3], 6: [2, 3], 8: [2, 3], 9: [2, 3], 10: [2, 3], 11: [2, 3], 12: [2, 3], 13: [2, 3], 14: [2, 3], 15: [2, 3] },
  /** Drawn all at once, as they were when there were no more: worlds saved then are still played, so this never grows. */
  first: [1, 2, 3, 4, 5, 6],
  deals: [2, 3, 4, 5, 6], // which of those may have one that is only signed
  /** Once a run has had them all, one is put on again that was last on at least so many floors before. */
  rerun: 6,
  near: 4.5, // metres off its sign that its card is up, and that an agreement stands
  ready: 3, // seconds between the doors and the start
  notice: 1.2, // seconds that the spots where monsters walk in are lit before they do
  parcel: 'priority',
  /** Who walks in: small ones of the floor. One that is not in the game yet is left out, and a floor with none sends its own smallest. */
  cast: {
    1: ['intern', 'intern', 'icebreaker', 'reply_all'],
    2: ['sample_pusher', 'neon_sign', 'slush', 'side_order'],
    3: ['ticket_taker', 'fried_thing', 'carousel_horse', 'reflection'],
    4: ['loose_page', 'ink_blot', 'footnote', 'shusher'],
    5: ['carry_on', 'scanner_drone', 'grey_tourist', 'jet_lag'],
    6: ['lawn_gnome', 'crypt_tenant', 'hedge_knight', 'neighborhood_watch'],
    8: ['breakaway', 'breakaway', 'pantomime_half', 'stand_in'],
    9: ['distressed_chair', 'distressed_chair', 'flat_packed', 'bailiff'],
    10: ['limpet_choir', 'limpet_choir', 'damp_acolyte', 'barnacled_pew'],
    11: ['freeze_dried_dinner', 'freeze_dried_dinner', 'unoccupied_suit', 'the_vacuum'],
    12: ['distressed_chair', 'distressed_chair', 'flat_packed', 'bailiff'], // Floor 9's, until Floor 12 has its own.
    13: ['delayed_bulb', 'delayed_bulb', 'the_pruner', 'nodding_poppy'],
    14: ['delayed_bulb', 'delayed_bulb', 'the_pruner', 'nodding_poppy'], // Floor 13's, until Floor 14 has its own.
    15: ['distressed_chair', 'distressed_chair', 'flat_packed', 'bailiff'], // Floor 9's, until Floor 15 has its own.
  },
  wager: { count: { 1: 3, 2: 4, 5: 5 }, seconds: { 1: 30, 2: 35, 5: 40 }, stake: { 1: 15, 2: 40, 3: 60, 4: 80, 5: 100, 6: 120, 8: 160, 9: 180, 10: 200, 11: 220, 12: 240, 13: 260, 14: 280, 15: 300 }, back: 3 },
  marks: {
    count: 8, misses: 1, window: 2.4, radius: 0.95, apart: [3.5, 7], each: { 1: 5, 2: 9, 3: 14, 4: 18, 5: 22, 6: 26, 8: 34, 9: 38, 10: 42, 11: 46, 12: 50, 13: 54, 14: 58, 15: 62 },
    blast: { radius: 1.7, delay: 0.85, damage: { 1: 9, 2: 14, 3: 20, 4: 24, 5: 28, 6: 32, 8: 40, 9: 43, 10: 46, 11: 49, 12: 52, 13: 55, 14: 58, 15: 61 } },
  },
  hold: { need: 14, seconds: 40, radius: 2.4, gold: { 1: 20, 2: 40, 3: 60, 4: 80, 5: 100, 6: 120, 8: 160, 9: 180, 10: 200, 11: 220, 12: 240, 13: 260, 14: 280, 15: 300 }, wave: { 1: 2 }, every: 7, most: { 1: 4, 2: 6 } },
  /** `apart` is how far a box is carried, `reach` how near one takes it up, `again` the seconds before one that was dropped can be. */
  delivery: {
    count: 4, seconds: 50, radius: 1.15, apart: 9, reach: 0.75, again: 0.7,
    each: { 1: 6, 2: 11, 3: 16, 4: 22, 5: 27, 6: 32, 8: 42, 9: 47, 10: 52, 11: 57, 12: 62, 13: 67, 14: 72, 15: 77 }, wave: { 1: 1, 4: 2 }, every: 7, most: { 1: 3, 4: 4, 5: 6 },
  },
  /** `warn` is how long a strip is lit before it goes off, at first and at last. `bothFrom` is the floor two patterns come at once from. */
  rows: {
    beats: 12, misses: 4, seconds: 45, wide: 1.8, between: 2, warn: [1.6, 1.05], pause: 0.7, bothFrom: 3,
    each: { 1: 3, 2: 5, 3: 8, 4: 10, 5: 12, 6: 14, 8: 18, 9: 20, 10: 22, 11: 24, 12: 26, 13: 28, 14: 30, 15: 32 }, damage: { 1: 8, 2: 12, 3: 17, 4: 21, 5: 25, 6: 28, 8: 34, 9: 36, 10: 38, 11: 40, 12: 42, 13: 44, 14: 46, 15: 48 },
  },
  /** It runs for `run` seconds and is out of breath for `rest`; caught, it bolts and cannot be touched. `speed` is metres a second: one walks 3.8. */
  runner: {
    need: 5, seconds: 40, radius: 0.42, reach: 0.95, run: 2.4, rest: 1.6, bolt: 0.9, speed: { run: 4.4, spent: 1.3, bolt: 7 },
    each: { 1: 6, 2: 11, 3: 16, 4: 22, 5: 27, 6: 32, 8: 42, 9: 47, 10: 52, 11: 57, 12: 62, 13: 67, 14: 72, 15: 77 },
  },
  /** `rounds` is how many plates each has, `apart` how far they lie from their middle, `beat` the seconds of the showing, `stand` those on a plate that count as a step. */
  recital: {
    rounds: [3, 4, 5], seconds: 55, radius: 0.95, apart: [2.9, 2.5, 2.1], beat: { lead: 0.5, on: 0.5, off: 0.18 }, stand: 0.2,
    each: { 1: 8, 2: 14, 3: 21, 4: 28, 5: 35, 6: 42, 8: 56, 9: 62, 10: 68, 11: 74, 12: 80, 13: 86, 14: 92, 15: 98 }, damage: { 1: 6, 2: 9, 3: 13, 4: 16, 5: 19, 6: 22, 8: 28, 9: 31, 10: 34, 11: 37, 12: 40, 13: 43, 14: 46, 15: 49 },
  },
  property: { rarity: 'rare', riders: 3 },
  liability: { factor: 1.35 },
});

/** What a table says for a floor. One it leaves out is as the floor before it, or the first there is. */
export function byFloor(table, floor) {
  const floors = Object.keys(table).map(Number).sort((a, b) => a - b);
  return table[floors.findLast((each) => each <= floor) ?? floors[0]];
}

const isTable = (value) => value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).every((key) => /^\d+$/.test(key));
const at = (value, floor) => (isTable(value) ? byFloor(value, floor) : value);

/** A segment's words with the numbers of a floor in them: { name, offer, risk, goal }. */
export function segmentWords(id, floor) {
  const { name, offer, risk, goal } = SEGMENTS[id];
  const own = SEGMENT_TUNING[id];
  const numbers = {
    ...Object.fromEntries(Object.entries(own).map(([key, value]) => [key, at(value, floor)])),
    ...(id === 'wager' && { prize: byFloor(own.stake, floor) * own.back }),
    ...(id === 'recital' && { total: own.rounds.length }),
    ...(id === 'liability' && { percent: Math.round((own.factor - 1) * 100) }),
  };
  const fill = (text) => text.replace(/\{(\w+)\}/g, (_, key) => numbers[key]);
  return { name, offer: fill(offer), risk: fill(risk), goal: fill(goal) };
}
