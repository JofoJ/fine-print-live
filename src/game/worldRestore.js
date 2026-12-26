// What a saved world says of its floor, done to that floor once it is filled. The floor may
// have been redrawn since the save: a room it no longer has is passed over, and what lay in
// one is moved, never lost. Nothing here emits an event, so nobody is paid or told again.

import { floorAtWorld } from '../world/dungeon.js';
import { openCleared } from './readyMade.js';
import { clearedEntry, readRecord } from './record.js';
import { greenAt } from './holding.js';
import { blockOf } from './turf.js';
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

export function restoreFloor(world, { game, rooms, floor, pickups, gearDrops, turf, holding, billing, revolves, tide, gravity, growth }) {
  const { dungeon, interactables, navGrid, chestCells } = floor;
  const idOf = (name) => roomNamed(dungeon, name);
  const idsOf = (names) => names.map(idOf).filter((id) => id !== null);
  const isHere = (id) => game.contestants.some((contestant) => contestant.id === id);

  // Whether a block is open says who holds it, so the war opens those. One cleared with no word of a war is the gang's.
  for (const id of idsOf(world.rooms)) if (!blockOf(game.turf, id) && !(world.holding && greenAt(game.holding, id))) openCleared(rooms.byId(id), floor);
  if (world.turf && game.turf) turf.restore(world.turf);
  holding.restore(world.holding); // So do the greens, but for a world from before there were any.
  billing.restore(world.billing); // Whose a place is follows from those that are open now, but for what the other show has.
  revolves.restore(world.revolves); // Before anything is laid out, which is put where their scenery is not.
  tide.restore(world.tide);
  gravity.restore(world.gravity);
  growth.restore(world.growth);
  // A world from before the record has none of these. What was won on earlier floors is not known.
  const won = rooms.rooms.filter(({ state }) => state === 'cleared')
    .map(({ id }) => clearedEntry(game.floorNumber, dungeon.rooms[id].name));
  game.record = readRecord([...game.record, ...won]) ?? game.record;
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
    const hasCot = interactables.stations.some(({ station, roomId, closed }) => station === 'cot' && !closed && roomId === idOf(room));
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
  const whereNow = (thing) => (isThere(thing) ? { x: thing.x, z: thing.z } : middleFor(thing));
  /** Loot comes out of a table to whoever is as near as this, but not out of the middle of a pool. What is moved is not put in either. */
  const placeOf = (thing, comesFrom) => {
    const at = whereNow(thing);
    const stand = pickups.keySpot(at.x, at.z);
    return isThere(thing) && Math.hypot(stand.x - at.x, stand.z - at.z) < comesFrom - 0.1 ? at : stand;
  };
  /** The key comes to nobody, so it lies where somebody can stand. A save rounds, so a spot may be a little less free than it was. */
  const keyPlace = (lying) => {
    const at = whereNow(lying);
    return rooms.collision.isFree(at.x, at.z, 0.29, { as: 'contestant' }) ? at : pickups.keySpot(at.x, at.z);
  };
  const { gold, items, key } = world;
  pickups.lay({
    gold: gold.map((coin) => {
      const ownerId = coin.owner === null ? null : contestantId(coin.owner);
      return { ...placeOf(coin, pickups.magnetRadius), value: coin.value, ownerId: isHere(ownerId) ? ownerId : null };
    }),
    items: items.map((item) => ({ ...placeOf(item, pickups.itemMagnetRadius), itemId: item.itemId })),
    key: key === null || key === 'held' ? null : keyPlace(key),
  });
  // Its keeper is dead, so a key that is nowhere would never be found. Not every floor has one.
  game.hasKey = key === 'held' || (key === null && rooms.byId(dungeon.keyRoomId)?.state === 'cleared');
}
