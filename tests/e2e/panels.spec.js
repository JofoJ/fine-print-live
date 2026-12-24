import { test, expect } from 'playwright/test';
import { assertClean, openFile, openTestRoom, visibleText } from './helpers.js';

test.use({ viewport: { width: 1280, height: 720 } });

const me = (page) => page.evaluate(() => window.__game.state().contestants[0]);
const ui = (page) => page.evaluate(() => window.__game.telemetry().ui);
const panel = (page, name) => page.locator(`[data-panel="${name}"]`);

/** Stand in the corridor at an unlocked sealed door; gives a spot well inside its room. */
const standAtDoor = (page) => page.evaluate(() => {
  const { act, telemetry, state } = window.__game;
  const { interactables, world: { dungeon } } = telemetry();
  const sealed = state().rooms.filter(({ kind }) => kind === 'sealed').map(({ id }) => id);
  const door = interactables.doors.find(({ roomId, locked }) => sealed.includes(roomId) && !locked);
  const room = dungeon.rooms.find(({ id }) => id === door.roomId);
  const inward = door.orientation === 'vertical' ? { x: Math.sign(room.cx - door.x), z: 0 } : { x: 0, z: Math.sign(room.cz - door.z) };
  act('testPlaceHero', { x: door.x - inward.x * 0.8, z: door.z - inward.z * 0.8, facing: Math.atan2(inward.x, inward.z) });
  return { x: door.x + inward.x * 1.6, z: door.z + inward.z * 1.6 };
});

test('the card at a door says who is inside, and Clause speaks once it is live', async ({ page }) => {
  const diag = await openFile(page, { query: '?seed=card', map: 'office' });
  const card = page.locator('#room-card');
  await expect(card).toBeHidden();
  const inside = await standAtDoor(page);
  await page.keyboard.press('KeyE');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Weak to');
  await page.evaluate((spot) => window.__game.act('testPlaceHero', spot), inside);
  await expect(card).toBeHidden();
  await expect(page.locator('#clause')).toContainText('By passing the Curtain');

  // No panel opens in a live room, and the HUD says why.
  await page.keyboard.press('Tab');
  await expect(panel(page, 'prep')).toHaveCount(0);
  expect(await visibleText(page)).toContain('NOT WHILE THE ROOM IS LIVE');
  assertClean(diag);
});

test('Tab opens the sheet, a click and a key fill slots, and Esc shuts it', async ({ page }) => {
  const diag = await openTestRoom(page, { query: '&race=mothfolk&class=electrician&level=30' });
  await page.keyboard.press('Tab');
  const prep = panel(page, 'prep');
  await expect(prep).toBeVisible();
  const { known, loadout } = await me(page);
  const spare = known.filter((id) => !loadout.includes(id));
  expect(spare.length).toBeGreaterThan(1);

  await prep.locator('[data-slot="2"]').click();
  await prep.locator(`[data-skill="${spare[0]}"]`).click();
  await expect.poll(async () => (await me(page)).loadout[2]).toBe(spare[0]);
  await expect(prep.locator(`[data-skill="${spare[0]}"]`)).toHaveAttribute('aria-pressed', 'true');

  await prep.locator(`[data-skill="${spare[1]}"]`).focus();
  await page.keyboard.press('Digit1');
  await expect.poll(async () => (await me(page)).loadout[0]).toBe(spare[1]);

  await page.keyboard.press('Escape');
  await expect(prep).toHaveCount(0);
  expect((await ui(page)).paused).toBe(false);
  assertClean(diag);
});

test('gear says what it would change, and one press puts it on', async ({ page }) => {
  await openTestRoom(page, { query: '&race=human&level=5&gear=starter_club,warm_sword' });
  await page.keyboard.press('Tab');
  const prep = panel(page, 'prep');
  await prep.locator('[data-tab="gear"]').click();
  await expect(prep.locator('[data-wear="starter_club"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(prep.locator('[data-wear="warm_sword"] .up').first()).toBeVisible();
  const before = (await me(page)).stats.brawn;
  await prep.locator('[data-wear="warm_sword"]').click();
  await expect.poll(async () => (await me(page)).stats.brawn).toBe(before + 3);
});

test('an open panel holds the fight keys and lets go of the walking ones', async ({ page }) => {
  await openTestRoom(page);
  await page.keyboard.press('Tab');
  const from = await me(page);
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  expect((await me(page)).stamina).toBe(from.stamina);
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await me(page)).x).not.toBe(from.x);
  await page.keyboard.up('KeyD');
});

