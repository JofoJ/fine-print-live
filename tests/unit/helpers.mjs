import assert from 'node:assert/strict';

import { ContestantBody } from '../../src/game/contestantBody.js';
import { createContestant } from '../../src/game/contestants.js';
import { SKILLS, hasId } from '../../src/game/content/index.js';
import { derive } from '../../src/game/derive.js';
import { segmentsOf } from '../../src/game/segments.js';
import { newSheet } from '../../src/game/sheet.js';
import { createSim } from '../../src/game/sim.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { newWorld, readSave, readSheet, saveOf } from '../../src/game/worldSave.js';

/** The empty practice room, with nothing refilled for free unless asked. */
export function practiceSim(options = {}) {
  return createSim({ seed: 'practice', fixture: true, sandbox: false, ...options });
}

/** A generated floor of six rooms. */
export function floorSim(options = {}) {
  return createSim({ seed: 'rooms', ...options });
}

/** The members of a saved world, as a page is given them. */
export const MEMBERS = ['Ana', 'Dov', 'Pip'].map((name, i) => ({
  number: i + 1, name, race: 'human', look: { body: i, color: i }, sheet: newSheet('human'),
}));

/** A game in a saved world: a new one with one member in it, unless given. */
export function worldSim({ world = newWorld('7'), members = MEMBERS.slice(0, 1), local: seat = 0 } = {}) {
  return createSim({ save: world, contestants: members, local: seat });
}

/** The game built again from the save of this one, or from another `save` of the same members, as it is after a trip to the server. */
export function reloaded(sim, save = saveOf(sim)) {
  const { world, members } = JSON.parse(JSON.stringify(save));
  return worldSim({
    world: readSave(world),
    members: members.map(({ number, sheet }, i) => {
      const { name, look } = sim.game.contestants[i];
      return { number, name, race: sheet.race, look, sheet: readSheet(sheet, sheet.race) };
    }),
    local: sim.game.contestants.indexOf(sim.game.local()),
  });
}

/** The ordinary rooms of a floor, in the order they are drawn. */
export const ordinaryRooms = (sim) => sim.floor.dungeon.rooms.filter(({ role, rank }) => role === 'combat' && !rank);

/** A saved world with everybody at the sign of this segment, the rooms before it just cleared. */
export function worldAtSign(id, { floor = 2, members = MEMBERS.slice(0, 1) } = {}) {
  const seed = Array.from({ length: 200 }, (_, i) => `sign-${i}`).find((each) => segmentsOf(each)[floor]?.id === id);
  const sim = worldSim({ world: { ...newWorld(seed), floor }, members });
  for (const room of ordinaryRooms(sim).slice(0, segmentsOf(seed)[floor].after)) clearRoom(sim, room.id);
  const { sign } = sim.floor.interactables;
  assert.equal(sign?.segment, id);
  for (const { body } of sim.game.contestants) {
    body.setPosition(sign.x, sign.z, 0);
    body.hurtInvuln = 1e6;
  }
  sim.pickups.clear();
  settle(sim);
  return sim;
}

/** Everybody presses Interact on one tick. */
export function pressTogether(sim) {
  for (const { intent } of sim.game.contestants) intent.interactPressed = true;
  settle(sim);
}

export function stepFor(sim, seconds) {
  const outcome = sim.game.act('advance', { seconds });
  assert.equal(outcome.ok, true, outcome.error);
}

/** The local contestant. */
export function local(sim) {
  return sim.game.local();
}

/** Press once: `press(sim, 'dodgePressed')`, or `press(sim, 'skillPressed', 2)`. */
export function press(sim, field, index) {
  const { intent } = local(sim);
  if (index === undefined) intent[field] = true;
  else intent[field][index] = true;
}

/** Stand somebody at the desk with what a cleared room of a season offers, and take one thing off it. */
export function takeOffer(sim, offer, contestant = local(sim)) {
  contestant.body.setPosition(offer.x, offer.z);
  contestant.intent.command = { type: 'takeOffer', offerId: offer.id };
  sim.game.step();
}

/** Give the local contestant these four slots, and know what is in them. */
export function withLoadout(sim, slots) {
  const me = local(sim);
  // Only the content's ids go on the sheet: a test's own skill is slotted and no more.
  const skills = Object.fromEntries(slots.filter((id) => hasId(SKILLS, id)).map((id) => [id, 0]));
  me.sheet = { ...me.sheet, skills, loadout: [...slots] };
  me.derived = derive(me.sheet);
}

/** An open room, 24 m across, with the contestant at the origin, facing +z. */
export function openRoom(sim) {
  sim.collision.clear();
  sim.collision.setBounds({ minX: -12, maxX: 12, minZ: -12, maxZ: 12 });
  local(sim).body.setPosition(0, 0, 0);
}

/** A dummy that lives through anything a test does to it, as the combatant itself. */
export function dummyAt(sim, x, z, hp = 600) {
  return sim.combat.byId(sim.combat.spawnDummy({ x, z, hp }).id);
}

/** Unit vector from a door into its room. */
export function inwardOf(sim, door) {
  const { cx, cz } = sim.floor.dungeon.rooms[door.roomId];
  return door.orientation === 'vertical'
    ? { x: Math.sign(cx - door.x), z: 0 }
    : { x: 0, z: Math.sign(cz - door.z) };
}

