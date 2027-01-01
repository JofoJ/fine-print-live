// What is laid over the floor keeps clear of itself, with as much of it up at once as there can be.

import { test, expect } from 'playwright/test';
import { assertClean, openFile, soon, startGameServer } from './helpers.js';

const PARTS = ['#guide .map', '#guide .objective', '#clause', '#prompt', '#notice', '#room-card', '#left-of-bar', '#vitals', '#stats', '#face', '#right-of-bar', '#counters', '#dial', '#sound-hint'];

const SIGNED_OUT = 'Not filed. Sign in again in another tab.';

/** Every pair of the parts on the screen that share any of it, and which parts there are. The skill bar is the canvas's. */
const overlaps = (page, among = PARTS) => page.evaluate((parts) => {
  const slots = window.__game.telemetry().hud.skillSlots;
  const last = slots.at(-1);
  const boxes = [
    { name: 'the skills', left: slots[0].x, top: last.y, right: last.x + last.size, bottom: last.y + last.size },
    ...parts.flatMap((name) => [...document.querySelectorAll(name)]
      .filter((node) => node.checkVisibility({ visibilityProperty: true }) && node.getBoundingClientRect().height > 0)
      .map((node) => ({ name, ...node.getBoundingClientRect().toJSON() }))),
  ];
  const off = boxes.filter(({ left, top, right, bottom }) => left < 0 || top < 0 || right > window.innerWidth || bottom > window.innerHeight).map(({ name }) => name);
  const pairs = boxes.flatMap((a, i) => boxes.slice(i + 1)
    .filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
    .map((b) => `${a.name} and ${b.name}`));
  return { up: boxes.map(({ name }) => name), pairs: [...pairs, ...off.map((name) => `${name} and the edge`)] };
}, among);

for (const [width, height] of [[1280, 720], [1440, 900], [1920, 1080]]) {
  test(`at ${width}x${height} nothing over the floor covers anything else over it`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const diag = await openFile(page, { query: '?seed=rest', map: '2' });
    const inside = await page.evaluate(() => {
      const { act, telemetry, state } = window.__game;
      act('testShow', { sheet: {
        subscribers: 640, gold: 212, parcels: [{ id: 'p1', tier: 'notarized', from: 'grubb' }], parcelsGiven: 1,
        sponsors: [{ id: 'grubb', favor: 2, deliveries: 0 }, { id: 'duchess', favor: 1, deliveries: 0 }],
      } });
      const { interactables, world: { dungeon } } = telemetry();
      const sealed = state().rooms.filter(({ kind }) => kind === 'sealed').map(({ id }) => id);
      const door = interactables.doors.find(({ roomId, locked }) => sealed.includes(roomId) && !locked);
      const room = dungeon.rooms.find(({ id }) => id === door.roomId);
      const way = door.orientation === 'vertical' ? { x: Math.sign(room.cx - door.x), z: 0 } : { x: 0, z: Math.sign(room.cz - door.z) };
      act('testPlaceHero', { x: door.x - way.x * 0.8, z: door.z - way.z * 0.8, facing: Math.atan2(way.x, way.z) });
      return { x: door.x + way.x * 1.8, z: door.z + way.z * 1.8 };
    });
    await page.keyboard.press('KeyE');
    await expect(page.locator('#room-card')).toBeVisible();
    let seen = await overlaps(page);
    expect(seen.pairs).toEqual([]);
    expect(seen.up).toEqual(expect.arrayContaining(['#guide .objective', '#room-card', '#left-of-bar', '#vitals', '#stats', '#counters', '#dial']));

    await page.evaluate((spot) => window.__game.act('testPlaceHero', spot), inside);
    await expect(page.locator('#clause')).toBeVisible();
    await expect(page.locator('#guide .map')).toBeVisible();
    seen = await overlaps(page);
    expect(seen.pairs).toEqual([]);
    expect(seen.up).toEqual(expect.arrayContaining(['#guide .map', '#guide .objective', '#clause', '#left-of-bar', '#vitals']));
    assertClean(diag);
  });
}

for (const [width, height] of [[2560, 1440], [1600, 900], [1366, 768], [1120, 630], [1024, 768], [800, 450]]) {
  test(`at ${width}x${height} the band along the bottom has room for all that is in it`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const diag = await openFile(page, { query: '?seed=rest', map: '2' });
    await page.evaluate(() => window.__game.act('testShow', { viewers: 54321, sheet: {
      subscribers: 74999, gold: 123456, banked: 99999, unspent: 3, cls: 'bouncer', parcels: [{ id: 'p1', tier: 'notarized', from: 'grubb' }], parcelsGiven: 1,
      sponsors: [{ id: 'grubb', favor: 2, deliveries: 0 }, { id: 'duchess', favor: 1, deliveries: 0 }],
    } }));
    await expect(page.locator('#counters [data-tally="gold"] b')).toHaveText('123k');
    await expect(page.locator('#floor-title')).toBeHidden({ timeout: 15_000 });
    const seen = await overlaps(page);
    expect(seen.pairs).toEqual([]);
    expect(seen.up).toEqual(expect.arrayContaining(['#vitals', '#left-of-bar', '#counters', '#dial', '#right-of-bar']));
    assertClean(diag);
  });
}

