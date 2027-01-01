import { test, expect as baseExpect } from 'playwright/test';
import { CROWD_ACTS } from '../../src/game/content/live/crowdActs.js';
import { SPONSORS } from '../../src/game/content/live/sponsors.js';
import { assertClean, attachDiagnostics, backstageThings, fileUrl, goOn, keySteering, standAt, walkTo } from './helpers.js';

const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 90_000 });

const ui = (page, name) => page.locator(`[data-ui="${name}"]`);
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
  await readyToPlay(page);
  expect((await state(page)).season).toMatchObject({ kind: 'backstage', stop: 0, stops: 11 });
  await expect(ui(page, 'objective')).toHaveText('Pick a mark, then a door');

  // Up to a mark, which has a card, and to a door past the others.
  const { stations, doors } = await backstageThings(page);
  const steer = keySteering(page);
  await walkTo(page, stations.find(({ cls }) => cls === 'pyrotechnician'), steer);
  await expect(ui(page, 'room-card')).toContainText('Cinder Bolt');
  await expect(ui(page, 'room-card')).toContainText('No runs as this one yet');
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'room-card')).toContainText('This is who you are tonight');
  await walkTo(page, doors[1], steer);
  await expect(ui(page, 'room-card')).toContainText('Deals in:');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).season.stop).toBe(1);

  const first = await state(page);
  expect(first.season).toMatchObject({ run: 1, stop: 1, stops: 11 });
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
  await readyToPlay(page);
  const { stations, doors } = await backstageThings(page);
  const steer = (x, y) => pad.stick(x, -y);
  await walkTo(page, stations.find(({ cls }) => cls === 'lifeguard'), steer);
  await expect(ui(page, 'room-card')).toContainText('Tidecaller');
  await pad.tap(3);
  await expect.poll(async () => (await state(page)).contestants[0].cls).toBe('lifeguard');
  await walkTo(page, stations.find(({ station }) => station === 'file'), steer);
  await pad.tap(3);
  await expect(ui(page, 'ware-weapon_lifeguard')).toBeFocused();
  await pad.tap(13);
  await expect(ui(page, 'ware-weapon_lifeguard')).not.toBeFocused();
  await pad.tap(1);
  await expect(ui(page, 'panel')).toHaveCount(0);
  await walkTo(page, doors[0], steer);
  await pad.tap(3);
  await expect.poll(async () => (await state(page)).season.stop).toBe(1);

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
  await readyToPlay(page);
  // It walks out of Backstage by itself.
  await expect.poll(async () => (await state(page)).season.stop, { timeout: 60_000 }).toBe(1);
  const before = await page.evaluate(() => window.__game.telemetry().world.floorSeed);
  // The bot plays; its foes are nearly down already.
  await page.evaluate(() => {
    const { enemies } = window.__game.telemetry().enemies;
    enemies.forEach(({ id }) => window.__game.act('testSetEnemyHp', { id, hp: 1 }));
  });
  await expect.poll(async () => (await state(page)).season.stop, { timeout: 60_000 }).toBe(2);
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
  await goOn(page);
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
  await expect(page.locator('.row.held')).toHaveCount(6);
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
      gold: `${reward.amount} gold`, first_aid: 'First Aid', upgrade: 'Upgrade', addendum: SPONSORS[reward.sponsor]?.name, coaching: 'Coaching', parcel: 'Parcel',
    }[reward.kind]);
    await expect(card.locator('.foe')).toHaveCount(new Set(monsters).size);
  }
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).season.stop).toBe(2);
  expect((await state(page)).season.reward).toEqual(contracts[doors.at(-1).contract].reward);
  await expect(card).toBeHidden();
  assertClean(diag);
});

