// The map of a floor: the rooms that have been seen, how each stands, the corridors they
// open on and the doors that are shut. Laid out as the camera sees it, from the same corner
// and as steeply, so up on the map is up on the screen.

import { ISO_DIRECTION } from '../camera.js';

const DIAGONAL = Math.SQRT1_2;
const STEEP = ISO_DIRECTION.y / Math.hypot(ISO_DIRECTION.x, ISO_DIRECTION.y, ISO_DIRECTION.z);
const MARGIN = 2.5; // metres round what is shown
const COLORS = Object.freeze({ line: '#0c0b11', shut: '#ffe0a8', locked: '#d48cff', ink: '#fff6df', badge: '#14121a' });
/** The ground of each kind of place and the light line round it. The legend's swatches, in guide.css, are the lines. */
const LANDS = Object.freeze({
  corridor: Object.freeze({ ground: '#2c2933', edge: '#98907f' }),
  unfought: Object.freeze({ ground: '#46351d', edge: '#e6ac52' }),
  live: Object.freeze({ ground: '#64221c', edge: '#ff6a52' }),
  cleared: Object.freeze({ ground: '#31363e', edge: '#a9b6c4' }),
  safe: Object.freeze({ ground: '#19433e', edge: '#5cc9b7' }),
});

/** Where a point of the floor is on the map, in metres across and down. */
export const toMap = ({ x, z }) => ({ x: (x - z) * DIAGONAL, y: (x + z) * DIAGONAL * STEEP });

/** Which way a body faces on the map, as an angle clockwise from up. */
export function headingOnMap(facing) {
  const { x, y } = toMap({ x: Math.sin(facing), z: Math.cos(facing) });
  return Math.atan2(x, -y);
}

/** What a room is drawn as. Every room that has been seen is one of these. */
const lookOf = ({ state }) => ({ safe: 'safe', cleared: 'cleared', live: 'live' })[state] ?? 'unfought';

/**
 * What the map shows now, as plain data; it is worth drawing again when this changes.
 * `rooms` are the RoomSystem's, `doors` and `stairs` the interactables'.
 */
export function mapOf({ dungeon, rooms, doors, stairs, hasKey }) {
  const seen = new Map(rooms.filter((room) => room.seen).map((room) => [room.id, room]));
  const corridors = dungeon.corridors.filter((corridor) => corridorRooms(corridor, dungeon).some((id) => seen.has(id))).map(({ id }) => id);
  return {
    rooms: [...seen.values()].map((room) => {
      const { name = null, role = null, cx, cz } = dungeon.rooms[room.id];
      const look = lookOf(room);
      const mark = role === 'exit' && stairs ? 'stairs' : role === 'key' && look !== 'cleared' && !hasKey ? 'key' : look === 'safe' ? 'safe' : look === 'cleared' ? 'tick' : null;
      return { id: room.id, look, mark, name, x: cx, z: cz };
    }),
    corridors,
    doors: doors.filter(({ roomId, corridorId, collider }) => collider && (seen.has(roomId) || corridors.includes(corridorId)))
      .map(({ x, z, orientation, width, locked }) => ({ x, z, vertical: orientation === 'vertical', width, locked })),
  };
}

/** Every room a corridor leads to. A made floor's corridor joins just the two. */
function corridorRooms({ id, rooms }, dungeon) {
  if (rooms?.length > 0) return rooms;
  return dungeon.doors.filter(({ corridorId }) => corridorId === id).map(({ roomId }) => roomId);
}

/** The tiles of a dungeon by room and by corridor, once for a floor. */
export function tilesOf(dungeon) {
  const tiles = { room: new Map(), corridor: new Map() };
  for (const [key, { type, id }] of dungeon.floorMap) {
    const [x, z] = key.split(',').map(Number);
    if (!tiles[type].has(id)) tiles[type].set(id, []);
    tiles[type].get(id).push({ x, z });
  }
  return tiles;
}

/** How to fit what is shown into a box: { scale, x, y }, where a point is at `toMap(point) * scale + { x, y }`. */
export function fitMap(map, tiles, { width, height, most }) {
  const shown = [...map.rooms.flatMap(({ id }) => tiles.room.get(id) ?? []), ...map.corridors.flatMap((id) => tiles.corridor.get(id) ?? [])];
  const at = shown.map(({ x, z }) => toMap({ x: x + 0.5, z: z + 0.5 }));
  const xs = at.map(({ x }) => x);
  const ys = at.map(({ y }) => y);
  const [left, right, top, bottom] = [Math.min(...xs) - MARGIN, Math.max(...xs) + MARGIN, Math.min(...ys) - MARGIN, Math.max(...ys) + MARGIN];
  const scale = Math.min(most, width / (right - left), height / (bottom - top));
  return { scale, x: width / 2 - ((left + right) / 2) * scale, y: height / 2 - ((top + bottom) / 2) * scale };
}

