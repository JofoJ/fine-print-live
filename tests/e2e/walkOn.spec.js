import { test as base, expect as baseExpect } from 'playwright/test';
import { assertClean, attachDiagnostics, startGameServer } from './helpers.js';

const expect = baseExpect.configure({ timeout: 20_000 });
base.describe.configure({ timeout: 90_000 });

const test = base.extend({
  server: async ({}, use) => {
    const server = await startGameServer();
    await use(server);
    await server.close();
  },
});

const ui = (page, name) => page.locator(`[data-ui="${name}"]`);
const floorStarted = (page) => page.waitForFunction(() => Boolean(window.__game));
const contestant = (page) => page.evaluate(() => window.__game.state().contestants[0]);

test('somebody plays with no account, nothing is sent, and one press goes on again', async ({ page, server }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const diag = attachDiagnostics(page);
  diag.allowedOrigins.push(server.origin);
  await page.goto(`${server.origin}/`);
  await expect(page.getByText('Built on the work of orlie.')).toBeVisible();

  // Enter is enough: the button to play has the focus.
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'NEW CONTESTANT' })).toBeFocused();
  await ui(page, 'next').click();
  await expect(ui(page, 'race-message')).toHaveText('Pick a race.');
  await page.locator('button[data-race=bog_goblin]').click();
  await ui(page, 'next').click();
  await page.locator('input[name=name]').fill('Pip');
  await ui(page, 'create').click();
  await floorStarted(page);
  expect(await contestant(page)).toMatchObject({ name: 'Pip', race: 'bog_goblin' });

  await page.reload();
  await expect(ui(page, 'play-again')).toBeFocused();
  await expect(ui(page, 'play-again')).toContainText('Go on as Pip');
  await ui(page, 'play-again').click();
  await floorStarted(page);
  expect(await contestant(page)).toMatchObject({ name: 'Pip', race: 'bog_goblin' });

  expect(diag.requests.filter((url) => url.includes('/api/'))).toEqual([]);
  assertClean(diag);
});

test('a walk-on goes back to the first screen, and need not give a name', async ({ page, server }) => {
  await page.goto(`${server.origin}/`);
  await ui(page, 'play').click();
  await page.goBack();
  await expect(page.locator('[data-screen="sign-in"]')).toBeVisible();
  await ui(page, 'play').click();
  await ui(page, 'back').click();
  await expect(page.locator('[data-screen="sign-in"]')).toBeVisible();
  await ui(page, 'play').click();
  await page.locator('button[data-race=human]').click();
  await ui(page, 'next').click();
  await ui(page, 'create').click();
  await floorStarted(page);
  expect((await contestant(page)).name).toMatch(/^Contestant \d{4}$/);
});