test('a level is a pick of two Provisos: asked for by a key or a door, taken by keyboard and by controller', async ({ page }) => {
  const diag = attachDiagnostics(page);
  const pad = await plugIn(page);
  await page.goto(`${fileUrl()}?season=1&seed=doors`);
  await goOn(page);
  await readyToPlay(page);
  const held = () => page.evaluate(() => window.__game.act('testShow').result.sheet.provisos);
  const owe = (provisos) => page.evaluate((given) => window.__game.act('testShow', { sheet: { provisos: given } }), provisos);
  const panel = ui(page, 'panel');
  // Not in a fight.
  await owe({ taken: [], struck: [], owed: 3, offer: ['everybody:halt_mortal', 'expires:ward_of_warding'] });
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'xp')).toContainText('3 Provisos');
  await expect(panel).toHaveCount(0);
  await expect.poll(async () => {
    await page.evaluate(() => window.__game.telemetry().enemies.enemies.forEach(({ id }) => window.__game.act('testSetEnemyHp', { id, hp: 0 })));
    return ui(page, 'objective').textContent();
  }).toBe('Pick one Addendum');

  // By E, with nothing at hand. The next two are laid out once one is picked.
  await expect.poll(async () => (await page.evaluate(() => window.__game.telemetry().hud.labels)).flat()).toContain('E  PICK A PROVISO');
  await page.keyboard.press('KeyE');
  await expect(panel).toContainText('Halt, Everybody');
  await expect(panel).toContainText('Ward Expires Loudly');
  await expect(page.locator('[data-proviso="everybody:halt_mortal"]')).toBeFocused();
  await page.waitForTimeout(400);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-proviso="expires:ward_of_warding"]')).toBeFocused();
  await page.keyboard.press('KeyE');
  await expect.poll(held).toMatchObject({ taken: ['expires:ward_of_warding'], struck: ['everybody:halt_mortal'] });
  await expect(panel).not.toContainText('Halt, Everybody');
  await expect(page.locator('[data-proviso]').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-skill="ward_of_warding"]')).toContainText('Ward Expires Loudly');
  await page.keyboard.press('Tab');

  // By a controller, at a way out, which is not signed for first.
  const [offer] = await page.evaluate(() => window.__game.telemetry().interactables.offers);
  await place(page, offer);
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'objective')).toHaveText('Pick a door and sign for it');
  const { side, x, z } = await page.evaluate(() => window.__game.telemetry().world.dungeon.doors.find(({ way }) => way === 'out'));
  await place(page, side === 'south' ? { x, z: z + 1.2 } : { x: x + 1.2, z });
  await pad.tap(3);
  await expect(panel).toBeVisible();
  expect((await state(page)).season.stop).toBe(1);
  while ((await held()).offer) {
    const before = (await held()).taken.length;
    await page.waitForTimeout(400);
    await pad.tap(0);
    await expect.poll(async () => (await held()).taken.length).toBe(before + 1);
  }
  await expect(panel).toHaveCount(0);
  await pad.tap(3);
  await expect.poll(async () => (await state(page)).season.stop).toBe(2);
  assertClean(diag);
});

test('an Encore fills, says when it is full, and goes off from the keyboard and from a controller', async ({ page }) => {
  const diag = attachDiagnostics(page);
  const pad = await plugIn(page);
  await page.goto(`${fileUrl()}?season=1&seed=encore`);
  await goOn(page);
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
  await goOn(page);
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
  expect(contracts.filter(({ clause, price, rated }) => !clause && !price && !rated)).toHaveLength(1);
  const at = contracts.findIndex(({ clause }) => clause !== null);
  await act('testDoor', { at, contract: { goal: null, clause: 'staggered', later: ['intern', 'chair'] } });

  const door = await page.evaluate((contract) => window.__game.telemetry().world.dungeon.doors.find((each) => each.contract === contract), at);
  await place(page, door.side === 'south' ? { x: door.x, z: door.z + 1.2 } : { x: door.x + 1.2, z: door.z });
  const card = ui(page, 'room-card');
  await expect(card).toContainText('Fine print: “Admission is staggered.”');
  await expect(card).toContainText('Arriving late: 1× Feral Swivel Chair, 1× Unpaid Intern');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).season.stop).toBe(2);
  expect((await state(page)).season.clause).toBe('staggered');
  await expect(ui(page, 'fine-print')).toHaveText('Two more monsters arrive once the first are down');
  await expect(ui(page, 'clause')).toContainText('Admission is staggered.');
  await expect.poll(async () => {
    await page.evaluate(() => window.__game.telemetry().enemies.enemies.forEach(({ id }) => window.__game.act('testSetEnemyHp', { id, hp: 0 })));
    return ui(page, 'fine-print').isHidden();
  }).toBe(true);
  assertClean(diag);
});

