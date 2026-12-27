// What stands over the machines of a safe room: the name of each, and what one of them has
// for this contestant. And what the thing at hand does when E is pressed.

import { readAddendum } from '../../game/content/live/addenda.js';
import { GOALS } from '../../game/content/live/goals.js';
import { LIVE_MONSTERS } from '../../game/content/live/monsters.js';
import { SPONSORS } from '../../game/content/live/sponsors.js';
import { CLASSES, SKILLS } from '../../game/content/index.js';
import { rewardName } from '../../game/objective.js';
import { nameFor } from '../../input/keys.js';
import { SEGMENTS } from '../../game/content/live/segments.js';
import { nearestOn } from '../../game/rooms.js';
import { countFor } from '../../game/shortcuts.js';
import { perksOf } from '../../game/subscriberPerks.js';

const NAMES = Object.freeze({
  cot: 'COT', bank: 'BANK', shop: 'SHOP', locker: 'LOCKER', mail: 'MAIL SLOT', careers: 'CAREER FAIR',
  coach: 'COACH', crane: 'BIG CRANE',
});
const USES = Object.freeze({
  cot: 'REST, SPEND POINTS', bank: 'KEEP GOLD SAFE', shop: 'BUY AND SELL', locker: 'STORE ITEMS',
  mail: 'PARCELS, SPONSORS', careers: 'SIGN FOR A CLASS', coach: 'TO THE OTHER TOWN',
  crane: 'TO THE NEXT TOWN HELD',
});
const SEASON_USES = Object.freeze({ cot: 'REST ONCE, PICK PERKS', mail: 'OPEN PARCELS' });
const PLAIN = '#d9d0bc';
const WAITING = '#ffc23a';
const REWARDS = Object.freeze({ gold: WAITING, first_aid: '#8fe08a', addendum: '#f1ead8', upgrade: '#74b6ff', coaching: '#c79bff', parcel: '#e0a864', rest: '#8fe08a', release: '#ff8a6a' });
const SKILL = REWARDS.coaching;
export const RARITY_COLORS = Object.freeze({ common: '#d8d1c2', uncommon: '#8fe06a', rare: '#74b6ff', joint: '#ffcf5c' });
const FINE_PRINT = '#ff8a6a';
const PRICED = Object.freeze({ health: 'COSTS HEALTH', gold: 'COSTS GOLD', addendum: 'COSTS AN ADDENDUM' });
const HEIGHT = 2.1; // metres over the floor
const ELBOW_ROOM = 3; // metres round the thing at hand in which only its hint is up

const count = (many, one) => `${many} ${one}${many === 1 ? '' : 's'}`;

/** The part of the screen that a label is kept in, clear of the bars above it and the skills below. */
const KEPT = Object.freeze({ x: [0.1, 0.9], y: [0.215, 0.76] });
const within = (value, [least, most]) => Math.min(most, Math.max(least, value));

/**
 * A label at `x` and `y`, in fractions of the screen, brought to the nearest edge of the part that is
 * kept clear for it, with an arrow the way its thing lies. In view it stays as it is.
 */
export function keptInView({ x, y, lines }) {
  const at = { x: within(x, KEPT.x), y: within(y, KEPT.y) };
  const [right, down] = [x - at.x, y - at.y];
  if (x >= 0 && x <= 1 && y >= 0 && y <= 1) return { ...at, lines };
  const arrow = Math.abs(right) >= Math.abs(down) ? (right > 0 ? '→' : '←') : down > 0 ? '↓' : '↑';
  const name = lines.at(-1); // The top one says what it is.
  return { ...at, lines: [...lines.slice(0, -1), { ...name, text: arrow === '→' ? `${name.text} ${arrow}` : `${arrow} ${name.text}` }] };
}

