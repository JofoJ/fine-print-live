// When the bot clears up after Second Helping: helpings.js. It goes for whatever piece is near it, and while her steps
// are heard for one a little further off, as those that lie there when she looks in go back. Once it is beaten there is
// nothing else to do, and it clears what it can.

import { comingIn } from './cook.js';

/** How far it goes for a piece, in metres: in a fight, with the Cook on her way, and with the pie down. */
const NEAR = Object.freeze({ usual: 3, steps: 6, down: 9 });
/** How near it goes to one before it swings. */
export const PIECE_STOP = 1.1;

/** The piece to clear now, { id, x, z }, or null. `way` is how the bot plays it: 'clear' as above, or for a measure 'never'. */
export function pieceWorth(cook, roomId, body, monsters, way = 'clear') {
  if (way === 'never') return null;
  const pie = monsters.find(({ alive, cloth, roomId: room }) => alive && cloth?.length > 0 && (room ?? null) === roomId);
  if (!pie) return null;
  const reach = pie.ebbed ? NEAR.down : comingIn(cook, roomId) !== null ? NEAR.steps : NEAR.usual;
  const gapTo = ({ x, z }) => Math.hypot(x - body.x, z - body.z);
  const best = pie.cloth.reduce((nearest, piece) => (nearest && gapTo(nearest) <= gapTo(piece) ? nearest : piece), null);
  return gapTo(best) <= reach ? { id: `${pie.id}:${best.id}`, x: best.x, z: best.z } : null;
}