test('a door says what it costs and what the room asks for, refuses whoever cannot pay, and takes its price', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}?season=1&seed=doors`);
  await goOn(page);
  await readyToPlay(page);
  const act = (name, options) => page.evaluate(([action, given]) => window.__game.act(action, given), [name, options]);
  const strike = (spared) => page.evaluate((kind) => window.__game.telemetry().enemies.enemies.filter((enemy) => enemy.kind !== kind)
    .forEach(({ id }) => window.__game.act('testSetEnemyHp', { id, hp: 0 })), spared);
  await act('testContract', { reward: { kind: 'gold', amount: 30 } });
  await expect.poll(async () => {
    await strike(null);
    return ui(page, 'objective').textContent();
  }).toBe('Pick a door and sign for it');

  await act('testShow', { health: 1, sheet: { gold: 20 } });
  const price = { kind: 'gold', amount: 60 };
  await act('testDoor', { at: 0, contract: { clause: null, later: [], price, goal: 'revive', monsters: ['perseverance', 'intern'] } });
  const door = await page.evaluate(() => window.__game.telemetry().world.dungeon.doors.find(({ contract }) => contract === 0));
  await place(page, door.side === 'south' ? { x: door.x, z: door.z + 1.2 } : { x: door.x + (door.side === 'west' ? 1.2 : -1.2), z: door.z });
  const card = ui(page, 'room-card');
  await expect(card).toContainText('Costs 60 gold. You do not have it.');
  await expect(card).toContainText('Nobody Quits. The fallen get up again until Perseverance is broken.');
  await expect(card).toContainText('1×Perseverance, Framed');
  await page.keyboard.press('KeyE');
  const toast = () => page.evaluate(() => window.__game.telemetry().hud.toast?.text ?? null);
  await expect.poll(toast).toBe('YOU CANNOT PAY WHAT THAT DOOR ASKS');
  expect((await state(page)).season.stop).toBe(1);

  await act('testShow', { sheet: { gold: 200 } });
  await expect(card).toContainText('Costs 60 gold, on signing.');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).gold).toBeLessThan(200);
  await expect.poll(async () => (await state(page)).season.stop).toBe(2);
  await act('testShow', { health: 1 });
  await expect(ui(page, 'objective')).toHaveText('Break Perseverance, or nobody stays down');
  await strike('intern');
  await expect(ui(page, 'objective')).toContainText('Clear this room for');

  await act('testContract', { goal: 'hold', monsters: ['intern'] });
  await expect(ui(page, 'objective')).toHaveText(/^Last another \d+ seconds$/);
  assertClean(diag);
});

test('going down ends the run on a card that waits: go again, or back to Backstage with the last picks', async ({ page }) => {
  const diag = attachDiagnostics(page);
  const pad = await plugIn(page);
  await page.goto(`${fileUrl()}?season=1&seed=over`);
  await goOn(page, { cls: 'stunt_double', sponsor: 'vex' });
  await readyToPlay(page);
  const act = (name, options) => page.evaluate(([action, given]) => window.__game.act(action, given), [name, options]);
  const fall = async () => {
    await act('testStop', { stop: 3 });
    // Its perk stands it up once a fight, so it has to be brought down twice.
    await expect.poll(async () => {
      await act('testShow', { health: 0.01 });
      return (await state(page)).gameState;
    }, { intervals: [100] }).toBe('results');
  };
  await fall();
  const card = ui(page, 'results');
  await expect(card.getByRole('heading')).toHaveText('The run is over');
  await expect(card).toContainText('3 of 11');
  await expect(ui(page, 'results-on')).toBeFocused();
  await pad.tap(0);
  await expect.poll(async () => (await state(page)).season.run).toBe(2);
  expect((await state(page)).season).toMatchObject({ stop: 1, over: null, reward: { kind: 'addendum', sponsor: 'vex' } });
  await expect(card).toBeHidden();

  await fall();
  await page.keyboard.press('ArrowRight');
  await expect(ui(page, 'results-new')).toBeFocused();
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__game?.state().season?.kind === 'backstage' && document.getElementById('ui'));
  expect((await state(page)).contestants[0].cls).toBe('stunt_double');
  await standAt(page, 'stunt_double');
  await expect(ui(page, 'room-card')).toContainText('2 runs, 0 finished, furthest room 3');
  assertClean(diag);
});

test('the safe room is rested, shopped and signed out of with the keyboard', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}?season=1&seed=rest`);
  await goOn(page);
  await readyToPlay(page);
  const act = (name, options) => page.evaluate(([action, given]) => window.__game.act(action, given), [name, options]);
  await act('testStop', { stop: 6 });
  await act('testShow', { health: 0.4, sheet: { gold: 300, parcels: [{ id: 'p1', tier: 'priority', from: 'contract' }] } });
  await expect(ui(page, 'objective')).toHaveText('Open your Parcel at the mail slot');
  const { stations } = await page.evaluate(() => window.__game.telemetry().interactables);
  const at = (station) => stations.find((each) => each.station === station);
  const me = async () => (await state(page)).contestants[0];

  await place(page, { x: at('mail').x + 1.2, z: at('mail').z });
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('tab')).toHaveCount(1);
  await expect(ui(page, 'open-parcel')).toBeFocused();
  await page.keyboard.press('KeyE');
  await expect(page.locator('.prize').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(ui(page, 'objective')).toHaveText('Rest and shop, then pick a door');

  const { hp } = await me();
  await place(page, { x: at('cot').x, z: at('cot').z + 1.2 });
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await me()).hp).toBeGreaterThan(hp);
  await expect(page.getByText('One rest each')).toBeHidden();
  await page.keyboard.press('KeyE');
  await expect(page.getByText('One rest each')).toBeVisible();

  await place(page, { x: at('shop').x, z: at('shop').z + 1.2 });
  await page.keyboard.press('KeyE');
  await expect(page.locator('[data-buy]').first()).toBeFocused();
  const { gold } = await state(page);
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).gold).toBeLessThan(gold);
  await page.keyboard.press('Escape');
  assertClean(diag);
});

