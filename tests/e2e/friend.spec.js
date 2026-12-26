// Two browsers, one run: they meet by a code, see each other move and stay in one state.

import { test, expect as baseExpect } from 'playwright/test';
import { sheetAtLevel } from '../../src/game/sheet.js';
import { attachDiagnostics, saveScreenshot, soonTogether, startGameServer } from './helpers.js';

const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 240_000 });

const ui = (page, name) => page.locator(`[data-ui="${name}"]`);

async function signUp(page, name, race) {
  await page.locator(`button[data-race=${race}]`).click();
  await ui(page, 'next').click();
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

/** Two pages at one table, and a clean end to it. `play({ ana, ben })` gets them seated. */
async function withTwo(browser, play, settings = [{}, {}]) {
  const server = await startGameServer();
  // Small, as both pages draw at once.
  const viewport = { width: 800, height: 450 };
  const contexts = await Promise.all([browser.newContext({ viewport }), browser.newContext({ viewport })]);
  const [ana, ben] = await Promise.all(contexts.map((context) => context.newPage()));
  await Promise.all([ana, ben].map((page, i) => page.addInitScript((given) => localStorage.setItem('fine-print-live.settings', JSON.stringify(given)), settings[i])));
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
    await play({ ana, ben });
    for (const diag of diags) {
      expect(diag.pageErrors).toEqual([]);
      expect(diag.consoleErrors).toEqual([]);
    }
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await server.close();
  }
}

async function bothReady(pages) {
  for (const page of pages) await ui(page, 'ready').click();
  await Promise.all(pages.map((page) => page.waitForFunction(() => window.__game?.state().tick > 30, null, { timeout: 60_000 })));
}

test('two browsers meet by a code, see each other move, and play one game', async ({ browser }) => {
  await withTwo(browser, async ({ ana, ben }) => {
    for (const page of [ana, ben]) await expect(ui(page, 'seat')).toHaveText([/^Ana/, /^Ben/]);
    await saveScreenshot(ben, 'friend-table.png');
    await bothReady([ana, ben]);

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
    // A goodbye lost on the way out leaves the seat held for 20 seconds (rooms.js, awayMs).
    await expect(ui(ana, 'duo')).toContainText('Ben has left', { timeout: 40_000 });
    const { tick: then } = await duoOf(ana);
    await expect.poll(async () => (await duoOf(ana)).tick).toBeGreaterThan(then + 30);
    expect(await ana.evaluate(() => window.__game.state().contestants.length)).toBe(1);
  });
});

test('two prepare, take the stairs together and are in one game on Floor 2', async ({ browser }) => {
  await withTwo(browser, async ({ ana, ben }) => {
    const pages = [ana, ben];
    await bothReady(pages);
    const stateOf = (page) => page.evaluate(() => window.__game.state());

    const { stairs, exit, grit } = await ana.evaluate(() => {
      const { interactables, world } = window.__game.telemetry();
      return { stairs: interactables.stairs, exit: world.dungeon.exitRoomId, grit: window.__game.state().contestants[1].stats.grit };
    });
    await soonTogether(pages, { sheets: { c2: { unspent: 2 } }, places: { c2: { x: 1.9, z: 2.6 } } });
    await expect.poll(async () => (await stateOf(ben)).contestants[1].unspent).toBe(2);
    await ben.evaluate(() => window.__game.act('testCommand', { type: 'spendPoints', points: { grit: 2 } }));
    await expect.poll(async () => (await stateOf(ana)).contestants[1].stats.grit).toBe(grit + 2);

    // Nobody can stop the clock, and the card with the keys says so.
    await ben.bringToFront();
    await ben.keyboard.press('Escape');
    await expect(ui(ben, 'pause')).toContainText('Not paused');
    const { tick } = await stateOf(ben);
    await expect.poll(async () => (await stateOf(ben)).tick).toBeGreaterThan(tick + 20);
    // What goes on is drawn: not one refresh of the screen is left out behind the card.
    const drawn = await ben.evaluate(() => new Promise((resolve) => {
      const frames = () => window.__game.telemetry().perf.frames;
      let [turns, from] = [0, 0];
      const look = () => {
        if (turns === 0) from = frames();
        if (turns === 60) resolve(frames() - from);
        else requestAnimationFrame(look);
        turns += 1;
      };
      requestAnimationFrame(look);
    }));
    expect(drawn).toBe(60);
    await expect(ui(ben, 'pause')).toBeVisible();
    await ben.keyboard.press('Escape');

    // Ana gets there first, and the stairs wait for Ben.
    const { x, z } = stairs;
    // She is told for 2.5 seconds, so the page itself looks out for it, from before it can happen.
    const told = ana.waitForFunction(() => {
      const banner = document.querySelector('[data-ui=duo]');
      return !banner.hidden && banner.textContent.includes('both of you');
    }, null, { timeout: 120_000 });
    await Promise.all([told, soonTogether(pages, { cleared: [exit], places: { c1: { x: x + 3, z } } }, { places: { c1: { x, z } } })]);
    await soonTogether(pages, { places: { c2: { x, z: z + 0.6 } } });
    for (const page of pages) await expect.poll(async () => (await stateOf(page)).gameState).toBe('results');
    await ben.keyboard.press('KeyE');
    for (const page of pages) await expect.poll(async () => (await stateOf(page)).floorNumber).toBe(2);
    const { tick: arrived } = await duoOf(ana);
    for (const [a, b] of await sharedHashes(pages, arrived)) expect(a).toBe(b);
  });
});

