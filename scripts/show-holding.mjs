// The looks of Holding Over, by themselves: the whole game with a stand-in for its map where Floor 9 is, and a
// state of the three greens that is made up. It writes one page, artifacts/holding/index.html, which opens from
// the disk with ?guest=1&floor=9. In it `__game.act('showHolding', { holding, events })` puts up any state.
//
//   node scripts/show-holding.mjs                 the page
//   node scripts/show-holding.mjs <folder> [...]  and pictures of it into that folder, all or those named

import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (file) => path.join(root, 'src', file);
const outFile = path.join(root, 'artifacts', 'holding', 'index.html');

/** What the page has that the game has not: a state from outside, and the view of it made again. */
const HOOK = `
game.registerAction('showHolding', ({ holding = game.holding, events = [], at = null } = {}) => {
  const isNew = !game.holding || !holding;
  // By name, as nobody outside knows the numbers of the rooms.
  const idOf = (name) => floor.dungeon.rooms.find((room) => room.name === name)?.id ?? name;
  game.holding = holding && { ...holding, greens: holding.greens.map((green) => ({ ...green, roomId: idOf(green.roomId) })), notice: holding.notice && { ...holding.notice, greens: holding.notice.greens.map(idOf) } };
  if (isNew) {
    holdingView.dispose();
    holdingView = new HoldingView({ scene: pipeline.scene, dungeon: floor.dungeon, holding: game.holding, stations: floorView.stations, materials, isHidden, events: game.events });
    pipeline.warm(); // as a floor is, when it is come to
  }
  for (const [type, event] of events) game.events.emit(type, { ...event, ...(event.roomId && { roomId: idOf(event.roomId) }) });
  if (at !== null) { holdingView.hour = at; showHour(); }
  return holdingView.getInfo();
});
`;
const standIn = {
  name: 'stand-in',
  setup(bundle) {
    const real = src('world/floors/theEviction.js');
    bundle.onResolve({ filter: /theEviction\.js\?as-it-is$/ }, () => ({ path: real, namespace: 'as-it-is' }));
    bundle.onLoad({ filter: /.*/, namespace: 'as-it-is' }, async () => ({ contents: await readFile(real, 'utf8'), resolveDir: path.dirname(real) }));
    bundle.onLoad({ filter: /[\\/]theEviction\.js$/ }, () => ({ contents: 'export { buildTheEviction } from \'./standIn.js\';', resolveDir: path.join(root, 'scripts', 'holding') }));
    bundle.onLoad({ filter: /[\\/]src[\\/]main\.js$/ }, async ({ path: file }) => ({ contents: `${await readFile(file, 'utf8')}\n${HOOK}` }));
  },
};

async function writePage() {
  const [template, ...css] = await Promise.all(['index.html', 'styles.css', 'shell/ui.css', 'shell/guide.css'].map((file) => readFile(src(file), 'utf8')));
  const { outputFiles: [{ text }] } = await build({
    entryPoints: [src('boot.js')], bundle: true, format: 'iife', platform: 'browser', target: ['es2022'], minify: true, legalComments: 'none', write: false,
    define: { 'process.env.NODE_ENV': '"production"' }, plugins: [standIn],
  });
  const safe = (each) => each.replace(/<\/script/gi, '<\\/script');
  await mkdir(path.dirname(outFile), { recursive: true });
  await writeFile(outFile, template.replace('/*__APP_CSS__*/', () => safe(css.join('\n'))).replace('/*__APP_JS__*/', () => safe(text)));
}

/** The three greens, each `[state, hands]`, and what else there is to say. */
const holdingOf = (lower, keepside, makeshift, notice = null) => ({
  greens: [['The Lower Green', 'lower_town', 'weather', lower], ['Keepside Green', 'keepside', 'spot', keepside], ['Makeshift Green', 'makeshift', 'crane', makeshift]]
    .map(([roomId, town, machine, [state, hands]]) => ({ roomId, town, machine, state, hands })),
  notice, served: notice ? 1 : 0,
});
const [NEW, HELD, LOST] = [['new', 1], ['held', 2], ['lost', 1]];
const ALL = { new: holdingOf(NEW, NEW, NEW), held: holdingOf(HELD, HELD, HELD), lost: holdingOf(LOST, LOST, LOST), mixed: holdingOf(HELD, LOST, NEW) };
const NOTICE = holdingOf(HELD, ['held', 1], HELD, { greens: ['The Lower Green', 'Keepside Green'], left: 62 });

