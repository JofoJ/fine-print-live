// What the band along the bottom of the HUD says of a count and of how far a run has got.

import test from 'node:test';
import assert from 'node:assert/strict';

import { progressOf, shortCount } from '../../src/shell/hudBand.js';
import { HUD_ICONS, HUD_ICON_SIZE, drawHudIcon } from '../../src/render/hudIcons.js';
import { STAT_NAMES } from '../../src/game/stats.js';

test('a count keeps to five letters, and never says more than there is', () => {
  const said = [0, 999.6, 9999, 10000, 54321, 99999, 123456, 999999, 1000000, 12345678].map(shortCount);
  assert.deepEqual(said, ['0', '1,000', '9,999', '10k', '54.3k', '99.9k', '123k', '999k', '1M', '12.3M']);
  assert.ok(said.every((text) => text.length <= 5));
});

test('the dial counts floors in the show, rooms in a season, and nothing yet Backstage', () => {
  assert.deepEqual(progressOf({ season: null, floorNumber: 2 }), { at: 2, of: 3, number: '2', unit: 'Floor', title: 'Floor 2 of 3: The Lido Deck' });
  assert.deepEqual(progressOf({ season: { backstage: null, stop: 4, stops: 11 }, floorNumber: 1 }), { at: 4, of: 11, number: '4', unit: 'Room', title: 'Room 4 of 11' });
  const backstage = progressOf({ season: { backstage: {}, stop: 1, stops: 11 }, floorNumber: 1 });
  assert.deepEqual([backstage.at, backstage.of, backstage.title], [0, 11, 'Backstage']);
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
