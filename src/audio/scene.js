// Which music the moment asks for, read off the rules' state.

import { countNow, counterOf, lightness } from '../render/stationState.js';
import { tileKey } from '../world/dungeon.js';
import { hasOwnSong } from './songs.js';

/** With this many monsters standing in a live room, there is one more layer to the music. */
export const CROWDED = 5;

/**
 * `part` is one of the PARTS of songs.js: a boss's room has its own music for as long as
 * the boss stands, and more of it in its second half. `boss` is there only for one that has a
 * piece to itself, and is its kind. `guest` is there while the other show of Double Booked has a star standing in the
 * room, whether it has walked on or settled in: its own tune joins. `hush` is for whoever is down or paused.
 */
export function musicScene({ game, rooms, floor }, { paused = false } = {}) {
  const live = rooms.rooms.find(({ state }) => state === 'live');
  const monsters = [...(floor.enemies?.enemies.values() ?? [])];
  const here = live ? monsters.filter((monster) => monster.alive && monster.roomId === live.id) : [];
  const boss = here.find((monster) => monster.boss);
  let part = 'calm';
  if (boss) part = boss.phase >= 2 ? 'last' : 'boss';
  else if (live) part = here.length >= CROWDED ? 'heat' : 'live';
  const hush = paused || game.gameState !== 'playing' || !game.local().body.alive;
  const own = boss && hasOwnSong(game.floorNumber, boss.kind) ? { boss: boss.kind } : {};
  const star = game.billing?.on?.star ?? null;
  const guest = !boss && star !== null && here.some(({ id }) => id === star) ? { guest: true } : {};
  return { floor: game.floorNumber, part, hush, ...own, ...guest };
}

/** What a floor sounds like when nothing happens: how high the noise in it is, in Hz, and how loud, from 0 to 1. */
const PLACES = { office: { pitch: 150, hall: 0.5, room: 0.34, outside: 0.5 }, lido: { pitch: 420, hall: 0.8, room: 0.3, outside: 1 }, undertow: { pitch: 300, hall: 0.75, room: 0.4, outside: 1 }, orbit: { pitch: 210, hall: 0.6, room: 0.5, outside: 1 }, holding: { pitch: 520, hall: 0.55, room: 0.34, outside: 0.6 }, glasshouse: { pitch: 340, hall: 0.6, room: 0.42, outside: 1 }, kitchen: { pitch: 190, hall: 0.55, room: 0.36, outside: 0.7 }, booked: { pitch: 460, hall: 0.55, room: 0.4, outside: 0.6 } };
/** What a big machine puts under the air of a green, while the green is held: a boiler, an arc, a motor. */
const HUMS = { weather: 240, spot: 110, crane: 78 };
/** The air of a light room is a third higher. */
const A_THIRD = 0.26;
const OUTSIDE = ['deck', 'open', 'town']; // rooms with no roof, by `style`

/** The count, where there is somebody to count: `{ said: { number, loud } }`, or nothing. */
function saidIn({ game, floor }, loud) {
  const counter = floor.dungeon.theme.look === 'orbit' && floor.enemies ? counterOf(floor.enemies.enemies) : null;
  if (!counter) return {};
  const number = countNow(counter, game.time, game.rooms[floor.dungeon.exitRoomId].state === 'live');
  return number === null ? {} : { said: { number, loud } };
}

/**
 * The air of the place the local contestant is in: the hum of an office's lights and vents, or the
 * sea along a ship, nearer on deck than below. The dark of a room that is yet to be won is quieter still.
 * A green of Holding Over that is held has its machine going.
 * In orbit there is more to say: `light` in a room with no weight, and `said`, the count, low in the halls
 * and out loud in the room that it is counted in.
 */
export function placeScene({ game, floor }) {
  const { dungeon } = floor;
  const place = PLACES[dungeon?.theme?.look];
  if (!place) return { pitch: 200, level: 0 };
  const { x, z } = game.local().body;
  const tile = dungeon.floorMap.get(tileKey(Math.floor(x), Math.floor(z)));
  const room = tile?.type === 'room' ? dungeon.rooms[tile.id] : null;
  if (!room) return { pitch: place.pitch, level: place.hall, ...saidIn({ game, floor }, false) };
  const green = game.holding?.greens.find(({ roomId, state }) => roomId === room.id && state === 'held');
  if (green && HUMS[green.machine]) return { pitch: HUMS[green.machine], level: 0.9 };
  if (OUTSIDE.includes(room.style)) return { pitch: place.pitch, level: place.outside };
  const lever = game.gravity?.switches.find(({ roomId }) => roomId === room.id);
  const light = lever ? lightness(lever) : 0;
  const level = place.room * (game.rooms[room.id].state === 'cleared' || room.kind !== 'sealed' ? 1 : 0.5);
  const more = lever ? { light: light > 0.5, ...(room.id === dungeon.exitRoomId ? saidIn({ game, floor }, true) : {}) } : {};
  return { pitch: place.pitch * (1 + A_THIRD * light), level, ...more };
}
