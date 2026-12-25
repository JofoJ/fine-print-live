import { test, expect as baseExpect } from 'playwright/test';
import { SPONSORS } from '../../src/game/content/live/sponsors.js';
import { assertClean, attachDiagnostics, fileUrl } from './helpers.js';

const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 90_000 });

const ui = (page, name) => page.locator(`[data-ui="${name}"]`);
const focused = (page) => page.evaluate(() => document.activeElement.dataset.ui ?? null);
const state = (page) => page.evaluate(() => window.__game.state());
const readyToPlay = (page) => page.waitForFunction(() => window.__game?.state().season && document.getElementById('ui'));

/** A controller the test holds: `buttons` are the ones that are down. */
async function plugIn(page) {
  await page.addInitScript(() => {
    window.pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.pad, null, null, null];
  });
  const set = (button, pressed) => page.evaluate(([at, on]) => { window.pad.buttons[at] = { pressed: on, value: Number(on) }; }, [button, pressed]);
  const frames = () => page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))); }));
  return {
    /** A press that opens another page is over with the page it was made on. */
    async tap(button) {
      try {
        await set(button, true);
        await frames();
        await set(button, false);
        await frames();
      } catch (error) {
        if (!/navigation|closed/.test(error.message)) throw error;
        await page.waitForLoadState();
      }
    },
    stick: (x, y) => page.evaluate((axes) => { window.pad.axes = [...axes, 0, 0]; }, [x, y]),
  };
}

test('a season is started, played and paused with the keyboard alone', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(fileUrl());
  await expect(ui(page, 'play')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(ui(page, 'season')).toBeFocused();
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('heading', { name: 'BACKSTAGE' })).toBeVisible();
  await expect(ui(page, 'play-bouncer')).toBeFocused();
  // It all fits with nothing to scroll to.
  expect(await page.evaluate(() => { const { clientHeight, scrollHeight } = document.getElementById('screens'); return scrollHeight - clientHeight; })).toBe(0);
  await page.keyboard.press('ArrowRight');
  await expect(ui(page, 'play-pyrotechnician')).toBeFocused();
  await page.keyboard.press('KeyE');
  await readyToPlay(page);

  const first = await state(page);
  expect(first.season).toMatchObject({ run: 1, fight: 1, fights: 8 });
  expect(first.contestants[0].cls).toBe('pyrotechnician');
  await expect(ui(page, 'objective')).toHaveText('Clear this room for an Addendum');

  await page.keyboard.press('Escape');
  await expect(ui(page, 'pause')).toBeVisible();
  await expect(ui(page, 'pause')).toContainText('K');
  await page.keyboard.press('ArrowRight');
  await expect(ui(page, 'leave')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'pause')).toBeHidden();

  await page.keyboard.press('KeyK');
  await expect.poll(async () => Object.keys((await state(page)).contestants[0].cooldowns).length).toBeGreaterThan(0);
  assertClean(diag);
});

test('a season is started, played and paused with a controller alone', async ({ page }) => {
  const diag = attachDiagnostics(page);
  const pad = await plugIn(page);
  await page.goto(fileUrl());
  await expect(ui(page, 'play')).toBeFocused();
  await pad.tap(13);
  await expect(ui(page, 'season')).toBeFocused();
  await pad.tap(0);
  await expect(ui(page, 'play-bouncer')).toBeFocused();
  await pad.stick(1, 0);
  await expect.poll(() => focused(page)).not.toBe('play-bouncer');
  await pad.stick(0, 0);
  await page.locator('[data-ui=play-pyrotechnician]').focus();
  await pad.tap(0);
  await readyToPlay(page);

  await pad.tap(9);
  await expect(ui(page, 'pause')).toBeVisible();
  await pad.tap(1);
  await expect(ui(page, 'pause')).toBeHidden();
  await pad.tap(9);
  await expect(ui(page, 'pause')).toContainText('LB');
  await pad.tap(0);
  await expect(ui(page, 'pause')).toBeHidden();
  expect(await page.evaluate(() => window.__game.telemetry().input.device)).toBe('pad');

  await pad.tap(4);
  await expect.poll(async () => Object.keys((await state(page)).contestants[0].cooldowns).length).toBeGreaterThan(0);
  assertClean(diag);
});

