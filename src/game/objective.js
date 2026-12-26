// What to do next, in one line, for one contestant. Everything here is read from the state
// and nothing is kept, so it is the same on every screen and after a descent. It never
// gives away a room nobody has seen: not where the key is, nor who is behind the locked door.

import { GOALS } from './content/live/goals.js';
import { SPONSORS } from './content/live/sponsors.js';

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nearest = (from, things) => things.reduce((best, thing) => (best && gap(from, best) <= gap(from, thing) ? best : thing), null);
/** The same of a place. */
const thePlace = (name) => (/^the /i.test(name) ? theOne(name) : `the ${name}`);
const at = (thing) => (thing ? { x: thing.x, z: thing.z } : null);
/** "the Lifeguard", whether or not its name has a "The" of its own. */
const theOne = (name) => `the ${name.replace(/^the /i, '')}`;

const sentence = (text) => text[0].toUpperCase() + text.slice(1);

/** A cot this near, in metres, is worth a word for any points at all; from further off it takes this many. */
const POINTS = Object.freeze({ near: 9, many: 6 });

/** The rest, which are the same whoever pays them. A door with nothing to pay, to a safe room or the last boss, says where it goes. */
const REWARDS = Object.freeze({ upgrade: 'Upgrade', first_aid: 'First Aid', coaching: 'Coaching', parcel: 'Parcel' });
/** What a contract pays, in a word or two. */
export function rewardName({ kind, amount, sponsor, place }) {
  if (place) return place;
  if (kind === 'gold') return `${amount} gold`;
  if (kind === 'addendum') return SPONSORS[sponsor].short;
  return REWARDS[kind];
}
/** The same, as what a room is cleared for. */
export const rewardFor = (reward) => ({ addendum: 'an Addendum', upgrade: 'an Upgrade', parcel: 'a Parcel', release: 'the way out' }[reward.kind] ?? rewardName(reward));

/** What a room asks for now besides being cleared, in one line, or null: a goal is over once whoever it is about is gone. */
export function goalLine(goal, kinds) {
  if (!goal) return null;
  const { brings, objective } = GOALS[goal.id];
  if (brings) return Object.values(brings).some((kind) => kinds.includes(kind)) ? objective : null;
  return goal.left > 0 ? `Last another ${Math.ceil(goal.left)} ${goal.left > 1 ? 'seconds' : 'second'}` : null;
}

/** Where somebody still has something to choose, whose it is and what: { x, z, from, what }, or null. */
function deskFor(interactables, contestantId) {
  const offer = interactables.offers.find(({ roomId }) => !interactables.hasChosen(roomId, contestantId));
  return offer ? { ...at(offer), from: offer.from, what: offer.skillId ? 'skill' : 'Upgrade' } : null;
}

/** The parts of a sim an objective goes by, as plain data. */
export function objectiveFacts(sim, contestantId = sim.game.localId) {
  const { game, floor, rooms, pickups } = sim;
  const { dungeon, interactables, enemies } = floor;
  return {
    season: game.season && { goal: rooms.rooms[0].goal && { ...rooms.rooms[0].goal }, reward: { ...game.season.contract.reward }, contracts: game.season.contracts.map(({ reward }) => ({ ...reward })), choosing: deskFor(interactables, contestantId) },
    playing: game.gameState === 'playing' && !game.sandbox && Boolean(dungeon),
    floorNumber: game.floorNumber,
    hasKey: game.hasKey,
    keyAt: at(pickups.key),
    contestants: game.contestants.map(({ id, body, sheet }) => ({
      id, x: body.x, z: body.z, dead: body.dead, parcels: sheet.parcels.length, offers: sheet.offers.length, unspent: sheet.unspent, cls: sheet.cls,
    })),
    contestantId,
    rooms: rooms.rooms.map(({ id, state, seen }) => ({ id, state, seen, role: dungeon.rooms[id].role })),
    doors: interactables.doors.map(({ id, roomId, x, z, locked, collider, way }) => ({ id, roomId, x, z, locked, shut: Boolean(collider), way })),
    stations: interactables.stations.map(({ station, roomId, x, z }) => ({ station, roomId, x, z })),
    stairs: at(interactables.stairs),
    monsters: [...(enemies?.enemies.values() ?? [])].filter(({ alive }) => alive).map((monster) => ({
      roomId: monster.roomId, x: monster.x, z: monster.z, boss: Boolean(monster.boss),
      kind: monster.kind, hasKey: Boolean(monster.keyGuardian), name: monster.name ?? monster.bossName ?? null,
    })),
  };
}

/**
 * The objective: { id, text, target }, or null when there is none. `target` is where it is,
 * { x, z }, or null in a fight, when nobody needs telling where.
 */