/** What waits for a contestant to come and get it, by the machine it waits at, in a few words each. */
export function waitingFor({ unspent, subscribers, subscriberPerks, formats, parcels, offers }) {
  const perks = perksOf({ subscribers, subscriberPerks, formats }).waiting;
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

/** Over the things Backstage: which class a mark is for, what there is to spend at the desk, and whether the Term is on. `own` is the class they are. */
export function backstageSigns({ stations, backstage, file, own, atHand = null }) {
  return stations.filter((station) => station !== atHand).map(({ station, cls, x, z }) => {
    if (station === 'mark') return { x, y: HEIGHT - 0.1, z, lines: [{ text: CLASSES[cls].name.toUpperCase(), color: cls === own ? WAITING : PLAIN }] };
    if (station === 'clock') return { x, y: HEIGHT + 0.3, z, lines: [{ text: `THE TERM: ${backstage.term ? 'ON' : 'OFF'}`, color: backstage.term ? WAITING : PLAIN }] };
    return { x, y: HEIGHT, z, lines: [...(file.royalties > 0 ? [{ text: count(file.royalties, 'Royalty').replace('Royaltys', 'Royalties').toUpperCase(), color: WAITING }] : []), { text: 'YOUR FILE', color: PLAIN }] };
  });
}

/** Over the doors out of Backstage: who pays for the first room. */
export function backerSigns({ doors, contracts, atHand = null }) {
  return doors.filter(({ id, way, collider }) => way === 'out' && collider && id !== atHand?.id).map(({ x, z, contract }) => (
    { x, y: HEIGHT - 0.3, z, lines: [{ text: SPONSORS[contracts[contract].reward.sponsor].short.toUpperCase(), color: REWARDS.addendum }] }));
}

/** What the interact key does to the thing at hand Backstage, or null. */
export function backstageHint(thing, { backstage, contracts, own }) {
  const key = nameFor('interact').toUpperCase();
  if (thing?.way === 'out') return `${key}  GO ON WITH ${SPONSORS[contracts[thing.contract].reward.sponsor].short.toUpperCase()}`;
  if (thing?.station === 'mark') return thing.cls === own ? null : `${key}  BE THE ${CLASSES[thing.cls].name.toUpperCase()}`;
  if (thing?.station === 'clock') return `${key}  TURN THE TERM ${backstage.term ? 'OFF' : 'ON'}`;
  return thing?.station === 'file' ? `${key}  YOUR FILE: SPEND ROYALTIES` : null;
}

/**
 * What each door out of a season's room pays, over it, and whether it has fine print: nothing until they can be opened. The one at
 * hand has its hint instead. `kept` is for a label that stays at the edge while its door is out of view.
 */
export function contractSigns({ doors, contracts, atHand = null }) {
  return doors.filter((door) => door.way === 'out' && door.contract !== null && !door.barred && door.collider && door.id !== atHand?.id)
    .map(({ x, z, contract }) => {
      const { reward, clause, goal, price, rated, rematch } = contracts[contract];
      const terms = [rematch && 'REMATCH', clause && 'FINE PRINT', price && PRICED[price.kind], rated && 'RATED', goal && GOALS[goal].name.toUpperCase()].filter(Boolean);
      return { x, y: HEIGHT, z, kept: true, lines: [...terms.map((text) => ({ text, color: FINE_PRINT })), { text: rewardName(reward).toUpperCase(), color: REWARDS[reward.kind] }] };
    });
}

/** Over the one a contestant has a Rematch with. */
export function rematchSigns(enemies) {
  return [...enemies].filter(({ alive, rematch }) => alive && rematch)
    .map(({ x, z }) => ({ x, y: HEIGHT + 0.5, z, lines: [{ text: 'REMATCH', color: FINE_PRINT }] }));
}

/** Over whoever the crowd of a season has taken to. */
export function favoriteSigns(enemies) {
  return [...enemies].filter(({ alive, favorite }) => alive && favorite > 0)
    .map(({ x, z }) => ({ x, y: HEIGHT + 0.5, z, lines: [{ text: 'CROWD FAVORITE', color: WAITING }] }));
}

/** Over whoever a room's goal is about, for as long as it stands: what is to be done about it, and how long there is. */
export function goalSigns(enemies) {
  return [...enemies].filter(({ alive }) => alive).flatMap(({ kind, x, z, errand }) => {
    const { revives } = LIVE_MONSTERS[kind] ?? {};
    if (!errand && !revives) return [];
    const stops = errand ? errand.stops.length - 1 : 0;
    const text = revives ? 'BREAK THIS FIRST' : stops === 0 ? 'LEAVING NOW' : `${stops} ${stops === 1 ? 'STOP' : 'STOPS'} LEFT`;
    return [{ x, y: HEIGHT, z, kept: true, lines: [{ text, color: revives || stops > 1 ? WAITING : FINE_PRINT }] }];
  });
}

/** Which slot each Addendum laid out is for, over it, in the colour of its rarity, or the name of a skill. The one at hand is on the prompt instead. */
export function offerSigns({ offers, atHand = null }) {
  return offers.filter(({ id, addendum, skillId, redraw }) => (addendum || skillId || redraw) && id !== atHand?.id).map(({ x, z, addendum, skillId, redraw, rerun }) => {
    if (redraw) return { x, y: HEIGHT - 0.3, z, lines: [{ text: 'SECOND READING', color: PLAIN }] };
    if (skillId) return { x, y: HEIGHT - 0.3, z, lines: [{ text: SKILLS[skillId].name.toUpperCase(), color: SKILL }] };
    const { slot, rarity } = readAddendum(addendum);
    return { x, y: HEIGHT - 0.3, z, lines: [...(rerun ? [{ text: 'RERUN', color: WAITING }] : []), { text: slot.toUpperCase(), color: RARITY_COLORS[rarity] }] };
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

/** What the interact key does to the thing at hand, or null where a press would do nothing or the thing speaks for itself. `contracts` is what is on the doors out of a season's room. */
export function pressHint(thing, { id = null, alone = true, contracts = null } = {}) {
  if (!thing || thing.barred || thing.sealed) return null;
  const does = useOf(thing, { id, alone, contracts });
  return does && `${nameFor('interact').toUpperCase()}  ${does}`;
}

function useOf(thing, { id, alone, contracts }) {
  if (thing.way === 'out') {
    if (thing.contract === null) return 'FINISH THE RUN';
    const { reward } = contracts[thing.contract];
    return `${['rest', 'release'].includes(reward.kind) ? 'GO ON' : 'SIGN'}: ${rewardName(reward).toUpperCase()}`;
  }
  if (thing.kind === 'door' || thing.kind === 'chest') return 'OPEN';
  if (thing.kind === 'sign-up' && !alone && !SEGMENTS[thing.segment].each) return thing.agreed.includes(id) ? 'TAKE IT BACK' : 'AGREE';
  if (thing.kind === 'sign-up') return SEGMENTS[thing.segment].deal ? 'SIGN' : 'START';
  // The machines of a season do less.
  const use = (contracts && SEASON_USES[thing.station]) || USES[thing.station];
  return thing.kind === 'station' && NAMES[thing.station] ? `${NAMES[thing.station]}: ${use}` : null;
}
