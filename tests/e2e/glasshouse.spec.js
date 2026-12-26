// Floor 13 in a saved world, alone and as two: the lamps, by key; a room won, whose bed is lit in the Night
// Garden; a boss that comes up again; and what is found lit after the way out and back.

import { test, expect as baseExpect } from 'playwright/test';
import { FLOORS } from '../../src/world/floors/index.js';
import { saveScreenshot, soonTogether, startGameServer } from './helpers.js';
import { assertPageClean, goIn, leaveAndReturn, openPages, roomIs, stateOf, ui, worldAt } from './worldPages.js';

const expect = baseExpect.configure({ timeout: 30_000 });
test.describe.configure({ timeout: 240_000 });
test.use({ actionTimeout: 20_000 });

const { rooms, lamps, exitRoomId } = FLOORS[13].build({ seed: '7' });
const named = (name) => rooms.find((room) => room.name === name);
const [decks, core] = [named('The Mushroom Decks'), named('The Compost Core')];
const inRoom = (id) => lamps.filter(({ roomId }) => roomId === id);
const hallLamp = lamps.find(({ id }) => id === 'The Nave 4');
const bedLamp = (name) => lamps.find(({ bed }) => bed === name);
const lit = (page) => page.evaluate(() => window.__game.telemetry().lamps.filter((lamp) => lamp.lit).map(({ id }) => id));

for (const [who, classes] of [['somebody alone', ['lifeguard']], ['two together', ['lifeguard', 'bouncer']]]) {
  test(`${who} light the Glasshouse, beat what comes up twice, and find it lit another day`, async ({ browser }) => {
    const server = await startGameServer();
    const opened = [];
    try {
      const { code, tokens } = await worldAt(server, { floor: 13, level: 56, classes });
      const two = classes.length > 1;
      const pages = await openPages(browser, server, tokens, two ? `?table=${code}` : '', two ? { width: 800, height: 450 } : { width: 1280, height: 720 });
      opened.push(...pages);
      await goIn(pages);
      const areLit = async (ids, isLit = true) => { for (const page of pages) await expect.poll(async () => { const now = await lit(page); return ids.map((id) => now.includes(id)); }, `${ids}`).toEqual(ids.map(() => isLit)); };
      /** Each of them south of a lamp of their own, or all of one. */
      const beside = (...at) => Object.fromEntries(classes.map((_, i) => { const lamp = at[i] ?? at[0]; return [`c${i + 1}`, { x: lamp.x + (at[i] ? 0 : 0.9), z: lamp.z + 1.1 }]; }));
      const press = async (page) => { await page.bringToFront(); await page.keyboard.press('KeyE', { delay: 60 }); };
      /** In a fight a contestant is stunned, or pulled away from a lamp, and has to go back to it and press again. */
      const lightInFight = async (...at) => {
        for (let tries = 0; tries < 8; tries += 1) {
          await soonTogether(pages, { places: beside(...at) });
          for (const [i, page] of pages.entries()) if (!(await lit(page)).includes((at[i] ?? at[0]).id)) await press(page);
          await pages[0].waitForTimeout(700);
          const now = await lit(pages[0]);
          if (at.every(({ id }) => now.includes(id))) break;
        }
        await areLit(at.map(({ id }) => id));
      };

      // A lamp of the halls, by whoever comes second if there are two.
      await soonTogether(pages, { places: beside(hallLamp) });
      await areLit([hallLamp.id], false);
      await expect(pages[0].getByText('Lamp, Unlit')).toBeVisible();
      await press(pages.at(-1));
      await areLit([hallLamp.id]);

      // In a fight there is power for one each. A room that is won has all of its own, and a bed.
      const [first, second] = inRoom(decks.id);
      await soonTogether(pages, { doors: true, places: beside(first, second) });
      for (const page of pages) await roomIs(page, decks.id, 'live');
      await lightInFight(...(two ? [first, second] : [first]));
      await pages[0].waitForTimeout(4000); // The leaves come in.
      await saveScreenshot(pages[0], `glasshouse-growth-${classes.length}.png`);
      if (!two) {
        await lightInFight(second);
        await areLit([first.id], false);
      }
      await areLit([bedLamp('mushrooms').id], false);
      await soonTogether(pages, { finish: true });
      for (const page of pages) await roomIs(page, decks.id, 'cleared');
      await areLit([first.id, second.id, bedLamp('mushrooms').id]);
      await soonTogether(pages, { cleared: [core.id] });
      await areLit([...inRoom(core.id).map(({ id }) => id), bedLamp('compost').id]);

      // The last boss is not over when it is over. A bed that is lit by hand stays so.
      const bed = bedLamp('orchard');
      await soonTogether(pages, { places: beside(bed) });
      for (const page of pages) await roomIs(page, exitRoomId, 'live');
      await lightInFight(bed);
      let ends = 0;
      const isOver = async () => (await stateOf(pages[0])).rooms.find(({ id }) => id === exitRoomId).state === 'cleared';
      while (ends < 5 && !(await isOver())) {
        await soonTogether(pages, { finish: true });
        ends += 1;
        if (ends === 1) await saveScreenshot(pages[0], `glasshouse-wilted-${classes.length}.png`);
        await pages[0].waitForTimeout(5000);
      }
      expect(ends, 'beaten more than once, and four times at the most').toBeGreaterThan(1);
      expect(ends).toBeLessThan(5);
      for (const page of pages) await roomIs(page, exitRoomId, 'cleared');
      await expect(ui(pages[0], 'filing')).toHaveText('Filed');
      const before = await lit(pages[0]);
      if (two) for (const page of pages) expect(await page.evaluate(() => { const { alone, apart } = window.__game.telemetry().duo; return Boolean(alone || apart); }), 'still one game').toBe(false);

      await leaveAndReturn(pages);
      for (const page of pages) {
        expect((await stateOf(page)).floorNumber).toBe(13);
        expect(await lit(page)).toEqual(before);
        assertPageClean(page);
      }
    } finally {
      await Promise.all(opened.map((page) => page.context().close()));
      await server.close();
    }
  });
}
