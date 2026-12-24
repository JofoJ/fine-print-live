// Segments: what the show puts on in a room that has just been cleared. One a floor, drawn
// by the run's seed and never the same twice in a run. A contestant starts one by pressing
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

/** `{ 1: , 2: , 3: }` is by floor. */
export const SEGMENT_TUNING = deepFreeze({
  /** After which cleared room of a floor the sign goes up: the least and the most. */
  after: { 1: [2, 3], 2: [2, 3], 3: [2, 3] },
  near: 4.5, // metres off its sign that its card is up, and that an agreement stands
  ready: 3, // seconds between the doors and the start
  notice: 1.2, // seconds that the spots where monsters walk in are lit before they do
  parcel: 'priority',
  /** Who walks in: small ones of the floor. */
  cast: {
    1: ['intern', 'intern', 'icebreaker', 'reply_all'],
    2: ['sample_pusher', 'neon_sign', 'slush', 'side_order'],
    3: ['ticket_taker', 'fried_thing', 'carousel_horse', 'reflection'],
  },
  wager: { count: { 1: 3, 2: 4, 3: 4 }, seconds: { 1: 30, 2: 35, 3: 35 }, stake: { 1: 15, 2: 40, 3: 60 }, back: 3 },
  marks: {
    count: 8, misses: 1, window: 2.4, radius: 0.95, apart: [3.5, 7], each: { 1: 5, 2: 9, 3: 14 },
    blast: { radius: 1.7, delay: 0.85, damage: { 1: 9, 2: 14, 3: 20 } },
  },
  hold: { need: 14, seconds: 40, radius: 2.4, gold: { 1: 20, 2: 40, 3: 60 }, wave: 2, every: 7, most: { 1: 4, 2: 6, 3: 6 } },
  property: { rarity: 'rare', riders: 3 },
  liability: { factor: 1.35 },
});

const at = (value, floor) => (value !== null && typeof value === 'object' && !Array.isArray(value) ? value[floor] : value);

/** A segment's words with the numbers of a floor in them: { name, offer, risk, goal }. */
export function segmentWords(id, floor) {
  const { name, offer, risk, goal } = SEGMENTS[id];
  const own = SEGMENT_TUNING[id];
  const numbers = {
    ...Object.fromEntries(Object.entries(own).map(([key, value]) => [key, at(value, floor)])),
    ...(id === 'wager' && { prize: own.stake[floor] * own.back }),
    ...(id === 'liability' && { percent: Math.round((own.factor - 1) * 100) }),
  };
  const fill = (text) => text.replace(/\{(\w+)\}/g, (_, key) => numbers[key]);
  return { name, offer: fill(offer), risk: fill(risk), goal: fill(goal) };
}