for (const [width, height] of [[960, 540], [1100, 620], [1180, 660], [1280, 720]]) {
  test(`at ${width}x${height} the longest goal is clear of the belt`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const diag = await openFile(page, { query: '?seed=rest', map: '12' });
    const goal = page.locator('#guide .objective');
    await page.evaluate(() => window.__game.act('testShow', { sheet: {
      cls: 'lifeguard', second: 'bouncer', level: 51, gold: 0,
      loadout: ['water_jet', 'lifeline', 'compact_tidal_wave', 'wash_ashore'], spare: ['shield_bash', 'second_wind', 'bolt_from_the_blue', 'static_cling'],
      items: { vigor_tonic: 3, throwing_knife: 3 }, belt: { restorative: 'vigor_tonic', gadget: 'throwing_knife' },
    } }));
    await expect(goal).toHaveText('Clear any five places to open The Toll House: 0 of 5, with 2 greens to come');
    await page.waitForTimeout(300); // The bar is drawn on the canvas, and the belt goes where it ends.
    const { up, pairs } = await overlaps(page, ['#guide .map', '#guide .objective', '#belt', '#belt kbd', '#left-of-bar', '#vitals', '#counters', '#dial', '#sound-hint']);
    expect(up).toEqual(expect.arrayContaining(['#guide .objective', '#belt kbd']));
    expect(pairs.filter((pair) => !(pair.includes('#belt and') && pair.includes('kbd')))).toEqual([]);
    assertClean(diag);
  });
}

/** Into a saved world, without its screens. */
async function openWorld(page, { origin }) {
  await page.goto(origin);
  await page.evaluate(async () => {
    let token = null;
    const ask = async (path, body) => (await fetch(`/api${path}`, {
      method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body),
    })).json();
    ({ token } = await ask('/register', { username: 'mags', password: 'correct horse' }));
    localStorage['fine-print-live.token'] = token;
    const { contestant } = await ask('/contestants', { name: 'Mags', race: 'human', look: { body: 0, color: 0 } });
    await ask('/worlds', { contestant: contestant.id, seed: '7' });
  });
  await page.reload();
  await page.locator('[data-ui=go-in]').click();
  await page.waitForFunction(() => Boolean(window.__game));
}

