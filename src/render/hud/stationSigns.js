// What stands over the machines of a safe room: the name of each, and what one of them has
// for this contestant. And what the thing at hand does when E is pressed.

import { nameFor } from '../../input/keys.js';
import { SEGMENTS } from '../../game/content/live/segments.js';
import { nearestOn } from '../../game/rooms.js';
import { countFor } from '../../game/shortcuts.js';
import { milestonesOf } from '../../game/subscriberPerks.js';

const NAMES = Object.freeze({
  cot: 'COT', bank: 'BANK', shop: 'SHOP', locker: 'LOCKER', mail: 'MAIL SLOT', careers: 'CAREER FAIR',
  coach: 'COACH', crane: 'BIG CRANE',
});
const USES = Object.freeze({
  cot: 'REST, SPEND POINTS', bank: 'KEEP GOLD SAFE', shop: 'BUY AND SELL', locker: 'STORE ITEMS',
  mail: 'PARCELS, SPONSORS', careers: 'SIGN FOR A CLASS', coach: 'TO THE OTHER TOWN',
  crane: 'TO THE NEXT TOWN HELD',
});
const PLAIN = '#d9d0bc';
const WAITING = '#ffc23a';
const HEIGHT = 2.1; // metres over the floor
const ELBOW_ROOM = 3; // metres round the thing at hand in which only its hint is up

const count = (many, one) => `${many} ${one}${many === 1 ? '' : 's'}`;

/** What waits for a contestant to come and get it, by the machine it waits at, in a few words each. */
export function waitingFor({ unspent, subscribers, subscriberPerks, formats, parcels, offers }) {
  const perks = milestonesOf({ subscribers, subscriberPerks, formats }).filter(({ reached, picked }) => reached && !picked).length;
  return {
    cot: [unspent > 0 && count(unspent, 'point'), perks > 0 && (perks === 1 ? 'a perk' : `${perks} perks`)].filter(Boolean),
    mail: [parcels.length > 0 && count(parcels.length, 'Parcel'), offers.length > 0 && 'sponsors'].filter(Boolean),
  };
}

/** A label for each machine in the room that is open: { x, y, z, lines }, from the bottom line up. Round the one at hand there is only its hint. */
export function stationSigns({ stations, roomId, sheet, atHand = null }) {
  const waiting = waitingFor(sheet);
  const isClear = ({ x, z }) => !atHand || Math.hypot(x - atHand.x, z - atHand.z) > ELBOW_ROOM;
  return stations.filter((station) => station.roomId === roomId && !station.closed && NAMES[station.station] && isClear(station)).map(({ station, x, z }) => {
    const has = waiting[station] ?? [];
    const name = { text: NAMES[station], color: has.length > 0 ? WAITING : PLAIN };
    return { x, y: HEIGHT, z, lines: [...(has.length > 0 ? [{ text: has.join(', ').toUpperCase(), color: WAITING }] : []), name] };
  });
}

const BY_THE_GATE = 2.6; // metres

/** What a gate that is still shut has to say to whoever stands at it: `{ text, x, z }`, or null. It names no room that has not been seen. */
export function gateHint({ shortcuts, rooms, nameOf, body }) {
  for (const shortcut of shortcuts) {
    const { roomId, open, opensWith, doors } = shortcut;
    const door = !open && doors.map((each) => nearestOn(each, body)).find(({ x, z }) => Math.hypot(x - body.x, z - body.z) <= BY_THE_GATE);
    if (!door) continue;
    if (roomId !== undefined) return { text: `SHUT. PLACES CLEARED: ${countFor(shortcut, rooms).toUpperCase()}`, x: door.x, z: door.z };
    const next = rooms.find(({ id, state }) => opensWith.includes(id) && state !== 'cleared');
    return { text: next?.seen ? `OPENS ONCE YOU WIN ${nameOf(next.id).toUpperCase()}` : 'OPENS ONCE YOU WIN A ROOM FURTHER ON', x: door.x, z: door.z };
  }
  return null;
}

/** What the interact key does to the thing at hand, or null where a press would do nothing or the thing speaks for itself. */
export function pressHint(thing, { id = null, alone = true } = {}) {
  if (!thing || thing.barred || thing.sealed) return null;
  const does = useOf(thing, { id, alone });
  return does && `${nameFor('interact').toUpperCase()}  ${does}`;
}

function useOf(thing, { id, alone }) {
  if (thing.kind === 'door' || thing.kind === 'chest') return 'OPEN';
  if (thing.kind === 'sign-up' && !alone && !SEGMENTS[thing.segment].each) return thing.agreed.includes(id) ? 'TAKE IT BACK' : 'AGREE';
  if (thing.kind === 'sign-up') return SEGMENTS[thing.segment].deal ? 'SIGN' : 'START';
  return thing.kind === 'station' && NAMES[thing.station] ? `${NAMES[thing.station]}: ${USES[thing.station]}` : null;
}
