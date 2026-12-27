// What a perk is said to do on a card, in a tree and at the cot: its text without the joke.

import test from 'node:test';
import assert from 'node:assert/strict';
import { PERKS } from '../../src/game/content/index.js';
import { perkFact } from '../../src/shell/panels/words.js';

test('a perk is said with the whole of its numbers, and without its joke', () => {
  assert.equal(perkFact('right_of_way'), 'A dodge leaves you Shielded for 1.6 seconds');
  assert.equal(perkFact('two_heads'), 'You move and recharge 7% faster, and each kill takes 0.6 seconds off your cooldowns');
});

test('what is said of any perk begins where its text does', () => {
  for (const [id, { text, does }] of Object.entries(PERKS)) assert.ok((does ?? text).startsWith(perkFact(id)), `${id}: ${perkFact(id)}`);
});
