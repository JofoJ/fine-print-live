// Which music the moment asks for, read off the rules' state.

/** With this many monsters standing in a live room, there is one more layer to the music. */
export const CROWDED = 5;

/**
 * `part` is one of the PARTS of songs.js: a boss's room has its own music for as long as
 * the boss stands, and more of it in its second half. `hush` is for whoever is down or paused.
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
  return { floor: game.floorNumber, part, hush };
}