/** Each picture: where to stand, the state, and the hour. */
const LOWER = { x: 153.5, z: 52 };
const KEEP = { x: 74, z: 86 };
const MAKE = { x: 74, z: 129 };
const PICTURES = {
  'lower-new': { ...LOWER, holding: ALL.new }, 'lower-held': { ...LOWER, holding: ALL.held }, 'lower-lost': { ...LOWER, holding: ALL.lost, at: 0.67 },
  'keep-new': { ...KEEP, holding: ALL.new }, 'keep-held': { ...KEEP, holding: ALL.held }, 'keep-lost': { ...KEEP, holding: ALL.lost, at: 0.67 },
  'make-new': { ...MAKE, holding: ALL.new }, 'make-held': { ...MAKE, holding: ALL.held }, 'make-lost': { ...MAKE, holding: ALL.lost, at: 0.67 },
  'town-held': { x: 160, z: 34, holding: ALL.held }, 'town-lost': { x: 155, z: 32, holding: ALL.lost }, 'town-day': { x: 160, z: 34, holding: ALL.new },
  houses: { x: 95, z: 137.5, holding: ALL.new }, 'houses-dusk': { x: 95, z: 137.5, holding: ALL.held }, haven: { x: 150, z: 121, holding: ALL.held }, keepside: { x: 84, z: 37, holding: ALL.new },
  mill: { x: 168, z: 34.6, holding: ALL.new }, stalls: { x: 148, z: 34.6, holding: ALL.new }, hens: { x: 171, z: 40.4, holding: ALL.held }, landing: { x: 86, z: 143, holding: ALL.held },
  notice: { ...LOWER, holding: NOTICE },
  answered: { ...KEEP, holding: NOTICE, events: [['noticeServed', { seconds: 75 }], ['noticeAnswered', { roomId: 'Keepside Green' }], ['greenHeld', { roomId: 'The Lower Green', by: 'neighbours' }]] },
  map: { ...LOWER, holding: { ...NOTICE, greens: holdingOf(HELD, ['held', 1], ['lost', 3]).greens }, key: 'KeyM' }, hall: { x: 44, z: 17, holding: ALL.held },
};

async function takePictures(folder, only) {
  const { chromium } = await import('playwright');
  await mkdir(folder, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (error) => console.log('PAGE', error.message));
  page.on('console', (message) => { if (['error', 'warning'].includes(message.type())) console.log(message.type(), message.text().slice(0, 400)); });
  await page.goto(`${pathToFileURL(outFile).href}?guest=1&floor=9&seed=holding`);
  await page.waitForFunction(() => Boolean(window.__game) && document.getElementById('screens').hidden);
  await page.waitForTimeout(3600);
  await page.evaluate(() => { window.__game.act('testClearRooms', {}); });
  for (const [name, { x, z, holding, at = null, key = null, events = [] }] of Object.entries(PICTURES)) {
    if (only.length > 0 && !only.includes(name)) continue;
    await page.evaluate(([state, spot, hour, said]) => {
      window.__game.act('showHolding', { holding: null });
      window.__game.act('showHolding', { holding: state, events: said, at: hour ?? state.greens.filter((green) => green.state !== 'new').length / 3 });
      window.__game.act('testPlaceHero', spot);
    }, [holding, { x, z, facing: 0 }, at, events]);
    if (key) await page.keyboard.press(key);
    await page.waitForTimeout(2600);
    await page.screenshot({ path: path.join(folder, `${name}.png`) });
    if (key) await page.keyboard.press(key);
    const speed = await page.evaluate(() => new Promise((done) => {
      let [count, from] = [0, performance.now()];
      const tick = () => { count += 1; if (performance.now() - from > 1000) done(Math.round((count * 1000) / (performance.now() - from))); else requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }));
    const { drawCalls, triangles } = await page.evaluate(() => window.__game.telemetry().render.stats);
    console.log(`${name}: ${speed} frames a second, ${drawCalls} draws, ${triangles} triangles`);
  }
  await browser.close();
}

await writePage();
console.log(`Wrote ${path.relative(root, outFile)}`);
const [folder, ...only] = process.argv.slice(2);
if (folder) await takePictures(path.resolve(folder), only);
