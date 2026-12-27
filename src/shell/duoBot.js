// For testing a game for two: the bot as a player at the keyboard (`?play=friend&ai=1`),
// and changes that both pages make on the same tick, so that they stay one game.

import { RNG } from '../core/rng.js';
import { attachRider } from '../game/riders.js';
import { AIController } from '../game/ai.js';
import { applySheet } from '../game/contestants.js';

/**
 * A function to run once for each Intent, after the keys are read. It writes one contestant's
 * Intent and is no part of the state, so what the bot keeps for itself goes on a stand-in for
 * the game, and the other page need not have one.
 */
export function createDuoBot(sim, contestant) {
  const game = Object.create(sim.game, { local: { value: () => contestant } });
  game.mode = 'attract';
  const ai = new AIController({
    game, getFloor: () => sim.floor, pickups: sim.pickups, collision: sim.collision, fields: sim.fields,
    seed: contestant.id,
  });
  return (dt) => {
    if (sim.game.gameState !== 'playing') return;
    game.goal = 'idle';
    ai.update(dt, sim.game.time);
  };
}

/**
 * `testAtTick({ tick, sheets, places, finish, cleared, doors, segment, crowd, signsAs })`, to be called on both pages with a tick
 * neither has reached. `sheets` and `places` are by contestant id: parts of a sheet, and
 * { x, z }. `finish` kills whatever lives in a room being fought in, and
 * `cleared` lists rooms to have been cleared already. `doors` opens every door. `segment` is { roomId, id }: that room is
 * cleared too, with the sign of that one up. `crowd` is { spots, roomId, rider }: monsters that walk
 * into it, the first with a rider. `signsAs` is the floor the Career Fair's desk is to go by.
 */
export function installTestAtTick(sim) {
  const { game, combat, rooms } = sim;
  const due = [];
  game.registerAction('testAtTick', (change) => {
    if (!(change.tick > game.tick + 1)) throw new RangeError(`Tick ${change.tick} has been, or is about to`);
    due.push(structuredClone(change));
  });
  const ctx = { game, combat, rooms, events: game.events };
  sim.onBeforeStep(() => {
    // A hit holds the clock for whoever is alone, and no rule runs on those ticks: what was due on one is made on the next that does.
    const now = due.filter(({ tick }) => tick <= game.tick);
    for (const change of now) due.splice(due.indexOf(change), 1);
    for (const { tick, sheets = {}, places = {}, finish = false, cleared = [], doors = false, segment = null, crowd = null, signsAs = null } of now) {
      if (signsAs !== null) game.signsAs = signsAs;
      if (doors) sim.floor.interactables.openAllDoors();
      for (const roomId of [...cleared, ...(segment ? [segment.roomId] : [])]) {
        Object.assign(rooms.byId(roomId), { state: 'cleared', seen: true });
        sim.floor.enemies.removeRoom(roomId);
        sim.floor.interactables.openRoom(roomId);
      }
      for (const contestant of game.contestants) {
        const { id, body, sheet } = contestant;
        if (sheets[id]) applySheet(ctx, contestant, { ...sheet, ...sheets[id] });
        if (places[id]) body.setPosition(places[id].x, places[id].z, body.facing);
      }
      if (segment) {
        rooms.byId(segment.roomId).entryDoorId = sim.floor.interactables.doors.find(({ roomId }) => roomId === segment.roomId).id;
        sim.segments.open(segment.roomId, segment.id);
      }
      if (crowd) {
        sim.floor.enemies.walkIn(crowd.roomId, crowd.spots, new RNG(tick));
        const first = [...sim.floor.enemies.enemies.values()].find(({ alive, roomId }) => alive && roomId === crowd.roomId);
        if (crowd.rider && first) attachRider(first, crowd.rider);
      }
      if (!finish) continue;
      for (const enemy of [...sim.floor.enemies.enemies.values()]) {
        if (!enemy.alive || !rooms.isLive(enemy)) continue;
        combat.hurt(enemy, { amount: 1e6, type: 'blunt', x: enemy.x + 1, z: enemy.z, knockback: 0 });
      }
    }
  });
}
