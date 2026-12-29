import { test, expect } from 'playwright/test';
import {
  assertClean,
  canvasInfo,
  openFile,
  openHttp,
  openTestRoom,
  saveScreenshot,
  skillBar,
  visibleText,
} from './helpers.js';

test.describe('boot smoke', () => {
  test('loads from file:// in a full-window canvas with no console errors', async ({ page }) => {
    const diag = await openFile(page);
    await page.waitForTimeout(400);
    expect(await page.title()).toBe('Fine Print: Live');

    const info = await canvasInfo(page);
    expect(info).not.toBeNull();
    expect(info.hasWebGL2).toBe(true);
    expect(info.rect.x).toBe(0);
    expect(info.rect.y).toBe(0);
    expect(info.rect.width).toBe(info.innerWidth);
    expect(info.rect.height).toBe(info.innerHeight);
    expect(info.backingSize.width).toBe(Math.round(info.innerWidth * Math.min(info.dpr, 2)));
    expect(info.backingSize.height).toBe(Math.round(info.innerHeight * Math.min(info.dpr, 2)));

    await saveScreenshot(page, 'smoke-file.png');
    assertClean(diag);
  });

  test('loads from a static HTTP server with no external requests or console errors', async ({ page }) => {
    const { diag, server } = await openHttp(page);
    try {
      await page.waitForTimeout(400);

      const info = await canvasInfo(page);
      expect(info).not.toBeNull();
      expect(info.hasWebGL2).toBe(true);
      expect(info.rect.width).toBe(info.innerWidth);
      expect(info.rect.height).toBe(info.innerHeight);

      // The only request should be the single HTML document.
      expect(diag.requests).toEqual([`${server.origin}/fine-print-live.html?guest=1`]);

      await saveScreenshot(page, 'smoke-http.png');
      assertClean(diag);
    } finally {
      await server.close();
    }
  });
});

test('the practice room boots with three full bars', async ({ page }) => {
  const diag = await openTestRoom(page);
  const text = await page.evaluate(() => window.__game.telemetry().hud.visibleText);
  const top = text.indexOf('HP 64/64');
  expect(text.slice(top, top + 3)).toEqual(['HP 64/64', 'ST 32/32', 'MP 32/32']);
  await page.waitForTimeout(300);
  await saveScreenshot(page, 'three-bars.png');
  assertClean(diag);
});

test('the first key press moves the contestant', async ({ page }) => {
  await openFile(page);
  const before = await page.evaluate(() => window.__game.state().contestants[0].x);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyD');
  const after = await page.evaluate(() => window.__game.state());
  expect(after.mode).toBe('player');
  expect(Math.abs(after.contestants[0].x - before)).toBeGreaterThan(0.3);
});

test('the bot plays only when asked', async ({ page }) => {
  await openFile(page, { ai: true });
  const state = await page.evaluate(() => {
    window.__game.act('advance', { seconds: 1 });
    return window.__game.state();
  });
  expect(state.mode).toBe('attract');
  expect(state.goal).not.toBe('idle');
});

test('standing on the stairs ends the floor', async ({ page }) => {
  await openFile(page, { query: '?seed=stairs' });
  const { before, brief, after, text } = await page.evaluate(() => {
    const { act, state, telemetry } = window.__game;
    act('testClearEnemies');
    act('testOpenAllDoors');
    const { x, z } = telemetry().interactables.stairs;
    act('testSetGold', { gold: 7 });
    const start = state();
    // The room clears with the contestant beside them.
    act('testPlaceHero', { x: x + 1.3, z });
    act('advance', { seconds: 0.1 });
    act('testPlaceHero', { x, z });
    act('advance', { seconds: 0.3 });
    const early = state();
    act('advance', { seconds: 5 });
    return { before: start, brief: early, after: state(), text: telemetry().hud.visibleText };
  });
  expect(brief.gameState).toBe('playing');
  expect(after.gameState).toBe('results');
  expect(after.floorSeed).toBe(before.floorSeed);
  const card = ['FLOOR CLEARED', 'GOLD 7', 'SLAIN 0', 'SUBSCRIBERS 0', 'MOST WATCHED 200', 'FLOOR 2 IS UNDER CONSTRUCTION.', 'PRESS E TO RUN IT AGAIN'];
  const top = text.indexOf(card[0]);
  expect(text.slice(top, top + card.length)).toEqual(card);
  await page.waitForTimeout(200);
  await saveScreenshot(page, 'results-card.png');

  await page.keyboard.press('KeyE');
  await expect.poll(() => page.evaluate(() => window.__game.state().gameState)).toBe('playing');
  const again = await page.evaluate(() => ({
    gold: window.__game.state().gold, text: window.__game.telemetry().hud.visibleText,
  }));
  expect(again.gold).toBe(0);
  expect(again.text).not.toContain('FLOOR CLEARED');
});

