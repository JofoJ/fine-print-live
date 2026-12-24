// The color a class fights in. It is the one in its record, kept clear of the red of a
// warning, and for those that would then look like another class, one of their own.

import { CLASSES } from '../game/content/index.js';
import { ours } from './sides.js';

const OWN = Object.freeze({
  notary: '#e06ad6', // sealing wax, on the far side of pink
  auctioneer: '#e9b06b', // the wood of a gavel
  pyrotechnician: '#ffa11f',
  stunt_double: '#fff27a', // the white of a spark
});

const known = new Map();
/** As '#rrggbb', or null for no class, or for one with no color. */
export function classColor(cls) {
  if (!known.has(cls)) {
    const color = OWN[cls] ?? CLASSES[cls]?.color ?? null;
    known.set(cls, color && ours(color));
  }
  return known.get(cls);
}