/** Another contestant, standing at a spot. */
export function joinAt(sim, id, x, z) {
  const { ctx } = local(sim).body;
  const body = new ContestantBody({ id, collision: sim.collision, ctx, events: sim.game.events, x, z });
  return sim.game.addContestant(createContestant({ id, body }));
}

/**
 * Stand the contestant in the corridor 0.8 m from a door of the room, the first unless
 * given, and press Interact. It has the key if the door needs one, and the permit if it is the edge of a last room on open ground.
 * Returns the door.
 */
export function openDoorOf(sim, roomId, door = sim.floor.interactables.doors.find((entry) => entry.roomId === roomId)) {
  const inward = inwardOf(sim, door);
  local(sim).body.setPosition(door.x - inward.x * 0.8, door.z - inward.z * 0.8, Math.atan2(inward.x, inward.z));
  if (door.locked) sim.game.hasKey = true;
  if (door.edge && roomId === sim.floor.dungeon.exitRoomId) sim.shortcuts.openRound(roomId);
  press(sim, 'interactPressed');
  sim.game.step();
  return door;
}

/** Take away what goes round ground that is shut until others are won: Ride Operations, on Floor 3. */
export function openPermits(sim) {
  for (const { roomId } of sim.shortcuts.shortcuts) if (roomId !== undefined) sim.shortcuts.openRound(roomId);
}

/** Open a door of the room and walk in, up to the step that brings the contestant inside. Returns the door. */
export function enterRoom(sim, roomId, door) {
  const { body, intent } = local(sim);
  const entry = openDoorOf(sim, roomId, door);
  const inward = inwardOf(sim, entry);
  for (let i = 0; i < 120 && sim.rooms.roomAt(body)?.id !== roomId; i += 1) {
    Object.assign(intent, { moveX: inward.x, moveZ: inward.z });
    sim.game.step();
  }
  Object.assign(intent, { moveX: 0, moveZ: 0 });
  assert.equal(sim.rooms.roomAt(body)?.id, roomId, 'the contestant never got in');
  return entry;
}

/** The living monsters of a room. */
export function monstersIn(sim, roomId) {
  return [...sim.floor.enemies.enemies.values()].filter((monster) => monster.alive && monster.roomId === roomId);
}

/** Kill every living monster of a room at once. A big slime leaves its halves for the next step. One that is out with the tide is brought in first. */
export function killMonsters(sim, roomId) {
  const under = monstersIn(sim, roomId).find(({ ebbed, under: left }) => ebbed && left > 0);
  if (under) { // It comes up in its next bed at once, or as what is left of it: perennial.js, helpings.js.
    under.under = 0;
    sim.game.step();
  } else if (monstersIn(sim, roomId).some(({ ebbed }) => ebbed)) {
    sim.tide.restore({ phase: 'high', clock: 1 });
    sim.game.step();
  }
  for (const monster of monstersIn(sim, roomId)) {
    sim.combat.hurt(monster, { amount: 1e6, type: 'blunt', x: monster.x, z: monster.z, bypassGuard: true });
  }
}

/** One step of the rules. A kill holds the clock for a moment first. */
export function settle(sim) {
  while (sim.game.hitPause > 0) sim.game.step();
  sim.game.step();
}

/** Enter the room and kill everything in it. */
export function clearRoom(sim, roomId, door) {
  enterRoom(sim, roomId, door);
  for (let i = 0; i < 5 && sim.rooms.byId(roomId).state !== 'cleared'; i += 1) {
    killMonsters(sim, roomId);
    sim.game.step();
  }
  assert.equal(sim.rooms.byId(roomId).state, 'cleared');
}

/** Send one command, step, and return its answer as { event, id, type, reason }, or undefined if there was none. */
export function send(sim, command, contestant = local(sim)) {
  const answers = [];
  const { events } = sim.game;
  const onDone = (answer) => answers.push({ event: 'commandDone', ...answer });
  const onRejected = (answer) => answers.push({ event: 'commandRejected', ...answer });
  events.on('commandDone', onDone);
  events.on('commandRejected', onRejected);
  contestant.intent.command = command;
  sim.game.step();
  events.off('commandDone', onDone);
  events.off('commandRejected', onRejected);
  assert.ok(answers.length <= 1, 'a command is answered once');
  return answers[0];
}

/** A station of the start room, of this kind. */
export function stationOf(sim, kind) {
  return sim.floor.interactables.stations
    .find(({ station, roomId }) => station === kind && roomId === sim.floor.dungeon.startRoomId);
}

/** Stand a contestant this far from a station of the start room, toward the room's middle. */
export function standAtStation(sim, kind, off = 1, { body } = local(sim)) {
  const { cx, cz } = sim.floor.dungeon.rooms[sim.floor.dungeon.startRoomId];
  const { x, z } = stationOf(sim, kind);
  const length = Math.hypot(cx - x, cz - z);
  body.setPosition(x + ((cx - x) / length) * off, z + ((cz - z) / length) * off);
}

/** The floors with segments and riders: all that are built but one with gangs, whose war is its show. */
export const showFloors = () => Object.keys(FLOORS).map(Number)
  .filter((floor) => !FLOORS[floor].build({ seed: 'show' }).rooms.some(({ gang }) => gang));
