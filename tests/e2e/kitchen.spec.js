// Floor 14 in a saved world, alone and as two: the Cook looks in on whoever is under something and on whoever is
// not; a boss that gets up again from the table; and what is found won after the way out and back.

import { test, expect as baseExpect } from 'playwright/test';
import { FLOORS } from '../../src/world/floors/index.js';
import { saveScreenshot, soonTogether, startGameServer } from './helpers.js';
import { assertPageClean, goIn, leaveAndReturn, openPages, roomIs, stateOf, worldAt } from './worldPages.js';

const expect = baseExpect.configure({ timeout: 30_000 });
test.describe.configure({ timeout: 240_000 });
test.use({ actionTimeout: 20_000 });

const { rooms, covers, boards, exitRoomId } = FLOORS[14].build({ seed: '7' });
const sink = rooms.find(({ name }) => name === 'The Draining Board');
const under = covers.filter(({ roomId }) => roomId === sink.id);
const board = boards.find(({ roomId }) => roomId === sink.id);
const cookOf = (page) => page.evaluate(() => { const { fight, open } = window.__game.telemetry().cook; return { fight, open }; });

for (const [who, classes] of [['somebody alone', ['lifeguard']], ['two together', ['lifeguard', 'bouncer']]]) {
  test(`${who} hide from the Cook, are put back by her, and have the pie twice`, async ({ browser }) => {
    const server = await startGameServer();
    const opened = [];
    try {
      const { code, tokens } = await worldAt(server, { floor: 14, level: 59, classes });
      const two = classes.length > 1;
      const pages = await openPages(browser, server, tokens, two ? `?table=${code}` : '', two ? { width: 800, height: 450 } : { width: 1280, height: 720 });
      opened.push(...pages);
      await goIn(pages);
      // What is said of the filing is up for a moment only, so it is counted as it is said.
      await pages[0].evaluate(() => {
        const node = document.querySelector('[data-ui="filing"]');
        window.filedTimes = 0;
        new MutationObserver(() => { if (node.textContent === 'Filed') window.filedTimes += 1; }).observe(node, { childList: true, characterData: true, subtree: true });
      });
      const places = (spots) => Object.fromEntries(classes.map((_, i) => [`c${i + 1}`, { x: spots[i].x, z: spots[i].z }]));
      /**
       * Have everybody in place as she looks in, and give what came of it. A monster may push somebody off their
       * spot in the meantime, so it is tried at the next look as well.
       */
      const asSheLooks = async (spots, wanted) => {
        for (let tries = 0; tries < 4; tries += 1) {
          const { fight: { looks } } = await cookOf(pages[0]);
          await pages[0].waitForFunction(() => window.__game.telemetry().cook.fight.left < 3.6, null, { timeout: 40_000 });
          await soonTogether(pages, { places: places(spots) });
          // Where each is, in the same frame as the look is seen: they are not left alone for long.
          const seen = await Promise.all(pages.map(async (page) => (await page.waitForFunction((before) => {
            const { cook: { fight }, hero } = window.__game.telemetry();
            return fight.looks > before ? { served: fight.served.length > 0, x: hero.x, z: hero.z } : null;
          }, looks, { timeout: 40_000 })).jsonValue()));
          if (seen[0].served === wanted) return seen;
        }
        return null;
      };

      // Under a cup, and out in the middle of the floor.
      await soonTogether(pages, { doors: true, places: places([board, { x: board.x + 1, z: board.z }]) });
      for (const page of pages) await roomIs(page, sink.id, 'live');
      expect(await asSheLooks(under, true), 'the monsters are served to whoever is hidden').not.toBeNull();
      await saveScreenshot(pages[0], `kitchen-served-${classes.length}.png`);
      const caught = await asSheLooks([{ x: board.x + 2.5, z: board.z }, { x: board.x - 2.5, z: board.z }], false);
      expect(caught, 'whoever is seen lies there with them').not.toBeNull();
      for (const { x, z } of caught) expect(Math.hypot(x - board.x, z - board.z)).toBeLessThan(board.radius + 1.5);
      await saveScreenshot(pages[0], `kitchen-put-back-${classes.length}.png`);
      // One of these may come apart into two smaller ones when it is beaten.
      const isWon = async (id) => (await stateOf(pages[0])).rooms.find((room) => room.id === id).state === 'cleared';
      for (let tries = 0; tries < 3 && !(await isWon(sink.id)); tries += 1) {
        await soonTogether(pages, { finish: true });
        await pages[0].waitForTimeout(1500);
      }
      for (const page of pages) await roomIs(page, sink.id, 'cleared');
      expect((await cookOf(pages[0])).fight, 'she only comes to a fight').toBeNull();

      // The pie gets up again, once.
      const table = boards.find(({ roomId }) => roomId === exitRoomId);
      await soonTogether(pages, { places: places([{ x: table.x, z: table.z + 4 }, { x: table.x + 1, z: table.z + 4 }]) });
      for (const page of pages) await roomIs(page, exitRoomId, 'live');
      const filed = await pages[0].evaluate(() => window.filedTimes);
      let ends = 0;
      while (ends < 4 && !(await isWon(exitRoomId))) {
        await soonTogether(pages, { finish: true });
        ends += 1;
        await saveScreenshot(pages[0], `kitchen-helping-${ends}-${classes.length}.png`);
        await pages[0].waitForTimeout(5000);
      }
      expect(ends, 'beaten twice').toBe(2);
      for (const page of pages) await roomIs(page, exitRoomId, 'cleared');
      await pages[0].waitForFunction((before) => window.filedTimes > before, filed, { timeout: 40_000 });
      if (two) for (const page of pages) expect(await page.evaluate(() => { const { alone, apart } = window.__game.telemetry().duo; return Boolean(alone || apart); }), 'still one game').toBe(false);

      await leaveAndReturn(pages);
      for (const page of pages) {
        expect((await stateOf(page)).floorNumber).toBe(14);
        for (const id of [sink.id, exitRoomId]) await roomIs(page, id, 'cleared');
        assertPageClean(page);
      }
    } finally {
      await Promise.all(opened.map((page) => page.context().close()));
      await server.close();
    }
  });
}