test('the next room is drawn as the way out is taken, and today’s floors have no season', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}?season=1&ai=1&seed=doors`);
  await ui(page, 'play-bouncer').click();
  await readyToPlay(page);
  const before = await page.evaluate(() => window.__game.telemetry().world.floorSeed);
  // The bot plays; its foes are nearly down already.
  await page.evaluate(() => {
    const { enemies } = window.__game.telemetry().enemies;
    enemies.forEach(({ id }) => window.__game.act('testSetEnemyHp', { id, hp: 1 }));
  });
  await expect.poll(async () => (await state(page)).season.fight, { timeout: 60_000 }).toBe(2);
  const world = await page.evaluate(() => window.__game.telemetry().world);
  expect(world.floorSeed).not.toBe(before);
  expect(world.currentRoom).toBe(0);
  assertClean(diag);

  await page.goto(`${fileUrl()}?guest=1`);
  await page.waitForFunction(() => Boolean(window.__game));
  expect((await state(page)).season).toBe(null);
});

const place = (page, { x, z }) => page.evaluate((at) => window.__game.act('testPlaceHero', at), { x, z });

test('a cleared room lays out three Addenda; one is taken, and a door shows its contract and is signed', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}?season=1&seed=doors`);
  await ui(page, 'play-bouncer').click();
  await readyToPlay(page);
  await expect.poll(async () => {
    await page.evaluate(() => window.__game.telemetry().enemies.enemies.forEach(({ id }) => window.__game.act('testSetEnemyHp', { id, hp: 0 })));
    return ui(page, 'objective').textContent();
  }).toBe('Pick one Addendum');
  const offers = await page.evaluate(() => window.__game.telemetry().interactables.offers);
  expect(offers).toHaveLength(3);
  const speech = page.locator('#speech');
  for (const offer of offers) {
    await place(page, offer);
    await expect(speech).toContainText('E  take, and leave the others');
  }
  const called = await speech.locator('strong').textContent();
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'objective')).toHaveText('Pick a door and sign for it');
  await expect(speech).toBeHidden();
  // On the left of the bar, or for an Encore in its own meter.
  await expect(page.locator('[data-ui=crests] .addendum, [data-ui=encore] .picture .icon')).toHaveCount(1);
  await page.keyboard.press('Tab');
  await page.getByRole('tab', { name: 'Addenda' }).click();
  await expect(page.locator('.row.held')).toHaveCount(5);
  await expect(page.locator('.row.held').filter({ hasText: called })).toHaveCount(1);
  await page.keyboard.press('Escape');

  const { season: { contracts } } = await state(page);
  const card = ui(page, 'room-card');
  await expect(card).toBeHidden();

  const doors = await page.evaluate(() => window.__game.telemetry().world.dungeon.doors.filter(({ way }) => way === 'out'));
  expect(doors).toHaveLength(contracts.length);
  for (const { side, x, z, contract } of doors) {
    const inward = side === 'south' ? { x, z: z + 1.2 } : { x: x + 1.2, z };
    await place(page, inward);
    const { reward, monsters } = contracts[contract];
    await expect(card.getByRole('heading')).toHaveText({
      gold: `${reward.amount} gold`, first_aid: 'First Aid', upgrade: 'Upgrade', addendum: SPONSORS[reward.sponsor]?.name,
    }[reward.kind]);
    await expect(card.locator('.foe')).toHaveCount(new Set(monsters).size);
  }
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).season.fight).toBe(2);
  expect((await state(page)).season.reward).toEqual(contracts[doors.at(-1).contract].reward);
  await expect(card).toBeHidden();
  assertClean(diag);
});

