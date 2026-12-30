import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_SAVE_BYTES } from '../../server/app.js';
import {
  MAX_MEMBERS, SAVE_VERSION, checkSeed, contestantId, newWorld, readSave, readSheet, sheetToGoIn, withoutMember,
} from '../../src/game/worldSave.js';
import { deepFreeze } from '../../src/core/freeze.js';
import { CLASSES, GEAR, ITEMS, PERKS } from '../../src/game/content/index.js';
import { FORMATS } from '../../src/game/content/live/formats.js';
import { monstersOfFloor } from '../../src/game/content/live/monsters.js';
import { FAVOURS, PEOPLE } from '../../src/game/content/live/people/index.js';
import { SEGMENTS } from '../../src/game/content/live/segments.js';
import { SPONSORS } from '../../src/game/content/live/sponsors.js';
import { MAX_PARCELS } from '../../src/game/parcels.js';
import { RACE_IDS } from '../../src/game/races.js';
import { RECORD_LIMITS, beatEntry, clearedEntry, favourEntry, readRecord } from '../../src/game/record.js';
import { GEAR_SLOTS, MAX_LEVEL, kindOf, learnEarned, newSheet, sheetAtLevel, teachSkill } from '../../src/game/sheet.js';
import { MILESTONES, dealFormats } from '../../src/game/subscriberPerks.js';
import { FLOORS } from '../../src/world/floors/index.js';

const json = (value) => JSON.parse(JSON.stringify(value));

