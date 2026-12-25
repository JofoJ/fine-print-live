// How the page reaches a browser that may have it already: what is asked for again, and what is not sent twice.

import { test, expect as baseExpect } from 'playwright/test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { BUILT_FILE, startGameServer } from './helpers.js';

const isScript = (url) => url.startsWith('/app.');
const ui = (page, name) => page.locator(`[data-ui="${name}"]`);
const same = (headers) => headers;
const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 90_000 });

/** A screen is up, drawn by this build. */
const showing = (page, build) => page.waitForFunction(
  (wanted) => window.__build === wanted && document.querySelector('#screens:not([hidden]) [data-screen]'), build, { timeout: 30_000 },
);
const cameBy = (page) => page.evaluate(() => performance.getEntriesByType('navigation')[0].type);

/** What the host's edge may do to the tag on its way out. */
const TAGS = {
  kept: same,
  'made strong': (headers) => (headers.etag ? { ...headers, etag: headers.etag.replace('W/', '') } : headers),
  stripped: ({ etag, ...headers }) => headers,
};

/**
 * The real server, with a page whose build can change while it runs. `asked` lists what was asked for, with its status.
 * `edge` stands where the host's does, and gives true for a request that it has dealt with itself.
 */
async function withBuilds(change, work, edge = () => false) {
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
      return edge(request, response, build);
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
      // The addresses are kept apart, but they share the one script.
      expect(asked.filter(([url]) => isScript(url))).toHaveLength(1);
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
        expect(asked.filter(([url]) => !isScript(url))).toEqual([['/', status]]);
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

/** Sends the front of the script and drops the line. `silent` hides from the browser that there was more. */
function cutShort(request, response, silent) {
  delete request.headers['accept-encoding'];
  const { writeHead } = response;
  response.writeHead = (status, headers) => writeHead.call(response, status, silent ? { ...headers, connection: 'close' } : headers);
  if (silent) response.useChunkedEncodingByDefault = false;
  response.end = (body) => response.write(body.subarray(0, 300_000), () => {
    setTimeout(() => (silent ? response.socket.end() : response.socket.destroy()), 100);
  });
  return false;
}

const WRONG = {
  'is gone': (request, response) => response.writeHead(404).end(),
  'is refused by a server that is down': (request, response) => response.writeHead(502).end(),
  'has its line dropped': (request, response) => cutShort(request, response, false),
  'is cut short without a word': (request, response) => cutShort(request, response, true),
  'is changed on the way': (request, response) => {
    delete request.headers['accept-encoding'];
    const { end } = response;
    response.end = (body) => end.call(response, Buffer.concat([Buffer.from('/* smaller */'), body]));
    return false;
  },
};

for (const [name, wrong] of Object.entries(WRONG)) {
  test(`a script that ${name} costs one step to the whole page, and no loop`, async ({ page }) => {
    let broken = true;
    const edge = (request, response) => broken && isScript(request.url) && wrong(request, response);
    await withBuilds(same, async ({ origin, asked }) => {
      const pagesAsked = () => asked.filter(([url]) => !isScript(url)).map(([url]) => url);
      await page.goto(`${origin}/?join=K7PXM`);
      await showing(page, 1);
      // Time for a loop, if there were one.
      await page.waitForTimeout(1500);
      expect(pagesAsked()).toEqual(['/?join=K7PXM', '/?join=K7PXM&whole=1']);
      expect(asked.filter(([url]) => isScript(url))).toHaveLength(2);
      // It stays whole for a reload, and is as good as ever.
      asked.length = 0;
      await page.reload();
      await showing(page, 1);
      expect(asked).toEqual([['/?join=K7PXM&whole=1', 304]]);
      // The invite went along: the code is on the door, which is behind New Contestant.
      await ui(page, 'back').click();
      await expect(page.locator('input[name=code]')).toHaveValue('K7PXM');
      // Whatever came before is not kept against the player.
      broken = false;
      asked.length = 0;
      await page.goto(origin);
      await showing(page, 1);
      expect(asked.map(([url]) => isScript(url))).toEqual([false, true]);
    }, edge);
  });
}

test('a script that fails once is asked for once more, and the good copy is the one kept', async ({ page }) => {
  let failures = 1;
  const edge = (request, response) => {
    if (!isScript(request.url) || failures === 0) return false;
    failures -= 1;
    return cutShort(request, response, true);
  };
  await withBuilds(same, async ({ origin, asked }) => {
    await page.goto(origin);
    await showing(page, 1);
    expect(asked.map(([url]) => isScript(url))).toEqual([false, true, true]);
    asked.length = 0;
    await page.reload();
    await showing(page, 1);
    expect(asked).toEqual([['/', 304]]);
  }, edge);
});

test('a new build between the page and its script brings the new build', async ({ page }) => {
  let swap = true;
  const edge = (request, response, build) => {
    if (swap && isScript(request.url)) {
      swap = false;
      build(2);
    }
    return false;
  };
  await withBuilds(same, async ({ origin, asked }) => {
    await page.goto(`${origin}/?join=K7PXM`);
    await showing(page, 2);
    expect(asked.map(([url, status]) => [isScript(url), status])).toEqual([[false, 200], [true, 404], [true, 404], [false, 200]]);
  }, edge);
});

/** Says who is playing, on the screens of a game for two. */
async function sign(page, name) {
  await page.locator('button[data-race=mothfolk]').click();
  await ui(page, 'next').click();
  await page.locator('input[name=name]').fill(name);
  await ui(page, 'create').click();
}

for (const [name, second, together] of [['the same build', 1, true], ['another build', 2, false]]) {
  test(`a whole page and a split one of ${name} ${together ? 'play' : 'do not play'} together`, async ({ browser }) => {
    await withBuilds(same, async ({ origin, build, asked }) => {
      const [ana, ben] = await Promise.all([1, 2].map(async () => (await browser.newContext()).newPage()));
      await ana.goto(`${origin}/?play=friend&whole=1`);
      await showing(ana, 1);
      expect(asked.some(([url]) => isScript(url))).toBe(false);
      build(second);
      await ben.goto(`${origin}/?play=friend`);
      await showing(ben, second);
      expect(asked.some(([url]) => isScript(url))).toBe(true);
      await ui(ana, 'start-table').click();
      await sign(ana, 'Ana');
      await ben.locator('input[name=code]').fill(await ui(ana, 'code').textContent());
      await ui(ben, 'join-table').click();
      await sign(ben, 'Ben');
      if (together) for (const page of [ana, ben]) await expect(ui(page, 'seat')).toHaveText([/^Ana/, /^Ben/]);
      else await expect(ben.locator('#screens')).toContainText('The two pages are different versions. Reload both.');
      for (const page of [ana, ben]) await page.context().close();
    });
  });
}