test('an Encore fills, says when it is full, and goes off from the keyboard and from a controller', async ({ page }) => {
  const diag = attachDiagnostics(page);
  const pad = await plugIn(page);
  await page.goto(`${fileUrl()}?season=1&seed=encore`);
  await ui(page, 'play-bouncer').click();
  await readyToPlay(page);
  const act = (name, options) => page.evaluate(([action, given]) => window.__game.act(action, given), [name, options]);
  const encore = async () => (await state(page)).contestants[0].encore;
  const meter = ui(page, 'encore');
  await expect(meter).toBeVisible();
  await act('testShow', { encore: 0.5, sheet: { addenda: { encore: { id: 'void_says_hello', rarity: 1 } } } });
  await expect(meter).toHaveAttribute('title', /The Void Says Hello \(Encore, uncommon\)/);
  await expect(meter).toContainText('R');
  await page.keyboard.press('KeyR');
  await expect(meter).toContainText('Not full yet');

  await act('testShow', { encore: 1, health: 1 });
  await expect(meter).toHaveClass(/ready/);
  await page.keyboard.press('KeyR');
  await expect.poll(async () => (await encore()).charge).toBeLessThan(1);
  await expect(meter).not.toHaveClass(/ready/);

  await expect.poll(async () => (await encore()).act).toBe(null);
  const { enemies } = await page.evaluate(() => window.__game.telemetry().enemies);
  for (const { id } of enemies) await act('testSetEnemyHp', { id, hp: 900 });
  await act('testShow', { encore: 1, health: 1, sheet: { addenda: {} } });
  await pad.tap(3);
  await expect.poll(async () => (await encore()).charge).toBeLessThan(1);
  await expect(meter).toContainText('Y');
  assertClean(diag);
});

test('fine print is on the card and over the door, and by the objective for as long as it is in force', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}?season=1&seed=doors`);
  await ui(page, 'play-bouncer').click();
  await readyToPlay(page);
  const act = (name, options) => page.evaluate(([action, given]) => window.__game.act(action, given), [name, options]);
  const clear = () => expect.poll(async () => {
    await page.evaluate(() => window.__game.telemetry().enemies.enemies.forEach(({ id }) => window.__game.act('testSetEnemyHp', { id, hp: 0 })));
    return ui(page, 'objective').textContent();
  }).toBe('Pick a door and sign for it');
  await act('testContract', { reward: { kind: 'gold', amount: 30 } });
  await expect(ui(page, 'fine-print')).toBeHidden();
  await clear();
  const { season: { contracts } } = await state(page);
  expect(contracts.filter(({ clause }) => clause === null)).toHaveLength(1);
  const at = contracts.findIndex(({ clause }) => clause !== null);
  await act('testDoor', { at, contract: { clause: 'staggered', later: ['intern', 'chair'] } });

  const door = await page.evaluate((contract) => window.__game.telemetry().world.dungeon.doors.find((each) => each.contract === contract), at);
  await place(page, door.side === 'south' ? { x: door.x, z: door.z + 1.2 } : { x: door.x + 1.2, z: door.z });
  const card = ui(page, 'room-card');
  await expect(card).toContainText('Fine print: “Admission is staggered.”');
  await expect(card).toContainText('Arriving late: 1× Feral Swivel Chair, 1× Unpaid Intern');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).season.fight).toBe(2);
  expect((await state(page)).season.clause).toBe('staggered');
  await expect(ui(page, 'fine-print')).toHaveText('Two more monsters arrive once the first are down');
  await expect(ui(page, 'clause')).toContainText('Admission is staggered.');
  await expect.poll(async () => {
    await page.evaluate(() => window.__game.telemetry().enemies.enemies.forEach(({ id }) => window.__game.act('testSetEnemyHp', { id, hp: 0 })));
    return ui(page, 'fine-print').isHidden();
  }).toBe(true);
  assertClean(diag);
});