test('perks earned on the way are picked at the Break Room cot with the keyboard, after the rest as well', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}?season=1&seed=perks`);
  await goOn(page);
  await readyToPlay(page);
  const act = (name, options) => page.evaluate(([action, given]) => window.__game.act(action, given), [name, options]);
  await act('testStop', { stop: 6 });
  await act('testShow', { health: 0.4, sheet: { subscribers: 1200 } });
  await expect(ui(page, 'objective')).toHaveText('Pick 3 perks at the cot');
  const { stations } = await page.evaluate(() => window.__game.telemetry().interactables);
  const cot = stations.find(({ station }) => station === 'cot');
  const me = async () => (await state(page)).contestants[0];
  const { hp } = await me();
  await place(page, { x: cot.x, z: cot.z + 1.2 });

  // The press that rests opens them, on the first there is to pick.
  await page.keyboard.press('KeyE');
  await expect(page.locator('[data-milestone]')).toHaveCount(3);
  await expect(page.locator('[data-perk="loyalty_discount"]')).toBeFocused();
  await expect(page.locator('[data-ui="confirm-points"]')).toHaveCount(0);
  await expect.poll(async () => (await me()).hp).toBeGreaterThan(hp);
  await page.keyboard.press('KeyE');
  await expect(page.locator('[data-milestone]')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(ui(page, 'panel')).toHaveCount(0);

  // Rested, and still two to pick.
  await page.keyboard.press('KeyE');
  await expect(page.getByText('You have had yours')).toBeHidden();
  await expect(page.locator('[data-milestone]')).toHaveCount(2);
  await expect(page.locator('[data-perk="crowdfunded_vitality"]')).toBeFocused();
  await page.keyboard.press('KeyE');
  await expect(page.locator('[data-milestone]')).toHaveCount(1);
  await expect(page.locator('[data-perk="advance_screening"]')).toBeFocused();
  await page.keyboard.press('KeyE');
  await expect(page.locator('[data-milestone]')).toHaveCount(0);
  await expect(page.locator('.had li')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await expect(ui(page, 'objective')).toHaveText('Rest and shop, then pick a door');

  // And with all of them picked they can still be read.
  await page.keyboard.press('KeyE');
  await expect(page.locator('.had li')).toHaveCount(3);
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'panel')).toHaveCount(0);
  assertClean(diag);
});

test('Coaching lays out three skills, and the one taken goes on the next key', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}?season=1&seed=coach`);
  await goOn(page);
  await readyToPlay(page);
  await page.evaluate(() => window.__game.act('testContract', { reward: { kind: 'coaching' } }));
  await expect.poll(async () => {
    await page.evaluate(() => window.__game.telemetry().enemies.enemies.forEach(({ id }) => window.__game.act('testSetEnemyHp', { id, hp: 0 })));
    return ui(page, 'objective').textContent();
  }).toBe('Pick one skill');
  const { offers } = await page.evaluate(() => window.__game.telemetry().interactables);
  expect(offers).toHaveLength(3);
  await place(page, offers[1]);
  await expect(page.locator('#speech')).toContainText('E  take, and leave the others');
  await expect(page.locator('#speech')).toContainText(/, every [\d.]+ s\./);
  await page.keyboard.press('KeyE');
  await expect(page.getByText('It is on key U.')).toBeVisible();
  await expect(ui(page, 'objective')).toHaveText('Pick a door and sign for it');
  assertClean(diag);
});

