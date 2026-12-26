// The Cook for the tests of Floor 14's monsters. With cook.js in the game she is its own; without it a stand-in tells
// what she would, `cookComes` and `cookLooks`, and does nothing to anybody.

/** Have her look into a room, or with null into the practice room, as if whoever is in `caught` had been seen. */
export const lookIn = (sim, roomId = null, caught = []) => sim.game.events.emit('cookLooks', { roomId, caught, moved: [] });

/** Give the practice room these covers, each { x, z, radius }. False if the game has no Cook. */
export function coverWith(sim, spots) {
  if (!sim.cook) return false;
  sim.cook.load({ covers: spots.map((spot, i) => ({ id: `cover-${i}`, roomId: null, radius: 1.2, ...spot })) });
  return true;
}
