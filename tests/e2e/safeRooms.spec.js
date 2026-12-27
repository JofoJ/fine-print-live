import { test, expect as baseExpect } from 'playwright/test';
import { SCREENSHOTS, assertClean, fakePad, openFile } from './helpers.js';

const expect = baseExpect.configure({ timeout: 15_000 });
test.describe.configure({ timeout: 90_000 });
test.use({ viewport: { width: 1280, height: 720 } });

const sheet = (page) => page.evaluate(() => window.__game.act('testShow').result.sheet);
const panel = (page, name) => page.locator(`[data-panel="${name}"]`);

/** Floor 2's first safe room, with `given` laid over the sheet, and a station's panel open. */
async function at(page, station, given) {
  const diag = await openFile(page, { query: '?seed=rest&floor=2', map: 'office' });
  await page.evaluate(([name, laid]) => {
    const { act, telemetry } = window.__game;
    act('testShow', { sheet: laid });
    const { x, z } = telemetry().interactables.stations.find((each) => each.station === name);
    act('testPlaceHero', { x, z: z + 1.1 });
  }, [station, given]);
  await page.keyboard.press('KeyE');
  await expect(panel(page, station)).toBeVisible();
  return diag;
}

test('the cot spends points only once they are signed for', async ({ page }) => {
  const diag = await at(page, 'cot', { unspent: 3 });
  const cot = panel(page, 'cot');
  const before = await sheet(page);
  await cot.locator('[data-plus="brawn"]').click();
  await cot.locator('[data-plus="brawn"]').click();
  await cot.locator('[data-plus="grit"]').click();
  await expect(cot.locator('[data-ui="unspent"]')).toHaveText('0');
  await expect(cot.locator('.gains')).toContainText('Attack +');
  expect((await sheet(page)).unspent).toBe(3);
  await cot.locator('[data-ui="confirm-points"]').click();
  await expect.poll(async () => (await sheet(page)).unspent).toBe(0);
  const { stats } = await sheet(page);
  expect([stats.brawn - before.stats.brawn, stats.grit - before.stats.grit]).toEqual([2, 1]);
  assertClean(diag);
});

test('a large following has three to choose from at each later milestone, and all of it can be read', async ({ page }) => {
  const held = ['tip_jar', 'crowdfunded_vitality', 'pay_per_cast', 'one_trick_contract', 'renewed_for_a_season'];
  const formats = [null, null, 'pay_per_cast', 'one_trick_contract', null];
  const diag = await at(page, 'cot', { subscribers: 68532, subscriberPerks: held, formats: [...formats, ...Array(8).fill(null)] });
  const cot = panel(page, 'cot');
  await expect(cot.locator('.milestone')).toHaveCount(3);
  await expect(cot.locator('[data-perk]:enabled')).toHaveCount(9);
  await expect(cot.locator('.had')).toContainText('the others recharge at half speed');
  await cot.screenshot({ path: `${SCREENSHOTS}/cot-late.png` });
  const cut = await cot.locator('.milestone button').evaluateAll((all) => all.filter((each) => each.scrollWidth > each.clientWidth + 1 || each.scrollHeight > each.clientHeight + 1).map(({ textContent }) => textContent));
  expect(cut).toEqual([]);
  const last = cot.locator('[data-perk="syndication"]');
  await last.scrollIntoViewIfNeeded();
  await last.click();
  await expect.poll(async () => (await sheet(page)).subscriberPerks).toEqual([...held, 'syndication']);
  await expect(cot.locator('[data-perk]:enabled')).toHaveCount(6);
  assertClean(diag);
});

test('the cot gives one Subscriber perk of two', async ({ page }) => {
  const diag = await at(page, 'cot', { subscribers: 150 });
  const cot = panel(page, 'cot');
  const perk = cot.locator('[data-perk]:enabled').first();
  const id = await perk.getAttribute('data-perk');
  await perk.click();
  await expect.poll(async () => (await sheet(page)).subscriberPerks).toEqual([id]);
  await expect(cot.locator('[data-perk]:enabled')).toHaveCount(0);
  assertClean(diag);
});

test('the bank takes gold and gives it back', async ({ page }) => {
  const diag = await at(page, 'bank', { gold: 120, banked: 0 });
  const bank = panel(page, 'bank');
  // The first press is the one everybody wants, so it has the focus.
  await page.keyboard.press('Enter');
  await expect(bank.locator('[data-ui="banked"]')).toHaveText('120');
  await bank.locator('[data-ui="withdraw-some"]').click();
  await expect(bank.locator('[data-ui="carried"]')).toHaveText('50');
  expect(await sheet(page)).toMatchObject({ gold: 50, banked: 70 });
  assertClean(diag);
});

