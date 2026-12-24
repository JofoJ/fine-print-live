import test from 'node:test';
import assert from 'node:assert/strict';

import { PENDING_LINE, raceCard } from '../../src/shell/raceCard.js';
import { RACE_IDS, RACES } from '../../src/game/races.js';
import { SKILLS } from '../../src/game/skills.js';

test('a card carries the race and its perk', () => {
  for (const id of RACE_IDS) {
    const { name, text, perk } = RACES[id];
    const card = raceCard(id);
    assert.deepEqual([card.name, card.text, card.perkName, card.perkText], [name, text, perk.name, perk.text]);
  }
});

test('the stat line has the changes, largest first', () => {
  assert.deepEqual(RACE_IDS.map((id) => raceCard(id).statLine), [
    'Brawn +1  Reflex +1  Grit +1  Smarts +1  Charm +1',
    'Reflex +3  Charm +2  Grit −1',
    'Grit +4  Brawn +2  Reflex −2',
    'Smarts +3  Reflex +2  Grit −1',
    'Grit +2  Smarts +2  Brawn +1  Charm −1',
  ]);
});

test('a perk that nothing shows yet says so', () => {
  assert.equal(PENDING_LINE, 'Benefit pending. The Show will advise when it takes effect.');
  assert.deepEqual(RACE_IDS.map((id) => raceCard(id).pending),
    [PENDING_LINE, PENDING_LINE, null, null, PENDING_LINE]);
});

test('a card names the skill the race starts with in slot 2', () => {
  const nameOf = (id) => SKILLS[id].name;
  assert.deepEqual(Object.fromEntries(RACE_IDS.map((id) => [id, raceCard(id).skillName])), {
    human: null,
    mallrat: nameOf('cheap-shot'),
    gargoyle: nameOf('shield-bash-no-shield'),
    mothfolk: nameOf('budget-fireball'),
    bog_goblin: null,
  });
});

test('Clause has a line for each race', () => {
  assert.deepEqual(RACE_IDS.map((id) => raceCard(id).clause), [
    'Human: an informed choice, assuming someone informed you.',
    'One Ratfolk, coming up. Please initial the box marked No Refunds.',
    'The file now reads Gargoyle. The file does not take corrections lightly.',
    'Ah, Mothfolk. The insurance premium has been adjusted accordingly.',
    'Bog Goblin. Noted, filed, and held against you.',
  ]);
  for (const id of RACE_IDS) assert.doesNotMatch(raceCard(id).clause, /Floor 3/);
});