test('what is said of the filing covers nothing, and nothing covers it', async ({ page }) => {
  test.setTimeout(120_000);
  const server = await startGameServer();
  // Not every one of these keeps clear of the others in a small window, but the filing does of them all.
  const parts = ['#filing', ...PARTS, '#belt', '#way i'];
  const filing = page.locator('#filing');
  const clear = async (words, size) => {
    await expect(filing).toHaveText(words, { timeout: 20_000 });
    const { up, pairs } = await overlaps(page, parts);
    expect(up, `${size}: ${words}`).toContain('#filing');
    expect(pairs.filter((pair) => pair.includes('#filing')), `${size}: ${words}`).toEqual([]);
    const box = await filing.boundingBox();
    const { width, height } = page.viewportSize();
    expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, `${size}: in the window`).toBe(true);
    // What passes is along the top, and the skills along the foot.
    expect(box.y).toBeGreaterThan(130);
    const skills = await page.evaluate(() => window.__game.telemetry().hud.skillSlots);
    expect(box.y + box.height).toBeLessThanOrEqual(Math.min(...skills.map(({ y }) => y)));
    return up;
  };
  try {
    await openWorld(page, server);
    const token = await page.evaluate(() => localStorage['fine-print-live.token']);
    let gold = 0;
    for (const [width, height] of [[1280, 720], [800, 450], [375, 812]]) {
      const size = `${width}x${height}`;
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.__game.act('testShow', { sheet: {
        subscribers: 640, parcels: [{ id: 'p1', tier: 'notarized', from: 'grubb' }], parcelsGiven: 1,
        sponsors: [{ id: 'grubb', favor: 2, deliveries: 0 }, { id: 'duchess', favor: 1, deliveries: 0 }],
      } }));
      await clear('Filed', size);
      await page.route('**/api/worlds/save', (route) => route.abort());
      await page.evaluate((amount) => window.__game.act('testSetGold', { gold: amount }), gold += 5);
      await clear('Not filed. Trying again.', size);
      // The longest of what it says, for the rest of it.
      await page.unroute('**/api/worlds/save');
      await page.route('**/api/worlds/save', (route) => route.fulfill({ status: 401, json: { error: 'bad_token', message: 'Sign in again.' } }));
      await page.evaluate((amount) => window.__game.act('testSetGold', { gold: amount }), gold += 5);
      await clear(SIGNED_OUT, size);
      // The card at a door, and then Clause as the room goes live.
      const inside = await page.evaluate(() => {
        const { act, telemetry, state } = window.__game;
        const { interactables, world: { dungeon } } = telemetry();
        const shut = state().rooms.filter(({ kind, state: now }) => kind === 'sealed' && now === 'unseen').map(({ id }) => id);
        const door = interactables.doors.find(({ roomId, locked }) => shut.includes(roomId) && !locked);
        const room = dungeon.rooms.find(({ id }) => id === door.roomId);
        const way = door.orientation === 'vertical' ? { x: Math.sign(room.cx - door.x), z: 0 } : { x: 0, z: Math.sign(room.cz - door.z) };
        act('testPlaceHero', { x: door.x - way.x * 0.8, z: door.z - way.z * 0.8, facing: Math.atan2(way.x, way.z) });
        return { x: door.x + way.x * 1.8, z: door.z + way.z * 1.8 };
      });
      await page.keyboard.press('KeyE');
      await expect(page.locator('#room-card')).toBeVisible();
      expect(await clear(SIGNED_OUT, size)).toContain('#room-card');
      await page.evaluate((spot) => window.__game.act('testPlaceHero', spot), inside);
      await expect(page.locator('#clause')).toBeVisible();
      expect(await clear(SIGNED_OUT, size)).toContain('#clause');
      await page.unroute('**/api/worlds/save');
      await page.evaluate((kept) => { localStorage['fine-print-live.token'] = kept; }, token);
      // Out of the fight, so that the next size is saved as well.
      await soon(page, { finish: true });
      await expect.poll(() => page.evaluate(() => window.__game.state().rooms.some(({ state }) => state === 'live'))).toBe(false);
    }
  } finally {
    await page.close();
    await server.close();
  }
});

test('with two contracts, both bars and counts as long as they get, the band has room for itself, in either size of text', async ({ page }) => {
  test.setTimeout(180_000);
  const band = ['#owed', '#crests', '#held', '#xp', '#vitals .vital.hp', '#stats', '#face', '#encore', '#belt .place:first-child', '#belt .place:last-child', '#counters', '#dial', '#clause', '#guide .map', '#guide .objective'];
  const sheet = {
    cls: 'crossing_guard', second: 'lifeguard', level: 99, gold: 999999, banked: 999999, unspent: 12, subscribers: 74999,
    loadout: ['water_jet', 'lifeline', 'compact_tidal_wave', 'wash_ashore'], spare: ['shield_bash', 'second_wind', 'bolt_from_the_blue', 'static_cling'],
    parcels: [{ id: 'p1', tier: 'notarized', from: 'grubb' }], parcelsGiven: 1,
    sponsors: [{ id: 'grubb', favor: 2, deliveries: 0 }, { id: 'duchess', favor: 1, deliveries: 0 }],
  };
  const diag = await openFile(page, { query: '?seed=rest', map: '2' });
  await page.evaluate((each) => window.__game.act('testShow', { viewers: 54321, sheet: each }), sheet);
  for (const large of [false, true]) {
    await page.evaluate((on) => document.documentElement.classList.toggle('large-text', on), large);
    for (const [width, height] of [[375, 812], [430, 932], [768, 1024], [800, 450], [1024, 640], [1180, 760], [1280, 720], [1440, 900], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))); }));
      const { up, pairs } = await overlaps(page, band);
      const size = `${width}x${height}${large ? ', large text' : ''}`;
      expect.soft(pairs, size).toEqual([]);
      expect.soft(up, size).toEqual(expect.arrayContaining(['#xp', '#belt .place:last-child', '#counters']));
      // The skills are on the canvas: nothing in the band may reach them.
      const over = await page.evaluate((names) => {
        const { hud } = window.__game.telemetry();
        const slots = hud.skillSlots;
        return names.map((name) => [name, document.querySelector(`#ui ${name}`)]).filter(([, node]) => node?.checkVisibility()).filter(([, node]) => {
          const box = node.getBoundingClientRect();
          return box.width > 0 && slots.some(({ x, y, size: side }) => box.left < x + side && box.right > x && box.top < y + side && box.bottom > y);
        }).map(([name]) => name);
      }, band);
      expect.soft(over, `${size}: over the skills`).toEqual([]);
    }
  }
  assertClean(diag);
});
