// The map of a floor: the rooms that have been seen, how each stands, the corridors they
// open on and the doors that are shut. Laid out as the camera sees it, from the same corner
// and as steeply, so up on the map is up on the screen.

import { isKnown } from '../../game/rooms.js';
import { countFor } from '../../game/shortcuts.js';
import { ISO_DIRECTION } from '../camera.js';
import { isNamed } from '../holdingState.js';
import { TURF_COLORS } from '../turfColors.js';
import { outlineOf } from './worldMap.js';

const DIAGONAL = Math.SQRT1_2;
const STEEP = ISO_DIRECTION.y / Math.hypot(ISO_DIRECTION.x, ISO_DIRECTION.y, ISO_DIRECTION.z);
const MARGIN = 2.5; // metres round what is shown
/** Each kind of place is the light line round it, and the same colour lies dark inside. The legend's swatches, in guide.css, are these. */
const COLORS = Object.freeze({
  line: '#0c0b11', corridor: '#98907f', unfought: '#e6ac52', live: '#ff6a52', cleared: '#a9b6c4', safe: '#5cc9b7', fenced: '#7d7488',
  shut: '#ffe0a8', locked: '#d48cff', held: '#ffcf6a', lost: '#e2507e', theirs: '#ff7ac0', key: '#ffd24a', ink: '#fff6df', dark: '#17110a', badge: '#14121a',
});

/** The colour of a room: what has become of it, or whose block it is. */
const edgeOf = ({ look, side }) => (side && look !== 'live' ? `#${TURF_COLORS[side].toString(16).padStart(6, '0')}` : COLORS[look]);

/** The same colour lying dark: `share` of it over the map's own line. */
function groundOf(edge, share) {
  const parts = (color) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
  const under = parts(COLORS.line);
  return `rgb(${parts(edge).map((part, i) => Math.round(part * share + under[i] * (1 - share))).join(', ')})`;
}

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
 * A green of Holding Over says who has it and how many hands it has: `green`. A place that the Follow Spot is on says how
 * many of `monsters` are in it.
 * The places that two shows have booked are always on it: `place` says whose each is and whether it has a headliner, and
 * `van` where the other show's van has come from and where it waits.
 * The blocks of a turf war are always on it, each in the colour of whoever holds it: the gangs put up signs.
 */
export function mapOf({ dungeon, rooms, doors, stairs, hasKey, shortcuts = [], turf = null, holding = null, billing = null, monsters = [] }) {
  const greens = new Map((holding?.greens ?? []).map((green) => [green.roomId, green]));
  const sides = new Map((turf?.blocks ?? []).map(({ roomId, gang, holder }) => [roomId, holder === 'gang' ? gang : 'contestants']));
  const places = new Map((billing?.places ?? []).map((place) => [place.roomId, place]));
  const seen = new Map(rooms.filter((room) => room.seen || room.lit || sides.has(room.id) || places.has(room.id)).map((room) => [room.id, room]));
  const gates = shortcuts.filter(({ open }) => !open).flatMap(({ doors: shut }) => shut);
  const corridors = dungeon.corridors.filter((corridor) => corridorRooms(corridor, dungeon).some((id) => seen.has(id))).map(({ id }) => id);
  return {
    rooms: [...seen.values()].map((room) => {
      const { name = null, role = null, cx, cz } = dungeon.rooms[room.id];
      // Ground nobody may go on yet says how many of the others are cleared.
      const round = shortcuts.find(({ roomId, open }) => roomId === room.id && !open);
      if (round) return { id: room.id, look: 'fenced', mark: 'lock', name: `${name}, ${countFor(round, rooms)}`, x: cx, z: cz };
      const look = lookOf(room);
      const mark = role === 'exit' && stairs && isKnown(room) ? 'stairs' : role === 'key' && isKnown(room) && look !== 'cleared' && !hasKey ? 'key' : look === 'safe' ? 'safe' : look === 'cleared' ? 'tick' : null;
      const inside = room.lit ? monsters.filter(({ alive, roomId }) => alive && roomId === room.id).length : 0;
      const label = inside > 0 ? `${name}, ${inside} there` : name;
      const green = greens.get(room.id);
      if (green) {
        const { state, hands } = green;
        const named = isNamed(holding, room.id);
        return { id: room.id, look: look === 'cleared' ? state === 'held' ? 'held' : state === 'lost' ? 'lost' : look : look, mark: named ? 'notice' : { held: 'lamp', lost: 'bow' }[state] ?? mark, name: label, x: cx, z: cz, green: { state, hands, named } };
      }
      const place = places.get(room.id);
      if (place) {
        const { by, headliner } = place;
        const isNext = billing.van.to === room.id;
        return {
          id: room.id, look: by === 'theirs' && look !== 'live' ? 'theirs' : look, mark: by === 'ours' ? 'tick' : by === 'theirs' ? 'balloons' : isNext ? 'van' : null,
          name: isNext ? `${name}, next for them` : name, x: cx, z: cz, place: { by, headliner },
        };
      }
      if (!sides.has(room.id)) return { id: room.id, look, mark, name: label, x: cx, z: cz };
      const isRaided = turf.raid?.roomId === room.id;
      return { id: room.id, look, mark: isRaided ? 'raid' : mark, name, x: cx, z: cz, side: isRaided ? turf.raid.gang : sides.get(room.id) };
    }),
    corridors,
    ...(billing?.van.to != null && { van: vanOnMap(billing.van, dungeon) }),
    // The edge of open ground is no door, whatever is hung on it.
    doors: [...doors.filter(({ roomId, corridorId, collider, edge }) => collider && !edge && (seen.has(roomId) || corridors.includes(corridorId))),
      ...gates.filter(({ corridorId }) => corridors.includes(corridorId))]
      .map(({ x, z, orientation, width, locked = false }) => ({ x, z, vertical: orientation === 'vertical', width, locked })),
  };
}

