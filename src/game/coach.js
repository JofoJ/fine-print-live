// The coach between two towns: a station at each stop, and a press at one puts a contestant
// down at the next. It runs once whoever holds the floor's key is beaten, as that is who is on
// the road it takes. The room is asked every time, so there is nothing of it to save.

import { WAKE_AHEAD } from '../world/templates.js';
import { cancelCast } from './castState.js';

/** Whether the coach runs yet on this floor. */
export const coachRuns = (rooms) => rooms.byId(rooms.dungeon.keyRoomId)?.state === 'cleared';

/** Every stop on a floor, in the order of its rooms, as { roomId, x, z, facing }: the coach's, or those of another `kind` of station. */
export const stopsOf = ({ plans }, ride = 'coach') => [...plans.values()].flatMap(({ roomId, stations }) => (
  stations.filter(({ kind }) => kind === ride).map(({ x, z, facing }) => ({ roomId, x, z, facing }))));

/** Take the coach from the stop in one room to the stop after it, or be told that it is not running. */
export function rideCoach({ events, rooms }, contestant, roomId) {
  const { id } = contestant;
  const stops = stopsOf(rooms.dungeon);
  if (stops.length < 2 || !coachRuns(rooms)) {
    events.emit('coachRefused', { id });
    return;
  }
  const to = stops[(stops.findIndex((stop) => stop.roomId === roomId) + 1) % stops.length];
  setDown(contestant, to);
  events.emit('coachRode', { id, roomId: to.roomId });
}

/** Stand a contestant in front of a stop, whatever it was doing. */
export function setDown(contestant, to) {
  cancelCast(contestant);
  contestant.body.setPosition(to.x + Math.sin(to.facing) * WAKE_AHEAD, to.z + Math.cos(to.facing) * WAKE_AHEAD, to.facing);
}
