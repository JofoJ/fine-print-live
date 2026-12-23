import test from 'node:test';
import assert from 'node:assert/strict';
import * as content from '../../src/game/content/index.js';
import { TEXT } from '../../src/game/content/live/text.js';
import { LIVE_SKILLS } from '../../src/game/content/live/skills.js';

const { RACES, CLASSES, PERKS, SKILLS, ITEMS, GEAR, ACHIEVEMENTS, LIVE_PERK_KINDS, liveRecord } = content;

const TABLES = [
  'RACES', 'CLASSES', 'DEPTS', 'PERKS', 'KNACKS', 'SKILLS', 'ITEMS', 'GEAR', 'MONSTERS', 'ENCOUNTERS', 'PARCELS',
  'ACHIEVEMENTS', 'SHOPS', 'COMPANIONS',
];
const liveIds = (table) => Object.values(table).filter((record) => record.live).map((record) => record.id);

const FOURTEEN = [
  'stapler', 'walk_it_off', 'localized_weather', 'make_a_scene', 'cleave_allegedly', 'filing_cabinet', 'shield_bash',
  'tectonic_stomp', 'cheap_shot', 'phase_step', 'hot_coffee', 'extension_cord', 'strongly_worded', 'vote_of_confidence',
];
const ENTRY_KEYS = [
  'cost', 'cooldown', 'times', 'shape', 'rooted', 'hits', 'heavy', 'hitPause', 'shake', 'extras', 'seconds',
  'healSeconds', 'share', 'strikes', 'needs', 'behind',
];

test('the live skills are the ones with an entry', () => {
  assert.deepEqual(liveIds(SKILLS).sort(), [...FOURTEEN].sort());
});

test('the join', () => {
  assert.deepEqual(SKILLS.stapler, {
    id: 'stapler',
    name: 'Pointy End',
    text: 'The contract specifies which end. It is the only helpful clause.',
    live: true,
    learnAt: 1,
    learnStat: null,
    video: false,
    cls: null,
    pays: 'stamina',
    cost: 8,
    cooldown: 3,
    windup: 0.1,
    active: 0.22,
    recovery: 0.2,
    rooted: false,
    shape: { kind: 'dash', distance: 3, width: 0.5, speed: 14 },
    effects: [
      { kind: 'damage', type: 'sharp', power: 1.3, stat: 'brawn' },
      { kind: 'status', id: 'bleeding', seconds: 2.1, to: 'target' },
    ],
    hits: 'foes',
    heavy: false,
    hitPause: 0,
    shake: 0,
    aoe: false,
    strikes: null,
    needs: null,
  });
  assert.equal(SKILLS.filing_cabinet.recovery, 0.5);
  assert.deepEqual(SKILLS.filing_cabinet.effects.map((effect) => effect.kind), ['damage']);
  assert.deepEqual(SKILLS.make_a_scene.effects, [
    { kind: 'interrupt' },
    { kind: 'status', id: 'taunted', seconds: 6, to: 'target' },
    { kind: 'status', id: 'shielded', seconds: 9, to: 'self' },
  ]);
  assert.equal(SKILLS.make_a_scene.aoe, true);
  assert.deepEqual(SKILLS.tectonic_stomp.effects.map((effect) => effect.kind), ['damage', 'knockback', 'interrupt', 'slow']);
  assert.equal(SKILLS.cheap_shot.effects[0].behind, 1.5);
  assert.equal(SKILLS.walk_it_off.effects[0].seconds, 4);
  assert.deepEqual(SKILLS.walk_it_off.shape, { kind: 'circle', radius: 4, range: 0 });
  assert.equal(SKILLS.walk_it_off.hits, 'allies');
  assert.equal(SKILLS.vote_of_confidence.hits, 'allies');
  assert.equal(SKILLS.localized_weather.hits, 'foes');
  assert.equal(SKILLS.phase_step.pays, 'stamina');
  assert.equal(SKILLS.phase_step.cost, 8);
  assert.equal(SKILLS.pep_talk.live, false);
  assert.equal(SKILLS.pep_talk.name, 'Off-Key Battle Hymn');
  assert.equal(SKILLS.attack.live, false);
});

