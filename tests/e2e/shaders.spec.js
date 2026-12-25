// A shader that is first asked for in a fight stops the game while it is built: shaderShelf.js has them
// built ahead. This plays what the show has, and names whatever still had one built as it appeared.
// The skills and the belt are in everything.spec.js, which uses each of them anyway.

import { test, expect } from 'playwright/test';
import { assertClean, attachDiagnostics, fileUrl, shadersReady, watchShaders } from './helpers.js';
import { GEAR, ITEMS } from '../../src/game/content/index.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { RIDER_IDS } from '../../src/game/content/live/riders.js';
import { SEGMENT_IDS } from '../../src/game/content/live/segments.js';
import { createSim } from '../../src/game/sim.js';
import { FLOORS } from '../../src/world/floors/index.js';

test.describe.configure({ timeout: 150_000 });
test.use({ viewport: { width: 480, height: 270 } }); // drawn small, to be quick

const placed = Object.values(ITEMS).filter(({ live, use }) => live && use === 'placed').map(({ id }) => id);

/** One weapon for each way there is to swing or to shoot. */
const weapons = [...new Map(Object.values(GEAR).filter(({ attack }) => attack).map(({ id, attack }) => [attack.kind, id])).values()];

/** Onto a floor of the show, once all that is built ahead has been. */
async function openFloor(page, floor = 1) {
  const diag = attachDiagnostics(page);
  await page.addInitScript(watchShaders);
  await page.goto(`${fileUrl()}?guest=1&seed=shaders&floor=${floor}`, { waitUntil: 'load' });
  await shadersReady(page);
  return diag;
}

/** Runs in the page: puts each thing of a kind on in turn, and gives the shader programs that were built meanwhile. */
async function playAll({ kind, list }) {
  const { act, state, telemetry } = window.__game;
  const did = (name, args) => {
    const { ok, result, error } = act(name, args);
    if (!ok) throw new Error(`${name}: ${error}`);
    return result;
  };
  const frame = () => new Promise((done) => { requestAnimationFrame(() => done()); });
  /** Let the show run on for so many seconds, a frame drawn for every tenth of one, and nobody the worse for it. */
  const go = async (seconds) => {
    for (let t = 0; t < seconds; t += 0.1) {
      did('advance', { seconds: 0.1 });
      if (state().contestants[0].hp < 60) did('testShow', { health: 1 });
      await frame();
    }
  };
  did('testShow', { sheet: { stats: { brawn: 5, reflex: 5, grit: 300, smarts: 5, charm: 5 }, items: Object.fromEntries((kind === 'placed' ? list : []).map((id) => [id, 20])) } });
  const { x, z } = state().contestants[0];
  const spot = [2.2, 1.8, 1.4].flatMap((far) => [...Array(12).keys()].map((i) => ({ x: x + Math.sin(i * 0.52) * far, z: z + Math.cos(i * 0.52) * far })))
    .find((point) => did('testPointFree', point));
  const reset = async () => {
    did('testClearEnemies');
    did('testClearPickups');
    await go(1.2); // whatever the last one was doing
    did('testPlaceHero', { x, z, facing: 0 });
    did('testShow', { health: 0.6 });
  };
  const foe = (more) => did('testSpawnEnemy', { kind: 'slush', ...spot, hp: 1e6, attackCooldown: 99, ...more });
  /** Bring one down with a swing, as a player does. */
  const finish = async (id) => {
    for (let tries = 0; tries < 4; tries += 1) {
      const enemy = telemetry().enemies.enemies.find((each) => each.id === id && each.alive);
      if (!enemy) break;
      did('testSetEnemyHp', { id, hp: 1 });
      did('testPlaceHero', { x: enemy.x, z: enemy.z - 0.9, facing: 0 });
      did('aim', { x: enemy.x, z: enemy.z });
      did('attack');
      await go(0.5);
    }
    await go(2.5); // a boss takes its time to go
  };
  const ways = {
    /** Through the Curtain of the first room, whose monsters then walk over it. */
    async placed(id) {
      const { interactables, world } = telemetry();
      const door = interactables.doors.find(({ roomId }) => roomId === 1);
      const room = world.dungeon.rooms[1];
      const inward = door.orientation === 'vertical' ? { x: Math.sign(room.cx - door.x), z: 0 } : { x: 0, z: Math.sign(room.cz - door.z) };
      const at = (far, aside = 0) => ({ x: door.x + inward.x * far + inward.z * aside, z: door.z + inward.z * far + inward.x * aside });
      did('testPlaceHero', { ...at(-0.8), facing: Math.atan2(inward.x, inward.z) });
      did('advance', { seconds: 0.05 });
      if (door.state === 'closed') did('interact');
      await go(0.3);
      for (const far of [3, 2.2, 1.4]) {
        for (const aside of [-1.6, -0.8, 0, 0.8, 1.6]) {
          did('testCommand', { type: 'lob', itemId: id, ...at(far, aside) });
          did('advance', { seconds: 0.05 });
        }
      }
      if (id === list.at(-1)) did('testPlaceHero', at(2)); // in among them
      await go(id === list.at(-1) ? 5 : 0.5);
    },
    async monster(monster) {
      const { id } = foe({ kind: monster, attackCooldown: 0.1 });
      await go(5);
      await finish(id);
    },
    /** All three swings of it, at somebody who stays up. */
    async weapon(weapon) {
      const { sheet } = did('testShow', { sheet: { gear: { [weapon]: 1 }, equipped: { weapon } } });
      if (sheet.equipped.weapon !== weapon) throw new Error(`${weapon} is not in hand`);
      foe();
      for (let swing = 0; swing < 4; swing += 1) {
        did('aim', spot);
        did('attack');
        await go(0.6);
      }
    },
    async rider(rider) {
      const { id } = foe({ rider, attackCooldown: 0.1 });
      foe();
      await go(3);
      await finish(id);
    },
    async segment(segment) {
      const { cx, cz } = telemetry().world.dungeon.rooms[1];
      did('testPlaceHero', { x: cx, z: cz });
      did('testSegment', { segment });
      await go(0.5);
      const { x: sx, z: sz } = telemetry().interactables.sign ?? { x, z };
      did('testPlaceHero', { x: sx, z: sz + 0.8, facing: Math.PI });
      did('advance', { seconds: 0.05 });
      did('interact');
      await go(4);
    },
  };
  for (const each of list) {
    await reset();
    window.__now = `${kind} ${each}`;
    await ways[kind](each);
  }
  return window.__built;
}

