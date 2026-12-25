// Which music the moment asks for, read off the rules' state.

import { tileKey } from '../world/dungeon.js';
import { hasOwnSong } from './songs.js';

/** With this many monsters standing in a live room, there is one more layer to the music. */
export const CROWDED = 5;

/**
 * `part` is one of the PARTS of songs.js: a boss's room has its own music for as long as
 * the boss stands, and more of it in its second half. `boss` is there only for one that has a
 * piece to itself, and is its kind. `hush` is for whoever is down or paused.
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
  return { floor: game.floorNumber, part, hush, ...own };
}

/** What a floor sounds like when nothing happens: how high the noise in it is, in Hz, and how loud, from 0 to 1. */
const PLACES = { office: { pitch: 150, hall: 0.5, room: 0.34, outside: 0.5 }, lido: { pitch: 420, hall: 0.8, room: 0.3, outside: 1 }, undertow: { pitch: 300, hall: 0.75, room: 0.4, outside: 1 } };
const OUTSIDE = ['deck']; // rooms with no roof, by `style`

/**
 * The air of the place the local contestant is in: the hum of an office's lights and vents, or the
 * sea along a ship, nearer on deck than below. The dark of a room that is yet to be won is quieter still.
 */
export function placeScene({ game, floor }) {
  const { dungeon } = floor;
  const place = PLACES[dungeon?.theme?.look];
  if (!place) return { pitch: 200, level: 0 };
  const { x, z } = game.local().body;
  const tile = dungeon.floorMap.get(tileKey(Math.floor(x), Math.floor(z)));
  const room = tile?.type === 'room' ? dungeon.rooms[tile.id] : null;
  if (!room) return { pitch: place.pitch, level: place.hall };
  if (OUTSIDE.includes(room.style)) return { pitch: place.pitch, level: place.outside };
  return { pitch: place.pitch, level: place.room * (game.rooms[room.id].state === 'cleared' || room.kind !== 'sealed' ? 1 : 0.5) };
}
