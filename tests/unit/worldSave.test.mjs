import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MAX_MEMBERS, SAVE_VERSION, checkSeed, contestantId, newWorld, readSave, readSheet, sheetToGoIn, withoutMember,
} from '../../src/game/worldSave.js';
import { deepFreeze } from '../../src/core/freeze.js';
import { CLASSES, GEAR, ITEMS, PERKS } from '../../src/game/content/index.js';
import { FORMATS } from '../../src/game/content/live/formats.js';
import { SEGMENTS } from '../../src/game/content/live/segments.js';
import { RACE_IDS } from '../../src/game/races.js';
import { GEAR_SLOTS, MAX_LEVEL, kindOf, newSheet } from '../../src/game/sheet.js';
import { MILESTONES } from '../../src/game/subscriberPerks.js';

const json = (value) => JSON.parse(JSON.stringify(value));

/** Every field play fills, changed from what a new sheet has. */
const full = deepFreeze({
  level: 9,
  xp: 40,
  race: 'human',
  cls: 'electrician',
  stats: { brawn: 6, reflex: 8, grit: 9, smarts: 12, charm: 7 },
  unspent: 3,
  skills: { attack: 12, stapler: 4, bolt_from_the_blue: 20, static_cling: 0, forked_lightning: 2, jump_start: 0 },
  loadout: ['forked_lightning', 'stapler', null, 'bolt_from_the_blue'],
  spare: ['static_cling', null, 'stapler', 'jump_start'], // A skill may be on both.
  bar: 1,
  items: { healing_potion: 2, stasis_plate: 1 },
  locker: { stale_bagel: 5 },
  belt: { restorative: 'healing_potion', gadget: 'smoke_pellet' },
  gold: 140,
  banked: 300,
  parcels: [{ id: 'p3', tier: 'priority', from: 'mini_boss' }, { id: 'p4', tier: 'standard', from: 'grubb' }],
  gear: { dull_dagger: 1, whetstone_pendant: 2 },
  equipped: { weapon: 'dull_dagger', trinket1: 'whetstone_pendant', trinket2: 'whetstone_pendant' },
  subscribers: 520,
  subscriberPerks: ['tip_jar', 'crowdfunded_vitality', 'pay_per_cast'],
  formats: [null, null, 'pay_per_cast', 'contact_sport', null],
  sponsors: [{ id: 'grubb', favor: 1.5, deliveries: 2 }],
  offers: [{ id: 'vex', liked: true }, { id: 'murn', liked: false }],
  offersDrawn: 2,
  interest: { grubb: 7, vex: 3 },
  dropped: ['duchess'],
  parcelsGiven: 4,
  achievements: ['first_kill'],
  counters: { chests: 3, items_used: 5 },
  seen: ['first_kill'],
  companions: {},
});

/** A world with something in every list. */
const busy = deepFreeze({
  ...newWorld('7'),
  floor: 2,
  saves: 6,
  rooms: ['The Dining Room'],
  safeRooms: ['Interior Stateroom'],
  crates: ['The Dining Room'],
  offers: [{ room: 'The Dining Room', pieces: ['dull_dagger'], for: [1, 3], taken: [3] }],
  gold: [{ room: 'The Dining Room', x: 23.5, z: 22, value: 5, owner: null }, { room: null, x: 1, z: -2.25, value: 1, owner: 3 }],
  items: [{ room: 'The Dining Room', x: 24, z: 22, itemId: 'healing_potion' }],
  key: { room: 'Adult Swim', x: 56, z: 37 },
  cots: [{ number: 3, room: 'Interior Stateroom' }],
  segment: {
    offered: true, lien: false, signed: [3], sign: { id: 'liability', room: 'The Dining Room', x: 22, z: 21, closedTo: [3] },
  },
  slain: 12,
  deaths: 1,
  beaten: [{ floor: 1, name: 'The Regional Manager' }],
  seconds: 640,
});

test('a new world reads back as it was written', () => {
  const world = newWorld('7');
  assert.equal(world.v, SAVE_VERSION);
  assert.deepEqual(readSave(json(world)), world);
});

test('a world with something in every list reads back as it was written', () => {
  assert.deepEqual(readSave(json(busy)), busy);
  for (const key of ['held', null]) assert.equal(readSave({ ...json(busy), key }).key, key);
});

test('a seed is 1 to 40 letters, digits, spaces, hyphens or underscores', () => {
  for (const seed of ['7', 'the lido-deck_2', 'x'.repeat(40)]) assert.equal(checkSeed(seed), null);
  for (const seed of ['', 'x'.repeat(41), 'a/b', 7, null, undefined]) assert.equal(typeof checkSeed(seed), 'string');
});

test('every field of a sheet is kept', () => {
  // `formats` are dealt by createSim, so a new sheet has none.
  assert.deepEqual(Object.keys(readSheet(full, 'human')).sort(), [...Object.keys(newSheet('human')), 'formats'].sort());
  assert.deepEqual(readSheet(json(full), 'human'), full);
});

