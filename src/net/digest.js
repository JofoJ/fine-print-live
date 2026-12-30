// What two browsers compare to know they are in the same state.

import { fnv1a, snapshotSim } from '../game/stateHash.js';

/**
 * The whole state as text, and its hash. Left out is what is each page's own: whom it
 * follows, which room that one is in, how long its keys have been idle, and the bot, which
 * plays nobody in a game for two. No rule reads them. The walls are only counted and the
 * cost of the ground left out: they are most of the state, and change only with a door or a crate.
 */
export function sharedState(sim) {
  const { ai, ...state } = snapshotSim(sim);
  const { localId, currentRoom, controlIdleSeconds, ...game } = state.game;
  const { colliders, navGrid, ...floor } = state.floor;
  const text = JSON.stringify({ ...state, game, floor: { ...floor, colliders: colliders.length, blocked: navGrid.blocked } });
  return { text, hash: fnv1a(text) };
}

const PARTS = ['contestants', 'monsters', 'chance', 'floor'];
const view = new DataView(new ArrayBuffer(8));

/** Mix a number into a hash by its every bit. */
function mix(hash, value) {
  view.setFloat64(0, value);
  return Math.imul(Math.imul(hash ^ view.getInt32(0), 16777619) ^ view.getInt32(4), 16777619);
}

/** A few numbers of each part of the state, cheap enough for every tick, to find where two games first differ. */
export function digestSim({ game, floor, pickups, loot, fields }) {
  let contestants = 1;
  for (const { body, cooldowns } of game.contestants) {
    for (const value of [body.x, body.z, body.facing, body.hp, body.mp, body.stamina]) contestants = mix(contestants, value);
    for (const id in cooldowns) contestants = mix(contestants, cooldowns[id]);
  }
  let monsters = 1;
  for (const { x, z, hp, facing } of floor.enemies.enemies.values()) {
    for (const value of [x, z, hp, facing]) monsters = mix(monsters, value);
  }
  let chance = 1;
  for (const { rng } of [game, floor.enemies, floor.traps, pickups, loot]) chance = mix(chance, rng?.state ?? 0);
  let rest = 1;
  for (const value of [game.hitPause, game.contestants.length, pickups.coins.length, floor.interactables.doors.length]) rest = mix(rest, value);
  for (const { openProgress } of floor.interactables.doors) rest = mix(rest, openProgress);
  return [contestants, monsters, chance, rest].map((hash) => (hash >>> 0).toString(36)).join(',');
}

/** The first tick at which two traces differ, and in what, or null. A trace is `first|digest digest ...`. */
export function firstDifference(mine, theirs) {
  const read = (trace) => {
    const [first, digests] = trace.split('|');
    return new Map(digests.split(' ').map((digest, index) => [Number(first) + index, digest]));
  };
  const other = read(theirs);
  for (const [tick, digest] of read(mine)) {
    if (!other.has(tick) || other.get(tick) === digest) continue;
    const theirParts = other.get(tick).split(',');
    return { tick, parts: PARTS.filter((name, index) => digest.split(',')[index] !== theirParts[index]) };
  }
  return null;
}