test('dying rebuilds the same floor with gold and kills reset', async ({ page }) => {
  await openFile(page, { query: '?seed=again' });
  const { before, dead, after, plans } = await page.evaluate(() => {
    const { act, state, telemetry } = window.__game;
    const rooms = () => JSON.stringify(telemetry().world.dungeon.rooms);
    const start = state();
    const firstRooms = rooms();
    act('testSetGold', { gold: 7 });
    act('testDamageHero', { amount: 999 });
    const card = state();
    act('advance', { seconds: 4.5 });
    return { before: start, dead: card, after: state(), plans: [firstRooms, rooms()] };
  });
  expect(dead.gameState).toBe('deathCard');
  expect(after.gameState).toBe('playing');
  expect(after.mode).toBe('player');
  expect(after.runSeed).toBe(before.runSeed);
  expect(after.floorSeed).toBe(before.floorSeed);
  expect(plans[1]).toBe(plans[0]);
  expect(after.gold).toBe(0);
  expect(after.slain).toBe(0);
  expect(after.contestants[0].hp).toBe(after.contestants[0].maxHp);
});

test('a click attacks the way the contestant faces, not toward the cursor', async ({ page }) => {
  const diag = await openTestRoom(page);
  await page.mouse.move(900, 360);
  const before = await page.evaluate(() => window.__game.telemetry().movement.facing);
  // Watching from before the click: a swing can be over before the next call lands.
  const swing = page.waitForFunction(() => {
    const { movement, intent } = window.__game.telemetry();
    return movement.action === 'attack' ? { movement, intent } : null;
  });
  await page.mouse.down();
  await page.mouse.up();
  const { intent, movement } = await (await swing).jsonValue();
  expect(movement.facing).toBeCloseTo(before, 3);
  // The cursor is well off that line: right of centre on screen is +x, -z on the floor.
  expect(intent.hasAim).toBe(true);
  const toCursor = Math.atan2(intent.aimX - movement.x, intent.aimZ - movement.z);
  const off = Math.atan2(Math.sin(movement.facing - toCursor), Math.cos(movement.facing - toCursor));
  expect(Math.abs(off)).toBeGreaterThan(0.5);
  assertClean(diag);
});

test('J attacks from the keyboard, with no mouse', async ({ page }) => {
  const diag = await openTestRoom(page);
  const before = await page.evaluate(() => window.__game.telemetry().movement.facing);
  const swing = page.waitForFunction(() => {
    const { movement } = window.__game.telemetry();
    return movement.action === 'attack' ? movement : null;
  });
  await page.keyboard.press('KeyJ');
  expect((await (await swing).jsonValue()).facing).toBeCloseTo(before, 3);
  assertClean(diag);
});

