// Two real pages play one game over a connection made worse on purpose, on this computer alone:
// node tests/engines/network.mjs [scenario,scenario] [chromium,webkit] [seconds]. Needs a build first.
// `node tests/engines/network.mjs mine` opens both pages in windows, for you to play the left one with a bot beside you,
// a key taking 120 ms to the other page. It ends when a window is closed.
// Each page has a relay of its own before the server, which holds everything back for `delay` milliseconds and up to
// `jitter` more, each way. WebKit is the Mac's own, shown by `webkitPage.swift`; nothing is downloaded.

import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { loadavg, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { chromium } from 'playwright';

import { startGameServer } from '../e2e/helpers.js';

const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** `delay` and `jitter` are in milliseconds, for one way of one player's line. `frame` is how often each page draws. */
const SCENARIOS = {
  near: { delay: 2, jitter: 2 },
  '100 ms': { delay: 25, jitter: 5 },
  '180 ms, uneven': { delay: 45, jitter: 25 },
  '250 ms, uneven': { delay: 62, jitter: 35 },
  '250 ms and lost packets': { delay: 62, jitter: 20, hiccup: 300 }, // every few seconds
  // Each of these happens to Ben's line five times, and what is told is how long until both play on.
  'the line goes dead': { delay: 25, jitter: 5, event: (line) => line.kill() },
  '3 s held up': { delay: 25, jitter: 5, event: (line) => line.hold(3000) },
  '3 s with no network': { delay: 25, jitter: 5, event: (line) => { line.kill(); line.refuse(3000, false); } },
  '3 s with no network and the browser knows': { delay: 25, jitter: 5, event: (line) => { line.cut(); line.refuse(3000, true); } },
  'Ben looks at another tab': {
    delay: 25, jitter: 5,
    during: async ({ pages }) => {
      await pages[1].run('window.__hide(true)');
      await pause(8000);
      await pages[1].run('window.__hide(false)');
    },
  },
  '30 and 120 frames': { delay: 25, jitter: 5, frame: [1000 / 30, 1000 / 120] },
};

/**
 * A line to the server that is slow and uneven, in order, as TCP is. `kill` leaves its connections open with nothing coming
 * through ever again, `cut` closes them, and `hold` keeps back what is sent for a while. `refuse` is for new ones: they are
 * turned away for a while, or, where the browser cannot know, left without an answer until it is over.
 */
async function lineTo(port, { delay, jitter, hiccup = 0 }) {
  const open = new Set();
  let slow = false;
  let heldUntil = 0;
  let refusing = { until: 0, atOnce: true };
  const server = createServer((page) => {
    const link = { dead: false, page };
    page.on('error', () => {});
    const left = refusing.until - Date.now();
    if (left > 0 && refusing.atOnce) { page.destroy(); return; }
    page.pause();
    setTimeout(() => carry(link), Math.max(0, left));
  });
  function carry(link) {
    const { page } = link;
    const far = connect(port, '127.0.0.1');
    open.add(link);
    for (const [from, to] of [[page, far], [far, page]]) {
      from.setNoDelay(true);
      // One queue each way: timers of their own could go off in another order, and TCP never does that.
      const queue = [];
      let timer = null;
      const pump = () => {
        timer = null;
        while (queue.length && Math.max(queue[0].at, heldUntil) <= Date.now()) {
          const { data } = queue.shift();
          if (!to.destroyed && !link.dead) to.write(data);
        }
        if (queue.length) timer = setTimeout(pump, Math.max(1, Math.max(queue[0].at, heldUntil) - Date.now()));
      };
      from.on('data', (data) => {
        if (link.dead) return;
        queue.push({ at: slow ? Date.now() + delay + Math.random() * jitter : 0, data });
        if (!timer) pump();
      });
      from.on('error', () => {});
      // A dead line does not tell the other end that this one has hung up.
      from.on('close', () => { open.delete(link); if (!link.dead) to.destroy(); });
    }
    page.resume();
  }
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const hiccups = hiccup && setInterval(() => { heldUntil = Date.now() + hiccup; }, 4000);
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    slow() { slow = true; },
    kill() { for (const link of open) link.dead = true; },
    hold(ms) { heldUntil = Date.now() + ms; },
    cut() { for (const { page } of open) page.destroy(); },
    refuse(ms, atOnce) { refusing = { until: Date.now() + ms, atOnce }; },
    close() { clearInterval(hiccups); for (const { page } of open) page.destroy(); server.close(); },
  };
}

