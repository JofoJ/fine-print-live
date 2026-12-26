// Two contracts: the second table at the Career Fair, the Skills tab that follows, and the page for trying a pair.
import { test, expect as baseExpect } from 'playwright/test';
import { SKILLS } from '../../src/game/content/index.js';
import { assertClean, attachDiagnostics, fileUrl } from './helpers.js';

const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 90_000 });

const me = (page) => page.evaluate(() => {
  const { cls, second, loadout, spare } = window.__game.state().contestants[0];
  return { cls, second, loadout, spare };
});
const focused = (page) => page.evaluate(() => document.activeElement.dataset.ui ?? document.activeElement.dataset.key ?? null);

/** Begin with a pair at the page for trying them, by the one key that is needed. */
async function begin(page, pair, { width, height, text = 'normal' }) {
  await page.setViewportSize({ width, height });
  await page.addInitScript(([chosen, size]) => {
    sessionStorage.setItem('fine-print-pair', JSON.stringify(chosen));
    localStorage.setItem('fine-print-live.settings', JSON.stringify({ text: size }));
  }, [pair, text]);
  await page.goto(`${fileUrl()}?pair=1`);
  await expect(page.locator('[data-screen=pair]')).toBeVisible();
  await page.keyboard.press('Enter');
}

/** Sign for the contract that lies open, by the arrows and Enter. */
async function sign(page) {
  for (let i = 0; i < 6 && await focused(page) !== 'sign'; i += 1) await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('sign');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('.ceremony .reveal')).toBeVisible();
  await expect(async () => {
    await page.keyboard.press('Enter');
    await expect(page.locator('.ceremony')).toBeHidden({ timeout: 1500 });
  }).toPass();
}

for (const [width, height, text] of [[375, 812, 'large'], [1280, 720, 'normal'], [1920, 1080, 'large']]) {
  test(`both contracts are signed for by keys alone, and laid out, at ${width} x ${height} with ${text} text`, async ({ page }) => {
    const diag = attachDiagnostics(page);
    await begin(page, { cls: null, second: null, level: 61, place: 'four' }, { width, height, text });
    const fair = page.locator('.panel-frame.careers');
    await expect(fair).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await sign(page);
    // The first contract taught this contestant to sign, and the second lies open at once.
    await expect(fair.getByRole('heading', { name: 'Further Obligations' })).toBeVisible();
    await expect(page.locator('.page-of')).toHaveText(/^Page 1 of \d$/);
    await page.keyboard.press('KeyR');
    await expect(page.locator('.page-of')).toHaveText(/^Page 2 of/);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.contract.open .contract-full').getByText(/^With your/).first()).toBeVisible();
    // Nothing but the spotlight is over the edge, once the contracts have been dealt.
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.fair :not(.beam)')].filter((node) => {
      const { left, right, width: wide } = node.getBoundingClientRect();
      return wide > 0 && (left < -1 || right > window.innerWidth + 1);
    }).map(({ className }) => className))).toEqual([]);
    await sign(page);
    await expect(fair).toHaveCount(0);
    const signed = await me(page);
    expect(signed.cls && signed.second && signed.cls !== signed.second).toBe(true);

    // What did not fit on a bar is in hand at the next Tab, and a number puts it on a key.
    await page.keyboard.press('Tab');
    await expect(page.locator('.list h3')).toHaveCount(4);
    await expect(page.locator('.list h3').first()).toContainText('Just learned');
    const taught = (await focused(page)).replace('skill-', '');
    await page.keyboard.press('Digit2');
    await expect.poll(async () => (await me(page)).spare[1]).toBe(taught);

    // From the second bar the way down leads to laying it all out.
    await page.locator('[data-key=slot-6]').focus();
    await page.keyboard.press('ArrowDown');
    expect(await focused(page)).toBe('by-contract');
    await page.keyboard.press('Enter');
    await expect.poll(async () => {
      const { cls, second, loadout, spare } = await me(page);
      return loadout.every((id) => SKILLS[id].cls === cls) && spare.every((id) => SKILLS[id].cls === second);
    }).toBe(true);
    assertClean(diag);
  });
}
