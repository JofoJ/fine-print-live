// What to do next, in one line, for one contestant. Everything here is read from the state
// and nothing is kept, so it is the same on every screen and after a descent. It never
// gives away a room nobody has seen: not where the key is, nor who is behind the locked door.

import { isBillFull, placesWon } from './billing.js';
import { GOALS } from './content/live/goals.js';
import { SPONSORS } from './content/live/sponsors.js';
import { contractDue, deskFloor } from './careers.js';
import { BILLING_TUNING } from './content/live/billing.js';
import { GANGS, TURF_TUNING } from './content/live/gangs.js';
import { segmentWords } from './content/live/segments.js';
import { isKnown } from './rooms.js';
import { countFor } from './shortcuts.js';
import { noticeCard } from './holding.js';
import { adviceOn } from './turf.js';
import { perksOf } from './subscriberPerks.js';

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nearest = (from, things) => things.reduce((best, thing) => (best && gap(from, best) <= gap(from, thing) ? best : thing), null);
/** The same of a place. */
const thePlace = (name) => (/^the /i.test(name) ? theOne(name) : `the ${name}`);
/** Where a way in is come to from a point: a door's middle, or the nearest of an edge that is walked over. */
function wayIn(from, door) {
  if (!door.edge) return door;
  const half = Math.max(0, door.width / 2 - 1);
  const near = (value, middle) => Math.max(middle - half, Math.min(middle + half, value));
  return { ...door, ...(door.orientation === 'vertical' ? { z: near(from.z, door.z) } : { x: near(from.x, door.x) }) };
}
const at = (thing) => (thing ? { x: thing.x, z: thing.z } : null);
/** "the Lifeguard", whether or not its name has a "The" of its own. */
const theOne = (name) => (PLAIN_NAMES.has(name) ? name : `the ${name.replace(/^the /i, '')}`);
/** Bosses who go without one. */
const PLAIN_NAMES = new Set(['Life Support', 'Mission Control']);
/** A name as it is in the middle of a sentence: "the Wash", but "Chop Row". */
const inLine = (name) => name.replace(/^The /, 'the ');

const sentence = (text) => text[0].toUpperCase() + text.slice(1);

/** A cot this near, in metres, is worth a word for any points at all; from further off it takes this many. */
const POINTS = Object.freeze({ near: 9, many: 6 });
/** Whoever is further than this from the rack has walked on. */
const RACK_NEAR = 5;

const NUMBERS = Object.freeze(['no', 'one', 'two', 'three', 'four', 'five']);

/** What there is to do about the running order: how many places are won, and where the other show goes next, if it goes anywhere. */
function billWords({ won, isOut, next }) {
  const count = `You have ${won} of ${BILLING_TUNING.needed}`;
  if (next === null) return `Win a place back from them. ${count}`;
  return `Win places. ${count}. ${isOut ? 'Their crew sits this one out' : `They go to ${inLine(next)} next`}`;
}

/** The way up to the last room of a floor that gangs hold, and how many of them have somebody there. */
const towerWords = (gangs) => `The tower is unsealed. ${gangs ? `${gangs} ${gangs === 1 ? 'gang still guards' : 'gangs still guard'} it` : 'Go on up'}`;

/**
 * What `adviceOn` a turf war comes to in names: { leader, blocks: [{ roomId, name }] }, or null. There is
 * none while he is being fought or once he is beaten, and he may be gone from a fight that is still on.
 */
function adviceFor(game, dungeon, { rooms, enemies }) {
  const advice = adviceOn(game, dungeon.exitRoomId);
  if (!advice || !['unseen', 'hold'].includes(rooms[advice.roomId].state)) return null;
  const leader = [...enemies.enemies.values()].find(({ boss, roomId }) => boss && roomId === advice.roomId);
  return leader ? { leader: leader.bossName ?? leader.name, blocks: advice.blocks.map((roomId) => ({ roomId, name: dungeon.rooms[roomId].name })) } : null;
}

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
  const offer = interactables.offers.find(({ roomId }) => interactables.mayTake(roomId, contestantId));
  return offer ? { ...at(offer), from: offer.from, what: offer.skillId ? 'skill' : 'Upgrade' } : null;
}

