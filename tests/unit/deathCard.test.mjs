// What the card says to a contestant who has gone down.

import test from 'node:test';
import assert from 'node:assert/strict';

import { deathLines } from '../../src/render/hud/cards.js';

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
