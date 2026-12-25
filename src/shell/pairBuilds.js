// Any two classes on one contestant, for trying how they play together: at ?pair=1, by keys alone.
// It is a bench and no part of a run. Nothing here is saved.

import { isOpenTo } from '../game/careers.js';
import { CLASSES } from '../game/content/index.js';
import { fullLook } from '../game/looks.js';
import { RACE_IDS } from '../game/races.js';
import { FLOORS } from '../world/floors/index.js';
import { reelPlaces, statPoints } from './reelBuilds.js';

/** Those with a contract to give, by name. */
export const PAIR_CLASSES = Object.freeze(Object.values(CLASSES).filter(({ live }) => live)
  .sort((a, b) => (a.name < b.name ? -1 : 1)).map(({ id }) => id));

/** About where a contestant is on leaving Floor 9, on arriving at 12, and on leaving 14 and 18. */
export const PAIR_LEVELS = Object.freeze([44, 51, 61, 72]);

const LAST_FLOOR = Math.max(...Object.keys(FLOORS).map(Number));

/** Where to try them: dummies that get up again, four of Floor 9's monsters, or the last floor itself. In the practice room MP comes back by itself. */
export const PAIR_PLACES = Object.freeze([
  { id: 'dummies', kind: 'The practice room', name: 'Five dummies', practice: true, foes: [] },
  { id: 'four', kind: 'The practice room', name: 'Four monsters', practice: true, foes: ['bailiff', 'flat_packed', 'distressed_chair', 'process_server'] },
  ...reelPlaces().filter(({ floor }) => floor === LAST_FLOOR).map(({ floor, startAt, name }) => (
    { id: startAt, kind: `Floor ${floor}`, name, floor, startAt })),
]);

/** What goes with a class in the way of stats: its best one twice over, and Health. */
function statsFor(cls) {
  const { stats } = CLASSES[cls];
  const [best] = Object.keys(stats).sort((a, b) => stats[b] - stats[a]);
  return [best, best, 'grit'];
}

/** A pair as `createSim` takes a contestant, of a race that may sign for both if there is one. */
export function pairContestant({ cls, second, level }) {
  const race = RACE_IDS.find((id) => isOpenTo(id, cls) && isOpenTo(id, second)) ?? RACE_IDS.find((id) => isOpenTo(id, cls));
  return {
    name: 'Contestant', race, look: fullLook({ body: 1, color: 2 }), cls, second, level, gear: [],
    sheet: {
      points: statPoints(level, statsFor(cls)), trained: 5,
      items: { healing_potion: 3 }, belt: { restorative: 'healing_potion', gadget: null },
    },
  };
}

/** What the page starts with for a pair and one of `PAIR_PLACES`. */
export function pairStart(pair, { practice = false, foes = [], floor, startAt }) {
  const contestant = pairContestant(pair);
  return practice ? { seed: null, contestant, practice, foes } : { seed: null, contestant, start: { floor, startAt } };
}