/** Every field play fills, changed from what a new sheet has. */
const full = deepFreeze({
  level: 9,
  xp: 40,
  race: 'human',
  cls: 'electrician', second: null,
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
  formats: MILESTONES.map((_, i) => ({ 2: 'pay_per_cast', 3: 'contact_sport' }[i] ?? null)),
  sponsors: [{ id: 'grubb', favor: 1.5, deliveries: 2 }],
  offers: [{ id: 'vex', liked: true }, { id: 'murn', liked: false }],
  offersDrawn: 2,
  interest: { grubb: 7, vex: 3 },
  dropped: ['duchess'],
  parcelsGiven: 4,
  achievements: ['first_kill'],
  counters: { chests: 3, items_used: 5 },
  seen: ['first_kill'],
  racked: true,
  talks: { f2_pianist: { times: 2, said: ['hello', 'song'], last: 'song' }, dot: { times: 1, said: [], last: null } },
  talksOn: 2,
  favours: { f2_quiet: { state: 'taken', seen: [] }, ines_headcount: { state: 'ready', seen: ['bettina', 'gerald'] } },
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
  revolves: [{ id: 'dock', at: 2, phase: 'turning', clock: 1.25 }],
  tide: { phase: 'rising', clock: 2.5 },
  gravity: [{ id: 'The Reheating Bay', light: true }],
  growth: ['the_long_way_round'],
  billing: { places: [{ room: 'The Lit Beans', by: 'theirs' }, { room: 'The Mill', by: 'ours' }], van: { at: 'The Lit Beans', to: 'The Lost Flock' }, out: 1, turn: 2 },
  holding: { greens: [{ room: 'Keepside Green', state: 'lost' }], served: 1, due: true, notice: ['The Lower Green', 'Makeshift Green'] },
  slain: 12,
  deaths: 1,
  beaten: [{ floor: 1, name: 'The Regional Manager' }],
  record: ['f1:beat:regional_manager', 'f1:cleared:copy_room', 'f1:favour:desmond_transcript:done', 'f2:cleared:the_dining_room'],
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

test('a world from before there were revolves reads as one with none turned', () => {
  const { revolves, ...before } = json(busy);
  assert.deepEqual(readSave(before), { ...busy, revolves: [] });
});

test('a world from before there was a tide reads as one with none', () => {
  const { tide, ...before } = json(busy);
  assert.deepEqual(readSave(before), { ...busy, tide: null });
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
  for (const formats of [undefined, null, {}, 'none', [], none.slice(0, 4), [...none, null], none.with(0, 7),
    none.with(0, [ids[0]])]) {
    const sheet = readSheet({ ...full, formats }, 'human');
    assert.equal('formats' in sheet, false, JSON.stringify(formats));
    assert.equal(sheet.level, full.level);
  }
});

test('a sheet from before the later milestones keeps its Format Changes, and has none at the new ones', () => {
  const old = [Object.keys(FORMATS)[0], null, 'gone_format', null, null];
  const { formats } = readSheet({ ...full, formats: old }, 'human');
  assert.deepEqual(formats, [old[0], ...MILESTONES.slice(1).map(() => null)]);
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
  for (const raw of [null, [], 'x', {}, { ...newWorld('7'), v: 3 }, { ...newWorld('7'), v: { toString: 1 } },
    { ...newWorld('7'), saves: -1 }, { ...newWorld('7'), floor: 'x' }, { ...newWorld('7'), floor: 0 },
    { ...newWorld('7'), record: undefined }, { ...newWorld('7'), record: 'all' }, { ...newWorld('7'), record: [7] },
    { ...newWorld('7'), record: ['The Copy Room'] },
    { ...newWorld('7'), rooms: 'all' }, { ...newWorld('7'), rooms: [1] }, { ...newWorld('7'), cots: [{ number: MAX_MEMBERS + 1, room: 'a' }] },
    { ...newWorld('7'), revolves: null }, { ...newWorld('7'), revolves: ['dock'] }, { ...newWorld('7'), revolves: [{ id: 'dock', at: '1', phase: 'rest', clock: 1 }] },
    { ...newWorld('7'), segment: { offered: 1, lien: false, signed: [], sign: null } },
    { ...newWorld('7'), gold: [{ room: 'a', x: null, z: 1, value: 5, owner: null }] }]) assert.equal(readSave(raw), null);
  for (const raw of [null, { ...full, level: 0 }, { ...full, gold: -5 }, { ...full, gold: 1.5 }, { ...full, race: 'gargoyle' },
    { ...full, stats: { ...full.stats, luck: 9, smarts: 'x' } }, { ...full, parcels: {} }, { ...full, loadout: null },
    { ...full, counters: { chests: 'three' } },
    { ...full, racked: 1 }, { ...full, racked: null }, { ...full, talks: [] }, { ...full, talksOn: 'x' }, { ...full, talks: { dot: { times: 'x', said: [], last: null } } },
    { ...full, favours: null }, { ...full, favours: { ines_headcount: { state: 'open', seen: [] } } },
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

const saved = (version) => JSON.parse(readFileSync(new URL(`./saves/v${version}.json`, import.meta.url)));

test('a record of every version still loads', () => {
  for (let version = 1; version <= SAVE_VERSION; version += 1) {
    const { world, sheet } = saved(version);
    assert.equal(world.v, version);
    assert.equal(readSave(world)?.v, SAVE_VERSION);
    assert.ok(readSheet(sheet, sheet.race));
  }
});

test('a world of version 1 has nothing on its record, no revolves, no tide and no gravity switches, and is otherwise as it was', () => {
  const { world } = saved(1);
  assert.deepEqual(readSave(world), { ...world, v: SAVE_VERSION, record: [], turf: null, holding: null, billing: null, revolves: [], tide: null, gravity: [], growth: [] });
});

test('a world and a sheet of version 2 lose nothing', () => {
  const { world, sheet } = saved(2);
  assert.deepEqual(readSave(world), { ...world, turf: null, holding: null, billing: null, revolves: [], tide: null, gravity: [], growth: [] }); // It is from before there were any to keep.
  assert.deepEqual(readSheet(sheet, sheet.race), {
    ...sheet, second: null, talksOn: 0, // It did not say on which floor they were.
    formats: MILESTONES.map((_, i) => sheet.formats[i] ?? null), // It is from before the later milestones.
  });
});

test('a sheet from before there were people has heard nothing and owes nothing', () => {
  const sheet = readSheet(saved(1).sheet, 'human');
  assert.deepEqual([sheet.talks, sheet.favours], [{}, {}]);
});

test('a sheet from before the rack is past it once it has a weapon or any XP', () => {
  const { racked, ...before } = json(newSheet('human'));
  assert.equal(racked, false);
  const readWith = (fields) => readSheet({ ...before, ...fields }, 'human').racked;
  assert.equal(readWith({}), false);
  assert.equal(readWith({ gear: { whetstone_pendant: 1 } }), false);
  assert.equal(readWith({ gear: { gone_sword: 1 } }), false);
  assert.equal(readWith({ gear: { dull_dagger: 1 } }), true);
  assert.equal(readWith({ xp: 1 }), true);
  assert.equal(readWith({ level: 2 }), true);
  assert.equal(readSheet(saved(1).sheet, 'human').racked, true);
  // One that says so is believed: whoever walked past the rack may go back to it.
  for (const said of [true, false]) assert.equal(readWith({ gear: { dull_dagger: 1 }, xp: 9, racked: said }), said);
});

test('somebody or a favour the game no longer has is dropped from a sheet', () => {
  const gone = { times: 1, said: [], last: null };
  const sheet = readSheet({
    ...full, talks: { ...full.talks, gone_clerk: gone }, favours: { ...full.favours, gone_favour: { state: 'done', seen: [] } },
  }, 'human');
  assert.deepEqual(sheet, full);
});

test('with a full record, and two who have heard everything a floor has to say, a save has room to spare', () => {
  const record = Array.from({ length: RECORD_LIMITS.entries }, (_, i) => `f10:cleared:${String(i).padStart(4, '0')}`.padEnd(RECORD_LIMITS.letters, 'x'));
  const world = readSave({ ...json(busy), record });
  assert.equal(world.record.length, RECORD_LIMITS.entries);
  // What a sheet holds of people is of one floor alone. Whoever's id names no floor is counted for Floor 1.
  const ownFloor = (id) => Number(id.match(/^f(\d+)_/)?.[1] ?? 1);
  const on = (floor) => {
    const favours = Object.values(FAVOURS).filter((favour) => favour.floor === floor);
    const people = Object.values(PEOPLE).filter(({ id }) => ownFloor(id) === floor);
    return {
      talks: Object.fromEntries(people.map(({ id, groups }) => [id, { times: 99, said: groups.map((group) => group.id), last: groups[0].id }])),
      favours: Object.fromEntries(favours.map(({ id, people: seen = [] }) => [id, { state: 'taken', seen: [...seen] }])),
    };
  };
  const sheets = [...new Set(Object.keys(PEOPLE).map(ownFloor))].map((floor) => readSheet({ ...full, ...on(floor) }, 'human'));
  assert.ok(sheets.length >= 4);
  for (const sheet of sheets) {
    assert.ok(sheet);
    const size = sizeOf(world, [sheet, sheet]);
    assert.ok(size < ROOM, `${size} bytes, over by ${size - ROOM}`);
  }
});

// ---- Eighteen floors -------------------------------------------------------------

const EIGHTEEN = 18;
/** What a save may come to at the most: well under MAX_SAVE_BYTES, which can never be raised, so that it is heard of here first. */
const ROOM = 56 * 1024;
const floors = Object.values(FLOORS).map(({ number, build }) => ({ number, dungeon: build({ seed: 'full' }) }));

/** Everybody of the content who stands on a floor. */
const peopleOn = ({ speakers }) => speakers.filter(({ id }) => Object.hasOwn(PEOPLE, id)).map(({ id }) => PEOPLE[id]);

/** All that a floor can write in the record: every room, boss and favour, and all that comes of what is said there. */
function entriesOf({ number, dungeon }) {
  const said = peopleOn(dungeon).flatMap(({ groups }) => groups.flatMap(({ writes, answers = [] }) => [writes, ...answers.map((answer) => answer.writes)]));
  return [...new Set([
    ...dungeon.rooms.map(({ name }) => clearedEntry(number, name)),
    ...monstersOfFloor(number).filter(({ boss }) => boss).map(({ id }) => beatEntry(number, id)),
    ...Object.values(FAVOURS).filter(({ floor }) => floor === number).map(({ id }) => favourEntry(number, id)),
    ...said.filter(Boolean).map((entry) => `f${number}:${entry}`),
  ])];
}

const written = floors.map(entriesOf);
/** The record after so many floors: those there are, and for each still to come as much as the fullest of them. */
function recordAfter(count) {
  const fullest = written.reduce((most, each) => (each.length > most.length ? each : most));
  const later = Array.from({ length: Math.max(0, count - floors.length) }, (_, i) => fullest.map((entry) => entry.replace(/^f\d+/, `f${floors.length + 1 + i}`)));
  return readRecord([...written, ...later].flat());
}

/** One late in the show, with a piece of all the gear there is, all the items there are, and all the skills one contestant can learn. */
function lateSheet(number) {
  const live = (table) => Object.values(table).filter((each) => each.live);
  const sized = (value) => JSON.stringify(value).length;
  const longest = (list, size = sized) => list.reduce((most, each) => (size(each) > size(most) ? each : most));
  const skilled = longest(live(CLASSES).map(({ id }) => {
    const levelled = sheetAtLevel({ race: 'human', cls: id, level: MAX_LEVEL });
    const { sheet } = learnEarned({ ...levelled, stats: Object.fromEntries(Object.keys(levelled.stats).map((name) => [name, 99])) });
    return live(ITEMS).filter(({ teaches }) => teaches).reduce((so, { teaches }) => teachSkill(so, teaches).sheet, sheet);
  }), ({ skills }) => sized(skills));
  // What a sheet holds of people is of one floor alone.
  const heard = longest(floors.map(({ number: floor, dungeon }) => ({
    talks: Object.fromEntries(peopleOn(dungeon).map(({ id, groups }) => [id, { times: 99, said: groups.map((group) => group.id), last: groups[0].id }])),
    talksOn: floor,
    favours: Object.fromEntries(Object.values(FAVOURS).filter((favour) => favour.floor === floor).map(({ id, people: seen = [] }) => [id, { state: 'taken', seen: [...seen] }])),
  })));
  const sponsors = Object.keys(SPONSORS);
  const sheet = readSheet({
    ...json(skilled),
    ...heard,
    skills: Object.fromEntries(Object.keys(skilled.skills).map((id) => [id, 9999])),
    gear: Object.fromEntries(live(GEAR).map(({ id }) => [id, 1])),
    equipped: Object.fromEntries(GEAR_SLOTS.map((slot) => [slot, live(GEAR).filter(({ kind }) => kind === kindOf(slot)).at(slot === 'trinket2' ? 1 : 0).id])),
    items: Object.fromEntries(live(ITEMS).map(({ id }) => [id, 3])),
    locker: Object.fromEntries(live(ITEMS).map(({ id }) => [id, 99])),
    gold: 99_999,
    banked: 99_999,
    subscribers: 99_999,
    subscriberPerks: MILESTONES.map(({ perks }) => perks[0]),
    formats: dealFormats('full', contestantId(number)),
    parcels: Array.from({ length: MAX_PARCELS }, (_, i) => ({ id: `p${200 + i}`, tier: 'certified', from: 'kindly_void' })),
    parcelsGiven: 230,
    sponsors: sponsors.slice(0, 3).map((id) => ({ id, favor: 1.234567890123, deliveries: 99 })),
    offers: sponsors.slice(3, 5).map((id) => ({ id, liked: false })),
    interest: Object.fromEntries(sponsors.map((id) => [id, 999])),
    dropped: sponsors.slice(5),
  }, 'human');
  assert.equal(Object.keys(sheet.gear).length, live(GEAR).length);
  return sheet;
}

/** The largest floor with every room won and as many coins about as it can hold, after so many floors. */
function lateWorld(count) {
  const { number, dungeon } = floors.reduce((most, each) => (each.dungeon.rooms.length >= most.dungeon.rooms.length ? each : most));
  const names = dungeon.rooms.map(({ name }) => name);
  return readSave({
    ...newWorld('x'.repeat(40)),
    floor: number,
    saves: 9999,
    rooms: names,
    safeRooms: names.filter((_, i) => dungeon.rooms[i].kind === 'safe'),
    crates: names,
    gold: Array.from({ length: 48 }, (_, i) => ({ room: names[i % names.length], x: 123.45, z: 123.45, value: 99, owner: 1 + (i % 2) })),
    key: 'held',
    cots: [1, 2].map((each) => ({ number: each, room: names[0] })),
    segment: { offered: true, lien: true, signed: [1, 2], sign: null },
    slain: 9999,
    deaths: 99,
    beaten: Array.from({ length: count }, (_, i) => ({ floor: i + 1, name: 'The Executive Assistant' })),
    record: recordAfter(count),
    seconds: 999_999,
  });
}

/** The whole body that carries a save, in bytes: what the server and the browser both count. */
const sizeOf = (world, sheets) => Buffer.byteLength(JSON.stringify({
  code: 'K7PXMR', key: 'x'.repeat(64), save: { world, members: sheets.map((sheet, i) => ({ number: i + 1, sheet })) },
}));

test('what a save may come to is well under what the server takes', () => {
  assert.ok(ROOM <= MAX_SAVE_BYTES - 8 * 1024);
  assert.ok(MAX_SAVE_BYTES <= 64 * 1024, 'a browser sends no more than this on the way out');
});

test('eighteen floors do not fill the record, each still to come being as full as the fullest there is', () => {
  const record = recordAfter(EIGHTEEN);
  assert.ok(record, 'more than a save may have');
  assert.ok(record.some((id) => id.startsWith(`f${EIGHTEEN}:`)));
  assert.ok(record.length < RECORD_LIMITS.entries, `${record.length} entries`);
});

test('two late contestants, with all there is to have, have room to spare', () => {
  const size = sizeOf(lateWorld(floors.length), [1, 2].map(lateSheet));
  assert.ok(size < ROOM, `${size} bytes, over by ${size - ROOM}`);
});

test('and so are they after eighteen floors, with as much new gear on each still to come', () => {
  const last = Object.values(GEAR).filter(({ live, floor }) => live && floor === floors.length);
  const later = Array.from({ length: EIGHTEEN - floors.length }, (_, i) => last.map(({ id }) => [`${id}_${floors.length + 1 + i}`, 1])).flat();
  // Put on after it is read, which leaves out what the game has not.
  const sheets = [1, 2].map(lateSheet).map((sheet) => ({ ...sheet, gear: { ...sheet.gear, ...Object.fromEntries(later) } }));
  const size = sizeOf(lateWorld(EIGHTEEN), sheets);
  assert.ok(size < ROOM, `${size} bytes, over by ${size - ROOM}`);
});
