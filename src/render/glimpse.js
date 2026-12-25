// The one exception to the rule that nothing is drawn of a room nobody has opened: glass.
// Whoever stands in a hall near a pane of a room sees into it, from then on. It is a matter
// of drawing alone. The rules, the map and the objective go by `seen` as ever, so what has
// been glimpsed is still not known.

import { tileKey } from '../world/dungeon.js';

/** How near a pane one has to be, in metres: about as far as the screen shows. */
export const GLIMPSE_RANGE = 9;

export class Glimpses {
  constructor(dungeon) {
    this.dungeon = dungeon;
    this.panes = dungeon?.panes ?? [];
    this.rooms = new Set(); // the rooms that have been glimpsed on this floor
  }

  /** Look round from where a body stands. Returns whether there was anything new to see. */
  look({ x, z }) {
    if (this.panes.length === 0 || this.dungeon.floorMap.get(tileKey(Math.floor(x), Math.floor(z)))?.type !== 'corridor') return false;
    const before = this.rooms.size;
    for (const pane of this.panes) {
      if (Math.hypot(pane.x - x, pane.z - z) <= GLIMPSE_RANGE) for (const id of pane.rooms) this.rooms.add(id);
    }
    return this.rooms.size > before;
  }

  has(roomId) {
    return this.rooms.has(roomId);
  }
}