test('what the game no longer has is dropped, and the rest kept', () => {
  const sheet = readSheet({
    ...full,
    gear: { ...full.gear, gone_sword: 1 },
    equipped: { ...full.equipped, weapon: 'gone_sword' },
    items: { ...full.items, gone_soup: 2 },
    loadout: ['gone_skill', null, null, null],
  }, 'human');
  assert.equal(sheet.gear.gone_sword, undefined);
  assert.equal(sheet.equipped.weapon, undefined);
  assert.equal(sheet.items.gone_soup, undefined);
  assert.equal(sheet.loadout[0], null);
  assert.equal(sheet.level, full.level);
});

test('a skill that is not known is taken off either bar', () => {
  const asked = ['gone_skill', 'stapler', 'meteor', 'stapler']; // none such, known, never learned, and there already
  const kept = [null, 'stapler', null, null];
  for (const bar of ['loadout', 'spare']) {
    const sheet = readSheet({ ...full, [bar]: asked }, 'human');
    assert.deepEqual(sheet, { ...full, [bar]: kept });
    assert.equal(readSheet({ ...full, [bar]: null }, 'human'), null);
    assert.equal(readSheet({ ...full, [bar]: [7, null, null, null] }, 'human'), null);
    assert.deepEqual(readSheet({ ...full, [bar]: ['stapler'] }, 'human')[bar], ['stapler', null, null, null]);
  }
});

test('the bar at hand is the first or the second, and reading swaps nothing', () => {
  for (const [bar, read] of [[0, 0], [1, 1], [2, 0], [-1, 0], ['1', 0], [null, 0], [undefined, 0]]) {
    assert.deepEqual(readSheet({ ...full, bar }, 'human'), { ...full, bar: read });
  }
});

test('a class that only some races may sign for is kept for those alone', () => {
  for (const { id: cls, races } of Object.values(CLASSES).filter(({ live }) => live)) {
    for (const race of RACE_IDS) {
      const sheet = readSheet({ ...full, race, cls }, race);
      assert.equal(sheet.cls, !races || races.includes(race) ? cls : null, `${race} ${cls}`);
    }
  }
});

test('Format Changes are kept if there is one place for each milestone, and otherwise left out', () => {
  const ids = Object.keys(FORMATS);
  const none = MILESTONES.map(() => null);
  for (const id of ids) {
    const formats = none.with(0, id);
    const sheet = readSheet({ ...full, formats, subscriberPerks: [id] }, 'human');
    assert.deepEqual([sheet.formats, sheet.subscriberPerks], [formats, [id]]);
  }
  for (const formats of [undefined, null, {}, 'none', [], none.slice(1), [...none, null], none.with(0, 7),
    none.with(0, [ids[0]])]) {
    const sheet = readSheet({ ...full, formats }, 'human');
    assert.equal('formats' in sheet, false, JSON.stringify(formats));
    assert.equal(sheet.level, full.level);
  }
});

test('a Format Change the game no longer has leaves its place empty, and the others where they were', () => {
  for (const gone of ['gone_format', 'tip_jar', 'constructor']) {
    const { formats } = readSheet({ ...full, formats: full.formats.with(2, gone) }, 'human');
    assert.deepEqual(formats, full.formats.with(2, null));
  }
});

test('every piece and item of the game is kept, and every live piece stays on', () => {
  const gear = Object.fromEntries(Object.keys(GEAR).map((id) => [id, 1]));
  const items = Object.fromEntries(Object.keys(ITEMS).map((id) => [id, 1]));
  const sheet = readSheet(json({ ...full, gear, items }), 'human');
  assert.deepEqual([sheet.gear, sheet.items], [gear, items]);
  for (const { id, kind } of Object.values(GEAR).filter(({ live }) => live)) {
    const slot = GEAR_SLOTS.find((each) => kindOf(each) === kind);
    assert.deepEqual(readSheet({ ...full, gear, equipped: { [slot]: id } }, 'human').equipped, { [slot]: id });
  }
  const perks = Object.values(PERKS).filter(({ live }) => live).map(({ id }) => id);
  assert.deepEqual(readSheet({ ...full, subscriberPerks: perks }, 'human').subscriberPerks, perks);
});

test('a sign for a segment the game does not have is taken down, and the show has still made its offer', () => {
  const withSign = (id) => readSave({ ...json(busy), segment: { ...busy.segment, sign: { ...busy.segment.sign, id } } }).segment;
  for (const id of Object.keys(SEGMENTS)) assert.equal(withSign(id).sign.id, id);
  for (const id of ['gone_segment', 'constructor']) assert.deepEqual(withSign(id), { ...busy.segment, sign: null });
  assert.equal(readSave({ ...json(busy), segment: { ...busy.segment, sign: { ...busy.segment.sign, id: 7 } } }), null);
});