test('the mini-boss is looked at from outside: its card is up, and going in shuts the door', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}?season=1&seed=review`);
  await goOn(page);
  await readyToPlay(page);
  await page.evaluate(() => window.__game.act('testStop', { stop: 5 }));
  await expect(ui(page, 'objective')).toHaveText('Go in when you are ready');
  await expect(ui(page, 'room-card').getByRole('heading')).toHaveText('The Performance Review');
  await page.keyboard.down('KeyW');
  await page.keyboard.down('KeyD');
  await expect(ui(page, 'objective')).toHaveText('Beat the Performance Review');
  await page.keyboard.up('KeyW');
  await page.keyboard.up('KeyD');
  await expect(ui(page, 'room-card')).toBeHidden();
  assertClean(diag);
});

test('the Term is asked for with the keyboard, runs along the top, and is remembered', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}?season=1&seed=term`);
  await readyToPlay(page);
  const { stations, doors } = await backstageThings(page);
  const steer = keySteering(page);
  await expect(ui(page, 'term')).toBeHidden();
  await walkTo(page, stations.find(({ station }) => station === 'clock'), steer);
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).season.backstage.term).toBe(true);
  await walkTo(page, doors[2], steer);
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'term')).toHaveText(/The Term1[12]:\d\d/);
  await page.evaluate(() => window.__game.act('testTerm', { left: 0.2 }));
  await expect(ui(page, 'term')).toContainText('LAPSED');
  await page.evaluate(() => window.__game.act('testShow', { health: 0.01 }));
  await expect(ui(page, 'results')).toContainText('Lapsed');
  await page.reload();
  await readyToPlay(page);
  expect((await state(page)).season.backstage).toEqual({ term: true });
  assertClean(diag);
});

