// Any two classes on one contestant, for trying how they play together: at ?pair=1, by keys alone.
// It is a bench and no part of a run. Nothing here is saved.

import { isOpenTo } from '../game/careers.js';
import { CLASSES } from '../game/content/index.js';
import { fullLook } from '../game/looks.js';
import { RACE_IDS } from '../game/races.js';
import { STAT_NAMES } from '../game/stats.js';
import { FLOORS } from '../world/floors/index.js';
import { reelPlaces, statPoints } from './reelBuilds.js';

/** Those with a contract to give, by name. */
export const PAIR_CLASSES = Object.freeze(Object.values(CLASSES).filter(({ live }) => live)
  .sort((a, b) => (a.name < b.name ? -1 : 1)).map(({ id }) => id));

/** About where a contestant is on leaving Floor 9, on arriving at 12, and on leaving 14 and 18. */
export const PAIR_LEVELS = Object.freeze([44, 51, 61, 72]);

/** The floor whose desk one signs at, for each of those levels: a second contract teaches by floor. */
const DESKS = Object.freeze({ 44: 12, 51: 12, 61: 15, 72: 18 });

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
  if (cls === null) return STAT_NAMES;
  const { stats } = CLASSES[cls];
  const [best] = Object.keys(stats).sort((a, b) => stats[b] - stats[a]);
  return [best, best, 'grit'];
}

/** A pair as `createSim` takes a contestant, of a race that may sign for both if there is one. Without a class, or with one, it has yet to sign. */
export function pairContestant({ cls, second, level }) {
  const mayBe = (id, each) => each === null || isOpenTo(id, each);
  const race = RACE_IDS.find((id) => mayBe(id, cls) && mayBe(id, second)) ?? RACE_IDS.find((id) => mayBe(id, cls));
  return {
    name: 'Contestant', race, look: fullLook({ body: 1, color: 2 }), cls, second, level, gear: [],
    sheet: {
      points: statPoints(level, statsFor(cls)), trained: 5,
      items: { healing_potion: 3 }, belt: { restorative: 'healing_potion', gadget: null },
    },
  };
}

/** What the page starts with for a pair and one of `PAIR_PLACES`. Whoever has a contract left to sign begins at the desk, as if on a later floor, and in the practice room with nobody to disturb the reading. */
export function pairStart(pair, { practice = false, foes = [], floor, startAt }) {
  const contestant = pairContestant(pair);
  const unsigned = pair.second === null;
  const signing = unsigned ? { signsAs: DESKS[pair.level] } : {};
  return practice ? { seed: null, contestant, practice, foes: unsigned ? [] : foes, ...signing } : { seed: null, contestant, start: { floor, startAt: unsigned ? 'entrance' : startAt }, ...signing };
}
