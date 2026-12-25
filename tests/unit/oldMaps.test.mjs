// Worlds saved on Floors 1 to 3 as they were drawn at first, opened on the floors as they are
// drawn now. The rooms kept their names and moved, so what lay about lies somewhere else. Floor 3
// was a fairground with halls between its rooms, and is a town with the fair in the country round it.
// Floor 6 was the estate by itself, and is the same town with the estate on its hill.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { clearedEntry } from '../../src/game/record.js';
import { readSave, readSheet, saveOf } from '../../src/game/worldSave.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { MEMBERS, clearRoom, local, monstersIn, press, reloaded, stepFor, worldSim } from './helpers.mjs';

const V1 = JSON.parse(readFileSync(new URL('./saves/v1.json', import.meta.url)));

/** Where the rooms and halls were, as [x, z, width, depth], and how far somebody in the middle of the floor has come. */
const OLD = [
  {
    floor: 1,
    rooms: {
      'Entrance Lobby': [1, 1, 12, 9],
      'Cubicle Farm, Row A': [17, 1, 13, 10],
      'Cubicle Farm, Row B': [34, 1, 13, 10],
      Suggestions: [54, 1, 10, 10],
      'Open Plan': [42, 14, 14, 11],
      'Copy Room': [26, 14, 12, 10],
      'Conference Room B': [9, 14, 12, 10],
      'Break Room': [2, 27, 11, 10],
      'Records, Sub-Level': [17, 36, 12, 10],
      'Executive Wing, South': [35, 27, 13, 11],
      'Executive Wing, North': [52, 27, 12, 11],
      'The Performance Review': [51, 41, 14, 11],
      'The Corner Office': [31, 40, 15, 12],
    },
    halls: [
      [13, 5, 4, 3], [30, 5, 4, 3], [47, 5, 7, 2], [49, 7, 2, 7], [21, 18, 5, 2], [38, 18, 4, 2], [22, 20, 2, 17], [13, 31, 22, 2],
      [48, 31, 4, 2], [57, 38, 2, 3], [46, 45, 5, 2],
    ],
    cleared: [
      'Cubicle Farm, Row A', 'Cubicle Farm, Row B', 'Open Plan', 'Copy Room', 'Executive Wing, South', 'Executive Wing, North',
      'The Performance Review',
    ],
    safe: ['Entrance Lobby', 'Break Room'],
    keyRoom: 'The Performance Review',
    gone: ['desmond', 'gerald', 'temp'], // to the safe room, for what was cleared
    stayed: ['bettina'],
  },
  {
    floor: 2,
    rooms: {
      'Guest Services': [3, 22, 15, 12],
      'The Dining Room': [23, 22, 16, 12],
      'The Theater': [3, 3, 16, 14],
      'The Galley': [24, 5, 13, 11],
      'Deck 1, Cabins': [43, 6, 20, 10],
      'Interior Stateroom': [68, 5, 11, 9],
      'The Laundry': [44, 21, 12, 10],
      'The Pool Bar': [58, 20, 15, 12],
      'Adult Swim': [56, 37, 21, 17],
      'The Bridge': [29, 38, 20, 15],
    },
    halls: [[18, 27, 5, 2], [10, 17, 2, 5], [30, 16, 2, 6], [37, 10, 6, 2], [63, 10, 5, 2], [49, 16, 2, 5], [59, 16, 2, 4], [67, 32, 2, 5], [49, 45, 7, 2]],
    cleared: ['The Dining Room', 'The Galley', 'Deck 1, Cabins', 'The Pool Bar', 'Adult Swim'],
    safe: ['Guest Services', 'Interior Stateroom'],
    keyRoom: 'Adult Swim',
    gone: ['f2_lobster', 'f2_winner'],
    stayed: ['f2_stowaway'],
  },
  {
    floor: 3,
    rooms: {
      'The Career Fair': [3, 37, 17, 12],
      'The Midway': [2, 19, 20, 13],
      'The Livestock Barn': [5, 1, 14, 13],
      'Food Row': [27, 18, 19, 11],
      'First Aid': [31, 4, 11, 9],
      'The Hall of Mirrors': [51, 1, 16, 10],
      'The Carousel': [51, 15, 17, 17],
      'Ride Operations': [50, 37, 19, 16],
      'The Big Top': [24, 35, 20, 18],
    },
    halls: [
      [59, 11, 2, 4], [61, 12, 1, 2], [36, 13, 2, 5], [11, 14, 2, 5], [13, 15, 1, 2], [22, 23, 5, 2], [46, 23, 5, 2], [24, 25, 1, 1],
      [11, 32, 2, 5], [59, 32, 2, 5], [13, 34, 1, 1], [46, 46, 1, 1], [44, 44, 6, 2],
    ],
    cleared: ['The Midway', 'The Livestock Barn', 'Food Row', 'The Carousel', 'The Hall of Mirrors', 'Ride Operations'],
    safe: ['The Career Fair', 'First Aid'],
    keyRoom: 'Ride Operations',
    thin: 2, // It takes four times as long to make as the others, so fewer spots are tried.
    gone: [],
    stayed: ['f3_carny', 'haven_innkeeper'],
  },
  {
    floor: 6,
    rooms: {
      'The Gatehouse': [30, 46, 16, 11],
      'The Topiary Garden': [28, 28, 20, 14],
      'The Cul-de-Sac': [6, 28, 18, 14],
      "Wizards' Row": [52, 29, 14, 12],
      'The Moat Walk': [26, 12, 24, 11],
      'The Show Castle': [5, 8, 17, 14],
      'The Shared Crypt': [54, 10, 16, 13],
      'The Clubhouse': [74, 11, 12, 10],
      'The Drawbridge': [71, 27, 19, 13],
      'The Great Hall': [69, 44, 24, 19],
    },
    halls: [
      [37, 42, 2, 4], [24, 34, 4, 2], [48, 34, 4, 2], [37, 23, 2, 5], [13, 22, 2, 6], [22, 16, 4, 2], [50, 16, 4, 2], [59, 23, 2, 6],
      [70, 15, 4, 2], [79, 21, 2, 6], [80, 40, 2, 4],
    ],
    cleared: [
      'The Topiary Garden', 'The Cul-de-Sac', "Wizards' Row", 'The Moat Walk', 'The Show Castle', 'The Shared Crypt', 'The Drawbridge',
    ],
    safe: ['The Gatehouse', 'The Clubhouse'],
    towns: ['Lesser Haven', 'The Lower Town', 'The Toll House'], // which are safe as well, and were not on the old map
    keyRoom: 'The Drawbridge',
    thin: 2,
    hasWaysBack: false,
    gone: [],
    stayed: ['f6_gatekeeper', 'f6_lapsed_paladin'],
  },
];