/** The parts of a sim an objective goes by, as plain data. */
export function objectiveFacts(sim, contestantId = sim.game.localId) {
  const { game, floor, rooms, pickups } = sim;
  const { dungeon, interactables, enemies } = floor;
  // What is round the last room opens with the key room, and is nothing to count.
  const shut = sim.shortcuts?.shortcuts.find(({ roomId, open }) => roomId !== undefined && roomId !== dungeon.exitRoomId && !open) ?? null;
  return {
    season: game.season && { backstage: Boolean(game.season.backstage), goal: rooms.rooms[0].goal && { ...rooms.rooms[0].goal }, reward: { ...game.season.contract.reward }, contracts: game.season.contracts.map(({ reward }) => ({ ...reward })), choosing: deskFor(interactables, contestantId) },
    playing: game.gameState === 'playing' && !game.sandbox && Boolean(dungeon),
    hasKey: game.hasKey,
    keyAt: at(pickups.key),
    contestants: game.contestants.map(({ id, body, sheet }) => ({
      id, x: body.x, z: body.z, dead: body.dead, parcels: sheet.parcels.length, offers: sheet.offers.length, unspent: sheet.unspent, perks: perksOf(sheet).waiting, cls: sheet.cls, contract: contractDue(sheet, deskFloor(game)),
    })),
    contestantId,
    segment: game.segment ? { goal: segmentWords(game.segment.id, game.floorNumber).goal, spot: at(game.segment.mark ?? game.segment.spot) } : null,
    rooms: rooms.rooms.map((room) => ({ id: room.id, state: room.state, seen: isKnown(room), role: dungeon.rooms[room.id].role, ...(room.shut && { shut: true }) })),
    permit: shut && { name: shut.name, needs: shut.needs, count: countFor(shut, rooms.rooms) },
    doors: interactables.doors.map(({ id, roomId, x, z, locked, collider, way, edge = false, width, orientation }) => ({
      id, roomId, x, z, locked, shut: Boolean(collider), way, ...(edge ? { edge, width, orientation } : {}),
    })),
    stations: interactables.stations.filter(({ closed }) => !closed).map(({ station, roomId, x, z }) => ({ station, roomId, x, z })),
    stairs: at(interactables.stairs),
    turf: game.turf ? {
      gangs: Object.values(game.turf.gangs).filter(({ broken }) => !broken).length,
      advice: adviceFor(game, dungeon, rooms),
      held: game.turf.blocks.filter(({ holder }) => holder === 'contestants').length,
      raid: game.turf.raid && { roomId: game.turf.raid.roomId, room: dungeon.rooms[game.turf.raid.roomId].name, gang: GANGS[game.turf.raid.gang].name, left: game.turf.raid.left },
    } : null,
    notice: noticeCard(game, dungeon),
    billing: game.billing && {
      won: placesWon(game.billing), isFull: isBillFull(game.billing), isOut: game.billing.out > 0,
      next: game.billing.van.to === null ? null : dungeon.rooms[game.billing.van.to].name,
      toWin: game.billing.places.filter(({ by }) => by !== 'ours').map(({ roomId }) => roomId),
    },
    rack: interactables.offers.filter(({ rack, roomId }) => rack && interactables.mayTake(roomId, contestantId)).map(at),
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
  const { playing, contestants, contestantId, rooms, doors, stations, monsters, hasKey, keyAt, stairs, rack = [], permit = null, notice = null, billing = null } = facts;
  const me = contestants.find(({ id }) => id === contestantId);
  if (!playing || !me) return null;
  const say = (id, text, target = null) => ({ id, text, target: at(target) });
  const inRoom = (room, test) => monsters.find((monster) => monster.roomId === room?.id && test(monster)) ?? null;
  const nearestDoor = (some) => nearest(me, some.map((door) => wayIn(me, door)));
  const doorTo = (room) => nearestDoor(doors.filter(({ roomId }) => roomId === room.id));
  const isOpen = (room) => doors.some(({ roomId, edge }) => edge && roomId === room.id);
  const exit = rooms.find(({ role }) => role === 'exit');
  const keyRoom = rooms.find(({ role }) => role === 'key');
  const boss = inRoom(exit, (monster) => monster.boss);
  const keeper = inRoom(keyRoom, (monster) => monster.hasKey);

  if (me.dead) return say('down', 'You are down. You get up when the fight is over');

  const live = rooms.find(({ state }) => state === 'live');
  if (live && facts.segment) return say('segment', facts.segment.goal, facts.segment.spot);
  if (live) {
    const star = facts.season && inRoom(live, (monster) => monster.boss);
    if (star?.name) return say('boss', `Beat ${theOne(star.name)}`);
    if (live === exit && boss?.name) return say('boss', `Beat ${theOne(boss.name)}`);
    if (live === keyRoom && keeper?.name && !hasKey) return say('keeper', `Beat ${theOne(keeper.name)}. It has the key`);
    const goal = facts.season && goalLine(facts.season.goal, monsters.map(({ kind }) => kind));
    if (goal) return say('goal', goal);
    if (facts.season) return say('fight', `Clear this room for ${rewardFor(facts.season.reward)}`);
    if (isOpen(live)) return say('fight', 'Clear this ground. The Curtain comes down when you do');
    return say('fight', 'Clear this room. The doors open when you do');
  }
  if (facts.season?.backstage) return say('backstage', 'Pick a mark, then a door');
  if (facts.season?.choosing) {
    const { from, what } = facts.season.choosing;
    return say('choose', from ? `Hear the offer from ${SPONSORS[from].short.replace(/^The /, 'the ')}` : `Pick one ${what} at the desk`, facts.season.choosing);
  }
  if (facts.season && rooms[0].state === 'hold') return say('enter', 'Go in when you are ready', doors.find(({ way }) => way === 'in'));
  if (facts.season && me.parcels > 0 && stations.length > 0) {
    return say('parcels', `Open your ${me.parcels === 1 ? 'Parcel' : 'Parcels'} at the mail slot`, stations.find(({ station }) => station === 'mail'));
  }
  if (facts.season && me.perks > 0 && stations.length > 0) {
    return say('perks', `Pick ${me.perks === 1 ? 'a perk' : `${me.perks} perks`} at the cot`, stations.find(({ station }) => station === 'cot'));
  }
  if (facts.season?.contracts.length === 1) {
    const [{ kind, place }] = facts.season.contracts;
    return say('go-on', kind === 'rest' ? `Go through to ${thePlace(place)}` : `${sentence(thePlace(place))} is next`, doors.find(({ way }) => way === 'out'));
  }
  if (facts.season?.contracts.length > 0 && stations.length > 0) return say('sign', 'Rest and shop, then pick a door');
  if (facts.season?.contracts.length > 0) return say('sign', 'Pick a door and sign for it'); // Which one is nobody's to point at.
  if (facts.season) return say('way-out', 'Go through the last door', doors.find(({ way }) => way === 'out'));
  if (exit?.state === 'cleared') return say('stairs', contestants.length > 1 ? 'Take the stairs, together' : 'Take the stairs', stairs);

  // It counts down by fives, as whoever has it read to them hears it each time it changes.
  const { turf = null } = facts;
  if (turf?.raid) {
    return say('raid', `${turf.raid.gang} want ${turf.raid.room}. Be there in ${Math.max(5, Math.ceil(turf.raid.left / 5) * 5)} s`, doorTo(rooms.find(({ id }) => id === turf.raid.roomId)));
  }

  if (notice) {
    const left = `${Math.max(5, Math.ceil(notice.left / 5) * 5)} s`;
    const come = notice.greens.find((green) => green.at);
    if (come) return say('notice', `Go back to ${inLine(come.name)} in ${left}`, doorTo({ id: come.roomId }));
    // Whichever the neighbours cannot hold, and the nearer of two that are alike.
    const short = notice.greens.filter(({ manned }) => !manned);
    const door = nearestDoor(doors.filter(({ roomId }) => (short.length > 0 ? short : notice.greens).some((green) => green.roomId === roomId)));
    return say('notice', `Stand on ${notice.greens.map(({ name }) => inLine(name)).join(' or ')}: ${left}`, door);
  }

  const seen = new Set(rooms.filter((room) => room.seen).map(({ id }) => id));
  const stationOf = (station) => nearest(me, stations.filter((entry) => entry.station === station && seen.has(entry.roomId)));
  // Who clears a room unsigned has seen the desk and thought better of it.
  const begun = rooms.some(({ state }) => state === 'cleared');
  const weapon = begun ? null : nearest(me, rack);
  if (weapon && gap(me, weapon) < RACK_NEAR) return say('rack', 'Choose a weapon, or walk on with your fists', weapon);
  const careers = (!me.cls || me.contract === 'second') && !begun ? stationOf('careers') : null;
  if (careers) return say('careers', me.cls ? 'The Career Fair desk has a second contract for you' : 'Sign for a class at the Career Fair desk', careers);
  if (keyAt) return say('take', 'Pick up the key', keyAt);
  const cot = me.unspent > 0 ? stationOf('cot') : null;
  const points = () => say('points', `Spend your ${me.unspent === 1 ? 'point' : 'points'} at the cot`, cot);
  if (cot && gap(me, cot) < POINTS.near) return points();
  const lockedDoor = exit && doors.find(({ roomId, locked }) => roomId === exit.id && locked);
  // Two shows have the floor booked: neither the key nor their stage is any use before enough places are won.
  const isBilled = billing && !(billing.isFull && (!keyRoom || keyRoom.state === 'cleared'));
  if (hasKey && lockedDoor && !isBilled) return say('unlock', 'Open the locked door', lockedDoor);
  if (turf?.advice) {
    const { leader, blocks } = turf.advice;
    const door = nearest(me, doors.filter(({ roomId }) => blocks.some((block) => block.roomId === roomId)));
    return say('guards', `Take ${inLine(blocks.find(({ roomId }) => roomId === door.roomId).name)}. It costs ${inLine(leader)} a guard`, door);
  }
  if (exit?.seen && !isBilled) return say('boss', boss?.name ? `Beat ${theOne(boss.name)}` : 'Clear the last room', doorTo(exit));
  // Left alone, a room is unseen again, but its door stays unlocked.
  const lastDoor = exit && !lockedDoor ? doorTo(exit) : null;
  if (lastDoor && !isBilled) return say('enter', turf ? towerWords(turf.gangs) : billing ? 'Their stage is open. You are on' : 'Go through the door you unlocked', lastDoor);
  const mail = me.parcels > 0 || me.offers > 0 ? stationOf('mail') : null;
  if (mail && !me.parcels) return say('sponsors', 'Choose a sponsor at the mail slot', mail);
  if (mail) return say('parcels', `Collect your ${me.parcels === 1 ? 'Parcel' : 'Parcels'} at the mail slot`, mail);
  if (cot && me.unspent >= POINTS.many) return points();

  if (isBilled && !billing.isFull) return say('places', billWords(billing), nearestDoor(doors.filter(({ roomId }) => billing.toWin.includes(roomId))));

  if (keyRoom?.seen && !keyRoom.shut && keeper?.name) return say('keeper', `Beat ${theOne(keeper.name)}. It has the key`, doorTo(keyRoom));

  if (isBilled) return say('key', 'Your places are won. Somebody backstage has the key', doorTo(keyRoom));

  const toClear = rooms.filter(({ state, shut }) => !shut && (state === 'unseen' || state === 'hold')).map(({ id }) => id);
  const nextDoor = nearestDoor(doors.filter(({ roomId, locked }) => toClear.includes(roomId) && !locked));
  if (permit) return say('permit', `Clear any ${NUMBERS[permit.needs]} places to open ${permit.name}: ${permit.count}`, nextDoor);
  if (turf && !turf.held) return say('first', 'Take a block from a gang. Any gang will do', nextDoor);
  if (turf) return say('blocks', `Hold ${TURF_TUNING.needed} blocks to unseal the tower. You hold ${turf.held}`, nextDoor);
  if (!begun && nextDoor?.edge) return say('first', 'Clear a stretch of ground. Any will do', nextDoor);
  if (!begun) return say('first', 'Clear a room. Any door will do', nextDoor);
  return say('key', 'Find the key. Somebody on this floor has it', nextDoor);
}
