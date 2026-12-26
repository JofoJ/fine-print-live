import test from 'node:test';
import assert from 'node:assert/strict';
import { AWAKE_MS, LOOK_MS, WAKES, createPauseRest } from '../../src/shell/pauseRest.js';

const REFRESH = 1000 / 60;

/** `run(ms, paused)` asks at each refresh for so long, and gives [now, the time to draw for or null] for each. */
function screen() {
  const page = new EventTarget();
  const rest = createPauseRest(page);
  let now = 5000;
  return {
    send: (type) => page.dispatchEvent(new Event(type)),
    stir: rest.stir,
    skip(ms) { now += ms; },
    run(ms, paused) {
      const asked = [];
      for (let gone = 0; gone < ms; gone += REFRESH) {
        now += REFRESH;
        asked.push([now, rest.turn(paused, now)]);
      }
      return asked;
    },
  };
}

const drawn = (asked) => asked.filter(([, at]) => at !== null);
const isAsInPlay = (asked) => asked.every(([now, at]) => at === now);

test('play is drawn at every refresh, for the time it is', () => {
  const it = screen();
  assert.ok(isAsInPlay(it.run(10_000, false)));
  it.run(5000, true);
  assert.ok(isAsInPlay(it.run(10_000, false)), 'from the first refresh after a pause, whoever ended it');
});

test('a pause is drawn as in play for a second, and then once a second', () => {
  const it = screen();
  it.run(100, false);
  assert.ok(isAsInPlay(it.run(AWAKE_MS - 2 * REFRESH, true)));
  it.run(100, true);
  const looks = drawn(it.run(60_000, true));
  assert.ok(looks.length >= 57 && looks.length <= 60, `${looks.length} looks in a minute`);
  assert.equal(new Set(looks.map(([, at]) => at)).size, 1, 'flames would jump with each look');
});

test('whatever happens has the picture back at the next refresh', () => {
  const it = screen();
  for (const type of WAKES) {
    it.run(3000, true);
    it.send(type);
    assert.ok(isAsInPlay(it.run(AWAKE_MS - 2 * REFRESH, true)), type);
  }
  it.run(3000, true);
  it.stir();
  assert.ok(isAsInPlay(it.run(AWAKE_MS - 2 * REFRESH, true)), 'told');
});

test('nothing is asleep for longer than a look, though nobody said so', () => {
  const it = screen();
  let last = 5000;
  it.run(100, false);
  for (const [now, at] of it.run(30_000, true)) {
    if (at === null) continue;
    assert.ok(now - last <= LOOK_MS + 2 * REFRESH);
    last = now;
  }
  it.skip(3_600_000); // a tab that was hidden
  const [[, back]] = it.run(REFRESH / 2, true);
  assert.notEqual(back, null);
});

test('a floor that opens paused is drawn, and for the time it is', () => {
  assert.ok(isAsInPlay(screen().run(AWAKE_MS - 2 * REFRESH, true)));
});

test('a clock that is broken or goes back draws, as before there was a rest', () => {
  const rest = createPauseRest(new EventTarget());
  rest.turn(false, 1e6);
  assert.equal(rest.turn(true, 10), 10);
  rest.turn(false, NaN);
  assert.notEqual(rest.turn(true, 1e6), null);
});
