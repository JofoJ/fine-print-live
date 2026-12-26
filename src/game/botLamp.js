// When the bot lights a lamp: growth.js. It goes by where the fight is. If nothing lit reaches there it lights the
// lamp nearest to it, and it never crosses a room for one. By the beds of the last room it lights whatever it is near.

import { lampsOf } from './growth.js';

/** How far the bot goes out of its way to a lamp, in metres. */
const NEAR = 6;
/** How far beyond the reach of a lit lamp the fight may be, and that lamp still do. */
const STILL_THERE = 2;
/** How much Health there has to be left to fight, in monsters as big as these are: to go there costs a few blows. */
const WORTH_IT = 0.9;

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nearest = (point, things) => things.reduce((best, thing) => (best && gapBetween(best, point) <= gapBetween(thing, point) ? best : thing), null);

/** The lamp that it is worth going to now, or null. `way` is how the bot plays it: 'use' as above, or for a measure 'never'. */
export function lampWorth(growth, roomId, body, monsters, way = 'use') {
  if (way === 'never' || monsters.length === 0 || !growth?.rooms.some(({ id, crept }) => id === roomId && crept !== null)) return null;
  const size = monsters.reduce((sum, { maxHp }) => sum + maxHp, 0) / monsters.length;
  if (monsters.reduce((sum, { hp }) => sum + hp, 0) < size * WORTH_IT && !monsters.some(({ boss }) => boss)) return null;
  const lamps = lampsOf(growth, roomId);
  const isNear = (lamp) => !lamp.lit && gapBetween(lamp, body) <= NEAR;
  const bed = nearest(body, lamps.filter((lamp) => lamp.bed !== null && isNear(lamp)));
  if (bed) return bed;
  const fight = nearest(body, monsters);
  if (lamps.some((lamp) => lamp.lit && gapBetween(lamp, fight) <= lamp.reach + STILL_THERE)) return null;
  // Of those that are near, the one that is to light the fight. If none would, it is not worth the walk.
  const lamp = nearest(fight, lamps.filter((each) => each.bed === null && isNear(each)));
  return lamp && gapBetween(lamp, fight) <= lamp.reach + STILL_THERE ? lamp : null;
}