test('the practice room casts from the keys', async ({ page }) => {
  const diag = await openTestRoom(page, { seed: 'practice' });
  const bar = ['BUDGET FIREBALL', 'LOCALIZED WEATHER', 'SECONDHAND LIGHTNING', 'POINTY END'];
  expect((await skillBar(page)).map(({ name }) => name)).toEqual(bar);
  expect((await skillBar(page)).map(({ key }) => key)).toEqual(['1', '2', '3', '4']);

  const shockDummy = () => page.evaluate(() => window.__game.telemetry().combat.targets
    .find(({ name }) => name === 'WEAK TO SHOCK'));
  const before = await shockDummy();
  // The rain falls on the nearest foe ahead, so stand nearest this one, facing it. No mouse.
  await page.evaluate(({ x, z }) => window.__game.act('testPlaceHero', { x: x - 2, z, facing: Math.PI / 2 }), before);

  // A press waits for the next step, which `advance` takes at once.
  await page.keyboard.press('Digit2');
  const rain = await page.evaluate(() => {
    window.__game.act('advance', { seconds: 0.6 });
    return window.__game.telemetry();
  });
  expect(rain.fields.zones).toHaveLength(1);
  expect(rain.combat.targets.find(({ id }) => id === before.id).statuses).toContain('soaked');
  // The seconds left are on the icon, and nowhere else.
  expect(rain.hud.skills.map(({ cooldown }) => cooldown)).toEqual([null, expect.stringMatching(/^\d\.\d$/), null, null]);
  expect(rain.hud.visibleText).toContain(rain.hud.skills[1].cooldown);

  await page.keyboard.press('Digit3');
  const text = await page.evaluate(() => {
    window.__game.act('advance', { seconds: 0.5 });
    return window.__game.telemetry().hud.visibleText;
  });
  expect(text).toContain('CONDUCTED');
  await saveScreenshot(page, 'practice-room.png');
  // 1.4 x 17 on a dummy weak to shock and Conducted, at least.
  expect((await shockDummy()).hp).toBeLessThanOrEqual(before.hp - 54);

  // The rain is still falling when the floor starts over, and must not stay on screen.
  const restarted = await page.evaluate(() => {
    const { act, telemetry } = window.__game;
    const drawn = telemetry().fieldView.zones;
    act('testDamageHero', { amount: 999 });
    act('advance', { seconds: 4.1 });
    const { fields, fieldView } = telemetry();
    return { drawn, fields, fieldView };
  });
  expect(restarted).toEqual({
    drawn: 1, fields: { zones: [], projectiles: [] }, fieldView: { zones: 0, projectiles: 0, chains: 0 },
  });
  assertClean(diag);
});

test('a loadout from the address bar', async ({ page }) => {
  const diag = await openTestRoom(page, { loadout: 'phase_step,,walk_it_off,' });
  await expect.poll(async () => (await skillBar(page)).map(({ id }) => id))
    .toEqual(['phase_step', null, 'walk_it_off', null]);
  assertClean(diag);
});

test('a skill names itself under the mouse', async ({ page }) => {
  const diag = await openTestRoom(page, { loadout: 'phase_step,,walk_it_off,' });
  const slots = await page.evaluate(() => window.__game.telemetry().hud.skillSlots);
  const over = ({ x, y, size }) => page.mouse.move(x + size / 2, y + size / 2);
  expect(await visibleText(page)).not.toContain('PHASE STEP');

  await over(slots[0]);
  await expect.poll(() => visibleText(page)).toContain('PHASE STEP');
  await page.waitForTimeout(200);
  await saveScreenshot(page, 'skill-bar.png');

  // An empty slot has no name to give.
  await over(slots[1]);
  await expect.poll(async () => (await skillBar(page)).some(({ hovered }) => hovered)).toBe(false);

  await over(slots[2]);
  await expect.poll(() => visibleText(page)).toContain('WALK IT OFF');
  await page.mouse.move(10, 10);
  await expect.poll(() => visibleText(page)).not.toContain('WALK IT OFF');
  assertClean(diag);
});

test('a skill shows its level under the mouse from level 2 on', async ({ page }) => {
  const diag = await openTestRoom(page, { loadout: 'phase_step,,walk_it_off,' });
  const slots = await page.evaluate(() => window.__game.telemetry().hud.skillSlots);
  const levels = async () => (await skillBar(page)).map(({ level }) => level);
  await expect.poll(levels).toEqual([1, null, 1, null]);
  await page.mouse.move(slots[0].x + slots[0].size / 2, slots[0].y + slots[0].size / 2);
  await expect.poll(() => visibleText(page)).toContain('PHASE STEP');

  // Four uses make level 2.
  await page.evaluate(() => {
    for (let use = 0; use < 4; use += 1) {
      window.__game.act('skill', { slot: 0 });
      window.__game.act('advance', { seconds: 6.5 });
    }
  });
  await expect.poll(levels).toEqual([2, null, 1, null]);
  const text = await visibleText(page);
  expect(text).toContain('PHASE STEP \u00b7 2');
  expect(text).not.toContain('PHASE STEP');
  await page.waitForTimeout(200);
  await saveScreenshot(page, 'skill-level.png');
  assertClean(diag);
});