test('the arrows and Enter are enough to fill a slot', async ({ page }) => {
  await openTestRoom(page, { query: '&race=mothfolk&class=electrician&level=30' });
  const before = (await me(page)).loadout;
  await page.keyboard.press('Tab');
  await panel(page, 'prep').locator('[data-slot="0"]').focus();
  await page.keyboard.press('Enter');
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await me(page)).loadout).not.toEqual(before);
});

test('Esc stops the clock and starts it again', async ({ page }) => {
  await openTestRoom(page);
  const time = () => page.evaluate(() => window.__game.state().time);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  const at = await time();
  await page.waitForTimeout(200);
  expect(await time()).toBe(at);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeHidden();
  await expect.poll(time).toBeGreaterThan(at);
});

test('nothing in a panel is smaller than 14 pixels', async ({ page }) => {
  await openTestRoom(page, { query: '&race=bog_goblin&class=electrician&level=30&gear=ogre_helm,sponsor_plate' });
  await page.keyboard.press('Tab');
  for (const tab of ['skills', 'gear', 'belt']) {
    await panel(page, 'prep').locator(`[data-tab="${tab}"]`).click();
    const smallest = await page.evaluate(() => Math.min(...[...document.querySelectorAll('#panels *')]
      .filter((node) => [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim()))
      .map((node) => parseFloat(getComputedStyle(node).fontSize))));
    expect(smallest, tab).toBeGreaterThanOrEqual(14);
  }
});

test('a list too long for its panel scrolls, and no card is squashed under its own words', async ({ page }) => {
  const trinkets = 'two_tailed_coin,left_earbud,dragonscale_fob,borrowed_heart,ring_everything,static_keychain,grounding_crystal,prophecy_chip,wizard_bookmark,probation_familiar';
  await openTestRoom(page, { query: `&race=mothfolk&class=electrician&level=30&gear=${trinkets}` });
  await page.keyboard.press('Tab');
  const prep = panel(page, 'prep');
  /** The cards whose words run past their own edge, and whether the list has more than it can show. */
  const list = () => prep.locator('.list').evaluate((node) => ({
    squashed: [...node.querySelectorAll('.row')].filter((row) => row.scrollHeight > row.clientHeight + 1).map((row) => row.innerText),
    scrolls: node.scrollHeight > node.clientHeight,
  }));
  await expect.poll(list, 'skills').toEqual({ squashed: [], scrolls: true });

  await prep.locator('[data-tab="gear"]').click();
  for (const slot of ['trinket1', 'trinket2']) {
    await prep.locator(`[data-gear="${slot}"]`).click();
    await expect(prep.locator(`[data-gear="${slot}"]`)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(list, slot).toEqual({ squashed: [], scrolls: true });
  }
});

test('the Career Fair offers five contracts, asks once, and signs one with its first skills', async ({ page }) => {
  const diag = await openFile(page, { query: '?seed=fair&floor=2', map: 'office' });
  await page.evaluate(() => {
    const { act, telemetry } = window.__game;
    const { x, z } = telemetry().interactables.stations.find(({ station }) => station === 'careers');
    act('testPlaceHero', { x, z: z + 1.2 });
  });
  await page.keyboard.press('KeyE');
  await expect(page.locator('.contract')).toHaveCount(5);

  // Read along the table by keyboard, and take the one it stops at.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  const chosen = page.locator('.contract.open');
  await expect(chosen).toHaveCount(1);
  const cls = await chosen.getAttribute('data-class');
  expect(cls).toBe(await page.locator('.contract').nth(2).getAttribute('data-class'));
  await chosen.locator('[data-ui="sign"]').click();

  // Esc goes back to the table, not out of the fair.
  await expect(page.locator('.binding')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.binding')).toBeHidden();
  expect((await me(page)).cls).toBe(null);

  await chosen.locator('[data-ui="sign"]').click();
  await page.locator('[data-ui="sign-here"]').click();
  await expect(page.locator('.ceremony.over')).toBeVisible({ timeout: 15_000 });
  expect(await me(page)).toMatchObject({ cls });
  await expect(page.locator('.drop-slot:has(.fallen)')).toHaveCount(2);

  await page.keyboard.press('Enter');
  await expect(panel(page, 'careers')).toHaveCount(0);
  assertClean(diag);
});
