// The map of a floor: the rooms that have been seen, how each stands, the corridors they
// open on and the doors that are shut. Laid out as the camera sees it, from the same corner
// and as steeply, so up on the map is up on the screen.

import { ISO_DIRECTION } from '../camera.js';
import { TURF_COLORS } from '../turfColors.js';

const DIAGONAL = Math.SQRT1_2;
const STEEP = ISO_DIRECTION.y / Math.hypot(ISO_DIRECTION.x, ISO_DIRECTION.y, ISO_DIRECTION.z);
const MARGIN = 2.5; // metres round what is shown
const COLORS = Object.freeze({
  line: '#0c0b11', corridor: '#5f5a66', unfought: '#d9a04a', live: '#e0503c', cleared: '#8b98a8', safe: '#3f9d8f',
  shut: '#ffe0a8', locked: '#d48cff', key: '#ffd24a', ink: '#fff6df', dark: '#17110a',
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
 * `rooms` are the RoomSystem's, `doors` and `stairs` the interactables', and `shortcuts` the ShortcutSystem's.
 * The blocks of a turf war are always on it, each in the colour of whoever holds it: the gangs put up signs.
 */
export function mapOf({ dungeon, rooms, doors, stairs, hasKey, shortcuts = [], turf = null }) {
  const sides = new Map((turf?.blocks ?? []).map(({ roomId, gang, holder }) => [roomId, holder === 'gang' ? gang : 'contestants']));
  const seen = new Map(rooms.filter((room) => room.seen || sides.has(room.id)).map((room) => [room.id, room]));
  const gates = shortcuts.filter(({ open }) => !open).flatMap(({ doors: shut }) => shut);
  const corridors = dungeon.corridors.filter((corridor) => corridorRooms(corridor, dungeon).some((id) => seen.has(id))).map(({ id }) => id);
  return {
    rooms: [...seen.values()].map((room) => {
      const { name = null, role = null, cx, cz } = dungeon.rooms[room.id];
      const look = lookOf(room);
      const mark = role === 'exit' && stairs ? 'stairs' : role === 'key' && look !== 'cleared' && !hasKey ? 'key' : look === 'safe' ? 'safe' : look === 'cleared' ? 'tick' : null;
      if (!sides.has(room.id)) return { id: room.id, look, mark, name, x: cx, z: cz };
      const isRaided = turf.raid?.roomId === room.id;
      return { id: room.id, look, mark: isRaided ? 'raid' : mark, name, x: cx, z: cz, side: isRaided ? turf.raid.gang : sides.get(room.id) };
    }),
    corridors,
    doors: [...doors.filter(({ roomId, corridorId, collider }) => collider && (seen.has(roomId) || corridors.includes(corridorId))),
      ...gates.filter(({ corridorId }) => corridors.includes(corridorId))]
      .map(({ x, z, orientation, width, locked = false }) => ({ x, z, vertical: orientation === 'vertical', width, locked })),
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
    ctx.strokeStyle = '#4b5663';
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
    ctx.strokeStyle = COLORS.dark;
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
  /** Somebody wants it back. */
  raid(ctx) {
    ctx.fillStyle = COLORS.live;
    ctx.fillRect(-0.16, -0.62, 0.32, 0.76);
    ctx.fillRect(-0.16, 0.3, 0.32, 0.32);
  },
  stairs(ctx) {
    ctx.fillStyle = COLORS.ink;
    for (let i = 0; i < 4; i += 1) ctx.fillRect(-0.56 + i * 0.28, -0.42 + i * 0.22, 0.28, 0.84 - i * 0.22);
  },
};

function drawMark(ctx, mark, { x, y }, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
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
    ...map.corridors.map((id) => ({ path: pathOf(tiles.corridor.get(id) ?? []), color: COLORS.corridor })),
    ...map.rooms.map(({ id, look, side }) => ({ path: pathOf(tiles.room.get(id) ?? []), color: side && look !== 'live' ? `#${TURF_COLORS[side].toString(16).padStart(6, '0')}` : COLORS[look] })),
  ];
  ctx.save();
  ctx.translate(fit.x, fit.y);
  ctx.scale(fit.scale, fit.scale);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 5 / fit.scale;
  for (const { path } of shapes) ctx.stroke(path);
  for (const { path, color } of shapes) {
    ctx.fillStyle = color;
    ctx.strokeStyle = color; // closes the hair lines between tiles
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
  const size = Math.max(11, Math.min(26, fit.scale * 4));
  for (const { mark, name, x, z } of map.rooms) {
    const at = place({ x, z });
    if (mark) drawMark(ctx, mark, { x: at.x, y: at.y - (text ? text * 0.7 : 0) }, size);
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