/** Where the van has come from, which is their stage as long as they have no place, and where it waits. */
function vanOnMap({ at, to }, { rooms, exitRoomId }) {
  const [from, there] = [rooms[at ?? exitRoomId], rooms[to]];
  return { from: { x: from.cx, z: from.cz }, to: { x: there.cx, z: there.cz } };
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

/**
 * How to fit what is shown into a box: { scale, x, y }, where a point is at `toMap(point) * scale + { x, y }`.
 * `whole` is for a map with the land under it, on which a hall is to be seen before it is known.
 */
export function fitMap(map, tiles, { width, height, most, whole = false }) {
  const shown = whole ? [...tiles.room.values(), ...tiles.corridor.values()].flat() : [...map.rooms.flatMap(({ id }) => tiles.room.get(id) ?? []), ...map.corridors.flatMap((id) => tiles.corridor.get(id) ?? [])];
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
  lock(ctx) {
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(-0.36, -0.08, 0.72, 0.54);
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 0.16;
    ctx.beginPath();
    ctx.arc(0, -0.1, 0.23, Math.PI, 0);
    ctx.stroke();
  },
  /** Somebody wants it back. */
  raid(ctx) {
    ctx.fillStyle = COLORS.live;
    ctx.fillRect(-0.16, -0.62, 0.32, 0.76);
    ctx.fillRect(-0.16, 0.3, 0.32, 0.32);
  },
  /** A lamp on a stand, lit. */
  lamp(ctx) {
    ctx.fillStyle = COLORS.dark;
    ctx.fillRect(-0.62, -0.72, 1.24, 1.4);
    ctx.fillStyle = COLORS.held;
    ctx.beginPath();
    ctx.arc(0, -0.2, 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-0.06, 0, 0.12, 0.5);
    ctx.fillRect(-0.24, 0.44, 0.48, 0.12);
    ctx.strokeStyle = COLORS.held;
    ctx.lineWidth = 0.1;
    ctx.beginPath();
    for (const turn of [-1.9, -1, 0, 1, 1.9]) {
      ctx.moveTo(Math.sin(turn) * 0.36, -0.2 - Math.cos(turn) * 0.36);
      ctx.lineTo(Math.sin(turn) * 0.5, -0.2 - Math.cos(turn) * 0.5);
    }
    ctx.stroke();
  },
  /** A bow, tied. */
  bow(ctx) {
    ctx.fillStyle = COLORS.dark;
    ctx.fillRect(-0.72, -0.62, 1.44, 1.24);
    ctx.fillStyle = COLORS.lost;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(0, -0.08);
      ctx.lineTo(side * 0.6, -0.46);
      ctx.lineTo(side * 0.6, 0.18);
      ctx.closePath();
      ctx.moveTo(0, 0);
      ctx.lineTo(side * 0.44, 0.5);
      ctx.lineTo(side * 0.16, 0.52);
      ctx.closePath();
    }
    ctx.fill();
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(-0.12, -0.2, 0.24, 0.26);
  },
  /** A paper with a seal, and something urgent on it. */
  notice(ctx) {
    ctx.fillStyle = COLORS.live;
    ctx.fillRect(-0.62, -0.8, 1.24, 1.6);
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(-0.48, -0.66, 0.96, 1.32);
    ctx.fillStyle = COLORS.dark;
    ctx.fillRect(-0.09, -0.5, 0.18, 0.62);
    ctx.fillRect(-0.09, 0.28, 0.18, 0.18);
  },
  /** Two balloons on their strings: the other show has been, and stayed. */
  balloons(ctx) {
    ctx.fillStyle = COLORS.dark;
    ctx.fillRect(-0.72, -0.78, 1.44, 1.5);
    ctx.fillStyle = COLORS.theirs;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 0.08;
    for (const [x, y] of [[-0.28, -0.34], [0.3, -0.2]]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(0, 0.64);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y, 0.26, 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  /** A van, from the side, with its lamps on. */
  van(ctx) {
    ctx.fillStyle = COLORS.dark;
    ctx.fillRect(-0.92, -0.62, 1.84, 1.2);
    ctx.fillStyle = COLORS.theirs;
    ctx.fillRect(-0.76, -0.46, 1.02, 0.72);
    ctx.fillRect(0.26, -0.2, 0.42, 0.46);
    ctx.fillStyle = COLORS.key;
    ctx.fillRect(0.68, 0, 0.14, 0.18);
    ctx.fillStyle = COLORS.ink;
    for (const x of [-0.42, 0.36]) {
      ctx.beginPath();
      ctx.arc(x, 0.3, 0.17, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  /** A star, for a headliner. */
  star(ctx) {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const [turn, out] = [(i / 10) * Math.PI * 2, i % 2 ? 0.24 : 0.58];
      ctx[i ? 'lineTo' : 'moveTo'](Math.sin(turn) * out, -Math.cos(turn) * out);
    }
    ctx.closePath();
    ctx.lineWidth = 0.22;
    ctx.strokeStyle = COLORS.dark;
    ctx.stroke();
    ctx.fillStyle = COLORS.key;
    ctx.fill();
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

/** Three places for a hand, beside the mark of a green: full for each that there is. */
function drawHands(ctx, { hands }, { x, y }, size) {
  const [wide, tall] = [size * 0.3, size * 0.42];
  ctx.fillStyle = COLORS.dark;
  ctx.fillRect(x + size * 0.68, y - tall * 0.5 - 2, wide * 3 + size * 0.24 + 4, tall + 4);
  for (let i = 0; i < 3; i += 1) {
    const left = x + size * 0.68 + 2 + i * (wide + size * 0.12);
    ctx.fillStyle = i < hands ? COLORS.ink : '#6a6470';
    ctx.fillRect(left, y - tall * 0.5, wide, tall);
    ctx.fillStyle = COLORS.dark;
    if (i >= hands) ctx.fillRect(left + 1, y - tall * 0.5 + 1, wide - 2, tall - 2);
  }
}

/** Where the van goes next: a line of dashes, and a point on the end of it, short of the marks. */
function drawVanWay(ctx, a, b, size) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length < size * 3) return;
  const [dx, dy] = [(b.x - a.x) / length, (b.y - a.y) / length];
  const from = { x: a.x + dx * size, y: a.y + dy * size };
  const to = { x: b.x - dx * size * 1.3, y: b.y - dy * size * 1.3 };
  const wing = size * 0.6;
  for (const [color, wide] of [[COLORS.line, 6], [COLORS.theirs, 3]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.lineCap = 'round';
    ctx.setLineDash([size * 0.5, size * 0.45]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(to.x - (dx + dy) * wing, to.y - (dy - dx) * wing);
    ctx.lineTo(to.x, to.y);
    ctx.lineTo(to.x - (dx - dy) * wing, to.y - (dy + dx) * wing);
    ctx.stroke();
  }
}

/** The rooms of a world, tinted by how each stands, over the painted land they are part of. */
function drawOnLand(ctx, map, tiles, fit, land) {
  const by = fit.scale / land.scale;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(land.canvas, fit.x - land.x * by, fit.y - land.y * by, land.canvas.width * by, land.canvas.height * by);
  ctx.lineJoin = 'round';
  for (const { id, look } of map.rooms) {
    const path = new Path2D();
    for (const loop of outlineOf(tiles.room.get(id) ?? [])) {
      loop.forEach((corner, i) => {
        const { x, y } = toMap(corner);
        path[i ? 'lineTo' : 'moveTo'](x * fit.scale + fit.x, y * fit.scale + fit.y);
      });
      path.closePath();
    }
    ctx.fillStyle = COLORS[look];
    ctx.globalAlpha = look === 'safe' ? 0.16 : look === 'cleared' ? 0.3 : look === 'held' || look === 'lost' || look === 'theirs' ? 0.34 : 0.4;
    ctx.fill(path);
    ctx.globalAlpha = 1;
    for (const [color, wide] of [[COLORS.line, 4.5], [COLORS[look], 2.2]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = wide;
      ctx.stroke(path);
    }
  }
}

/**
 * Draw a map. `fit` is from `fitMap`; `text` is the size to write the rooms' names at, or 0 for none.
 * `land` is a world's, from `paintWorldMap`, and `places` what is written on it: { name, x, z }.
 */
export function drawMap(ctx, map, tiles, fit, { width, height, text = 0, land = null, places = [] }) {
  ctx.clearRect(0, 0, width, height);
  const place = (point) => {
    const at = toMap(point);
    return { x: at.x * fit.scale + fit.x, y: at.y * fit.scale + fit.y };
  };
  if (land) drawOnLand(ctx, map, tiles, fit, land);
  const shapes = land ? [] : [
    ...map.corridors.map((id) => ({ path: pathOf(tiles.corridor.get(id) ?? []), edge: COLORS.corridor })),
    ...map.rooms.map((room) => ({ path: pathOf(tiles.room.get(room.id) ?? []), edge: edgeOf(room) })),
  ].map((shape) => ({ ...shape, ground: groundOf(shape.edge, shape.edge === COLORS.live ? 0.36 : 0.26) }));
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
  if (text) {
    // A town is a room as well. Once that is known, one name will do.
    for (const { name, x, z } of places.filter((town) => !map.rooms.some((room) => room.name === town.name))) {
      const at = place({ x, z });
      ctx.font = `italic 700 ${text * 1.5}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = COLORS.line;
      ctx.fillStyle = '#ffe0a8';
      ctx.strokeText(name, at.x, at.y);
      ctx.fillText(name, at.x, at.y);
    }
  }
  const size = Math.max(11, Math.min(26, fit.scale * 4));
  if (map.van) drawVanWay(ctx, place(map.van.from), place(map.van.to), size);
  const written = []; // where there is a name already, from the top of the map down
  for (const room of [...map.rooms].sort((a, b) => a.x + a.z - b.x - b.z)) {
    const { mark, name, x, z, green, place: booked } = room;
    const at = place({ x, z });
    const edge = edgeOf(room);
    if (mark) drawMark(ctx, mark, { x: at.x, y: at.y - (text ? text * 0.7 : 0) }, size, edge);
    if (green) drawHands(ctx, green, { x: at.x, y: at.y - (text ? text * 0.7 : 0) }, size);
    // A headliner's star is by the mark of whoever has it, or in its place where there is none.
    if (booked?.headliner) drawMark(ctx, 'star', { x: at.x + (mark ? size * 1.15 : 0), y: at.y - (text ? text * 0.7 : 0) }, size * (mark ? 0.8 : 1), edge);
    if (!text || !name) continue;
    ctx.font = `700 ${text}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = COLORS.line;
    ctx.fillStyle = COLORS.ink;
    const line = { x: at.x, y: at.y + text * 1.1, half: ctx.measureText(name).width / 2 + text * 0.3 };
    for (const other of written) if (Math.abs(other.x - line.x) < other.half + line.half && Math.abs(other.y - line.y) < text) line.y = other.y + text * 1.15;
    written.push(line);
    ctx.strokeText(name, line.x, line.y);
    ctx.fillText(name, line.x, line.y);
  }
}
