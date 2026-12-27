// What a perk is said to do on a card, in a tree and at the cot: its text without the joke.

import test from 'node:test';
import assert from 'node:assert/strict';
import { PERKS } from '../../src/game/content/index.js';
import { perkFact } from '../../src/shell/panels/words.js';

test('a perk is said with the whole of its numbers, and without its joke', () => {
  assert.equal(perkFact('right_of_way'), 'A dodge leaves you Shielded for 1.6 seconds');
  assert.equal(perkFact('two_heads'), 'You move and recharge 7% faster, and each kill takes 0.6 seconds off your cooldowns');
});

test('a perk is said with what it costs, as well as what it gives', () => {
  assert.match(perkFact('one_trick_contract'), /the others recharge at half speed$/);
});

test('what is left out of a perk is a joke, and no rule: it has no figure and nothing of a fight in it', () => {
  const RULE = /\d|%|\b(half (?:speed|strength)|twice|double|seconds?|recharges?|cooldowns?|damage|dealt?|Health|Stamina|MP|gold|slower|faster|harder|walking)\b/i;
  for (const [id, { text, does, live }] of Object.entries(PERKS)) {
    if (live && !does) assert.doesNotMatch(text.slice(perkFact(id).length), RULE, id);
  }
});

test('what is said of any perk begins where its text does', () => {
  for (const [id, { text, does }] of Object.entries(PERKS)) assert.ok((does ?? text).startsWith(perkFact(id)), `${id}: ${perkFact(id)}`);
});