test('a door says when a Joint Venture is on it, and the one signed for stands with the Addenda', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}?season=1&seed=joint`);
  await goOn(page);
  await readyToPlay(page);
  await expect(ui(page, 'term')).toBeHidden();
  await page.evaluate(() => {
    window.__game.act('testShow', { sheet: { addenda: { attack: { id: 'damp_handshake', rarity: 1 }, dodge: { id: 'missed_appointment', rarity: 0 } } } });
    window.__game.act('testContract', { reward: { kind: 'addendum', sponsor: 'vex' } });
  });
  const clear = () => expect.poll(async () => {
    await page.evaluate(() => window.__game.telemetry().enemies.enemies.forEach(({ id }) => window.__game.act('testSetEnemyHp', { id, hp: 0 })));
    return ui(page, 'objective').textContent();
  });
  await clear().toBe('Pick one Addendum');
  const { offers } = await page.evaluate(() => window.__game.telemetry().interactables);
  expect(offers.map(({ addendum }) => addendum.id)).toContain('slippery_when_grounded');
  await place(page, offers.find(({ addendum }) => addendum.id === 'slippery_when_grounded'));
  await expect(page.locator('#speech')).toContainText('Joint Venture. Dodging through');
  await page.keyboard.press('KeyE');
  await expect(page.locator('#crests [data-addendum="slippery_when_grounded"]')).toBeVisible();
  await expect(ui(page, 'objective')).toHaveText('Pick a door and sign for it');

  // Without the Venture it could be had again, and the doors say so.
  await page.evaluate(() => {
    window.__game.act('testShow', { sheet: { addenda: { attack: { id: 'damp_handshake', rarity: 1 }, dodge: { id: 'missed_appointment', rarity: 0 } } } });
    window.__game.act('testDoor', { at: 0, contract: { reward: { kind: 'addendum', sponsor: 'duchess' } } });
  });
  const door = await page.evaluate(() => window.__game.telemetry().world.dungeon.doors.find(({ contract }) => contract === 0));
  await place(page, { north: { x: door.x, z: door.z + 1.2 }, south: { x: door.x, z: door.z - 1.2 }, west: { x: door.x + 1.2, z: door.z }, east: { x: door.x - 1.2, z: door.z } }[door.side]);
  await expect(ui(page, 'room-card')).toContainText('One will be a Joint Venture');
  assertClean(diag);
});

test('the crowd votes, a sponsor dares, and the next card says what is coming', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(`${fileUrl()}?season=1&seed=doors`);
  await goOn(page);
  await readyToPlay(page);
  const act = (name, options) => page.evaluate(([is, given]) => window.__game.act(is, given), [name, options]);
  const audience = () => page.evaluate(() => window.__game.telemetry().hud.audience);

  await act('testCrowd', { act: 'spilled_drinks' });
  await expect.poll(async () => (await audience()).crowd?.text ?? '').toMatch(/^SPILLED DRINKS: \d+$/);
  await act('testCrowd', { lean: -1 });
  await act('testDare', { id: 'bare_hands' });
  await expect.poll(async () => (await audience()).crowd.lean).toBeLessThan(-0.5);
  expect((await audience()).dare.map(({ text }) => text)).toEqual(['BRAZEN CHOIR DARES YOU', 'WIN WITHOUT A SKILL', 'NEXT ADDENDA RARER']);

  await expect.poll(async () => {
    await page.evaluate(() => window.__game.telemetry().enemies.enemies.forEach(({ id }) => window.__game.act('testSetEnemyHp', { id, hp: 0 })));
    return ui(page, 'objective').textContent();
  }).toBe('Pick one Addendum');
  const { season } = await state(page);
  expect([season.vote, season.dare.state, season.favors]).toEqual([null, 'met', ['brazen_choir']]);
  expect((await audience()).crowd.text).toBe(`NEXT FIGHT: ${CROWD_ACTS[season.verdict].name.toUpperCase()}`);

  const [offer] = await page.evaluate(() => window.__game.telemetry().interactables.offers);
  await place(page, offer);
  await expect(page.locator('#speech')).toContainText('E  take');
  await page.keyboard.press('KeyE');
  await expect(ui(page, 'objective')).toHaveText('Pick a door and sign for it');
  const [door] = await page.evaluate(() => window.__game.telemetry().world.dungeon.doors.filter(({ way }) => way === 'out'));
  const step = { north: [0, -1.2], south: [0, 1.2], west: [1.2, 0], east: [-1.2, 0] }[door.side];
  await place(page, { x: door.x + step[0], z: door.z + step[1] });
  await expect(ui(page, 'room-card')).toContainText(`The Vote: ${CROWD_ACTS[season.verdict].name}`);
  assertClean(diag);
});