/** So many at a time, to keep a test short. */
const inParts = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

for (const [kind, all] of [['placed', placed], ['monster', Object.keys(LIVE_MONSTERS)], ['weapon', weapons], ['rider', RIDER_IDS], ['segment', SEGMENT_IDS]]) {
  inParts(all, 10).forEach((list, part) => {
    test(`no ${kind} has a shader built as it appears, part ${part + 1}`, async ({ page }) => {
      const diag = await openFloor(page);
      expect(await page.evaluate(playAll, { kind, list })).toEqual([]);
      assertClean(diag);
    });
  });
}

for (const { number: floor } of Object.values(FLOORS)) {
  test(`no room of floor ${floor} has a shader built as it is first seen, the dark ones aside`, async ({ page }) => {
    const diag = await openFloor(page, floor);
    const darkOnes = createSim({ seed: 'shaders', floor }).floor.dungeon.rooms.filter(({ dark }) => dark).map(({ id }) => id);
    const built = await page.evaluate(async (darkIds) => {
      const { act, telemetry } = window.__game;
      const frames = async (count) => { for (let i = 0; i < count; i += 1) await new Promise((done) => { requestAnimationFrame(() => done()); }); };
      act('testOpenAllDoors');
      const { rooms } = telemetry().world.dungeon;
      const dark = rooms.find(({ id }) => darkIds.includes(id));
      if (dark) {
        // Whoever nears a dark room has all of it asked for in the light of the lantern, and does not wait for it.
        // It is lit as soon as somebody is inside, so this stays at the door.
        const { x, z, orientation } = telemetry().interactables.doors.find(({ roomId }) => roomId === dark.id);
        const out = orientation === 'vertical' ? { x: Math.sign(x - dark.cx), z: 0 } : { x: 0, z: Math.sign(z - dark.cz) };
        act('testPlaceHero', { x: x + out.x * 0.8, z: z + out.z * 0.8, facing: 0 });
        await frames(3);
        window.__built.length = 0;
      }
      for (const { id, cx, cz } of rooms.filter((room) => !darkIds.includes(room.id))) {
        const door = telemetry().interactables.doors.find(({ roomId }) => roomId === id);
        window.__now = `the way to room ${id}`;
        if (door) act('testPlaceHero', { x: door.x, z: door.z, facing: 0 });
        await frames(3);
        window.__now = `room ${id}`;
        act('testPlaceHero', { x: cx, z: cz, facing: 0 });
        act('testSpawnCoins', { x: cx, z: cz });
        act('testSpawnItem', { x: cx, z: cz });
        act('testSpawnEnemy', { kind: 'slush', x: cx + 1.5, z: cz, attackCooldown: 0.1 });
        for (let i = 0; i < 12; i += 1) {
          act('attack');
          act('advance', { seconds: 0.1 });
          act('testShow', { health: 1 });
          await frames(1);
        }
      }
      return window.__built;
    }, darkOnes);
    expect(built).toEqual([]);
    assertClean(diag);
  });
}
