// Which music the moment asks for, read off the rules' state.

/**
 * `part` is one of the PARTS of songs.js: a boss's room has its own music for as long as
 * the boss stands, and more of it in its second half. `hush` is for whoever is down or paused.
 */
export function musicScene({ game, rooms, floor }, { paused = false } = {}) {
  const live = rooms.rooms.find(({ state }) => state === 'live');
  const monsters = [...(floor.enemies?.enemies.values() ?? [])];
  const boss = live && monsters.find((monster) => monster.boss && monster.alive && monster.roomId === live.id);
  let part = 'calm';
  if (boss) part = boss.phase >= 2 ? 'last' : 'boss';
  else if (live) part = 'live';
  const hush = paused || game.gameState !== 'playing' || !game.local().body.alive;
  return { floor: game.floorNumber, part, hush };
}
