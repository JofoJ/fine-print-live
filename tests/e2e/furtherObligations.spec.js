// The second contract in a saved world, from the desk on Floor 12 to the day after: signed, used, on file and back again.
// Once by somebody alone and once by two at the world's table.

import { test, expect as baseExpect } from 'playwright/test';
import { SKILLS } from '../../src/game/content/index.js';
import { SECOND_FLOOR } from '../../src/game/sheet.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { saveScreenshot, soonTogether, startGameServer } from './helpers.js';
import { goIn, leaveAndReturn, openPages, roomIs, stateOf, ui, worldAt, assertPageClean } from './worldPages.js';

const expect = baseExpect.configure({ timeout: 30_000 });
test.describe.configure({ timeout: 240_000 });
test.use({ actionTimeout: 20_000 });

const LEVEL = 51;

const { rooms, exitRoomId } = FLOORS[SECOND_FLOOR].build({ seed: '7' });
const [fight, boss] = [rooms.find(({ name }) => name === 'The Turnip Barn'), rooms[exitRoomId]].map(({ id, cx: x, cz: z }) => ({ id, x, z }));
/** Sign the contract that lies open, by its button. */
async function sign(page) {
  await page.bringToFront();
  await expect(page.locator('.panel-frame.careers')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Further Obligations' })).toBeVisible();
  await page.locator('.contract.open [data-ui=sign]').click();
  await expect(page.locator('[data-ui=sign-here]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(async () => {
    await page.keyboard.press('Enter');
    await expect(page.locator('.panel-frame.careers')).toHaveCount(0, { timeout: 1500 });
  }).toPass();
}

const SKILL_KEYS = ['KeyK', 'KeyL', 'KeyU', 'KeyI'];

/** A skill of each contract by turns, each from the bar it is on, until the page has seen the glow of both. */
async function countersign(page, i, { cls, second }) {
  const glows = new Set();
  await page.bringToFront();
  const [mine, taught] = (({ loadout, spare }) => [loadout.findIndex((id) => SKILLS[id]?.cls === cls), spare.findIndex((id) => SKILLS[id]?.cls === second)])((await stateOf(page)).contestants[i]);
  await expect(async () => {
    for (const key of [SKILL_KEYS[mine], 'KeyR', SKILL_KEYS[taught], 'KeyR']) {
      await page.keyboard.press(key, { delay: 60 });
      await page.waitForTimeout(350);
      const glow = (await stateOf(page)).contestants[i].countersign;
      if (glow) glows.add(glow.cls);
    }
    expect([...glows].sort()).toEqual([cls, second].sort());
  }).toPass({ timeout: 60_000 });
}

for (const [who, classes] of [['somebody alone', ['lifeguard']], ['two together', ['lifeguard', 'bouncer']]]) {
  test(`a second contract is signed, used and kept by ${who}, past the boss and the way out and back`, async ({ browser }) => {
    const server = await startGameServer();
    const opened = [];
    try {
      const { code, tokens } = await worldAt(server, { floor: SECOND_FLOOR, level: LEVEL, classes });
      const query = classes.length > 1 ? `?table=${code}` : '';
      const viewport = classes.length > 1 ? { width: 800, height: 450 } : { width: 1280, height: 720 };
      const pages = await openPages(browser, server, tokens, query, viewport);
      opened.push(...pages);
      await goIn(pages, { paused: classes.length > 1 });
      const contracts = async (page) => (await stateOf(page)).contestants.map(({ cls, second }) => ({ cls, second }));
      expect(await contracts(pages[0])).toEqual(classes.map((cls) => ({ cls, second: null })));

      // For two the clock runs on behind the pause card. Nothing opens over it, neither by itself nor at a press by the desk.
      if (classes.length > 1) {
        for (const page of pages) await expect(ui(page, 'pause')).toBeVisible();
        const { x, z } = await pages[0].evaluate(() => window.__game.telemetry().interactables.stations.find(({ station }) => station === 'careers'));
        await soonTogether(pages, { places: { c1: { x: x - 0.4, z: z + 1.2 }, c2: { x: x + 0.4, z: z + 1.2 } } });
        for (const page of pages) await expect.poll(async () => (await stateOf(page)).time).toBeGreaterThan(5);
        for (const page of pages) {
          await page.bringToFront();
          await page.keyboard.press('KeyE');
          await page.waitForTimeout(600);
          await expect(ui(page, 'pause')).toBeVisible();
          await expect(page.locator('.panel-frame')).toHaveCount(0);
          await page.keyboard.press('Escape');
        }
      }

      // The desk calls each of them by itself, and what it teaches is on a bar.
      for (const page of pages) await sign(page);
      for (const page of pages) await expect.poll(async () => (await contracts(page)).every(({ second }) => second !== null)).toBe(true);
      const signed = await contracts(pages[0]);
      for (const { cls, second } of signed) expect(cls).not.toBe(second);
      const sheets = (await stateOf(pages[0])).contestants;
      for (const [i, { second }] of signed.entries()) {
        expect(sheets[i].spare.filter((id) => id && SKILLS[id].cls === second), `what ${second} teaches`).toHaveLength(2);
      }

      const stood = ({ x, z }) => Object.fromEntries(classes.map((_, i) => [`c${i + 1}`, { x: x + i, z }]));
      await soonTogether(pages, { doors: true, places: stood(fight) });
      for (const page of pages) await roomIs(page, fight.id, 'live');
      for (const [i, page] of pages.entries()) await countersign(page, i, signed[i]);
      await saveScreenshot(pages[0], `further-obligations-${classes.length}.png`);
      await soonTogether(pages, { finish: true });
      for (const page of pages) await roomIs(page, fight.id, 'cleared');

      await soonTogether(pages, { places: stood(boss) });
      for (const page of pages) await roomIs(page, boss.id, 'live');
      await soonTogether(pages, { finish: true });
      for (const page of pages) await roomIs(page, boss.id, 'cleared');
      await expect(ui(pages[0], 'filing')).toHaveText('Filed');

      await leaveAndReturn(pages);
      for (const page of pages) {
        const { contestants, floorNumber, rooms: found } = await stateOf(page);
        expect(floorNumber).toBe(SECOND_FLOOR);
        expect(contestants.map(({ cls, second }) => ({ cls, second }))).toEqual(signed);
        for (const [i, { spare, loadout }] of contestants.entries()) expect({ spare, loadout }).toEqual({ spare: sheets[i].spare, loadout: sheets[i].loadout });
        expect(found.filter(({ id }) => [fight.id, boss.id].includes(id)).map(({ state }) => state)).toEqual(['cleared', 'cleared']);
        await page.waitForTimeout(4000); // The desk calls nobody who has signed twice.
        await expect(page.locator('.panel-frame.careers')).toHaveCount(0);
        assertPageClean(page);
      }
    } finally {
      await Promise.all(opened.map((page) => page.context().close()));
      await server.close();
    }
  });
}