test('the shop says what gear would change, sells it, buys it back, and refuses what is too dear', async ({ page }) => {
  const diag = await at(page, 'shop', { gold: 500, gear: { starter_club: 1, targeting_visor: 1 }, equipped: { weapon: 'starter_club', head: 'targeting_visor' } });
  const shop = panel(page, 'shop');
  await expect(shop.locator('[data-buy="loud_crown"]')).toContainText('Reflex');
  await expect(shop.locator('[data-buy="loud_crown"] .up').first()).toBeVisible();
  await shop.locator('[data-buy="loud_crown"]').click();
  await expect.poll(async () => (await sheet(page)).gear.loud_crown).toBe(1);
  const { gold } = await sheet(page);
  expect(gold).toBeLessThan(500);
  await shop.locator('[data-buy="thunder_sandals"]').click();
  await expect(shop.locator('[data-ui="message"]')).not.toBeEmpty();
  expect((await sheet(page)).gold).toBe(gold);

  await shop.locator('[data-tab="sell"]').click();
  await expect(shop.locator('[data-sell="starter_club"]')).toHaveCount(0); // It is worn.
  await shop.locator('[data-sell="loud_crown"]').click();
  await expect.poll(async () => (await sheet(page)).gold).toBeGreaterThan(gold);
  assertClean(diag);
});

test('the locker keeps, gives back, and plays a video that teaches its skill', async ({ page }) => {
  const diag = await at(page, 'locker', { items: { stale_bagel: 2, video_phase_step: 1 }, locker: {} });
  const locker = panel(page, 'locker');
  await locker.locator('[data-stow="stale_bagel"]').click();
  await expect.poll(async () => (await sheet(page)).locker.stale_bagel).toBe(1);
  await locker.locator('[data-take="stale_bagel"]').click();
  await expect.poll(async () => (await sheet(page)).items.stale_bagel).toBe(2);
  await locker.locator('[data-watch="video_phase_step"]').click();
  await expect(locker.locator('.learned')).toBeVisible();
  const after = await sheet(page);
  expect(after.skills).toHaveProperty('phase_step');
  expect(after.items.video_phase_step ?? 0).toBe(0);
  assertClean(diag);
});

test('a pile of Parcels too tall for its panel scrolls, and none is squashed under its own words', async ({ page }) => {
  const parcels = Array.from({ length: 16 }, (_, i) => ({ id: `p${i}`, tier: 'standard', from: 'rated' }));
  const diag = await at(page, 'mail', { parcels, parcelsGiven: parcels.length });
  await expect.poll(() => panel(page, 'mail').locator('.pile-of').evaluate((node) => ({
    squashed: [...node.querySelectorAll('.row')].filter((row) => row.scrollHeight > row.clientHeight + 1).length,
    scrolls: node.scrollHeight > node.clientHeight,
  }))).toEqual({ squashed: 0, scrolls: true });
  assertClean(diag);
});

test('Parcels open one at a time with the best on show, and a sponsor signs', async ({ page }) => {
  const diag = await at(page, 'mail', {
    subscribers: 640, parcelsGiven: 2,
    parcels: [{ id: 'p1', tier: 'notarized', from: 'grubb' }, { id: 'p2', tier: 'standard', from: 'rated' }],
    sponsors: [], offers: [{ id: 'grubb', liked: true }, { id: 'duchess', liked: false }, { id: 'murn', liked: false }],
  });
  const mail = panel(page, 'mail');
  await page.keyboard.press('Enter');
  const best = mail.locator('.prize.best');
  await expect(best).toBeInViewport({ ratio: 1 });
  expect((await sheet(page)).parcels.map(({ id }) => id)).toEqual(['p2']);
  // The same key goes on to the next.
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await sheet(page)).parcels.length).toBe(0);

  await mail.locator('[data-tab="sponsors"]').click();
  await expect(mail.locator('[data-offer]')).toHaveCount(3);
  await expect(mail.locator('[data-sign="duchess"]')).toBeInViewport({ ratio: 1 });
  await mail.locator('[data-sign="duchess"]').click();
  await expect.poll(async () => (await sheet(page)).sponsors.map(({ id }) => id)).toEqual(['duchess']);
  await expect(page.locator('[data-crest="duchess"]')).toBeVisible();
  assertClean(diag);
});

test('a better piece forgotten in the pack is named, and the next Tab opens on the gear', async ({ page }) => {
  const diag = await at(page, 'mail', {
    cls: 'pyrotechnician', gear: { hood_of_mystery: 1, loud_crown: 1 },
    equipped: { weapon: null, head: 'hood_of_mystery', body: null, feet: null, trinket1: null, trinket2: null },
    parcelsGiven: 1, parcels: [{ id: 'p1', tier: 'standard', from: 'rated' }],
  });
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await sheet(page)).parcels.length).toBe(0);
  await page.keyboard.press('Escape');
  await expect(panel(page, 'mail')).toHaveCount(0);
  await expect(page.locator('#notice')).toContainText('Better for you than the');
  await page.keyboard.press('Tab');
  const tab = (name) => panel(page, 'prep').locator(`[data-tab="${name}"]`);
  await expect(tab('gear')).toHaveAttribute('aria-selected', 'true');
  // It opens on the piece itself, so one more key wears it.
  await expect(panel(page, 'prep').locator('[data-wear="loud_crown"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await sheet(page)).equipped.head).toBe('loud_crown');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await expect(tab('skills')).toHaveAttribute('aria-selected', 'true');
  assertClean(diag);
});