/** Every spot of a room or a hall, so far apart. */
function spotsOf([x, z, width, depth], room, apart = 0.5) {
  const spots = [];
  for (let atX = x + 0.5; atX < x + width; atX += apart) {
    for (let atZ = z + 0.5; atZ < z + depth; atZ += apart) spots.push({ room, x: atX, z: atZ });
  }
  return spots;
}

/** A world of version 1 in the middle of an old floor, with these things changed, as somebody comes back to it. */
function comeBack({ floor, cleared, safe }, changes = {}) {
  const world = readSave({
    ...V1.world, floor, rooms: cleared, safeRooms: safe, crates: [cleared[1]], offers: [], gold: [], items: [], key: null, cots: [], segment: null,
    beaten: [], ...changes,
  });
  assert.ok(world);
  return worldSim({ world, members: [{ ...MEMBERS[2], sheet: readSheet(V1.sheet, 'human') }] });
}

/**
 * Where somebody can walk to from where they stand, once the gates have had their first step: `isNear(spot, within)` says
 * whether they get so near to a spot. With `wonOnly` they go through no room that is still to be fought in.
 */
function walkFrom(sim, { wonOnly = false } = {}) {
  const { navGrid } = sim.floor;
  const { body } = local(sim);
  const isOpen = ({ ix, iz }) => {
    if (navGrid.isBlocked(ix, iz)) return false;
    const room = wonOnly && sim.rooms.roomAt(navGrid.cellToWorld(ix, iz));
    return !room || ['safe', 'cleared'].includes(room.state);
  };
  const around = ({ x, z }, within) => {
    const [from, to] = [navGrid.worldToCell(x - within, z - within), navGrid.worldToCell(x + within, z + within)];
    const cells = [];
    for (let iz = from.iz; iz <= to.iz; iz += 1) {
      for (let ix = from.ix; ix <= to.ix; ix += 1) {
        const at = navGrid.cellToWorld(ix, iz);
        if (Math.hypot(at.x - x, at.z - z) < within) cells.push({ ix, iz });
      }
    }
    return cells;
  };
  const way = around(body, 1).filter(isOpen);
  const seen = new Set(way.map(({ ix, iz }) => navGrid.index(ix, iz)));
  assert.ok(way.length > 0);
  for (const { ix, iz } of way) {
    for (const next of [{ ix: ix + 1, iz }, { ix: ix - 1, iz }, { ix, iz: iz + 1 }, { ix, iz: iz - 1 }]) {
      const index = navGrid.index(next.ix, next.iz);
      if (seen.has(index) || !isOpen(next)) continue;
      seen.add(index);
      way.push(next);
    }
  }
  return (spot, within) => around(spot, within).some(({ ix, iz }) => seen.has(navGrid.index(ix, iz)));
}

