// Two browsers, one run: they meet by a code, see each other move and stay in one state.

import { test, expect as baseExpect } from 'playwright/test';
import { attachDiagnostics, saveScreenshot, startGameServer } from './helpers.js';

const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 120_000 });

const ui = (page, name) => page.locator(`[data-ui="${name}"]`);

async function signUp(page, name, race) {
  await page.locator(`button[data-race=${race}]`).click();
  await page.locator('input[name=name]').fill(name);
  await ui(page, 'create').click();
}

const duoOf = (page) => page.evaluate(() => window.__game.telemetry().duo);
const placeOf = (page, id) => page.evaluate((who) => {
  const { x, z } = window.__game.state().contestants.find((entry) => entry.id === who);
  return { x, z };
}, id);

/** The hashes both have for the same ticks, once there are some after `tick`. */
async function sharedHashes(pages, tick) {
  let shared = [];
  await expect.poll(async () => {
    const [a, b] = (await Promise.all(pages.map(duoOf))).map(({ hashes }) => hashes);
    shared = Object.keys(a).filter((each) => Number(each) > tick && each in b).map((each) => [a[each], b[each]]);
    return shared.length;
  }).toBeGreaterThan(0);
  return shared;
}

test('two browsers meet by a code, see each other move, and play one game', async ({ browser }) => {
  const server = await startGameServer();
  // Small, as both pages draw at once.
  const viewport = { width: 800, height: 450 };
  const contexts = await Promise.all([browser.newContext({ viewport }), browser.newContext({ viewport })]);
  const [ana, ben] = await Promise.all(contexts.map((context) => context.newPage()));
  const diags = [ana, ben].map((page) => attachDiagnostics(page));
  try {
    await ana.goto(server.origin);
    await ui(ana, 'play-friend').click();
    await ui(ana, 'start-table').click();
    await signUp(ana, 'Ana', 'mothfolk');
    const code = await ui(ana, 'code').textContent();
    const link = await ana.locator('input[name=link]').inputValue();
    expect(link).toBe(`${server.origin}/?join=${code}`);
    await ben.goto(link);
    await signUp(ben, 'Ben', 'gargoyle');
    for (const page of [ana, ben]) await expect(ui(page, 'seat')).toHaveText([/^Ana/, /^Ben/]);
    await saveScreenshot(ben, 'friend-table.png');
    await ui(ana, 'ready').click();
    await ui(ben, 'ready').click();
    await Promise.all([ana, ben].map((page) => page.waitForFunction(() => window.__game?.state().tick > 30, null, { timeout: 60_000 })));

    const before = await placeOf(ana, 'c1');
    await ana.bringToFront();
    await ana.keyboard.down('KeyD');
    await expect.poll(async () => {
      const { x, z } = await placeOf(ben, 'c1');
      return Math.hypot(x - before.x, z - before.z);
    }).toBeGreaterThan(0.8);
    await ana.keyboard.up('KeyD');
    const start = await placeOf(ben, 'c2');
    await ben.keyboard.down('KeyS');
    await expect.poll(async () => {
      const { x, z } = await placeOf(ana, 'c2');
      return Math.hypot(x - start.x, z - start.z);
    }).toBeGreaterThan(0.8);
    await ben.keyboard.up('KeyS');

    const { tick } = await duoOf(ana);
    for (const [a, b] of await sharedHashes([ana, ben], tick)) expect(a).toBe(b);
    const seen = await duoOf(ana);
    expect(seen.partners).toHaveLength(1);
    await saveScreenshot(ana, 'friend-floor.png');

    // A dropped connection comes back by itself, to the same game.
    await ben.evaluate(() => window.__game.act('testDropConnection'));
    const dropped = await duoOf(ben);
    // Later than anything that was on its way when it dropped.
    for (const [a, b] of await sharedHashes([ana, ben], dropped.tick + 20)) expect(a).toBe(b);

    await ben.close();
    await expect(ui(ana, 'duo')).toContainText('Ben has left');
    const { tick: then } = await duoOf(ana);
    await expect.poll(async () => (await duoOf(ana)).tick).toBeGreaterThan(then + 30);
    expect(await ana.evaluate(() => window.__game.state().contestants.length)).toBe(1);
    for (const diag of diags) {
      expect(diag.pageErrors).toEqual([]);
      expect(diag.consoleErrors).toEqual([]);
    }
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await server.close();
  }
});
