// What a sponsor's desk says: who is there, how they greet you, and what each thing on it would change.

import assert from 'node:assert/strict';
import test from 'node:test';

import { ADDENDA, ADDENDUM_SPONSORS, JOINT, readAddendum } from '../../src/game/content/live/addenda.js';
import { SPONSORS } from '../../src/game/content/live/sponsors.js';
import { PORTRAITS, PORTRAIT_SIZE } from '../../src/render/sponsorPortraits.js';
import { changeWords, deskOf, notesFor, numbersApart } from '../../src/shell/deskWords.js';
import { allGreetings, greetingOf, heldOf } from '../../src/shell/sponsorLines.js';

test('every sponsor has a face, a colour of their own, a theme and what they deal in', () => {
  const accents = ADDENDUM_SPONSORS.map((id) => SPONSORS[id].colors.accent);
  assert.equal(new Set(accents).size, ADDENDUM_SPONSORS.length);
  assert.equal(new Set(ADDENDUM_SPONSORS.map((id) => SPONSORS[id].theme)).size, ADDENDUM_SPONSORS.length);
  for (const id of ADDENDUM_SPONSORS) {
    assert.ok(PORTRAITS.includes(id), id);
    assert.ok(SPONSORS[id].theme.length <= 26 && SPONSORS[id].short.length <= 15 && SPONSORS[id].deals.endsWith('.'), id);
  }
  assert.ok(PORTRAIT_SIZE >= 32);
});

test('a sponsor greets a stranger, a regular and whoever is nearly down in words of their own', () => {
  const said = allGreetings();
  assert.equal(new Set(said).size, said.length, 'nobody says what another does');
  for (const line of said) assert.ok(line.length <= 110, line);
  for (const sponsor of ADDENDUM_SPONSORS) {
    const mine = Object.values(ADDENDA).find((each) => each.sponsor === sponsor);
    const addenda = { attack: { id: mine.id, rarity: 0 } };
    const greet = (more) => greetingOf(sponsor, { addenda: {}, health: 1, joint: false, turn: 0, ...more });
    assert.equal(new Set([greet({}), greet({ addenda }), greet({ addenda, health: 0.1 })]).size, 3, sponsor);
    assert.deepEqual(heldOf(sponsor, addenda).map(({ name }) => name), [readAddendum({ id: mine.id, rarity: 0 }).name]);
    assert.deepEqual(heldOf(sponsor, {}), []);
  }
});

test('what a rarer one adds is its numbers, before and after', () => {
  assert.deepEqual(numbersApart('Hits for 40% power, 5 seconds.'), ['Hits for ', '40%', ' power, ', '5 seconds', '.']);
  for (const id of Object.keys(ADDENDA)) {
    for (const rarity of [1, 2]) {
      const { tag, text } = changeWords({ id, rarity }, { any: { id, rarity: rarity - 1 }, [readAddendum({ id, rarity }).slot.toLowerCase()]: { id, rarity: rarity - 1 }, [id]: { id, rarity: rarity - 1 } });
      assert.equal(tag, 'raise', id);
      assert.match(text, / Goes from .+ to .+\.$| Goes from this: .+\.$/, `${id}: ${text}`);
    }
  }
  assert.equal(changeWords({ id: 'after_you', rarity: JOINT }, {}).tag, 'new');
});

test('the notes explain the statuses that a desk speaks of, three at most', () => {
  assert.equal(notesFor(['It leaves enemies Poisoned for 3 seconds.', 'Poisoned again.']).length, 1);
  assert.ok(notesFor(['Poisoned, Bleeding, Burning, Soaked and Flagged.']).length === 3);
  assert.deepEqual(notesFor(['You heal 6%.']), []);
});

test('a desk is a sponsor’s, an Upgrade or Coaching', () => {
  const name = (offer) => deskOf([offer]).name;
  assert.equal(name({ from: 'vex', addendum: { id: 'recoil', rarity: 0 } }), SPONSORS.vex.name);
  assert.equal(name({ from: null, addendum: { id: 'recoil', rarity: 1 } }), 'Upgrade');
  assert.equal(name({ from: null, skillId: 'bulwark' }), 'Coaching');
});
