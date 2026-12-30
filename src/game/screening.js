// Which room's card a contestant may read: the one on hold in front of them, and with a
// perk that previews rooms, one behind a door that is still shut.

const DOOR_REACH = 3;

/** { room, door }, or null. */
export function roomToRead(rooms, { body, derived }) {
  const onHold = rooms.onHoldNear(body);
  if (onHold || !derived.previewRooms || !rooms.interactables) return onHold;
  let nearest = null;
  let reach = DOOR_REACH;
  for (const door of rooms.interactables.doors) {
    const gap = Math.hypot(door.x - body.x, door.z - body.z);
    if (gap > reach || rooms.byId(door.roomId)?.state !== 'unseen') continue;
    nearest = door;
    reach = gap;
  }
  return nearest && { room: rooms.byId(nearest.roomId), door: nearest };
}
