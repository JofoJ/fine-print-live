// Which place the bot goes to next on the floor that two shows have booked: billing.js. It has no other way of doing it
// than a person has: the map shows where their van waits and what is theirs already.

import { isBillFull } from './billing.js';

/**
 * The room id of the place to go to, or null once enough of them are won. `way` is how the bot plays it: 'race' goes where the
 * van waits, 'away' to the nearest open place that it does not, as long as there is one, and 'near', as most would, to
 * the nearest there is to win, whoever has it. Whoever has none left to go to by its way takes the nearest. It does not turn
 * back from one it is `bound` for because another is nearer by now.
 */
export function placeToPlay(billing, { rooms }, { x, z }, { way = 'near', bound = null } = {}) {
  if (!billing || isBillFull(billing)) return null;
  const { places, van } = billing;
  const wanted = places.filter(({ roomId, by }) => ({
    race: roomId === van.to, away: by === 'open' && roomId !== van.to, near: by !== 'ours',
  })[way]);
  const others = places.filter(({ roomId, by }) => by !== 'ours' && (way !== 'away' || roomId !== van.to));
  const pool = [wanted, others, places.filter(({ by }) => by !== 'ours')].find((some) => some.length > 0);
  if (pool.some(({ roomId }) => roomId === bound)) return bound;
  const gap = ({ roomId }) => Math.hypot(rooms[roomId].cx - x, rooms[roomId].cz - z);
  return pool.reduce((best, place) => (gap(best) <= gap(place) ? best : place)).roomId;
}
