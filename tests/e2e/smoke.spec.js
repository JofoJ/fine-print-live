import { test, expect } from 'playwright/test';
import {
  assertClean,
  canvasInfo,
  openFile,
  openHttp,
  saveScreenshot,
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
      expect(diag.requests).toEqual([`${server.origin}/fine-print-live.html`]);

      await saveScreenshot(page, 'smoke-http.png');
      assertClean(diag);
    } finally {
      await server.close();
    }
  });
});
