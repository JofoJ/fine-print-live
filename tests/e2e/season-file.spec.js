// What a run of The Season leaves for the next, in the browser: the card, the doors and Backstage.

import { test, expect as baseExpect } from 'playwright/test';
import { assertClean, attachDiagnostics, fileUrl, goOn, standAt, startStaticServer } from './helpers.js';

const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 90_000 });

const KEY = 'fine-print-live.season-file';
const ui = (page, name) => page.locator(`[data-ui="${name}"]`);
const state = (page) => page.evaluate(() => window.__game.state());
const readyToPlay = (page) => page.waitForFunction(() => window.__game?.state().season && document.getElementById('ui'));
const act = (page, name, options) => page.evaluate(([action, given]) => window.__game.act(action, given), [name, options]);
const kept = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key))?.file, KEY);
const FILE = {
  runs: 4, finishes: {}, furthest: 7, downs: { chair: 2 }, streak: 2, same: 1, last: { stop: 3, arena: 'none', by: 'chair' }, lost: ['second_opinion', 'polite_absence'],
  rerun: 'second_opinion', rematch: 'chair', royalties: 36, owned: [], retainer: null, learned: { bouncer: ['stonewall'] }, starts: {},
};
/** Before the page: what this browser held. Only once, so that a reload finds what the page kept. */
const holding = (page, file) => page.addInitScript(([key, held]) => {
  if (window.name === 'held') return;
  window.name = 'held';
  localStorage.setItem(key, held);
}, [KEY, JSON.stringify({ version: 1, file })]);

async function fall(page) {
  await expect.poll(async () => {
    await act(page, 'testShow', { health: 0.01 });
    return (await state(page)).gameState;
  }, { intervals: [100] }).toBe('results');
}
async function clearRoom(page) {
  await expect.poll(async () => {
    await page.evaluate(() => window.__game.telemetry().enemies.enemies.forEach(({ id }) => window.__game.act('testSetEnemyHp', { id, hp: 0 })));
    return ui(page, 'objective').textContent();
  }).toMatch(/^Hear the offer from /);
}
const offers = (page) => page.evaluate(() => window.__game.telemetry().interactables.offers);

test('one press on the card picks what comes back and starts the next run, by keyboard and by controller', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.addInitScript(() => {
    window.pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.pad, null, null, null];
  });
  await page.goto(`${fileUrl()}?season=1&seed=again`);
  await goOn(page, { sponsor: 'vex' });
  const held = { attack: { id: 'second_opinion', rarity: 0 }, dodge: { id: 'polite_absence', rarity: 2 } };
  await act(page, 'testShow', { sheet: { addenda: held } });
  await fall(page);
  const card = ui(page, 'results');
  await expect(card).toContainText('Royalties+10 (10)');
  await expect(card).toContainText('You can afford');
  await expect(ui(page, 'rerun-polite_absence')).toBeFocused(); // The rarest first.
  await expect(ui(page, 'results-on')).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await expect(ui(page, 'rerun-second_opinion')).toBeFocused();
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).season.run).toBe(2);
  await expect.poll(async () => (await kept(page)).rerun).toBe('second_opinion');
  await clearRoom(page);
  const back = (await offers(page)).filter(({ rerun }) => rerun);
  expect(back.map(({ addendum }) => addendum.id)).toEqual(['second_opinion']);

  await act(page, 'testStop', { stop: 3 });
  await act(page, 'testShow', { sheet: { addenda: held } });
  await fall(page);
  await expect(ui(page, 'rerun-polite_absence')).toBeFocused();
  const press = (button, pressed) => page.evaluate(([at, on]) => { window.pad.buttons[at] = { pressed: on, value: Number(on) }; }, [button, pressed]);
  await press(15, true);
  await expect(ui(page, 'rerun-second_opinion')).toBeFocused();
  await press(15, false);
  await press(0, true);
  await expect.poll(async () => (await state(page)).season.run).toBe(3);
  await press(0, false);
  expect((await kept(page)).rerun).toBe('second_opinion');
  assertClean(diag);
});