function pathOf(tiles) {
  const path = new Path2D();
  for (const { x, z } of tiles) {
    const corners = [[x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1]].map(([cx, cz]) => toMap({ x: cx, z: cz }));
    corners.forEach((corner, i) => path[i ? 'lineTo' : 'moveTo'](corner.x, corner.y));
    path.closePath();
  }
  return path;
}

/** The marks on rooms, each about one unit across its middle. */
const MARKS = {
  tick(ctx) {
    ctx.strokeStyle = '#d5dee8';
    ctx.lineWidth = 0.22;
    ctx.beginPath();
    ctx.moveTo(-0.42, 0.02);
    ctx.lineTo(-0.1, 0.34);
    ctx.lineTo(0.46, -0.36);
    ctx.stroke();
  },
  safe(ctx) {
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(-0.14, -0.45, 0.28, 0.9);
    ctx.fillRect(-0.45, -0.14, 0.9, 0.28);
  },
  key(ctx) {
    ctx.strokeStyle = '#ffd24a';
    ctx.lineWidth = 0.2;
    ctx.beginPath();
    ctx.arc(-0.32, 0, 0.24, 0, Math.PI * 2);
    ctx.moveTo(-0.08, 0);
    ctx.lineTo(0.62, 0);
    ctx.moveTo(0.34, 0);
    ctx.lineTo(0.34, 0.28);
    ctx.moveTo(0.58, 0);
    ctx.lineTo(0.58, 0.28);
    ctx.stroke();
  },
  stairs(ctx) {
    ctx.fillStyle = COLORS.ink;
    for (let i = 0; i < 4; i += 1) ctx.fillRect(-0.56 + i * 0.28, -0.42 + i * 0.22, 0.28, 0.84 - i * 0.22);
  },
};

/** A mark on a round badge, so that it reads on any ground. */
function drawMark(ctx, mark, { x, y }, size, edge) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.arc(0, 0, 0.95, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.badge;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 0.14;
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  MARKS[mark](ctx);
  ctx.restore();
}

/** Draw a map. `fit` is from `fitMap`; `text` is the size to write the rooms' names at, or 0 for none. */
export function drawMap(ctx, map, tiles, fit, { width, height, text = 0 }) {
  ctx.clearRect(0, 0, width, height);
  const place = (point) => {
    const at = toMap(point);
    return { x: at.x * fit.scale + fit.x, y: at.y * fit.scale + fit.y };
  };
  const shapes = [
    ...map.corridors.map((id) => ({ path: pathOf(tiles.corridor.get(id) ?? []), ...LANDS.corridor })),
    ...map.rooms.map(({ id, look }) => ({ path: pathOf(tiles.room.get(id) ?? []), ...LANDS[look] })),
  ];
  ctx.save();
  ctx.translate(fit.x, fit.y);
  ctx.scale(fit.scale, fit.scale);
  ctx.lineJoin = 'round';
  // The lines go down before any ground does, so where two places meet there is none.
  for (const wide of [7.5, 4]) {
    ctx.lineWidth = wide / fit.scale;
    for (const { path, edge } of shapes) {
      ctx.strokeStyle = wide === 4 ? edge : COLORS.line;
      ctx.stroke(path);
    }
  }
  for (const { path, ground } of shapes) {
    ctx.fillStyle = ground;
    ctx.strokeStyle = ground; // closes the hair lines between tiles
    ctx.lineWidth = 0.6 / fit.scale;
    ctx.fill(path);
    ctx.stroke(path);
  }
  ctx.restore();

  for (const { x, z, vertical, width: wide, locked } of map.doors) {
    const reach = wide / 2 + 0.6;
    const [a, b] = [-reach, reach].map((d) => place(vertical ? { x, z: z + d } : { x: x + d, z }));
    for (const [color, thick] of [[COLORS.line, locked ? 9 : 7], [locked ? COLORS.locked : COLORS.shut, locked ? 5.5 : 3.5]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = thick;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  const size = Math.max(9, Math.min(20, fit.scale * 3));
  for (const { mark, name, look, x, z } of map.rooms) {
    const at = place({ x, z });
    if (mark) drawMark(ctx, mark, { x: at.x, y: at.y - (text ? text * 0.9 : 0) }, size, LANDS[look].edge);
    if (!text || !name) continue;
    ctx.font = `700 ${text}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = COLORS.line;
    ctx.fillStyle = COLORS.ink;
    ctx.strokeText(name, at.x, at.y + text * 1.1);
    ctx.fillText(name, at.x, at.y + text * 1.1);
  }
}