test('ids the game no longer has are dropped from a world too', () => {
  const world = readSave({
    ...json(busy),
    offers: [{ room: 'a', pieces: ['gone_sword', 'dull_dagger'], for: [1], taken: [] }, { room: 'b', pieces: ['gone_sword'], for: [1], taken: [] }],
    items: [{ room: 'a', x: 1, z: 1, itemId: 'gone_soup' }],
  });
  assert.deepEqual(world.offers, [{ room: 'a', pieces: ['dull_dagger'], for: [1], taken: [] }]);
  assert.deepEqual(world.items, []);
});

test('nonsense is refused whole', () => {
  for (const raw of [null, [], 'x', {}, { ...newWorld('7'), v: 2 }, { ...newWorld('7'), v: { toString: 1 } },
    { ...newWorld('7'), saves: -1 }, { ...newWorld('7'), floor: 'x' }, { ...newWorld('7'), floor: 0 },
    { ...newWorld('7'), rooms: 'all' }, { ...newWorld('7'), rooms: [1] }, { ...newWorld('7'), cots: [{ number: MAX_MEMBERS + 1, room: 'a' }] },
    { ...newWorld('7'), segment: { offered: 1, lien: false, signed: [], sign: null } },
    { ...newWorld('7'), gold: [{ room: 'a', x: null, z: 1, value: 5, owner: null }] }]) assert.equal(readSave(raw), null);
  for (const raw of [null, { ...full, level: 0 }, { ...full, gold: -5 }, { ...full, gold: 1.5 }, { ...full, race: 'gargoyle' },
    { ...full, stats: { ...full.stats, luck: 9, smarts: 'x' } }, { ...full, parcels: {} }, { ...full, loadout: null },
    { ...full, counters: { chests: 'three' } },
    { ...full, stats: { ...full.stats, grit: null } }]) assert.equal(readSheet(raw, 'human'), null);
  assert.equal(readSheet({ ...full, race: 'ghost' }, 'ghost'), null);
});

test('a level is no higher than a contestant may be given', () => {
  assert.equal(readSheet({ ...full, level: MAX_LEVEL }, 'human').level, MAX_LEVEL);
  assert.equal(readSheet({ ...full, level: MAX_LEVEL + 1 }, 'human'), null);
});

test('a key the language owns is not taken for an id, and nothing given is changed', () => {
  const raw = deepFreeze(JSON.parse(`{"race":"human","cls":"constructor","items":{"__proto__":2,"constructor":1},
    "counters":{"__proto__":1,"constructor":1,"chests":2},"interest":{"toString":1},"belt":{"restorative":"__proto__","gadget":null}}`));
  const sheet = readSheet(raw, 'human');
  assert.equal(sheet.cls, null);
  assert.deepEqual(sheet.items, {});
  assert.deepEqual(sheet.counters, { chests: 2 });
  assert.deepEqual(sheet.interest, {});
  assert.equal(sheet.belt.restorative, null);
  assert.equal(Object.getPrototypeOf(sheet.items), Object.prototype);
});

test('somebody new comes in one level under the highest, with the points to spend', () => {
  const sheet = sheetToGoIn(null, 'human', 9);
  assert.equal(sheet.level, 8);
  assert.equal(sheet.unspent, 21);
  assert.deepEqual(sheet.gear, {});
  assert.deepEqual([sheet.spare.length, sheet.bar], [4, 0]);
  assert.deepEqual(readSheet(json(sheet), 'human'), sheet);
  assert.equal(sheetToGoIn(null, 'human', 1).level, 1);
});

test('one who fell behind gains levels and loses nothing', () => {
  const behind = { ...full, level: 5, unspent: 2 };
  const sheet = sheetToGoIn(behind, 'human', 9);
  assert.equal(sheet.level, 8);
  assert.equal(sheet.unspent, 2 + 9);
  for (const field of ['stats', 'gear', 'equipped', 'items', 'gold', 'cls', 'xp', 'bar']) assert.deepEqual(sheet[field], behind[field]);
  assert.deepEqual(sheetToGoIn(full, 'human', full.level + 1), full); // One under is near enough.
});

test('a member taken out of a world leaves no number behind', () => {
  const world = withoutMember(busy, 3);
  assert.deepEqual(world.offers, [{ room: 'The Dining Room', pieces: ['dull_dagger'], for: [1], taken: [] }]);
  assert.deepEqual(world.gold.map(({ owner }) => owner), [null, null]);
  assert.deepEqual(world.cots, []);
  assert.deepEqual(world.segment.signed, []);
  assert.deepEqual(world.segment.sign.closedTo, []);
  assert.deepEqual(withoutMember(newWorld('7'), 1), newWorld('7'));
  assert.equal(contestantId(3), 'c3');
});

test('a record of version 1 still loads', () => {
  const { world, sheet } = JSON.parse(readFileSync(new URL('./saves/v1.json', import.meta.url)));
  assert.ok(readSave(world));
  assert.ok(readSheet(sheet, sheet.race));
});
