// What a saved world says of its floor, done to that floor once it is filled. The floor may
// have been redrawn since the save: a room it no longer has is passed over, and what lay in
// one is moved, never lost. Nothing here emits an event, so nobody is paid or told again.

import { floorAtWorld } from '../world/dungeon.js';
import { openCleared } from './readyMade.js';
import { contestantId } from './worldSave.js';

/** The floor a world is entered on: a finished one goes on to the next, if that has been built. */
export const floorToEnter = ({ floor, finished }) => (finished ? floor + 1 : floor);

export function restoreFloor(world, { game, rooms, floor, pickups, gearDrops }) {
  const { dungeon, interactables, navGrid, chestCells } = floor;
  const idOf = (name) => dungeon.rooms.find((room) => room.name === name)?.id ?? null;
  const idsOf = (names) => names.map(idOf).filter((id) => id !== null);
  const isHere = (id) => game.contestants.some((contestant) => contestant.id === id);

  for (const id of idsOf(world.rooms)) openCleared(rooms.byId(id), floor);
  for (const id of idsOf(world.safeRooms)) if (rooms.byId(id).kind === 'safe') rooms.byId(id).seen = true;
  for (const chestId of idsOf(world.crates).flatMap((id) => interactables.emptyCrate(id))) {
    for (const { ix, iz } of chestCells.get(chestId) ?? []) navGrid.setBlocked(ix, iz, false);
    chestCells.delete(chestId);
  }
  gearDrops.restore(world.offers.filter(({ room }) => idOf(room) !== null).map(({ room, pieces, for: takers, taken }) => ({
    roomId: idOf(room), gearIds: pieces, forIds: takers.map(contestantId), takenIds: taken.map(contestantId),
  })));

  for (const { number, room } of world.cots) {
    const contestant = game.contestants.find(({ id }) => id === contestantId(number));
    const hasCot = interactables.stations.some(({ station, roomId }) => station === 'cot' && roomId === idOf(room));
    if (contestant && hasCot) contestant.cotRoomId = idOf(room);
  }

  /** Whether a thing can lie where it lay: that is still floor of its room, or of a corridor, with nothing on it. */
  const fits = ({ room, x, z }) => {
    const tile = floorAtWorld(dungeon, x, z);
    const isSame = room === null ? tile?.type === 'corridor' : tile?.type === 'room' && tile.id === idOf(room);
    return isSame && rooms.collision.isFree(x, z, 0);
  };
  const middleFor = ({ room }) => {
    const { cx, cz } = dungeon.rooms[idOf(room) ?? dungeon.startRoomId];
    return { x: cx, z: cz };
  };
  const placeOf = (thing) => (fits(thing) ? { x: thing.x, z: thing.z } : middleFor(thing));
  /** The key does not come to whoever is near, so it may not lie in a table. */
  const keyPlace = (key) => {
    if (fits(key)) return { x: key.x, z: key.z };
    const { x, z } = middleFor(key);
    return pickups.keySpot(x, z);
  };
  const { gold, items, key } = world;
  pickups.lay({
    gold: gold.map((coin) => {
      const ownerId = coin.owner === null ? null : contestantId(coin.owner);
      return { ...placeOf(coin), value: coin.value, ownerId: isHere(ownerId) ? ownerId : null };
    }),
    items: items.map((item) => ({ ...placeOf(item), itemId: item.itemId })),
    key: key === null || key === 'held' ? null : keyPlace(key),
  });
  // Its keeper is dead, so a key that is nowhere would never be found.
  game.hasKey = key === 'held' || (key === null && rooms.byId(dungeon.keyRoomId).state === 'cleared');
}
