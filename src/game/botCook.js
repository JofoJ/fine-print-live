// When the bot gets under something: cook.js. It fights on while her steps are heard, and leaves for the nearest
// cover just in time to be under it as the door opens. If it could not be there it stays where it is and fights, but
// once it has set out it goes through with it.

import { comingIn, coversOf } from './cook.js';

/** The metres a second it counts on, with somebody in the way of it now and then, and how much sooner it goes. */
const PACE = 3.1;
const SOONER = 1;
/** How far inside the rim of a cover it means to be. */
const INSIDE = 0.35;

/** The cover to be under now, or null. `way` is how the bot plays it: 'hide' as above, or for a measure 'never'. `isOff` is whether it has set out for one. */
export function coverWorth(cook, roomId, body, { way = 'hide', isOff = false } = {}) {
  const left = way === 'never' ? null : comingIn(cook, roomId);
  if (left === null) return null;
  const secondsTo = (cover) => Math.max(0, Math.hypot(cover.x - body.x, cover.z - body.z) - cover.radius + INSIDE) / PACE;
  const cover = coversOf(cook, roomId).reduce((best, each) => (best && secondsTo(best) <= secondsTo(each) ? best : each), null);
  if (!cover) return null;
  const seconds = secondsTo(cover);
  return isOff || (seconds <= left && left <= seconds + SOONER) ? cover : null;
}
