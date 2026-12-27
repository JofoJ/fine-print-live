// The sound as a browser makes it: the real AudioSystem played into a buffer, and measured.
// Then the page: the music follows the floor, and how loud it is lasts between visits.

import { build } from 'esbuild';
import { expect, test } from 'playwright/test';
import { ROOT, assertClean, attachDiagnostics, fileUrl, openFile } from './helpers.js';

test.use({ viewport: { width: 640, height: 480 } });

/** The audio and nothing else of the game, as a script that leaves it in `window.Sound`. */
async function soundScript() {
  const { outputFiles: [file] } = await build({
    stdin: {
      contents: "export { AudioSystem } from './src/audio/audio.js'; export { EventBus } from './src/core/events.js';",
      resolveDir: ROOT,
    },
    bundle: true, format: 'iife', globalName: 'Sound', write: false,
  });
  return file.text;
}

test('a crowded fight with everything turned up does not clip, and a blow is heard over the music', async ({ page }) => {
  await page.addScriptTag({ content: await soundScript() });
  const heard = await page.evaluate(async () => {
    const { AudioSystem, EventBus } = window.Sound;
    const rate = 44_100;
    /** Play `script`, a list of [second, event, payload], and measure it. */
    async function render(seconds, script, { part = null, sound = 0.8, music = 0.6 } = {}) {
      const ctx = new OfflineAudioContext(2, seconds * rate, rate);
      const me = { id: 'c1', body: { x: 0, z: 0 }, derived: { attack: { kind: 'blade' } }, audience: { viewers: 6000 } };
      const game = { events: new EventBus(), localId: 'c1', contestants: [me], local: () => me };
      const now = { sound, music, muted: false };
      const audio = new AudioSystem({
        game, settings: { now, onChange: (tell) => tell(now) },
        scene: part && (() => ({ floor: 1, part, hush: false })),
        windowTarget: { AudioContext: function Offline() { return ctx; } },
      });
      audio.enable();
      audio.sync();
      while (part && audio.getInfo().music.ready.length < 5) await new Promise((done) => { setTimeout(done, 20); });
      for (const at of new Set(script.map(([second]) => second))) {
        ctx.suspend(at).then(() => {
          for (const [second, type, payload] of script) {
            if (second === at) game.events.emit(type, { id: 'c1', sourceId: 'c1', x: 0, z: 0, ...payload });
          }
          ctx.resume();
        });
      }
      const buffer = await ctx.startRendering();
      const sides = [buffer.getChannelData(0), buffer.getChannelData(1)];
      let [peak, loudest] = [0, 0];
      const frames = Math.round(rate * 0.05);
      for (let from = 0; from + frames <= buffer.length; from += frames) {
        let sum = 0;
        for (let i = from; i < from + frames; i += 1) {
          for (const side of sides) {
            peak = Math.max(peak, Math.abs(side[i]));
            sum += side[i] ** 2 / 2;
          }
        }
        loudest = Math.max(loudest, Math.sqrt(sum / frames));
      }
      return { peak, loudest, errors: audio.getInfo().errors, mostVoices: audio.getInfo().mostVoices };
    }
    const fight = Array.from({ length: 30 }, (_, i) => {
      const at = 0.5 + i * 0.12;
      const heavy = i % 3 === 2;
      return [
        [at, 'swingHit', { heavy }], [at, 'hit', { type: ['blunt', 'fire', 'shock'][i % 3], heavy, crit: i % 7 === 0, killed: i % 5 === 0 }],
        ...(i % 5 === 0 ? [[at, 'kill', { kind: i === 25 ? 'a-boss' : 'intern', overkill: true }], [at, 'combo', { id: 'flare_up' }]] : []),
        ...(i % 6 === 0 ? [[at, 'contestantHit', {}], [at, 'highlight', { kind: 'combo' }]] : []),
      ];
    }).flat();
    return {
      fight: await render(5, fight, { part: 'last', sound: 1, music: 1 }),
      crowd: await render(5, fight, { part: 'heat', sound: 1, music: 1 }),
      music: await render(5, [], { part: 'live' }),
      hit: await render(1, [[0.1, 'hit', { type: 'blunt' }]]),
      kill: await render(1, [[0.1, 'kill', { kind: 'intern' }]]),
      boss: await render(1, [[0.1, 'kill', { kind: 'a-boss' }]]),
    };
  });
  for (const { errors, peak } of Object.values(heard)) {
    expect(errors).toBe(0);
    expect(peak).toBeLessThan(0.99);
  }
  expect(heard.music.loudest).toBeGreaterThan(0.01);
  expect(heard.hit.loudest).toBeGreaterThan(heard.music.loudest * 0.8);
  expect(heard.kill.loudest).toBeGreaterThan(heard.hit.loudest);
  expect(heard.boss.loudest).toBeGreaterThan(heard.kill.loudest * 1.5);
  expect(heard.fight.mostVoices).toBeLessThan(30);
});

