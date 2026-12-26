// The colours of the turf war, in the world and on the map: a gang's own, and the contestants'.
// Red is a monster about to strike and is nobody's.

export const TURF_COLORS = Object.freeze({
  warranties: 0xff8a3a,
  change: 0xffd94a,
  choir: 0xff5ad0,
  contestants: 0x5affb4,
});

/** Whose colour a block is in now: its holder's, or by turns the raiders' while it is disputed. */
export function sideOf(turf, block, seconds) {
  if (turf.raid?.roomId === block.roomId) return Math.floor(seconds * 2.5) % 2 ? turf.raid.gang : 'contestants';
  return block.holder === 'gang' ? block.gang : 'contestants';
}
