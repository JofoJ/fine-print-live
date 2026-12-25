// Settings, from the first screen and from the pause card: the sound, the keys, the pad and what is easier on the eyes.

import { expect, test } from 'playwright/test';
import { assertClean, attachDiagnostics, fileUrl, openTestRoom, skillBar } from './helpers.js';

test.use({ viewport: { width: 1280, height: 720 } });

const card = (page) => page.locator('#settings');
const focused = (page) => page.evaluate(() => document.activeElement.dataset.ui ?? null);

test('settings open from the first screen and from the pause card, and the arrows are enough to use them', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(fileUrl());
  await page.locator('#screens [data-ui=settings]').click();
  await expect(card(page)).toBeVisible();
  await card(page).locator('[data-ui=volume-music]').focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  expect(await focused(page)).toBe('settings');

  await openTestRoom(page);
  await page.keyboard.press('Escape');
  expect(await focused(page)).toBe('resume');
  await page.keyboard.press('ArrowRight');
  expect(await focused(page)).toBe('settings');
  await page.keyboard.press('Enter');
  await expect(card(page).locator('[data-ui=volume-music]')).toHaveValue('55');
  // One press shuts the settings, and the floor still stands still under the pause card.
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await expect(page.locator('#pause')).toBeVisible();
  assertClean(diag);
});

test('a key is changed, used, swapped and put back, and whatever shows it shows the new one', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await openTestRoom(page, { query: '&skills=walk_it_off' });
  const bind = async (which, key) => {
    await card(page).locator(`[data-bind="${which}"]`).click();
    await page.keyboard.press(key);
  };
  const says = card(page).locator('[data-ui=keys-say]');
  await page.keyboard.press('Escape');
  await page.locator('#pause [data-ui=settings]').click();
  await bind('skill1-0', 'k');
  await expect(says).toHaveText('Skill 1 is on K.');
  await bind('dodge-0', 'e');
  await expect(says).toHaveText('Dodge is on E. Open, talk, use has Space.');
  await expect(card(page).locator('[data-bind="interact-0"]')).toHaveText('Space');
  // Not one the menus need, and Esc only leaves the key as it was.
  await bind('gadget-0', 'Enter');
  await expect(says).toContainText('spoken for');
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeVisible();
  await expect(card(page).locator('[data-bind="gadget-0"]')).toHaveText('5');
  await page.keyboard.press('Escape');
  const keyOf = (what) => page.locator('#pause .keys li', { hasText: what }).locator('kbd').allInnerTexts();
  expect([await keyOf(/Skills$/), await keyOf('Dodge'), await keyOf('Open, talk')].map(([first]) => first)).toEqual(['K', 'E', 'Space']);
  await page.keyboard.press('Escape');

  await expect.poll(async () => (await skillBar(page))[0].key).toBe('K');
  const casts = () => page.evaluate(() => Object.values(window.__game.state().contestants[0].cooldowns).some((left) => left > 0));
  await page.keyboard.press('1');
  await page.waitForTimeout(200);
  expect(await casts()).toBe(false);
  await page.keyboard.press('k');
  await expect.poll(casts).toBe(true);

  // They outlast the page, and one button puts them all back.
  await openTestRoom(page);
  await page.keyboard.press('Escape');
  expect((await keyOf('Dodge'))[0]).toBe('E');
  await page.locator('#pause [data-ui=settings]').click();
  await card(page).locator('[data-ui=keys-back]').click();
  await card(page).locator('[data-ui=settings-done]').click();
  expect([(await keyOf(/Skills$/)).join(' '), (await keyOf('Dodge'))[0]]).toEqual(['1 2 3 4', 'Space']);
  assertClean(diag);
});