test('Royalties are spent Backstage with the keyboard, and what they bought is there after a reload', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await holding(page, FILE);
  // From a server: a page of a file that is reloaded at once may lose what it has just kept.
  const server = await startStaticServer();
  diag.allowedOrigins.push(server.origin);
  await page.goto(`${server.url}?season=1&seed=spend`);
  await readyToPlay(page);
  await standAt(page, 'file');
  await page.keyboard.press('KeyE');
  const panel = ui(page, 'panel');
  await expect(panel).toContainText('Your File');
  await expect(ui(page, 'royalties')).toHaveText('36 Royalties');
  await expect(panel).toContainText('Another way to start, as the Bouncer');
  // It all fits with nothing to scroll to.
  expect(await panel.locator('.panel-body').evaluate(({ clientHeight, scrollHeight }) => scrollHeight - clientHeight)).toBe(0);
  await expect(ui(page, 'ware-weapon_bouncer')).toBeFocused();
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'ware-weapon_bouncer')).toHaveAttribute('aria-pressed', 'true');
  await expect(ui(page, 'ware-weapon_bouncer')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(ui(page, 'ware-catering')).toBeFocused();
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'file-said')).toContainText('Catering is yours');
  await expect(ui(page, 'royalties')).toHaveText('11 Royalties');
  await ui(page, 'ware-skill_bouncer').focus();
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'file-said')).toHaveText('4 more Royalties needed.');
  await ui(page, 'ware-rerun').focus();
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'ware-rerun')).toContainText('Polite Absence');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await standAt(page, 'stunt_double');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).contestants[0].cls).toBe('stunt_double');
  await standAt(page, 'file');
  await page.keyboard.press('KeyE');
  await ui(page, 'ware-skill_stunt_double').focus();
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'file-said')).toHaveText('Learn a skill by Coaching first.');
  await page.keyboard.press('Escape');
  await standAt(page, 'bouncer');
  await expect(ui(page, 'room-card')).toContainText('Low-Tide Staff');

  await page.reload();
  expect(await kept(page)).toMatchObject({ royalties: 11, owned: ['weapon_bouncer', 'catering'], retainer: 'catering', rerun: 'polite_absence' });
  await goOn(page, { sponsor: 'vex' });
  const { items, gear } = await page.evaluate(() => { const { items: carried, gear: worn } = window.__game.state().contestants[0]; return { items: carried, gear: worn }; });
  expect(items.healing_potion).toBe(3);
  expect(JSON.stringify(gear)).toContain('tide_staff');
  assertClean(diag);
  await server.close();
});

test('a skill that Coaching taught is one to start with, and a Rematch is on one door and over the monster', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await holding(page, { ...FILE, owned: ['skill_bouncer', 'second_reading'], retainer: 'second_reading' });
  await page.goto(`${fileUrl()}?season=1&seed=rematch`);
  await readyToPlay(page);
  await standAt(page, 'file');
  await page.keyboard.press('KeyE');
  await ui(page, 'ware-skill_bouncer').focus();
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'ware-skill_bouncer')).toContainText('Stonewall');
  await page.keyboard.press('Escape');
  await standAt(page, 'bouncer');
  await expect(ui(page, 'room-card')).toContainText('Stonewall');
  await goOn(page, { sponsor: 'vex' });
  await clearRoom(page);
  const place = (thing) => act(page, 'testPlaceHero', { x: thing.x, z: thing.z });

  await place((await offers(page))[0]);
  await page.keyboard.press('KeyE');
  const desk = page.locator('.desk');
  await expect(desk).toHaveAttribute('data-sponsor', 'vex');
  await expect(ui(page, 'redraw')).toContainText('Second Reading');
  await ui(page, 'redraw').focus();
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await offers(page)).length).toBe(3);
  await expect(desk).not.toHaveAttribute('data-sponsor', 'vex');
  await expect(page.locator('.offer-card').first()).toBeFocused();
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'objective')).toHaveText('Pick a door and sign for it');

  const { contracts } = (await state(page)).season;
  const marked = contracts.findIndex(({ rematch }) => rematch);
  expect(contracts.filter(({ rematch }) => rematch)).toHaveLength(1);
  const door = await page.evaluate((at) => window.__game.telemetry().world.dungeon.doors.find(({ contract }) => contract === at), marked);
  const [dx, dz] = { north: [0, -1.2], south: [0, 1.2], west: [1.2, 0], east: [-1.2, 0] }[door.side];
  await place({ x: door.x + dx, z: door.z + dz });
  await expect(ui(page, 'room-card')).toContainText('Rematch. Feral Swivel Chair downed you. Beat one for 5 Royalties.');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).season.stop).toBe(2);
  await expect(ui(page, 'clause')).toContainText('Feral Swivel Chair');
  // It has to go down to a blow: one that a test puts out is no kill.
  await expect.poll(async () => {
    await page.evaluate(() => {
      const chair = window.__game.telemetry().enemies.enemies.find(({ kind, alive }) => kind === 'chair' && alive);
      if (!chair) return;
      window.__game.act('testSetEnemyHp', { id: chair.id, hp: 1 });
      window.__game.act('testPlaceHero', { x: chair.x + 0.9, z: chair.z });
    });
    await page.keyboard.press('KeyJ');
    return page.evaluate(() => { const { toast, toastQueue } = window.__game.telemetry().hud; return [toast?.text, ...toastQueue]; });
  }, { intervals: [100] }).toContain('REMATCH WON: 5 ROYALTIES');
  assertClean(diag);
});
