// What the card says to a contestant who has gone down.

import test from 'node:test';
import assert from 'node:assert/strict';

import { deathCardLayout, deathLines } from '../../src/render/hud/cards.js';
import { pixelTextWidth } from '../../src/render/pixelFont.js';

test('the death card says what it cost and where the contestant wakes', () => {
  assert.deepEqual(deathLines({ deathCard: { slain: 4, goldLost: 31, roomId: 5 } }), [
    'YOU HAVE BEEN DOWNED', 'GOLD LOST 31', 'SLAIN 4', 'THE ROOM HAS RESET', 'YOU WAKE ON THE COT',
  ]);
  assert.deepEqual(deathLines({ deathCard: { slain: 0, goldLost: 0, roomId: null } }), [
    'YOU HAVE BEEN DOWNED', 'NO GOLD LOST', 'SLAIN 0', 'YOU WAKE ON THE COT',
  ]);
});

test('it names whoever did it, and early on it says what to do about it', () => {
  const deathCard = { slain: 4, goldLost: 0, roomId: 5 };
  assert.deepEqual(deathLines({ deathCard, floorNumber: 1, deaths: 1 }, 'The Suggestion Box'), [
    'YOU HAVE BEEN DOWNED', 'BY THE SUGGESTION BOX', 'NO GOLD LOST', 'SLAIN 4', 'THE ROOM HAS RESET', 'YOU WAKE ON THE COT',
    'RED ON THE FLOOR IS ABOUT TO HURT.', 'SPACE DODGES.',
  ]);
  assert.equal(deathLines({ deathCard, floorNumber: 1, deaths: 1 }, 'Unpaid Intern')[1], 'BY AN UNPAID INTERN');
  for (const late of [{ floorNumber: 2, deaths: 1 }, { floorNumber: 1, deaths: 4 }]) {
    assert.equal(deathLines({ deathCard, ...late }).at(-1), 'YOU WAKE ON THE COT');
  }
});

test('the words stay inside the card, and the card clear of Clause, at every size of window and text', () => {
  const card = { deathCard: { slain: 12, goldLost: 1200, roomId: 5 } };
  for (const lines of [deathLines(card, 'The Suggestion Box'), deathLines({ ...card, floorNumber: 1, deaths: 1 }, 'The Suggestion Box')]) {
    for (const [width, height] of [[375, 812], [560, 600], [630, 521], [1024, 640], [1280, 720], [1920, 1080]]) {
      for (const larger of [0, 1]) {
        const scale = (width >= 1600 ? 3 : 2) + larger;
        const at = deathCardLayout(lines, { width, height, scale, deathScale: Math.max(3, Math.min(5, Math.floor(width / 320))) });
        const where = `${width}x${height}, size ${scale}`;
        [at.titleScale, ...at.sizes].forEach((size, i) => assert.ok(pixelTextWidth(lines[i], size) <= at.panelW - 40, `${lines[i]} at ${where}`));
        assert.ok(at.panelY >= 8 && at.panelY + at.panelH <= height - 190, `the card at ${where}`);
      }
    }
  }
});