const roomNamed = (sim, name) => sim.floor.dungeon.rooms.find((room) => room.name === name);
const said = ({ x, z }) => `at ${x}, ${z}`;
/** The middle of a cell of the grid can be this much farther off than the nearest place to stand. */
const CELL = 0.36;

for (const old of OLD) {
  const { floor, rooms, halls, cleared, keyRoom, thin = 1, hasWaysBack = true } = old;

  test(`floor ${floor}: rooms won on the old map are won, open and on the record, and the ways back stand open`, () => {
    const sim = comeBack(old);
    const opened = [];
    sim.game.events.on('shortcutOpened', ({ shortcutId }) => opened.push(shortcutId));
    sim.game.step();
    for (const name of Object.keys(rooms)) {
      const { id } = roomNamed(sim, name);
      const isWon = cleared.includes(name);
      assert.equal(sim.rooms.byId(id).state === 'cleared', isWon, name);
      if (!isWon) continue;
      assert.equal(monstersIn(sim, id).length, 0, name);
      assert.ok(sim.floor.interactables.doors.filter(({ roomId }) => roomId === id).every(({ collider }) => !collider), name);
    }
    assert.deepEqual(sim.game.clearedRooms.map((id) => sim.floor.dungeon.rooms[id].name).sort(), [...cleared, ...old.safe, ...(old.towns ?? [])].sort());
    assert.deepEqual([...saveOf(sim).world.rooms].sort(), [...cleared].sort());
    assert.deepEqual(sim.game.record, cleared.map((name) => clearedEntry(floor, name)).sort());
    const { shortcuts } = sim.shortcuts;
    assert.equal(shortcuts.length > 0, hasWaysBack);
    assert.ok(shortcuts.every(({ open }) => open));
    assert.deepEqual(opened, []);
    const isNear = walkFrom(sim, { wonOnly: true });
    for (const name of [...cleared, ...old.safe]) {
      const { cx, cz } = roomNamed(sim, name);
      assert.ok(isNear({ x: cx, z: cz }, 4), name);
    }
    for (const { id, doors } of shortcuts) for (const door of doors) assert.ok(isNear(door, 1), id);
  });

  test(`floor ${floor}: with one room won on the old map, the ways back are still shut`, () => {
    const sim = comeBack({ ...old, cleared: cleared.slice(0, 1) }, { crates: [] });
    sim.game.step();
    assert.ok(sim.shortcuts.shortcuts.every(({ open }) => !open));
  });

  test(`floor ${floor}: whoever goes to the safe room is there, and the others are at their posts`, () => {
    const sim = comeBack(old);
    const { safeRoomId } = sim.floor.dungeon;
    sim.game.step();
    const isNear = walkFrom(sim, { wonOnly: true });
    const roomOf = (id) => {
      const speaker = sim.floor.interactables.speakers.find((each) => each.id === id);
      return [speaker, sim.rooms.roomAt(speaker)?.id];
    };
    for (const id of old.gone) {
      const [speaker, roomId] = roomOf(id);
      assert.equal(roomId, safeRoomId, id);
      assert.ok(isNear(speaker, 1.2 + CELL), id);
    }
    for (const id of old.stayed) assert.notEqual(roomOf(id)[1], safeRoomId, id);
  });

  test(`floor ${floor}: gold and items that lay anywhere on the old map can all be fetched`, () => {
    const lying = [...cleared.flatMap((name) => spotsOf(rooms[name], name)), ...halls.flatMap((hall) => spotsOf(hall, null))];
    const sim = comeBack(old, {
      gold: lying.map((at) => ({ ...at, value: 1, owner: null })), items: lying.map((at) => ({ ...at, itemId: 'stale_bagel' })),
    });
    const { pickups } = sim;
    const kinds = [[pickups.coins, pickups.magnetRadius], [pickups.items, pickups.itemMagnetRadius]]
      .map(([things, reach]) => [things.map(({ x, z }) => ({ x, z })), reach]);
    pickups.clear();
    sim.game.step();
    // What lay in a won room can be had by way of won rooms alone. A hall may be beyond one that is not.
    const [overWon, overAll] = [walkFrom(sim, { wonOnly: true }), walkFrom(sim)];
    for (const [things, reach] of kinds) {
      assert.equal(things.length, lying.length);
      things.forEach((at, i) => {
        const { room } = lying[i];
        assert.ok((room ? overWon : overAll)(at, reach + CELL), `${room ?? 'a hall'}, ${said(lying[i])}: now ${said(at)}`);
        if (room) assert.equal(sim.rooms.roomAt(at)?.id, roomNamed(sim, room).id);
      });
    }
  });

  test(`floor ${floor}: the key can be reached wherever it lay in its old room`, () => {
    let isNear = null;
    for (const at of [...spotsOf(rooms[keyRoom], keyRoom, 2.5 * thin), { room: null, x: halls.at(-1)[0] + 0.5, z: halls.at(-1)[1] + 0.5 }]) {
      const sim = comeBack(old, { key: at });
      const { x, z } = sim.pickups.key;
      assert.equal(sim.game.hasKey, false);
      assert.ok(sim.collision.isFree(x, z, 0.26, { as: 'contestant' }), said(at));
      sim.game.step();
      isNear ??= walkFrom(sim, { wonOnly: true });
      assert.ok(isNear({ x, z }, 1.15), `${said(at)}: now ${said({ x, z })}`);
      if (at.room) assert.equal(sim.rooms.roomAt({ x, z })?.id, roomNamed(sim, keyRoom).id);
    }
  });

  test(`floor ${floor}: a sign up in an old room is up in the same one, where it can be walked to`, () => {
    let isNear = null;
    for (const name of cleared.filter((each) => each !== keyRoom)) {
      for (const { x, z } of spotsOf(rooms[name], name, 4 * thin)) {
        const sign = { id: 'liability', room: name, x, z, closedTo: [] };
        const sim = comeBack(old, { segment: { offered: true, lien: false, signed: [], sign } });
        const now = sim.floor.interactables.sign;
        assert.equal(sim.rooms.roomAt(now)?.id, roomNamed(sim, name).id);
        assert.ok(sim.collision.isFree(now.x, now.z, 0.3, { as: 'contestant' }));
        sim.game.step();
        isNear ??= walkFrom(sim, { wonOnly: true });
        assert.ok(isNear(now, 1), `${name}, ${said({ x, z })}`);
      }
    }
  });

  test(`floor ${floor}: a world saved on the old map can be played to the end of the floor`, () => {
    const [x, z] = rooms[keyRoom];
    const [signRoom] = cleared;
    const [signX, signZ] = rooms[signRoom];
    const sim = comeBack(old, {
      key: { room: keyRoom, x: x + 1.5, z: z + 1.5 },
      gold: [{ room: cleared[1], x: rooms[cleared[1]][0] + 2, z: rooms[cleared[1]][1] + 5, value: 5, owner: 3 }],
      items: [{ room: null, x: halls[0][0] + 0.5, z: halls[0][1] + 0.5, itemId: 'stale_bagel' }],
      segment: { offered: true, lien: false, signed: [], sign: { id: 'liability', room: signRoom, x: signX + 3, z: signZ + 5, closedTo: [] } },
    });
    assert.equal(sim.floor.interactables.offers.length, 0, 'no second free weapon');
    sim.game.step();
    // Saved in the new form and opened again, it is the same.
    assert.deepEqual(saveOf(reloaded(sim)), saveOf(sim));

    const { body } = local(sim);
    body.setPosition(sim.pickups.key.x, sim.pickups.key.z, 0);
    stepFor(sim, 0.2);
    assert.deepEqual([sim.game.hasKey, sim.pickups.key], [true, null]);
    clearRoom(sim, sim.floor.dungeon.exitRoomId);
    const { stairs } = sim.floor.interactables;
    for (const [off, seconds] of [[1.6, 0.2], [0, 0.8]]) {
      body.setPosition(stairs.x + off, stairs.z, 0);
      stepFor(sim, seconds);
    }
    assert.equal(sim.game.gameState, 'results');
    assert.equal(saveOf(sim).world.finished, !FLOORS[floor + 1]);
    if (FLOORS[floor + 1]) {
      press(sim, 'interactPressed');
      sim.game.step();
      assert.equal(sim.game.floorNumber, floor + 1);
    }
    assert.ok(cleared.every((name) => sim.game.record.includes(clearedEntry(floor, name))));
  });
}

