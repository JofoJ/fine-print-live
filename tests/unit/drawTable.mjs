// What the seeds of 200 runs draw on Floors 1 to 6. `draws/floors1to6.json` is what this gave at
// d881bfe, when there were six floors, and is never written again: worlds saved then are still played.
// `node tests/unit/drawTable.mjs` prints it.

import { RNG } from '../../src/core/rng.js';
import { armsOf } from '../../src/game/arms.js';
import { CLASSES } from '../../src/game/content/index.js';
import { SEGMENT_IDS } from '../../src/game/content/live/segments.js';
import { firstBuildPiece, piecesOf } from '../../src/game/gearFit.js';
import { PARCEL_TIERS, rollParcel } from '../../src/game/parcels.js';
import { ridersOf } from '../../src/game/riders.js';
import { segmentsOf } from '../../src/game/segments.js';
import { newSheet } from '../../src/game/sheet.js';
import { shopStock } from '../../src/game/shop.js';
import { withOffers } from '../../src/game/sponsors.js';
import { fnv1a } from '../../src/game/stateHash.js';
import { buildGatedCommunity } from '../../src/world/floors/gatedCommunity.js';
import { FLOORS } from '../../src/world/floors/index.js';

export const SEEDS = Object.freeze(Array.from({ length: 200 }, (_, i) => `run-${i}`));
export const DRAWN = Object.freeze([1, 2, 3, 4, 5, 6]);

/** The segments of a run as text: for each floor which it is and after which room. */
export const segmentText = (drawn) => DRAWN.map((floor) => `${SEGMENT_IDS.indexOf(drawn[floor]?.id)}${drawn[floor]?.after ?? '-'}`).join(' ');

/** Floor 6 has another map since, where the same riders are drawn for other rooms. What it draws from is held to the map of then. */
const MAPS_THEN = Object.freeze({ 6: buildGatedCommunity });

/** By name, the hash of everything that is drawn on a floor from a list that grows with the show. */
export function drawsOn(floor) {
  const { rooms } = (MAPS_THEN[floor] ?? FLOORS[floor].build)({ seed: 'draws' });
  const classes = [null, ...Object.values(CLASSES).filter(({ live }) => live).map(({ id }) => id).sort()];
  const each = (draw) => fnv1a(JSON.stringify(SEEDS.map((seed, i) => draw(seed, classes[i % classes.length], i))));
  const sheetOf = (cls) => ({ ...newSheet('human'), cls });
  return {
    arms: each((seed) => armsOf(seed, floor) ?? null),
    riders: each((seed) => [...ridersOf(seed, floor, rooms)]),
    pieces: fnv1a(JSON.stringify(['uncommon', 'rare', 'epic'].map((rarity) => piecesOf(floor, rarity)))),
    builds: each((seed, cls) => (cls ? firstBuildPiece(new RNG(seed), sheetOf(cls), floor) : null)),
    parcels: each((seed, cls, i) => rollParcel({ id: i, tier: PARCEL_TIERS[i % PARCEL_TIERS.length], from: null }, { runSeed: seed, contestantId: 'c1', floor, cls })),
    shop: each((seed, cls) => shopStock(floor, { runSeed: seed, contestant: { id: 'c1', sheet: sheetOf(cls) } })),
    sponsors: each((seed) => {
      const { talksOn: _, second, ...sheet } = withOffers({ ...newSheet('human'), subscribers: 1e4 }, { runSeed: seed, contestantId: 'c1' });
      if (second !== null) throw new Error('Somebody new has a second class');
      return sheet; // As sheets were: they did not say on which floor the talks were, and had no second class.
    }),
  };
}

if (process.argv[1] === import.meta.filename) {
  const segments = Object.fromEntries(SEEDS.map((seed) => [seed, segmentText(segmentsOf(seed))]));
  console.log(JSON.stringify({ ids: SEGMENT_IDS, segments, draws: Object.fromEntries(DRAWN.map((floor) => [floor, drawsOn(floor)])) }, null, 1));
}
