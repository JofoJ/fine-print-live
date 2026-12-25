// Settings, from the first screen and from the pause card: the sound, the keys, the pad and what is easier on the eyes.

import { expect, test } from 'playwright/test';
import { assertClean, attachDiagnostics, fileUrl, openTestRoom } from './helpers.js';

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