// ---- Made by the code that was live before Floors 3 and 6 were a town (17a64b5) --------------

const [FAIR, ESTATE] = [3, 6].map((floor) => JSON.parse(readFileSync(new URL(`./saves/floor${floor}.json`, import.meta.url))));
/** One of those worlds, as both who were in it come back to it. */
function backTo(save, changes = {}) {
  const world = readSave({ ...save.world, ...changes });
  assert.ok(world);
  return worldSim({ world, members: save.members.map(({ sheet }, i) => ({ ...MEMBERS[i], sheet: readSheet(sheet, sheet.race) })) });
}
const isGateOpen = (sim) => sim.shortcuts.shortcuts.find(({ id }) => id === 'ride_permit').open;

for (const [name, save] of [['fair', FAIR], ['estate', ESTATE]]) test(`a world saved at the old ${name} has all its gold, its items and its key, each to be had`, () => {
  const sim = backTo(save);
  const { pickups, collision } = sim;
  const { gold, items, key } = save.world;
  const at = (things) => things.map(({ x, z }) => ({ x, z }));
  const [coins, things] = [at(pickups.coins), at(pickups.items)];
  assert.deepEqual([coins.length, things.length, sim.game.hasKey], [gold.length, items.length, false]);
  assert.equal(pickups.coins.reduce((sum, { value }) => sum + value, 0), gold.reduce((sum, { value }) => sum + value, 0));
  assert.deepEqual(pickups.items.map(({ itemId }) => itemId).sort(), items.map(({ itemId }) => itemId).sort());
  [...gold.map((was, i) => [was, coins[i]]), ...items.map((was, i) => [was, things[i]]), [key, pickups.key]].forEach(([was, now]) => {
    if (was.room) assert.equal(sim.rooms.roomAt(now)?.id, roomNamed(sim, was.room).id);
    assert.ok(collision.isFree(now.x, now.z, 0.1, { as: 'contestant' }), `${was.room}: ${said(now)}`);
  });
  const lying = { ...pickups.key };
  pickups.coins.length = 0;
  pickups.items.length = 0;
  sim.game.step();
  const isNear = walkFrom(sim, { wonOnly: true });
  for (const spot of [...coins, ...things, lying]) assert.ok(isNear(spot, pickups.itemMagnetRadius + CELL), said(spot));
  assert.ok(sim.shortcuts.shortcuts.every(({ open }) => open));
  assert.deepEqual(sim.game.clearedRooms.filter((id) => sim.floor.dungeon.rooms[id].kind === 'sealed').length, save.world.rooms.length);
  assert.deepEqual(saveOf(reloaded(sim)), saveOf(sim));
});

test('Ride Operations could only be come to by way of three others, so whoever had it open has it open', () => {
  const rooms = FAIR.world.rooms.filter((name) => name !== 'Ride Operations');
  for (const [won, open] of [[rooms, true], [['The Midway', 'Food Row', 'The Carousel'], true], [['The Midway'], false]]) {
    const sim = backTo(FAIR, { rooms: won, key: null, crates: [] });
    sim.game.step();
    assert.equal(isGateOpen(sim), open, won.join());
    assert.equal(sim.game.hasKey, false);
    assert.equal(monstersIn(sim, roomNamed(sim, 'Ride Operations').id).length, 1);
  }
});

test('whoever had the key in hand has it, and the locked door opens to it', () => {
  const sim = backTo(FAIR, { key: 'held' });
  sim.game.step();
  assert.deepEqual([sim.game.hasKey, sim.pickups.key], [true, null]);
  const { exitRoomId } = sim.floor.dungeon;
  clearRoom(sim, exitRoomId);
  assert.equal(sim.rooms.byId(exitRoomId).state, 'cleared');
});
