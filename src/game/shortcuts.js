// The ways back: gates across the halls of a floor, which nobody opens. Each stands shut
// until every room it waits for has been cleared, and then stands open for good. A shut one
// is as solid as a wall, and nobody plans a way through it.
//
// A shortcut with a `roomId` is what goes round open ground that is shut until others are won,
// and `needs` is how many of those in `opensWith` it takes. It is no way back, but works the same.
// If it has `among`, { rooms, needs, one, many }, so many of them have to be from those rooms, by whatever
// one and many of them are called.
//
// Which are open follows from which rooms are cleared, so there is nothing here to save. On
// the first step of a floor those already won stand open, and nothing is said of it.

import { doorBox } from './interactables.js';

/** How long a gate takes to swing, for the drawing of it. It blocks nothing from the first moment. */
export const GATE_SECONDS = 0.8;

/**
 * How far along what a shortcut waits for is: { done, needs, short }. A cleared room that a segment is played in
 * still counts, and so does one that was lost again. `short` is how many are missing from `among`: others do not
 * count in place of them.
 */
export function leftFor({ opensWith, needs = opensWith.length, among = null }, rooms) {
  const won = rooms.filter(({ id, state, encore, clears }) => opensWith.includes(id) && (state === 'cleared' || encore || clears > 0));
  const short = among ? Math.max(0, among.needs - won.filter(({ id }) => among.rooms.includes(id)).length) : 0;
  return { done: Math.min(won.length, needs - short), needs, short };
}

/** The same in words: "1 of 2", or "3 of 5, with 1 green to come". */
export function countFor(shortcut, rooms) {
  const { done, needs, short } = leftFor(shortcut, rooms);
  const { one, many } = shortcut.among ?? {};
  return `${done} of ${needs}${short > 0 ? `, with ${short} ${short === 1 ? one : many} to come` : ''}`;
}

export class ShortcutSystem {
  constructor({ collision, events, rooms }) {
    this.collision = collision;
    this.events = events;
    this.rooms = rooms;
    this.navGrid = null;
    this.settled = false; // whether the floor has had its first step
    this.shortcuts = []; // { id, name, says, opensWith, open, swing, doors, cells }
    this.colliders = new Map(); // shortcut id -> what fills its doorways
  }

  /** Start on a floor, with its solid things in place and the grid made from them. */
  load({ dungeon, navGrid }) {
    this.navGrid = navGrid;
    this.settled = false;
    this.colliders.clear();
    this.shortcuts = (dungeon?.shortcuts ?? []).map((shortcut) => ({
      ...structuredClone(shortcut), open: false, swing: 0, cells: [],
    }));
    for (const shortcut of this.shortcuts) {
      this.colliders.set(shortcut.id, shortcut.doors.map((door) => this.collision.add({ ...doorBox(door), tag: 'gate' })));
      shortcut.cells = shortcut.doors.flatMap((door) => this.#blockCells(door));
    }
  }

  /** Block the free cells of the grid that a shut door takes up; returns them, to be freed. */
  #blockCells(door) {
    const { navGrid, collision } = this;
    const { x, z, halfX, halfZ } = doorBox(door);
    const reach = navGrid.clearance + navGrid.cellSize;
    const from = navGrid.worldToCell(x - halfX - reach, z - halfZ - reach);
    const to = navGrid.worldToCell(x + halfX + reach, z + halfZ + reach);
    const blocked = [];
    for (let iz = from.iz; iz <= to.iz; iz += 1) {
      for (let ix = from.ix; ix <= to.ix; ix += 1) {
        if (navGrid.isBlocked(ix, iz)) continue;
        const center = navGrid.cellToWorld(ix, iz);
        if (collision.isFree(center.x, center.z, navGrid.clearance, { as: 'monster' })) continue;
        navGrid.setBlocked(ix, iz, true);
        blocked.push({ ix, iz });
      }
    }
    return blocked;
  }

  /** Open each one whose rooms are all cleared. Runs right after the rooms have been. */
  update(dt = 0) {
    for (const shortcut of this.shortcuts) {
      if (shortcut.open) shortcut.swing = Math.min(1, shortcut.swing + dt / GATE_SECONDS);
      else if (this.#isDue(shortcut)) this.#open(shortcut);
    }
    this.settled = true;
  }

  /** Whether enough is cleared. What goes round a room that has been fought in, however that came about, is in nobody's way. One with walls is 'unseen' until its door is opened. */
  #isDue(shortcut) {
    const { done, needs } = leftFor(shortcut, this.rooms.rooms);
    return done >= needs || (shortcut.roomId !== undefined && !['hold', 'unseen'].includes(this.rooms.byId(shortcut.roomId).state));
  }

  /** Open what goes round a room, before the first step: a run may begin beside it. */
  openRound(roomId) {
    for (const shortcut of this.shortcuts) if (shortcut.roomId === roomId && !shortcut.open) this.#open(shortcut);
  }

  #open(shortcut) {
    shortcut.open = true;
    if (shortcut.roomId !== undefined) this.rooms.byId(shortcut.roomId).shut = false;
    for (const collider of this.colliders.get(shortcut.id)) this.collision.remove(collider);
    this.colliders.delete(shortcut.id);
    for (const { ix, iz } of shortcut.cells) this.navGrid.setBlocked(ix, iz, false);
    shortcut.cells = [];
    if (!this.settled) {
      shortcut.swing = 1;
      return;
    }
    const { id, says, doors: [{ x, z }] } = shortcut;
    this.events.emit('shortcutOpened', { shortcutId: id, says, x, z });
  }

  snapshot() {
    return structuredClone(this.shortcuts);
  }
}