test('the skill bar flashes for 0.4 s when Hastened', async ({ page }) => {
  const diag = await openTestRoom(page, { loadout: 'jump_start,,walk_it_off,' });
  const flashes = await page.evaluate(() => {
    const { act, telemetry } = window.__game;
    const read = () => telemetry().hud.skills.map(({ flash }) => flash);
    const before = read();
    act('skill', { slot: 0 });
    const lit = [];
    for (let step = 0; step < 60; step += 1) {
      act('advance', { seconds: 1 / 60 });
      if (read()[0] > 0) lit.push(read());
    }
    return { before, lit, after: read() };
  });
  expect(flashes.before).toEqual([0, 0, 0, 0]);
  expect(flashes.lit).toHaveLength(24);
  // Both filled slots light, and the empty ones do not.
  expect(flashes.lit[0]).toEqual([0.4, 0, 0.4, 0]);
  expect(flashes.after).toEqual([0, 0, 0, 0]);
  assertClean(diag);
});

test('the practice room opens as the race, class, level, gear and monsters in the address', async ({ page }) => {
  const query = '&race=human&class=electrician&level=22&monsters=2&gear=ember_charm';
  const diag = await openTestRoom(page, { query });
  const { me, monsters } = await page.evaluate(() => {
    const state = window.__game.state();
    return { me: state.contestants[0], monsters: window.__game.telemetry().enemies.aliveCount };
  });
  // The monsters may have reached the contestant by now, so only its maximum is certain.
  expect([me.race, me.cls, me.level, me.maxHp]).toEqual(['human', 'electrician', 22, 154]);
  // 5, 1 as a human, 2 as an Electrician and 1 from the Ember Charm.
  expect(me.stats.smarts).toBe(9);
  expect(monsters).toBe(2);
  await expect.poll(async () => (await skillBar(page)).map(({ id }) => id))
    .toEqual(['bolt_from_the_blue', 'static_cling', 'forked_lightning', 'jump_start']);

  const shockDummy = () => page.evaluate(() => window.__game.telemetry().combat.targets
    .find(({ name }) => name === 'WEAK TO SHOCK'));
  const before = await shockDummy();
  await page.evaluate(({ x, z }) => window.__game.act('testPlaceHero', { x: x - 2, z, facing: Math.PI / 2 }), before);
  await page.keyboard.press('Digit1');
  await page.evaluate(() => window.__game.act('advance', { seconds: 1 }));
  expect((await shockDummy()).hp).toBeLessThan(before.hp);
  assertClean(diag);
});

test('a guest on a floor takes no class or monsters from the address', async ({ page }) => {
  const read = () => page.evaluate(() => {
    const me = window.__game.state().contestants[0];
    return { race: me.race, cls: me.cls, level: me.level, monsters: window.__game.telemetry().enemies.aliveCount };
  });
  await openFile(page, { query: '?seed=guest-address' });
  const plain = await read();
  const diag = await openFile(page, { query: '?seed=guest-address&class=electrician&monsters=2' });
  expect(await read()).toEqual(plain);
  expect([plain.race, plain.cls, plain.level]).toEqual([null, null, 1]);
  assertClean(diag);
});

test('nonsense in the address still opens the practice room', async ({ page }) => {
  const query = '&race=constructor&class=__proto__&level=abc&gear=ember_charm,nothing,constructor&monsters=many';
  const diag = await openTestRoom(page, { query });
  const me = await page.evaluate(() => window.__game.state().contestants[0]);
  expect([me.race, me.cls, me.level]).toEqual([null, null, 1]);
  await page.waitForTimeout(300);
  assertClean(diag);
});

test('Escape opens Commercial Break, which holds the floor until it closes', async ({ page }) => {
  const diag = await openTestRoom(page);
  const tick = () => page.evaluate(() => window.__game.state().tick);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Commercial Break' })).toBeVisible();
  const held = await tick();
  await page.waitForTimeout(300);
  expect(await tick()).toBe(held);

  // A held Escape acts once, and Tab stays inside the break.
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', repeat: true })));
  await expect(page.getByRole('dialog', { name: 'Commercial Break' })).toBeVisible();
  for (let i = 0; i < 5; i += 1) await page.keyboard.press('Tab');
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('#pause')))).toBe(true);

  // A key pressed under the menu is not an attack once it closes.
  await page.keyboard.press('KeyJ');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /Screen shake/ }).click();
  await expect(page.getByRole('button', { name: 'Screen shake: Reduced' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect.poll(tick).toBeGreaterThan(held);
  expect(await page.evaluate(() => window.__game.telemetry().pause.settings.shake)).toBe('reduced');
  const { attack, comboStep } = await page.evaluate(() => window.__game.telemetry().movement);
  expect([attack, comboStep]).toEqual([null, 0]);
  assertClean(diag);
});
