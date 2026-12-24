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
