import test from 'node:test';
import assert from 'node:assert/strict';

import { raceCard } from '../../src/shell/raceCard.js';
import { RACE_IDS, RACES } from '../../src/game/races.js';
import { SKILLS } from '../../src/game/skills.js';

test('a card carries the race and its perk', () => {
  for (const id of RACE_IDS) {
    const { name, text, perk } = RACES[id];
    const card = raceCard(id);
    assert.deepEqual([card.name, card.text, card.perkName, card.perkText, card.drawback], [name, text, perk.name, perk.text, perk.drawback]);
  }
});

test('a race says in one short line what it is like to play', () => {
  for (const id of RACE_IDS) {
    const { gist } = raceCard(id);
    assert.ok(gist.length > 10 && gist.length <= 36, `${id}: ${gist}`);
  }
});

test('the stat line has the changes, largest first', () => {
  assert.deepEqual(RACE_IDS.map((id) => raceCard(id).statLine), [
    'Brawn +1  Reflex +1  Grit +1  Smarts +1  Charm +1',
    'Reflex +3  Charm +2  Grit −1',
    'Grit +4  Brawn +2  Reflex −2',
    'Smarts +3  Reflex +2  Grit −1',
    'Grit +2  Smarts +2  Brawn +1  Charm −1',
    'Brawn +3  Grit +2  Reflex −1',
    'Brawn +2  Reflex +2  Grit −1  Smarts +1',
    'Charm +4  Brawn −1  Reflex +1',
    'Reflex +3  Brawn +2  Grit −1',
    'Grit +3  Smarts +2  Reflex −1',
    'Charm +3  Grit +2  Reflex −1',
    'Reflex +2  Smarts +2  Brawn −1  Charm +1',
  ]);
});

test('a card names the skill the race starts with in slot 2', () => {
  const nameOf = (id) => SKILLS[id].name;
  assert.deepEqual(Object.fromEntries(RACE_IDS.slice(0, 5).map((id) => [id, raceCard(id).skillName])), {
    human: null,
    mallrat: nameOf('cheap_shot'),
    gargoyle: nameOf('shield_bash'),
    mothfolk: nameOf('hot_coffee'),
    bog_goblin: null,
  });
});

test('Clause has a line for each race', () => {
  assert.deepEqual(RACE_IDS.slice(0, 5).map((id) => raceCard(id).clause), [
    'Human: an informed choice, assuming someone informed you.',
    'One Ratfolk, coming up. Please initial the box marked No Refunds.',
    'The file now reads Gargoyle. The file does not take corrections lightly.',
    'Ah, Mothfolk. The insurance premium has been adjusted accordingly.',
    'Bog Goblin. Noted, filed, and held against you.',
  ]);
  assert.equal(new Set(RACE_IDS.map((id) => raceCard(id).clause)).size, RACE_IDS.length);
  for (const id of RACE_IDS) assert.doesNotMatch(raceCard(id).clause, /Floor 3/);
});

test('a race with a class of its own says which, and how it plays', () => {
  assert.equal(raceCard('overdue_ghost').cls.name, 'Void Assassin');
  assert.ok(raceCard('human').cls.plays.length > 20);
  assert.equal(raceCard('mothfolk').cls, null);
});
