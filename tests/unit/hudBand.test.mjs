// What the band along the bottom of the HUD says of a count and of how far a run has got.

import test from 'node:test';
import assert from 'node:assert/strict';

import { progressOf, shortCount, squeeze } from '../../src/shell/hudBand.js';
import { HUD_ICONS, HUD_ICON_SIZE, drawHudIcon } from '../../src/render/hudIcons.js';
import { STAT_NAMES } from '../../src/game/stats.js';
import { FLOORS } from '../../src/world/floors/index.js';

test('a count keeps to five letters, and never says more than there is', () => {
  const said = [0, 999.6, 9999, 10000, 54321, 99999, 123456, 999999, 1000000, 12345678].map(shortCount);
  assert.deepEqual(said, ['0', '1,000', '9,999', '10k', '54.3k', '99.9k', '123k', '999k', '1M', '12.3M']);
  assert.ok(said.every((text) => text.length <= 5));
});

test('the dial counts floors in the show, rooms in a season, and nothing yet Backstage', () => {
  const last = Math.max(...Object.keys(FLOORS).map(Number));
  assert.deepEqual(progressOf({ season: null, floorNumber: 2 }), { at: 2, of: last, number: '2', unit: 'Floor', title: `Floor 2 of ${last}: The Lido Deck` });
  const season = { backstage: null, stop: 12, stops: 24, place: 4, places: 8 };
  assert.deepEqual(progressOf({ season, floorNumber: 2 }), { at: 4, of: 8, number: '4', unit: 'Room', title: 'Room 4 of 8, Floor 2: The Lido Deck' });
  const backstage = progressOf({ season: { ...season, backstage: {} }, floorNumber: 1 });
  assert.deepEqual([backstage.at, backstage.of, backstage.title], [0, 8, 'Backstage']);
});

test('what has no room beside the skills goes: the stats, then the face, and at last the bars go over them', () => {
  const gone = (room) => Object.entries(squeeze({ left: 40, right: 40, handy: 7, counts: 15, ...room })).filter(([, on]) => on).map(([name]) => name);
  assert.deepEqual(gone({}), []);
  assert.deepEqual(gone({ left: 30 }), ['no-stats']);
  assert.deepEqual(gone({ left: 20 }), ['no-stats', 'no-face']);
  assert.deepEqual(gone({ right: 25 }), ['counts-up']);
  assert.deepEqual(gone({ right: 12 }), ['counts-up', 'no-dial']);
  assert.deepEqual(gone({ left: 5, right: 5 }), ['stacked', 'no-stats', 'no-face', 'no-dial']);
});

test('every stat has a picture, and each picture is drawn inside its square', () => {
  for (const name of STAT_NAMES) assert.ok(HUD_ICONS.includes(name), name);
  for (const name of HUD_ICONS) {
    let drawn = 0;
    const fillRect = (x, y, width, height) => {
      drawn += 1;
      assert.ok(x >= 0 && y >= 0 && x + width <= HUD_ICON_SIZE * 2 && y + height <= HUD_ICON_SIZE * 2, name);
    };
    drawHudIcon({ fillRect }, name, 2);
    assert.ok(drawn > 40, `${name} has something in it`);
  }
});
