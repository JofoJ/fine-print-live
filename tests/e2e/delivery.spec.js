// How the page reaches a browser that may have it already: what is asked for again, and what is not sent twice.

import { test, expect as baseExpect } from 'playwright/test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { BUILT_FILE, startGameServer } from './helpers.js';

const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 90_000 });

/** A screen is up, drawn by this build. */
const showing = (page, build) => page.waitForFunction(
  (wanted) => window.__build === wanted && document.querySelector('#screens:not([hidden]) [data-screen]'), build, { timeout: 30_000 },
);
const cameBy = (page) => page.evaluate(() => performance.getEntriesByType('navigation')[0].type);

/** What the host's edge may do to the tag on its way out. */
const TAGS = {
  kept: (headers) => headers,
  'made strong': (headers) => (headers.etag ? { ...headers, etag: headers.etag.replace('W/', '') } : headers),
  stripped: ({ etag, ...headers }) => headers,
};

/** The real server, with a page whose build can change while it runs. `asked` lists the pages asked for, with their status. */
async function withBuilds(change, work) {
  const folder = mkdtempSync(join(tmpdir(), 'fpl-delivery-'));
  const pagePath = join(folder, 'page.html');
  const html = readFileSync(BUILT_FILE, 'utf8');
  const end = html.lastIndexOf('</script>');
  const build = (number) => writeFileSync(pagePath, `${html.slice(0, end)}\nwindow.__build = ${number};${html.slice(end)}`);
  build(1);
  const asked = [];
  const server = await startGameServer({
    pagePath,
    edge(request, response) {
      if (request.url.startsWith('/api') || request.url === '/favicon.ico') return false;
      const { writeHead } = response;
      response.writeHead = (status, headers) => {
        asked.push([request.url, status]);
        return writeHead.call(response, status, change({ ...headers }));
      };
      return false;
    },
  });
  try {
    await work({ ...server, build, asked });
  } finally {
    await server.close();
    rmSync(folder, { recursive: true, force: true });
  }
}

for (const [name, change] of Object.entries(TAGS)) {
  const again = name === 'stripped' ? 200 : 304;

  test(`one ordinary reload brings the newest build to every address, with the tag ${name}`, async ({ context }) => {
    await withBuilds(change, async ({ origin, build, asked }) => {
      const pages = [];
      for (const address of ['/', '/?sign=new', '/?join=K7PXM']) {
        const page = await context.newPage();
        await page.goto(origin + address);
        await showing(page, 1);
        pages.push(page);
      }
      asked.length = 0;
      await pages[0].reload();
      await showing(pages[0], 1);
      expect(asked).toEqual([['/', again]]);

      build(2);
      for (const page of pages) {
        await page.reload();
        await showing(page, 2);
      }
      // A link asks as well. `?sign=new` has left the address bar by itself.
      build(3);
      await pages[0].goto(`${origin}/?sign=new`);
      await showing(pages[0], 3);
      for (const page of pages) await page.close();
    });
  });

  test(`Back brings the newest build with one reload and no more, with the tag ${name}`, async ({ page }) => {
    await withBuilds(change, async ({ origin, build, asked }) => {
      await page.goto(origin);
      await showing(page, 1);
      for (const [newest, status] of [[1, again], [2, 200]]) {
        await page.goto(`${origin}/?reel=1`);
        build(newest);
        asked.length = 0;
        await page.goBack();
        await page.waitForFunction(() => performance.getEntriesByType('navigation')[0].type === 'reload');
        await showing(page, newest);
        // Time for a second reload, if there were one.
        await page.waitForTimeout(1500);
        expect(asked).toEqual([['/', status]]);
        expect(await cameBy(page)).toBe('reload');
      }
    });
  });
}

test('a page that Back shows as it was left is loaded afresh', async ({ page }) => {
  await withBuilds(TAGS.kept, async ({ origin, build }) => {
    await page.goto(origin);
    await showing(page, 1);
    build(2);
    // Playwright's browser keeps no pages, so the event is sent by hand.
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await showing(page, 2);
  });
});