test('a segment starts when both have agreed, and each sees who it waits for', async ({ browser }) => {
  await withTwo(browser, async ({ ana, ben }) => {
    const pages = [ana, ben];
    await bothReady(pages);
    const room = await ana.evaluate(() => window.__game.telemetry().world.dungeon.rooms.filter(({ role }) => role === 'combat')[1]);
    const signAt = (page) => page.evaluate(() => window.__game.telemetry().interactables.sign);
    await soonTogether(pages, { segment: { roomId: room.id, id: 'wager' }, sheets: { c1: { gold: 50 }, c2: { gold: 50 } } });
    await expect.poll(() => signAt(ana)).not.toBeNull();
    const { x, z } = await signAt(ana);
    await soonTogether(pages, { places: { c1: { x: x + 1, z } } });
    await expect(ui(ana, 'segment-offer')).toContainText('It starts when you and Ben agree.');

    await ana.bringToFront();
    await ana.keyboard.press('KeyE');
    await expect(ui(ana, 'segment-offer')).toContainText('You are in. Waiting for Ben.');
    await expect(ui(ben, 'notice')).toContainText('Ana is in. Are you?');
    await saveScreenshot(ana, 'segment-waiting.png');
    await saveScreenshot(ben, 'segment-notice.png');
    const golds = (page) => page.evaluate(() => window.__game.state().contestants.map(({ gold }) => gold));
    expect(await golds(ana)).toEqual([50, 50]);

    await soonTogether(pages, { places: { c2: { x: x - 1, z } } });
    await expect(ui(ben, 'segment-offer')).toContainText('Ana is in. Waiting for you.');
    await saveScreenshot(ben, 'segment-asked.png');
    await ben.bringToFront();
    await ben.keyboard.press('KeyE');
    for (const page of pages) await expect(ui(page, 'segment')).toContainText('Double or Nothing');
    for (const page of pages) expect(await golds(page)).toEqual([35, 35]);
    const { tick } = await duoOf(ana);
    for (const [a, b] of await sharedHashes(pages, tick)) expect(a).toBe(b);
  });
});

/** What a sheet of two classes, or one, has that a new one has not. */
function signedFor(cls, second = null) {
  const { level, skills, loadout, spare, bar, stats } = sheetAtLevel({ cls, second, level: 24 });
  return { cls, second, level, skills, loadout, spare, bar, stats: { ...stats, grit: 900 } }; // Whoever falls would be back at the start.
}

