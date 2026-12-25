// What a saved world says of its floor, done to that floor once it is filled. The floor may
// have been redrawn since the save: a room it no longer has is passed over, and what lay in
// one is moved, never lost. Nothing here emits an event, so nobody is paid or told again.

import { floorAtWorld } from '../world/dungeon.js';
import { openCleared } from './readyMade.js';
import { contestantId } from './worldSave.js';

/** The floor a world is entered on: a finished one goes on to the next, if that has been built. */
export const floorToEnter = ({ floor, finished }) => (finished ? floor + 1 : floor);

const roomNamed = ({ rooms }, name) => rooms.find((room) => room.name === name)?.id ?? null;

/** What a saved world says of its floor's segment. Apart from the rest, because `floorChanged` empties that system. */
export function restoreSegment({ segment }, { floor, segments }) {
  const sign = segment?.sign;
  segments.restore(segment && {
    ...segment,
    signed: segment.signed.map(contestantId),
    sign: sign && {
      segment: sign.id, roomId: roomNamed(floor.dungeon, sign.room), x: sign.x, z: sign.z, closedTo: sign.closedTo.map(contestantId),
    },
  });
}

export function restoreFloor(world, { game, rooms, floor, pickups, gearDrops }) {
  const { dungeon, interactables, navGrid, chestCells } = floor;
  const idOf = (name) => roomNamed(dungeon, name);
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

  /** Whether the spot a thing lay on is still floor of its room, or of a corridor. */
  const isThere = ({ room, x, z }) => {
    const tile = floorAtWorld(dungeon, x, z);
    return room === null ? tile?.type === 'corridor' : tile?.type === 'room' && tile.id === idOf(room);
  };
  const middleFor = ({ room }) => {
    const { cx, cz } = dungeon.rooms[idOf(room) ?? dungeon.startRoomId];
    return { x: cx, z: cz };
  };
  // Furniture is no matter: loot comes out of it to whoever is near.
  const placeOf = (thing) => (isThere(thing) ? { x: thing.x, z: thing.z } : middleFor(thing));
  /** The key comes to nobody, so it may not lie in a table. */
  const keyPlace = (lying) => {
    if (isThere(lying) && rooms.collision.isFree(lying.x, lying.z, 0)) return { x: lying.x, z: lying.z };
    const { x, z } = middleFor(lying);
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