test('perks, races, classes and gear are live when all they use is', () => {
  const known = ['id', 'name', 'text', ...LIVE_PERK_KINDS];
  for (const perk of Object.values(PERKS)) {
    const usable = Object.keys(perk).every((key) => key === 'live' || known.includes(key));
    assert.equal(perk.live, usable, perk.id);
  }
  assert.equal(liveIds(PERKS).length, 40);
  const starters = Object.values(RACES).filter((race) => race.starter);
  assert.equal(starters.length, 5);
  for (const race of starters) assert.equal(race.live, true, race.id);
  for (const race of Object.values(RACES)) assert.equal(race.live, PERKS[race.perk].live, race.id);
  assert.deepEqual(liveIds(CLASSES), []);
  const trinkets = Object.values(GEAR).filter((gear) => gear.floor === 1 && gear.kind === 'trinket');
  assert.equal(trinkets.length, 15);
  for (const trinket of trinkets) assert.equal(trinket.live, true, trinket.id);
  assert.equal(GEAR.map_scrap.live, false);
  assert.equal(GEAR.rain_whistle.live, true, 'its skill is live');
  assert.equal(GEAR.tide_staff.live, false, 'its skill is not');
  for (const name of TABLES.filter((table) => !['RACES', 'CLASSES', 'PERKS', 'SKILLS', 'GEAR'].includes(table))) {
    assert.ok(Object.values(content[name]).every((record) => record.live === false), name);
  }
});

test('every entry in live/ names a copied record', () => {
  for (const [id, entry] of Object.entries(LIVE_SKILLS)) {
    assert.ok(Object.hasOwn(SKILLS, id), id);
    assert.deepEqual(Object.keys(entry).filter((key) => !ENTRY_KEYS.includes(key)), [], id);
  }
  for (const [table, records] of Object.entries(TEXT)) {
    for (const [id, words] of Object.entries(records)) {
      assert.ok(Object.hasOwn(content[table.toUpperCase()], id), `${table}.${id}`);
      assert.deepEqual(Object.keys(words).filter((key) => !['name', 'text'].includes(key)), [], id);
    }
  }
});

test('the live words replace the copied ones', () => {
  assert.equal(GEAR.ring_everything.name, 'Ring of Mild Everything');
  assert.equal(GEAR.left_earbud.name, 'Left Earbud, Noise-Proof');
  assert.equal(GEAR.laminated_clover.name, 'Laminated Four-Leaf Clover');
  assert.equal(ITEMS.video_phase_step.name, 'Video: Phase Step');
  assert.ok(Object.values(ITEMS).every((item) => !item.name.startsWith('Training Video')));
  assert.equal(ACHIEVEMENTS.first_chest.name, 'Finders, Keepers, Audited');
  assert.equal(content.COMPANIONS.gary.name, 'Gary, a sentient printer');
  assert.equal(PERKS.drawn_to_light.text, 'Dodging costs 2 less Stamina. Fire hurts more.');
  assert.equal(PERKS.lucky.text, 'Dodging costs a little less Stamina. Past luck does not guarantee future limbs.');
  assert.equal(PERKS.barrel_man.text, 'Dodging costs less Stamina. It hit the one of you that was not.');
});

test('names fit', () => {
  const long = TABLES.flatMap((table) => Object.values(content[table]))
    .filter((record) => record.name?.length > 26)
    .map((record) => record.name);
  assert.deepEqual(long, []);
});

test('no live text talks about turns', () => {
  // "Turns off" and "turns out" are verbs.
  const allowed = ['handheld_emp', 'starweave_robe'];
  const found = TABLES.flatMap((table) => Object.values(content[table]))
    .filter((record) => record.live && !allowed.includes(record.id))
    .filter((record) => /\b(turns?|gauge|rows?)\b|points of dodge/i.test(record.text ?? ''))
    .map((record) => `${record.id}: ${record.text}`);
  assert.deepEqual(found, []);
});

test('content is frozen and has no functions', () => {
  const check = (value, where) => {
    assert.notEqual(typeof value, 'function', where);
    assert.notEqual(value, undefined, where);
    if (value === null || typeof value !== 'object') return;
    assert.ok(Object.isFrozen(value), `${where} is not frozen`);
    for (const [key, inner] of Object.entries(value)) check(inner, `${where}.${key}`);
  };
  for (const name of [...TABLES, 'VIEWS', 'LIVE_PERK_KINDS']) check(content[name], name);
});

test('the join leaves the copied tables as they were', async () => {
  const copied = await import('../../src/game/content/copied/skills.js');
  assert.ok(!Object.isFrozen(copied.SKILLS.stapler));
  assert.ok(!Object.hasOwn(copied.SKILLS.stapler, 'live'));
});

test('liveRecord gives only a live record the table itself holds', () => {
  assert.equal(liveRecord(SKILLS, 'stapler'), SKILLS.stapler);
  for (const id of ['constructor', '__proto__', undefined, 'nobody']) assert.equal(liveRecord(RACES, id), null, String(id));
  assert.equal(liveRecord(SKILLS, 'pep_talk'), null);
  assert.equal(liveRecord(SKILLS, ['stapler']), null, 'an array is not an id');
});
