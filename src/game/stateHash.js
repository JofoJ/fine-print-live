// The whole state of a sim as plain data, and a short hash of it. Two sims with
// the same hash are in the same state, and will stay so given the same Intents.

/**
 * Each system describes itself; what no system owns is added here. Without the `walls` it leaves out the colliders
 * and the grid of the ground, which on a large floor are most of the state and most of the work.
 */
export function snapshotSim(sim, { walls = true } = {}) {
  const { game, collision, combat, fields, rooms, shortcuts, perks, sponsors, people, pickups, placed, loot, gearPowers, oddPerks, fullHouse, gearDrops, segments, neighbours, ai, floor } = sim;
  const { navGrid } = floor;
  return {
    game: game.snapshot(),
    combat: combat.snapshot(),
    fields: fields.snapshot(),
    rooms: rooms.snapshot(),
    shortcuts: shortcuts.snapshot(),
    perks: perks.snapshot(),
    sponsors: sponsors.snapshot(),
    people: people.snapshot(),
    pickups: pickups.snapshot(),
    placed: placed.snapshot(),
    loot: loot.snapshot(),
    gearPowers: gearPowers.snapshot(),
    oddPerks: oddPerks.snapshot(),
    fullHouse: fullHouse.snapshot(),
    gearDrops: gearDrops.snapshot(),
    segments: segments.snapshot(),
    neighbours: neighbours.snapshot(),
    ai: ai.snapshot(),
    checkpoints: sim.checkpoints?.snapshot() ?? null,
    floor: {
      fixture: floor.fixture,
      time: floor.time,
      stairsHold: floor.stairsHold,
      dummies: floor.dummies.map((dummy) => ({ ...dummy })),
      chestCells: [...floor.chestCells].map(([chestId, cells]) => [chestId, cells.map((cell) => ({ ...cell }))]),
      interactables: floor.interactables.snapshot(),
      enemies: floor.enemies.snapshot(),
      traps: floor.traps.snapshot(),
      // Doors and chests change both of these as they open. The order of the
      // colliders counts: a body is pushed out of them one after another.
      ...(walls && {
        colliders: collision.colliders.map((collider) => ({ ...collider })),
        navGrid: {
          blocked: navGrid.blocked.join(''),
          hazardCost: Array.from(navGrid.hazardCost),
        },
      }),
    },
  };
}

/** 32-bit FNV-1a, as 8 hex characters. */
export function fnv1a(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function hashSim(sim) {
  return fnv1a(JSON.stringify(snapshotSim(sim)));
}