export function objectiveOf(facts) {
  const { playing, contestants, contestantId, rooms, doors, stations, monsters, hasKey, keyAt, stairs, floorNumber } = facts;
  const me = contestants.find(({ id }) => id === contestantId);
  if (!playing || !me) return null;
  const say = (id, text, target = null) => ({ id, text, target: at(target) });
  const inRoom = (room, test) => monsters.find((monster) => monster.roomId === room?.id && test(monster)) ?? null;
  const doorTo = (room) => nearest(me, doors.filter(({ roomId }) => roomId === room.id));
  const exit = rooms.find(({ role }) => role === 'exit');
  const keyRoom = rooms.find(({ role }) => role === 'key');
  const boss = inRoom(exit, (monster) => monster.boss);
  const keeper = inRoom(keyRoom, (monster) => monster.hasKey);

  if (me.dead) return say('down', 'You are down. You get up when the fight is over');

  const live = rooms.find(({ state }) => state === 'live');
  if (live) {
    const star = facts.season && inRoom(live, (monster) => monster.boss);
    if (star?.name) return say('boss', `Beat ${theOne(star.name)}`);
    if (live === exit && boss?.name) return say('boss', `Beat ${theOne(boss.name)}`);
    if (live === keyRoom && keeper?.name && !hasKey) return say('keeper', `Beat ${theOne(keeper.name)}. It has the key`);
    const goal = facts.season && goalLine(facts.season.goal, monsters.map(({ kind }) => kind));
    if (goal) return say('goal', goal);
    return say('fight', facts.season ? `Clear this room for ${rewardFor(facts.season.reward)}` : 'Clear this room. The doors open when you do');
  }
  if (facts.season?.choosing) {
    const { from, what } = facts.season.choosing;
    return say('choose', from ? `Hear the offer from ${SPONSORS[from].short.replace(/^The /, 'the ')}` : `Pick one ${what} at the desk`, facts.season.choosing);
  }
  if (facts.season && rooms[0].state === 'hold') return say('enter', 'Go in when you are ready', doors.find(({ way }) => way === 'in'));
  if (facts.season && me.parcels > 0 && stations.length > 0) {
    return say('parcels', `Open your ${me.parcels === 1 ? 'Parcel' : 'Parcels'} at the mail slot`, stations.find(({ station }) => station === 'mail'));
  }
  if (facts.season?.contracts.length === 1) {
    const [{ kind, place }] = facts.season.contracts;
    return say('go-on', kind === 'rest' ? `Go through to ${thePlace(place)}` : `${sentence(thePlace(place))} is next`, doors.find(({ way }) => way === 'out'));
  }
  if (facts.season?.contracts.length > 0 && stations.length > 0) return say('sign', 'Rest and shop, then pick a door');
  if (facts.season?.contracts.length > 0) return say('sign', 'Pick a door and sign for it'); // Which one is nobody's to point at.
  if (facts.season) return say('way-out', 'Go through the last door', doors.find(({ way }) => way === 'out'));
  if (exit?.state === 'cleared') return say('stairs', contestants.length > 1 ? 'Take the stairs, together' : 'Take the stairs', stairs);

  const seen = new Set(rooms.filter((room) => room.seen).map(({ id }) => id));
  const stationOf = (station) => nearest(me, stations.filter((entry) => entry.station === station && seen.has(entry.roomId)));
  // Who clears a room unsigned has seen the desk and thought better of it.
  const begun = rooms.some(({ state }) => state === 'cleared');
  const careers = floorNumber > 1 && !me.cls && !begun ? stationOf('careers') : null;
  if (careers) return say('careers', 'Sign for a class at the Career Fair desk', careers);
  if (keyAt) return say('take', 'Pick up the key', keyAt);
  const cot = me.unspent > 0 ? stationOf('cot') : null;
  const points = () => say('points', `Spend your ${me.unspent === 1 ? 'point' : 'points'} at the cot`, cot);
  if (cot && gap(me, cot) < POINTS.near) return points();
  const lockedDoor = exit && doors.find(({ roomId, locked }) => roomId === exit.id && locked);
  if (hasKey && lockedDoor) return say('unlock', 'Open the locked door', lockedDoor);
  if (exit?.seen) return say('boss', boss?.name ? `Beat ${theOne(boss.name)}` : 'Clear the last room', doorTo(exit));
  // Left alone, a room is unseen again, but its door stays unlocked.
  const lastDoor = exit && !lockedDoor ? doorTo(exit) : null;
  if (lastDoor) return say('enter', 'Go through the door you unlocked', lastDoor);
  const mail = me.parcels > 0 || me.offers > 0 ? stationOf('mail') : null;
  if (mail && !me.parcels) return say('sponsors', 'Choose a sponsor at the mail slot', mail);
  if (mail) return say('parcels', `Collect your ${me.parcels === 1 ? 'Parcel' : 'Parcels'} at the mail slot`, mail);
  if (cot && me.unspent >= POINTS.many) return points();

  if (keyRoom?.seen && keeper?.name) return say('keeper', `Beat ${theOne(keeper.name)}. It has the key`, doorTo(keyRoom));

  const toClear = rooms.filter(({ state }) => state === 'unseen' || state === 'hold').map(({ id }) => id);
  const nextDoor = nearest(me, doors.filter(({ roomId, locked }) => toClear.includes(roomId) && !locked));
  if (!begun) return say('first', 'Clear a room. Any door will do', nextDoor);
  return say('key', 'Find the key. Somebody on this floor has it', nextDoor);
}