/** Before the page's own scripts: how often it draws, whether it is looked at, and when each tick came. */
const early = (frame) => `
  const own = window.requestAnimationFrame.bind(window);
  let hidden = false; let waiting = [];
  Object.defineProperty(document, 'hidden', { get: () => hidden });
  window.__hide = (on) => { hidden = on; document.dispatchEvent(new Event('visibilitychange')); if (!on) for (const call of waiting.splice(0)) own(call); };
  window.requestAnimationFrame = (call) => {
    if (hidden) { waiting.push(call); return 0; }
    return ${frame ? `setTimeout(() => call(performance.now()), ${frame})` : 'own(call)'};
  };`;

const MEASURE = `
  const m = window.__measure = { frames: 0, ticks: 0, longest: 0, over100: 0, stops: [], banners: [], delays: [], from: performance.now() };
  let tick = window.__game.state().tick; let looks = 0; let at = performance.now(); m.first = tick;
  const look = () => {
    const now = performance.now(); const state = window.__game.state();
    if (state.tick !== tick) { if (now - at > 100) m.over100 += 1; if (now - at > 300) m.stops.push([performance.timeOrigin + at, performance.timeOrigin + now]); m.longest = Math.max(m.longest, now - at); tick = state.tick; at = now; }
    m.ticks = tick - m.first; m.seconds = (now - m.from) / 1000; if (looks % 16 === 0) m.delays.push(window.__game.telemetry().duo.delay); looks += 1; const banner = document.querySelector('[data-ui="duo"]'); const words = banner && !banner.hidden ? banner.textContent : ''; if (words !== m.words) { m.words = words; m.banners.push([performance.timeOrigin + now, words]); }
  };
  window.__look = setInterval(look, 16);
  const count = () => { m.frames += 1; requestAnimationFrame(count); }; count();`;

