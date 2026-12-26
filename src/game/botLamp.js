// When the bot lights a lamp: growth.js. In a fight it is for what it does to plants: one that would dazzle some of them,
// as they stand, is lit if it is near, and the bot never crosses a room for one. A room with none but robots in it has
// no use for a lamp. By the beds of the last room it lights whatever it is near.

import { LIVE_MONSTERS } from './content/live/monsters.js';
import { lampsOf } from './growth.js';

/** How far the bot goes out of its way to a lamp, in metres. */
const NEAR = 6;
/** How much nearer than the reach of a lamp a plant has to be: it may walk while the bot gets there. */
const SURELY = 0.5;
/** How much Health there has to be left to fight, in monsters as big as these are: to go there costs a few blows. */
const WORTH_IT = 0.9;

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nearest = (point, things) => things.reduce((best, thing) => (best && gapBetween(best, point) <= gapBetween(thing, point) ? best : thing), null);

/**
 * The lamp that it is worth going to now, or null. `way` is how the bot plays it: 'use' as above, or for a measure
 * 'never'. `kinds` are those that are plants, or null for those that say so themselves.
 */
export function lampWorth(growth, roomId, body, monsters, way = 'use', kinds = null) {
  if (way === 'never' || monsters.length === 0 || !growth?.rooms.some(({ id, crept }) => id === roomId && crept !== null)) return null;
  const size = monsters.reduce((sum, { maxHp }) => sum + maxHp, 0) / monsters.length;
  if (monsters.reduce((sum, { hp }) => sum + hp, 0) < size * WORTH_IT && !monsters.some(({ boss }) => boss)) return null;
  const lamps = lampsOf(growth, roomId).filter((lamp) => !lamp.lit && gapBetween(lamp, body) <= NEAR);
  const bed = nearest(body, lamps.filter((lamp) => lamp.bed !== null));
  if (bed) return bed;
  const isPlant = ({ kind }) => (kinds ? kinds.includes(kind) : Boolean(LIVE_MONSTERS[kind]?.plant));
  const plants = monsters.filter((monster) => !monster.boss && isPlant(monster) && !(growth.dazed[monster.id] > 0));
  const dazzles = lamps.map((lamp) => ({ lamp, count: plants.filter((each) => gapBetween(lamp, each) <= lamp.reach - SURELY).length }));
  const best = dazzles.reduce((most, each) => (each.count > (most?.count ?? 0) ? each : most), null);
  return best?.lamp ?? null;
}
