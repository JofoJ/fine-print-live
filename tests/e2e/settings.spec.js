// Settings, from the first screen and from the pause card: the sound, the keys, the pad and what is easier on the eyes.

import { expect, test } from 'playwright/test';
import { assertClean, attachDiagnostics, fakePad, fileUrl, openFile, openTestRoom, skillBar } from './helpers.js';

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

const [A, B, Y, LT, VIEW, MENU, DOWN, LEFT, RIGHT] = [0, 1, 3, 6, 8, 9, 13, 14, 15];

test('a pad walks through the first screen, the pause card, the settings and the sheet, and none of it reaches the floor', async ({ page }) => {
  const diag = attachDiagnostics(page);
  const pad = await fakePad(page);
  await page.goto(fileUrl());
  await expect(page.locator('#screens [data-ui=settings]')).toBeVisible();
  await pad.frames();
  await pad.tap(DOWN);
  await pad.tap(DOWN);
  await pad.tap(RIGHT);
  for (let i = 0; i < 4 && (await focused(page)) !== 'settings'; i += 1) await pad.tap(LEFT);
  expect(await focused(page)).toBe('settings');
  await pad.tap(A);
  await expect(card(page)).toBeVisible();
  await card(page).locator('[data-ui=volume-music]').focus();
  await pad.tap(LEFT);
  await expect(card(page).locator('[data-ui=volume-music]')).toHaveValue('55');
  await pad.tap(B);
  await expect(card(page)).toBeHidden();

  await openTestRoom(page, { loadout: 'walk_it_off,,,' });
  await pad.frames();
  const did = () => page.evaluate(() => { const { swings = null, attack, stamina } = window.__game.state().contestants[0]; return { swings, attack, stamina }; });
  const before = await did();
  await pad.tap(MENU);
  await expect(page.locator('#pause')).toBeVisible();
  await expect(page.locator('#pause .keys li').first()).toHaveText('Left stickMove');
  await pad.tap(RIGHT);
  expect(await focused(page)).toBe('settings');
  await pad.tap(A);
  await expect(card(page)).toBeVisible();
  await pad.tap(B);
  await pad.tap(LEFT);
  await pad.tap(A); // Back to the show, and no swing with it.
  await expect(page.locator('#pause')).toBeHidden();
  await pad.frames(10);
  expect(await did()).toEqual(before);

  // The sheet: a skill goes to another place, and the button that stands for it is on the bar.
  await pad.tap(VIEW);
  await expect(page.locator('.panel-frame')).toBeVisible();
  await page.locator('[data-skill="walk_it_off"]').focus();
  await pad.tap(LT);
  await expect.poll(async () => (await skillBar(page))[2].id).toBe('walk_it_off');
  expect((await skillBar(page)).map(({ key }) => key)).toEqual(['LB', 'RB', 'LT', 'RT']);
  await pad.tap(B);
  await expect(page.locator('.panel-frame')).toBeHidden();
  await pad.tap(LT);
  await expect.poll(async () => (await skillBar(page))[2].cooldown).not.toBeNull();

  // A key is what was used last, so keys are what is shown.
  await page.keyboard.press('n');
  await expect.poll(async () => (await skillBar(page))[2].key).toBe('3');
  assertClean(diag);
});

test('on a floor the pad opens the large map with a flick of its right stick, and the prompts are its own', async ({ page }) => {
  const diag = attachDiagnostics(page);
  const pad = await fakePad(page, 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c)');
  await openFile(page, { query: '?guest=1&floor=1&seed=pad' });
  await pad.frames();
  await pad.tilt(0, 0, 0, -1);
  await expect(page.locator('#guide')).not.toHaveClass(/large/);
  await pad.tilt(0, 0, 0, 0);
  await expect(page.locator('#guide')).toHaveClass(/large/);
  // A press of the stick tilts it as well, and only changes bars.
  await pad.tilt(0, 0, 0, -1);
  await pad.tap(11);
  await pad.tilt(0, 0, 0, 0);
  await expect(page.locator('#guide')).toHaveClass(/large/);
  await pad.tilt(0, 0, 1, 0);
  await pad.tilt(0, 0, 0, 0);
  await expect(page.locator('#guide')).not.toHaveClass(/large/);
  await expect.poll(async () => (await page.evaluate(() => window.__game.telemetry().hud.visibleText)).join('|')).toContain('TRIANGLE  COT');
  await expect(page.locator('#prompt')).toHaveText('Left stickWalk');
  await pad.tap(Y);
  await expect(page.locator('.panel-frame.cot')).toBeVisible();
  assertClean(diag);
});