/** At the open door of a room on hold, with two pieces of chalk in the pack. */
async function atOpenDoor(page) {
  const diag = await openFile(page, { query: '?seed=lob', map: 'office' });
  await page.evaluate(() => {
    const { act, telemetry, state } = window.__game;
    act('testShow', { sheet: { items: { warding_chalk: 2 } } });
    const { interactables, world: { dungeon } } = telemetry();
    const sealed = state().rooms.filter(({ kind }) => kind === 'sealed').map(({ id }) => id);
    const door = interactables.doors.find(({ roomId, locked }) => sealed.includes(roomId) && !locked);
    const room = dungeon.rooms.find(({ id }) => id === door.roomId);
    const inward = door.orientation === 'vertical' ? { x: Math.sign(room.cx - door.x), z: 0 } : { x: 0, z: Math.sign(room.cz - door.z) };
    window.inside = { x: door.x + inward.x * 2.5, z: door.z + inward.z * 2.5 };
    act('testPlaceHero', { x: door.x - inward.x * 0.8, z: door.z - inward.z * 0.8, facing: Math.atan2(inward.x, inward.z) });
  });
  await page.keyboard.press('KeyE');
  await expect(page.locator('#room-card')).toBeVisible();
  return diag;
}

test('from an open door, a click past the Curtain lobs what was picked', async ({ page }) => {
  const diag = await atOpenDoor(page);
  await page.keyboard.press('Tab');
  await panel(page, 'prep').locator('[data-tab="belt"]').click();
  await panel(page, 'prep').locator('[data-lob="warding_chalk"]').click();
  await expect(page.locator('.lobbing')).toBeVisible();
  const spot = await page.evaluate(() => window.__game.act('testProjectPoint', window.inside).result);
  await page.mouse.click(spot.x * 1280, (1 - spot.y) * 720); // It comes as parts of the screen, from the bottom left.
  await expect.poll(async () => (await sheet(page)).items.warding_chalk).toBe(1);
  // It is on the card at the door, with the monsters.
  await expect(page.locator('#room-card')).toContainText('Warding Chalk');
  assertClean(diag);
});

test('a lob needs no mouse: the keys aim it and throw it, and so does a pad', async ({ page }) => {
  const pad = await fakePad(page);
  const diag = await atOpenDoor(page);
  const chalk = async () => (await sheet(page)).items.warding_chalk ?? 0;
  const me = () => page.evaluate(() => { const { x, z, attack } = window.__game.state().contestants[0]; return { x, z, attack }; });
  const spot = () => page.evaluate(() => window.__game.telemetry().aimedLob);
  const lobbing = page.locator('.lobbing');
  const pick = async () => {
    await panel(page, 'prep').locator('[data-tab="belt"]').click();
    await panel(page, 'prep').locator('[data-lob="warding_chalk"]').focus();
  };
  await page.keyboard.press('Tab');
  await pick();
  const stood = await me();

  await page.keyboard.press('Enter');
  await expect(lobbing).toBeVisible();
  const first = await spot();
  await page.keyboard.down('KeyA');
  await expect.poll(async () => { const { x, z } = await spot(); return Math.hypot(x - first.x, z - first.z); }).toBeGreaterThan(0.3);
  await page.keyboard.up('KeyA');
  await page.keyboard.press('Escape');
  await expect(lobbing).toHaveCount(0);
  await expect(panel(page, 'prep')).toBeVisible();
  expect(await chalk()).toBe(2);
  await pick();
  await page.keyboard.press('Enter');
  await expect(lobbing).toBeVisible();
  await page.keyboard.press('KeyJ');
  await expect.poll(chalk).toBe(1);
  await expect(lobbing).toHaveCount(0);

  await pick();
  await pad.tap(0);
  await expect(lobbing).toContainText('Left stick Aim');
  const second = await spot();
  await pad.tilt(-1, 0, 0, 0);
  await expect.poll(async () => { const { x, z } = await spot(); return Math.hypot(x - second.x, z - second.z); }).toBeGreaterThan(0.3);
  await pad.tilt(0, 0, 0, 0);
  await pad.tap(1);
  await expect(lobbing).toHaveCount(0);
  expect(await chalk()).toBe(1);
  await pick();
  await pad.tap(0);
  await expect(lobbing).toBeVisible();
  await pad.tap(0);
  await expect.poll(chalk).toBe(0);
  await pad.frames(10);
  expect(await me(), 'nobody walked or swung meanwhile').toEqual(stood);
  await expect(page.locator('#room-card')).toContainText('Warding Chalk');
  assertClean(diag);
});