async function chromiumPage(url, frame, { shown = null } = {}) {
  const browser = await chromium.launch({ headless: shown === null, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...(shown === null ? [] : [`--window-position=${shown},40`])] });
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  const errors = [];
  // What the server says beyond Intents, hashes and pongs.
  const heard = [];
  page.on('websocket', (socket) => {
    heard.push([Date.now(), 'connects']);
    socket.on('close', () => heard.push([Date.now(), 'closed']));
    for (const way of ['framereceived', 'framesent']) {
      socket.on(way, ({ payload }) => { if (payload[0] === '{' && !/"p[io]ng"|"lobby"/.test(payload)) heard.push([Date.now(), `${way === 'framesent' ? 'says ' : ''}${payload.slice(0, 110)}`]); });
    }
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript(early(frame));
  await page.goto(url);
  return { name: 'chromium', errors, heard, run: (body) => page.evaluate(`(async () => { ${body} })()`), close: () => browser.close(), gone: new Promise((resolve) => { page.once('close', resolve); }) };
}

let program = null;
function webkitProgram() {
  if (!program) {
    program = join(mkdtempSync(join(tmpdir(), 'webkit-')), 'webkitPage');
    execFileSync('swiftc', ['-O', join(import.meta.dirname, 'webkitPage.swift'), '-o', program]);
  }
  return program;
}

async function webkitPage(url, frame) {
  const child = spawn(webkitProgram(), [url, '800', '450'], { env: { ...process.env, EARLY: early(frame) } });
  const errors = [];
  const answers = [];
  let loaded;
  const ready = new Promise((resolve) => { loaded = resolve; });
  createInterface({ input: child.stdout }).on('line', (line) => {
    const said = JSON.parse(line);
    if ('loaded' in said) loaded();
    else if ('log' in said) { if (!said.log.startsWith('warn')) errors.push(said.log); } else if ('threw' in said || 'failed' in said) answers.shift()?.reject(new Error(said.threw ?? said.failed));
    else answers.shift()?.resolve(said.result);
  });
  await ready;
  return {
    name: 'webkit',
    errors,
    run: (body) => new Promise((resolve, reject) => {
      answers.push({ resolve, reject });
      setTimeout(() => reject(new Error('webkit: no answer in 30 s')), 30_000).unref();
      child.stdin.write(`${body.replace(/\n/g, ' ')}\n`);
    }),
    close: () => child.kill(),
  };
}

const PAGES = { chromium: chromiumPage, webkit: webkitPage };

async function until(page, condition, what, ms = 60_000) {
  for (const end = Date.now() + ms; Date.now() < end; await pause(100)) if (await page.run(`return Boolean(${condition})`)) return;
  const seen = await page.run("return [document.body.innerText.slice(0, 400), window.__game?.state().tick, window.__game && window.__game.telemetry().duo]");
  throw new Error(`${page.name}: no ${what}. ${page.errors.join('; ')} ${JSON.stringify(seen)}`);
}
const ui = (name) => `document.querySelector('[data-ui="${name}"]')`;
async function press(page, name) {
  await until(page, `${ui(name)} && !${ui(name)}.disabled`, name);
  await page.run(`${ui(name)}.click()`);
}
async function signUp(page, name, race) {
  await until(page, `document.querySelector('button[data-race=${race}]')`, 'races');
  await page.run(`document.querySelector('button[data-race=${race}]').click();
    const input = document.querySelector('input[name=name]'); input.value = '${name}'; input.dispatchEvent(new Event('input', { bubbles: true }));`);
  await press(page, 'create');
}

/** Open a page for each line, by `open`, and bring the two into one game. */
async function meet(pages, lines, open) {
  pages.push(await open[0](`${lines[0].origin}/?play=friend`));
  await press(pages[0], 'start-table');
  await signUp(pages[0], 'Ana', 'mothfolk');
  await until(pages[0], `${ui('code')}?.textContent.length === 5`, 'code');
  const code = await pages[0].run(`return ${ui('code')}.textContent`);
  pages.push(await open[1](`${lines[1].origin}/?join=${code}`));
  await signUp(pages[1], 'Ben', 'gargoyle');
  for (const each of lines) each.slow();
  for (const page of pages) await press(page, 'ready');
  for (const page of pages) await until(page, 'window.__game && window.__game.state().tick > 120', 'game');
}

/** Two windows for a person: theirs on the left, and on the right a bot's, which shows them as they were played. */
async function mine() {
  const server = await startGameServer();
  const lines = await Promise.all([0, 1].map(() => lineTo(Number(new URL(server.origin).port), { delay: 60, jitter: 5 })));
  const pages = [];
  try {
    await meet(pages, lines, [
      (address) => chromiumPage(address, null, { shown: 0 }), (address) => chromiumPage(`${address}&ai=1`, null, { shown: 820 }),
    ]);
    console.log('Play in the left window. Close it to end.');
    await Promise.race(pages.map(({ gone }) => gone));
  } finally {
    await Promise.all(pages.map((page) => page.close()));
    for (const each of lines) each.close();
    await server.close().catch(() => {});
  }
}

async function play(name, kinds, seconds) {
  const { during, event, frame = [], ...line } = SCENARIOS[name];
  const server = await startGameServer();
  const lines = await Promise.all([0, 1].map(() => lineTo(Number(new URL(server.origin).port), line)));
  const pages = [];
  try {
    await meet(pages, lines, [
      (address) => PAGES[kinds[0]](`${address}&ai=1`, frame[0]), (address) => PAGES[kinds[1]](`${address}&ai=1`, frame[1]),
    ]);
    await pause(4000); // for the delay to settle

    for (const page of pages) await page.run(MEASURE);
    const same = new Map();
    let apart = 0;
    const compare = async () => {
      const [a, b] = await Promise.all(pages.map((page) => page.run('return window.__game.telemetry().duo')));
      for (const tick in a.hashes) if (tick in b.hashes) { same.set(tick, true); if (a.hashes[tick] !== b.hashes[tick]) apart += 1; }
      if (a.apart || b.apart) apart += 1;
    };
    const end = Date.now() + seconds * 1000;
    const happening = during?.({ pages, lines });
    while (Date.now() < end && !event) { await pause(1500); await compare(); }
    await happening;
    for (let i = 0; event && i < 5; i += 1) {
      const at = Date.now();
      event(lines[1]);
      const ends = [];
      for (const page of pages) {
        // Playing on is a stop that began about then and is over, and then a second without another.
        const stops = `window.__measure.stops.filter(([from]) => from > ${at} - 100)`;
        await until(page, `window.__game.telemetry().duo.alone || ${stops}.length && performance.timeOrigin + performance.now() - ${stops}.at(-1)[1] > 1500`, 'end to the stop', 40_000);
        ends.push(await page.run(`return ${stops}`));
      }
      const told = ends.map((stops) => !stops.length ? 'no stop' : `${((stops.at(-1)[1] - at) / 1000).toFixed(1)} s${stops.length > 1 ? ` in ${stops.length} stops` : ''}`);
      const left = await Promise.all(pages.map((page) => page.run('return window.__game.telemetry().duo.alone')));
      console.log(`  ${name}, ${i + 1}: Ana plays on after ${told[0]}, Ben after ${told[1]}${left.some(Boolean) ? ', ALONE' : ''} (load ${loadavg()[0].toFixed(0)})`);
      for (const page of pages) {
        const said = await page.run(`return window.__measure.banners.filter(([when]) => when > ${at})`);
        console.log(`    ${page === pages[0] ? 'Ana' : 'Ben'} reads: ${said.map(([when, words]) => `${((when - at) / 1000).toFixed(1)} s ${words || '(nothing)'}`).join(', ') || 'nothing'}`);
      }
      if (left.some(Boolean)) {
        for (const page of pages) console.log(`    heard: ${(page.heard ?? []).filter(([when]) => when > at - 15_000).map(([when, what]) => `${((when - at) / 1000).toFixed(1)} ${what}`).join('\n           ')}`);
        break;
      }
      await pause(3000);
      await compare();
    }
    await compare();
    console.log(`\n${name}: ${apart ? `APART ${apart}` : 'one game'}, ${same.size} hashes compared`);
    for (const page of pages) {
      const m = await page.run(`const { delays, stops, ...m } = window.__measure; delays.sort((a, b) => a - b);
        return { ...m, delay: delays[delays.length >> 1], most: delays[delays.length - 1], alone: window.__game.telemetry().duo.alone }`);
      console.log(`  ${page.name}: ${(m.ticks / m.seconds).toFixed(1)} ticks a second, ${(m.frames / m.seconds).toFixed(0)} frames, a press lands after ${
        m.delay} ticks (at most ${m.most}), longest stop ${Math.round(m.longest)} ms, ${m.over100} over 100 ms${m.alone ? ', ALONE' : ''}${
        m.banners.length ? `, said: ${[...new Set(m.banners.map(([, words]) => words).filter(Boolean))].join(' | ')}` : ''}${page.errors.length ? ` ERRORS ${page.errors.join('; ')}` : ''}`);
    }
    return apart;
  } catch (error) {
    for (const page of pages) {
      const seen = await page.run('return JSON.stringify([document.hidden, performance.now(), document.body.innerText.slice(0, 200), window.__game && window.__game.state().tick])').catch(String);
      console.log(`  ${page.name}: ${seen} ${page.errors.join('; ')}`);
    }
    throw error;
  } finally {
    await Promise.all(pages.map((page) => page.close()));
    for (const each of lines) each.close();
    await server.close().catch(() => {});
  }
}

const [names = '', kinds = 'chromium,chromium', seconds = '20'] = process.argv.slice(2);
if (names === 'mine') {
  await mine();
  process.exit(0);
}
// Now, as nothing else is served while it compiles.
if (kinds.includes('webkit')) webkitProgram();
let bad = 0;
for (const name of names ? names.split(',') : Object.keys(SCENARIOS)) {
  const found = Object.keys(SCENARIOS).find((each) => each.replace(/,/g, '') === name) ?? name;
  bad += await play(found, kinds.split(','), Number(seconds));
}
process.exit(bad ? 1 : 0);