test('larger text fits both sizes of window, and less motion is where somebody who asked for it starts', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFile(page, { query: '?guest=1&seed=large', map: '1' });
  await page.keyboard.press('Escape');
  await page.locator('#pause [data-ui=settings]').click();
  const chosen = () => card(page).locator('.comfort [aria-pressed=true]').allInnerTexts();
  expect(await chosen()).toEqual(['Off', 'Reduced', 'Normal']);
  await card(page).locator('[data-ui=text-large]').click();
  await card(page).locator('[data-ui=shake-half]').click();
  expect(await chosen()).toEqual(['Half', 'Reduced', 'Large']);
  const scale = () => page.evaluate(() => window.__game.telemetry().hud.layout.scale);

  for (const size of [{ width: 1280, height: 720 }, { width: 1024, height: 640 }]) {
    await page.setViewportSize(size);
    expect(await card(page).evaluate((node) => node.scrollHeight <= node.clientHeight + 1), 'the whole card shows').toBe(true);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect.poll(scale).toBe(3);
    const inside = (selector) => page.locator(selector).evaluate((node) => {
      const { left, top, right, bottom } = node.getBoundingClientRect();
      return left >= 0 && top >= 0 && right <= window.innerWidth && bottom <= window.innerHeight;
    });
    for (const selector of ['#xp', '#belt', '#guide .map', '#guide .objective']) expect(await inside(selector), selector).toBe(true);
    await page.keyboard.press('Tab');
    await expect(page.locator('.panel-frame.prep')).toBeVisible();
    expect(await inside('.panel-frame.prep')).toBe(true);
    expect(await page.locator('.panel-frame .sheet').evaluate((node) => node.scrollHeight <= node.clientHeight + 1), 'the sheet stays in its panel').toBe(true);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.locator('#pause [data-ui=settings]').click();
  }
  assertClean(diag);
});

test('with large text, and in a small window without it, a contract can be read to its end and signed at the Career Fair', async ({ page }) => {
  const diag = attachDiagnostics(page);
  const pad = await fakePad(page);
  await openFile(page, { query: '?guest=1&seed=fair', map: '3' });
  const setText = (size) => page.evaluate((large) => document.documentElement.classList.toggle('large-text', large), size === 'large');
  await page.evaluate(() => {
    const { act, telemetry } = window.__game;
    const { x, z } = telemetry().interactables.stations.find(({ station }) => station === 'careers');
    act('testPlaceHero', { x, z: z + 1.2 });
  });
  await pad.frames(8);
  await pad.tap(Y);
  const fair = page.locator('.panel-frame.careers');
  await expect(fair).toBeVisible();
  await expect(fair.locator('footer')).toContainText('Left stick Read X Whole treeA Sign');
  /** Whether all of a node is on the screen and nothing lies over its middle. */
  const seen = (selector) => page.locator(selector).evaluate((node) => {
    const { left, top, right, bottom } = node.getBoundingClientRect();
    return top >= 0 && bottom <= window.innerHeight && node.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
  });
  for (const [width, height, text] of [[1280, 720, 'large'], [1024, 640, 'large'], [1024, 640, 'normal']]) {
    await page.setViewportSize({ width, height });
    await setText(text);
    for (let i = 0; i < 5; i += 1) {
      await pad.tap(RIGHT);
      expect(await seen('.contract.open [data-ui=sign]'), `${width} ${text}, to sign`).toBe(true);
      await pad.tap(DOWN);
      await pad.tap(DOWN);
      const { scrolled, most } = await page.locator('.contract.open .contract-full').evaluate((node) => ({ scrolled: node.scrollTop, most: node.scrollHeight - node.clientHeight }));
      expect(most - scrolled, `${width} ${text}, read to the end`).toBeLessThan(12);
    }
    await pad.tap(2);
    await expect(fair.locator('.class-tree')).toBeVisible();
    expect(await seen('[data-ui=tree-sign]'), `${width} ${text}, the tree`).toBe(true);
    for (let i = 0; i < 6; i += 1) await pad.tap(DOWN);
    expect(await page.locator('.class-tree ol').evaluate((node) => node.scrollHeight - node.clientHeight - node.scrollTop)).toBeLessThan(2);
    await pad.tap(B);
    await expect(fair.locator('.class-tree')).toBeHidden();
  }
  assertClean(diag);
});