test('one signs for a second contract while the other fights with two, and both see it on both screens', async ({ browser }) => {
  await withTwo(browser, async ({ ana, ben }) => {
    const pages = [ana, ben];
    const stateOf = (page) => page.evaluate(() => window.__game.state());
    await bothReady(pages);
    await soonTogether(pages, { sheets: { c1: signedFor('lifeguard', 'electrician'), c2: signedFor('bouncer') } });
    // Down to Floor 3, where the Career Fair is. It calls nobody who has signed.
    for (const floor of [2, 3]) {
      const { stairs: { x, z }, exit } = await ana.evaluate(() => {
        const { interactables, world } = window.__game.telemetry();
        return { stairs: interactables.stairs, exit: world.dungeon.exitRoomId };
      });
      await soonTogether(pages, { cleared: [exit], places: { c1: { x: x + 3, z }, c2: { x: x + 3, z: z + 0.6 } } }, { places: { c1: { x, z }, c2: { x, z: z + 0.6 } } });
      for (const page of pages) await expect.poll(async () => (await stateOf(page)).gameState).toBe('results');
      await ana.keyboard.press('KeyE');
      for (const page of pages) await expect.poll(async () => (await stateOf(page)).floorNumber).toBe(floor);
    }

    const { desk, room } = await ana.evaluate(() => {
      const { interactables, world } = window.__game.telemetry();
      return {
        desk: interactables.stations.find(({ station }) => station === 'careers'),
        room: world.dungeon.rooms.find(({ role }) => role === 'combat'),
      };
    });
    await soonTogether(pages, { signsAs: 12, places: { c2: { x: desk.x, z: desk.z + 1.2 } } });
    await expect.poll(() => ben.evaluate(() => window.__game.telemetry().hud.doorHint?.text ?? '')).toContain('CAREER FAIR');
    await ben.bringToFront();
    await ben.keyboard.press('KeyE');
    await expect(ben.getByRole('heading', { name: 'Further Obligations' })).toBeVisible();
    await expect(ben.locator('.contract.open .contract-full')).toContainText('With your Bouncer');
    await saveScreenshot(ben, 'second-duo-desk.png');
    await ben.locator('.contract.open [data-ui=sign]').click();
    await expect(ben.locator('[data-ui=sign-here]')).toBeFocused();
    // A room that is live waits five seconds for whoever is not in it, and then has them brought in.
    const live = ben.waitForFunction((id) => window.__game.state().rooms.find((each) => each.id === id).state === 'live', room.id, { timeout: 90_000 });
    await Promise.all([live.then(() => ben.keyboard.press('Enter')), soonTogether(pages, { places: { c1: { x: room.cx, z: room.cz } } })]);

    // Ana goes from one bar to the other until the other has signed.
    let fighting = true;
    const glows = new Set();
    const fight = (async () => {
      while (fighting) {
        for (const key of ['Digit1', 'KeyJ', 'KeyR', 'Digit2', 'KeyJ', 'KeyR']) {
          await ana.keyboard.press(key, { delay: 60 });
          await ana.waitForTimeout(250);
          // As Ben's screen has it.
          const { countersign } = (await stateOf(ben)).contestants[0];
          if (countersign) glows.add(countersign.cls);
        }
      }
    })();
    try {
      for (const page of pages) await expect.poll(async () => (await stateOf(page)).contestants[1].second).not.toBeNull();
      await saveScreenshot(ana, 'second-duo-fight.png');
      // He is brought in, and the desk lets him go.
      await expect(ben.locator('.panel-frame.careers')).toHaveCount(0);
      await expect.poll(() => [...glows].sort()).toEqual(['electrician', 'lifeguard']);
    } finally {
      fighting = false;
      await fight;
    }

    // Side by side on open ground, each in the colours of two, and then with the glow of a contract.
    await soonTogether(pages, { finish: true }, { places: { c1: { x: room.cx - 1.1, z: room.cz + 1.1 }, c2: { x: room.cx + 1.1, z: room.cz - 1.1 } } });
    for (const page of pages) await page.setViewportSize({ width: 1280, height: 720 });
    for (const page of pages) await page.keyboard.press('KeyS', { delay: 120 });
    await ana.waitForTimeout(5000);
    for (const [i, page] of pages.entries()) {
      await saveScreenshot(page, `second-duo-${i ? 'ben' : 'ana'}.png`);
      expect((await stateOf(page)).contestants.map(({ cls, second }) => Boolean(cls && second))).toEqual([true, true]);
    }
    await Promise.all(pages.map((page) => page.keyboard.press('Digit1')));
    for (const page of pages) await expect.poll(async () => (await stateOf(page)).contestants.map(({ countersign }) => countersign?.cls)).toEqual(['lifeguard', 'bouncer']);
    for (const [i, page] of pages.entries()) await saveScreenshot(page, `second-duo-glow-${i ? 'ben' : 'ana'}.png`);
    const { tick } = await duoOf(ana);
    // The pages hold every hash of the run against the other's as well, and say so in the console if two differ.
    for (const [mine, theirs] of await sharedHashes(pages, tick)) expect(mine).toBe(theirs);
  }, [{}, { flashes: 'reduced', text: 'large' }]);
});