test('the music follows the floor, N is for quiet, and the choice is kept', async ({ page }) => {
  const diag = await openFile(page, { map: 'office' });
  const audio = () => page.evaluate(() => window.__game.telemetry().audio);
  await page.mouse.click(400, 300);
  await expect.poll(async () => (await audio()).music?.layers, { timeout: 15_000 }).toEqual(['calm']);
  expect((await audio()).music).toMatchObject({ floor: 1, part: 'calm', hushed: false });

  await page.keyboard.press('Escape');
  await page.locator('#pause [data-ui=settings]').click();
  const card = page.locator('#settings');
  await expect(card).toBeVisible();
  await expect.poll(async () => (await audio()).music.hushed).toBe(true);
  await card.locator('[data-ui=volume-music]').fill('30');
  expect((await audio()).volumes).toEqual({ sound: 0.8, music: 0.3, muted: false });
  await page.keyboard.press('Escape'); // Back to the pause card, which leaves N to the sound.
  await expect(page.locator('#pause')).toBeVisible();
  await page.keyboard.press('n');
  await page.locator('#pause [data-ui=settings]').click();
  await expect(card.locator('[data-ui=mute]')).toHaveText('Unmute');

  expect(await page.evaluate(() => JSON.parse(localStorage['fine-print-live.sound']))).toEqual({ sound: 0.8, music: 0.3, muted: true });
  await page.keyboard.press('Escape');
  await page.keyboard.press('n');
  expect((await audio()).volumes.muted).toBe(false);
  assertClean(diag);
});

/**
 * Runs in the page before the game, as an init script: `__heard` has the calls that make or could make sound, in turn,
 * `__silent` the audio elements and what they did, and `__loudest()` how loud what has gone to the speakers since the last look was.
 */
function listenIn() {
  const heard = window.__heard = [];
  const silent = window.__silent = [];
  const watch = (owner, name) => {
    const real = owner[name];
    owner[name] = function watched(...asked) { heard.push(name); return real.apply(this, asked); };
  };
  for (const name of ['setSinkId', 'play']) watch(HTMLMediaElement.prototype, name);
  for (const name of ['enumerateDevices', 'getUserMedia']) watch(MediaDevices.prototype, name);
  const RealAudio = window.Audio;
  window.Audio = function Audio(...given) {
    const element = new RealAudio(...given);
    heard.push('Audio');
    const one = { element, events: [] };
    for (const type of ['canplaythrough', 'error', 'play', 'playing', 'timeupdate']) element.addEventListener(type, () => one.events.push(type));
    silent.push(one);
    return element;
  };
  let meter = null;
  window.AudioContext = class extends window.AudioContext {
    constructor(...asked) { super(...asked); heard.push('AudioContext'); }
  };
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function connected(to, ...rest) {
    if (to instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext)) {
      meter ??= this.context.createAnalyser();
      connect.call(this, meter);
    }
    return connect.call(this, to, ...rest);
  };
  window.__loudest = () => {
    if (!meter) return 0;
    const wave = new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(wave);
    return Math.max(...wave.map(Math.abs));
  };
}

