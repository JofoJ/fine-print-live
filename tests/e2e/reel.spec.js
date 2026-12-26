import { test, expect as baseExpect } from 'playwright/test';
import { REEL_BUILDS } from '../../src/shell/reelBuilds.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { assertClean, attachDiagnostics, fileUrl } from './helpers.js';

const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 90_000 });
test.use({ viewport: { width: 1280, height: 720 } });

const ui = (page, name) => page.locator(`[data-ui="${name}"]`);

test('the reel puts a finished build at the boss door it was asked for', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(fileUrl());
  await ui(page, 'reel').click();
  await expect(page.getByRole('heading', { name: 'THE HIGHLIGHT REEL' })).toBeVisible();
  await expect(page.locator('[data-build]')).toHaveCount(15);
  await expect(page.locator('[data-place]')).toHaveCount(3 * Object.keys(FLOORS).length);
  // It all fits with nothing to scroll to.
  expect(await page.evaluate(() => { const { clientHeight, scrollHeight } = document.getElementById('screens'); return scrollHeight - clientHeight; })).toBe(0);
  expect(await page.evaluate(() => {
    const top = document.querySelector('.places').getBoundingClientRect().top;
    const covered = [...document.querySelectorAll('[data-build]')].filter((card) => card.getBoundingClientRect().bottom > top);
    const cut = [...document.querySelectorAll('.places h2, [data-place]')].filter((each) => each.scrollHeight > each.clientHeight + 1 || each.scrollWidth > each.clientWidth + 1);
    return [...covered, ...cut].map(({ textContent }) => textContent);
  })).toEqual([]);

  // Nor is anything with all eighteen floors on it, the last of them with as long a name as there may be.
  expect(await page.evaluate(() => {
    const floors = document.querySelector('.places .floors');
    const copies = Array.from({ length: 18 - floors.children.length }, (_, i) => {
      const copy = floors.children[i % floors.children.length].cloneNode(true);
      copy.querySelector('h2').lastChild.data = ' A Name of Twenty-Six Chars';
      return copy;
    });
    floors.append(...copies);
    const { clientHeight, scrollHeight } = document.getElementById('screens');
    const box = document.querySelector('.places').getBoundingClientRect();
    const cut = [...document.querySelectorAll('.places h2, [data-place], .places .from')].filter((each) => {
      const { bottom, right } = each.getBoundingClientRect();
      return each.scrollHeight > each.clientHeight + 1 || each.scrollWidth > each.clientWidth + 1 || bottom > box.bottom || right > box.right;
    });
    const covered = [...document.querySelectorAll('[data-build]')].filter((card) => card.getBoundingClientRect().bottom > box.top);
    const count = floors.children.length;
    copies.forEach((copy) => copy.remove());
    return { count, scroll: scrollHeight - clientHeight, wrong: [...cut, ...covered].map(({ textContent }) => textContent) };
  })).toEqual({ count: 18, scroll: 0, wrong: [] });

  // Nor with a build for each of those floors, every one of them of the class with the longest name.
  expect(await page.evaluate(() => {
    const builds = document.querySelector('.builds');
    const longest = [...builds.children].reduce((a, b) => (b.querySelector('strong').textContent.length > a.querySelector('strong').textContent.length ? b : a));
    const says = [...builds.children].map((each) => each.querySelector('strong').parentElement.innerHTML.replace(/<strong>.*?<\/strong>/, '')).sort((a, b) => b.length - a.length)[0];
    const title = longest.querySelector('strong').outerHTML;
    const copies = Array.from({ length: 20 - builds.children.length }, () => { const copy = longest.cloneNode(true); copy.querySelector('strong').parentElement.innerHTML = title + says; return copy; });
    builds.append(...copies);
    const top = document.querySelector('.places').getBoundingClientRect().top;
    const wrong = [...builds.children].filter((card) => card.getBoundingClientRect().bottom > top || card.scrollHeight > card.clientHeight + 1 || card.scrollWidth > card.clientWidth + 1);
    const count = builds.children.length;
    copies.forEach((copy) => copy.remove());
    return { count, wrong: wrong.map(({ textContent }) => textContent) };
  })).toEqual({ count: 20, wrong: [] });

  await page.locator('[data-build=blink]').click();
  await expect(ui(page, 'rundown')).toContainText('Phase Runner');
  await expect(page.locator('[data-place="4-keeper"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(ui(page, 'from')).toContainText('Floor 4');
  await page.locator('[data-place="3-boss"]').click();
  await expect(ui(page, 'from')).toContainText('Floor 3. The boss');
  await ui(page, 'roll').click();
  await page.waitForFunction(() => Boolean(window.__game));
  const { floorNumber, contestants: [me], hasKey } = await page.evaluate(() => window.__game.state());
  expect({ floorNumber, hasKey, cls: me.cls, level: me.level }).toEqual({ floorNumber: 3, hasKey: true, cls: 'courier', level: 22 });
  expect(me.loadout[0]).toBe('blink_strike');

  // The boss's door is at hand, and opens to one press.
  await page.keyboard.press('KeyE');
  await expect.poll(() => page.evaluate(() => {
    const { exitRoomId } = window.__game.telemetry().world.dungeon;
    return window.__game.state().rooms.find(({ id }) => id === exitRoomId).state;
  })).toBe('hold');
  assertClean(diag);
});

test('nobody yet, started at the Career Fair, has it open by itself', async ({ page }) => {
  const diag = attachDiagnostics(page);
  await page.goto(fileUrl());
  await ui(page, 'reel').click();
  await page.locator('[data-build=nobody]').click();
  await page.locator('[data-place="3-entrance"]').click();
  await ui(page, 'roll').click();
  await expect(page.locator('[data-panel="careers"]')).toBeVisible();
  assertClean(diag);
});

// Between them these start every build there is, too.
for (const floor of Object.keys(FLOORS).map(Number)) {
  test(`each place of Floor ${floor} opens, and is played for a moment, without a fault`, async ({ page }) => {
    const diag = attachDiagnostics(page);
    for (const [i, startAt] of ['entrance', 'keeper', 'boss'].entries()) {
      const { id } = REEL_BUILDS[(3 * (floor - 1) + i) % REEL_BUILDS.length];
      await page.goto(fileUrl());
      await ui(page, 'reel').click();
      await page.locator(`[data-build=${id}]`).click();
      await page.locator(`[data-place="${floor}-${startAt}"]`).click();
      await ui(page, 'roll').click();
      await page.waitForFunction(() => window.__game?.state().tick > 60);
      expect(await page.evaluate(() => window.__game.state().floorNumber), `${id}, ${startAt}`).toBe(floor);
      expect(diag.pageErrors, `${id}, ${startAt}`).toEqual([]);
    }
    assertClean(diag);
  });
}
