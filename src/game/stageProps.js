// What stands, lies or flies about on Floor 15 that a blow of a contestant's can reach and that is nobody: a parcel that can
// be sent back (noStrings.js), a microphone in the air (doubleAct.js) and the Wheel as it slows (otherHost.js). They are
// reached as the pieces of a pie are, by helpings.js: nobody aims at one, it stops nothing, and nothing is earned by it.

import { MIC_RADIUS, isLoose, knockDown } from './doubleAct.js';
import { PARCEL_RADIUS, sendBack } from './noStrings.js';
import { WHEEL_RADIUS, canKnock, knockOn } from './otherHost.js';

/** What of one monster's there is to hit now, each { x, z, radius, side, piece, prop, of }. */
export function propsNear(enemy) {
  const { id: of, parcels, mic, show } = enemy;
  if (!parcels && !mic && !show) return [];
  const found = (parcels ?? []).map(({ id, x, z }) => ({ x, z, radius: PARCEL_RADIUS, side: 'monster', piece: id, prop: 'parcel', of }));
  if (isLoose(enemy)) found.push({ x: mic.x, z: mic.z, radius: MIC_RADIUS, side: 'monster', piece: 'mic', prop: 'mic', of });
  if (show && canKnock(show)) found.push({ x: show.wheel.x, z: show.wheel.z, radius: WHEEL_RADIUS, side: 'monster', piece: 'wheel', prop: 'wheel', of });
  return found;
}

/** A blow that would have hurt somebody has reached one. */
export function strikeProp(ctx, enemy, { prop, piece }, by) {
  if (!enemy?.alive || !by) return;
  if (prop === 'parcel') sendBack(ctx, enemy, piece, by);
  else if (prop === 'mic') knockDown(ctx, enemy, by);
  else knockOn(ctx, enemy, by);
}