test('the audio service is woken on the first screen, and sound is on from the first key, as ever', async ({ page }) => {
  await page.addInitScript(listenIn);
  const heard = () => page.evaluate(() => window.__heard);
  const silent = () => page.evaluate(() => window.__silent.map(({ element, events }) => ({ paused: element.paused, at: element.currentTime, played: element.played.length, events })));
  const never = [{ paused: true, at: 0, played: 0, events: ['canplaythrough'] }];
  const permissions = () => page.evaluate(() => Promise.all(['microphone', 'camera'].map(async (name) => (await navigator.permissions.query({ name })).state)));
  const hint = page.locator('#sound-hint');
  const diag = attachDiagnostics(page);

  await page.goto(fileUrl());
  const before = await permissions();
  await expect.poll(silent, 'loaded, and not played').toEqual(never);
  await page.locator('[data-ui=play]').click();
  await page.locator('button[data-race=human]').click();
  await page.locator('[data-ui=next]').click();
  await page.locator('[data-ui=create]').click();
  await page.waitForFunction(() => window.__game?.state().tick > 5, null, { timeout: 20_000 });
  expect(await heard(), 'no context before a key, and nothing that holds the page').toEqual(['Audio']);
  expect(await page.evaluate(() => [navigator.mediaSession.playbackState, navigator.mediaSession.metadata])).toEqual(['none', null]);
  await expect(hint).toBeVisible();

  await page.keyboard.press('d');
  await expect.poll(() => page.evaluate(() => window.__game.telemetry().audio.contextState)).toBe('running');
  expect(await heard(), 'and no device is listed or opened').toEqual(['Audio', 'AudioContext']);
  expect(await silent()).toEqual(never);
  expect(await page.evaluate(() => window.__game.state().audioEnabled)).toBe(true);
  await expect(hint).toBeHidden();
  expect(await permissions()).toEqual(before);
  expect(diag.consoleWarnings.filter((text) => text.includes('AudioContext'))).toEqual([]);
  assertClean(diag);
});

test('the page goes on while the audio service starts', async ({ playwright, launchOptions, headless }) => {
  // The service starts once for a whole browser, so this has one of its own.
  const browser = await playwright.chromium.launch({ ...launchOptions, headless });
  try {
    const page = await browser.newPage();
    const diag = attachDiagnostics(page);
    // From the page's asking to the service's answer, whichever way it asks: how long that took, and the longest the
    // page stood still in it. Held up until the answer comes, it stood still for all of it, on any computer.
    await page.addInitScript(() => {
      const beat = new MessageChannel();
      let last = 0;
      let asked = 0;
      let longest = 0;
      const look = () => {
        const now = performance.now();
        longest = Math.max(longest, now - last);
        last = now;
      };
      beat.port1.onmessage = () => { look(); if (!window.__waited) beat.port2.postMessage(0); };
      const ask = () => { asked = last = performance.now(); longest = 0; beat.port2.postMessage(0); };
      const answer = () => { look(); window.__waited ??= { all: last - asked, longest }; };
      const RealAudio = window.Audio;
      window.Audio = function Audio(...given) {
        const element = new RealAudio(...given);
        ask();
        element.addEventListener('canplaythrough', answer);
        return element;
      };
      const { setSinkId } = HTMLMediaElement.prototype;
      HTMLMediaElement.prototype.setSinkId = function asks(...given) {
        ask();
        const done = setSinkId.apply(this, given);
        done.then(answer, answer);
        return done;
      };
    });
    await page.goto(fileUrl());
    const waited = await (await page.waitForFunction(() => window.__waited)).jsonValue();
    expect(waited.longest / waited.all, `${JSON.stringify(waited)}, of the wait in one stop`).toBeLessThan(0.7);
    assertClean(diag);
  } finally {
    await browser.close();
  }
});

for (const [name, press] of Object.entries({
  key: (page) => page.keyboard.press('d'),
  click: (page) => page.mouse.click(400, 300),
})) {
  test(`the first ${name} on a floor starts the sound, and it is heard`, async ({ page }) => {
    await page.addInitScript(listenIn);
    const diag = await openFile(page, { map: 'office' });
    const loudest = () => page.evaluate(() => window.__loudest());
    expect(await page.evaluate(() => [window.__game.telemetry().audio.contextState, window.__heard.includes('AudioContext')])).toEqual(['none', false]);
    await press(page);
    await expect.poll(() => page.evaluate(() => window.__game.telemetry().audio.contextState)).toBe('running');
    await expect.poll(loudest, { timeout: 15_000 }).toBeGreaterThan(0.001);
    assertClean(diag);
  });
}
