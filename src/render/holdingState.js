// What the look of Holding Over goes by, out of `game.holding` and the land. Reads, and changes nothing.

/** How late in the day it is, from 0 to 1: a third for each green that has been won. What is lost since does not bring the afternoon back. */
export const hourOf = (holding) => {
  const greens = holding?.greens ?? [];
  return greens.length === 0 ? 0 : greens.filter(({ state }) => state !== 'new').length / greens.length;
};

/** Whether a notice that is out names a green. */
export const isNamed = (holding, roomId) => Boolean(holding?.notice?.greens.some((named) => (named?.roomId ?? named) === roomId));

const plain = (name) => String(name ?? '').toLowerCase().replace(/^the /, '').replace(/[^a-z]+/g, '_');

/** The town of the land that a green goes with, by its id or its name, or null. */
export const townOf = (world, green) => (world?.towns ?? []).find(({ id, name }) => plain(id) === plain(green.town) || plain(name) === plain(green.town)) ?? null;

/** Whether a point is in a town, or on its doorstep. */
export function isInTown({ x, z, rows }, at, by = 1) {
  return at.x >= x - by && at.z >= z - by && at.x <= x + rows[0].length + by && at.z <= z + rows.length + by;
}

/**
 * Where the lamps of a green stand and what is hung between them, going by the edges that the country comes up to:
 * `{ poles: [{ x, z, way }], spans: [[from, to]] }`, `way` being how a lamp is turned to look at the middle.
 */
export function roundOf(dungeon, roomId) {
  const room = dungeon.rooms[roomId];
  const [cx, cz] = [room.x + room.width / 2, room.z + room.depth / 2];
  let edges = dungeon.doors.filter((door) => door.edge && door.roomId === roomId);
  if (edges.length === 0) {
    edges = [
      { x: cx, z: room.z, width: room.width, orientation: 'horizontal' }, { x: cx, z: room.z + room.depth, width: room.width, orientation: 'horizontal' },
      { x: room.x, z: cz, width: room.depth, orientation: 'vertical' }, { x: room.x + room.width, z: cz, width: room.depth, orientation: 'vertical' },
    ];
  }
  const poles = [];
  const spans = [];
  /** Two edges that meet share the pole at the corner. */
  const poleAt = (x, z) => {
    const near = poles.findIndex((pole) => Math.hypot(pole.x - x, pole.z - z) < 1.7);
    if (near >= 0) return near;
    return poles.push({ x, z, way: Math.atan2(cx - x, cz - z) }) - 1;
  };
  for (const { x, z, width, orientation } of edges) {
    if (width < 2) continue;
    const vertical = orientation === 'vertical';
    const out = 0.3 * Math.sign(vertical ? x - cx : z - cz);
    const count = Math.max(1, Math.round(width / 6));
    const at = (i) => (vertical ? [x + out, z + (i / count - 0.5) * width] : [x + (i / count - 0.5) * width, z + out]);
    for (let i = 0; i < count; i += 1) {
      const [from, to] = [poleAt(...at(i)), poleAt(...at(i + 1))];
      if (from !== to) spans.push([from, to]);
    }
  }
  return { poles, spans };
}
