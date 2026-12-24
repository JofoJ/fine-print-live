import test from 'node:test';
import assert from 'node:assert/strict';

import { SKILLS } from '../../src/game/skills.js';
import { PIXEL_FONT } from '../../src/render/pixelFont.js';

test('the font draws every live skill\'s name, and the mark before its level', () => {
  const needed = new Set([...Object.values(SKILLS).map(({ name }) => name.toUpperCase()).join(''), '\u00b7']);
  assert.deepEqual([...needed].filter((character) => !Object.hasOwn(PIXEL_FONT, character)), []);
});
