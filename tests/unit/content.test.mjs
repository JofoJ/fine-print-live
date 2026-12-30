import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as content from '../../src/game/content/index.js';
import { GEAR as copiedGear } from '../../src/game/content/copied/gear.js';
import { SKILLS as copiedSkills } from '../../src/game/content/copied/skills.js';
import { TEXT } from '../../src/game/content/live/text.js';
import { LIVE_SKILLS } from '../../src/game/content/live/skills.js';
import { CLASS_SKILLS } from '../../src/game/content/live/classSkills.js';
import { SKILLS as RUNNING } from '../../src/game/skills.js';

const { RACES, CLASSES, PERKS, SKILLS, ITEMS, GEAR, ACHIEVEMENTS, LIVE_PERK_KINDS, joinSkill, liveRecord } = content;

const TABLES = [
  'RACES', 'CLASSES', 'DEPTS', 'PERKS', 'KNACKS', 'SKILLS', 'ITEMS', 'GEAR', 'MONSTERS', 'ENCOUNTERS', 'PARCELS',
  'ACHIEVEMENTS', 'SHOPS', 'COMPANIONS',
];
const liveIds = (table) => Object.values(table).filter((record) => record.live).map((record) => record.id);

const LIVE = [
  'stapler', 'walk_it_off', 'localized_weather', 'make_a_scene', 'cleave_allegedly', 'filing_cabinet', 'shield_bash',
  'tectonic_stomp', 'cheap_shot', 'phase_step', 'hot_coffee', 'extension_cord', 'strongly_worded', 'vote_of_confidence',
  'cpr_probably', 'gravity_assist', 'meteor_hand_thrown', 'second_wind', 'last_one_standing', 'sudden_floor',
  'two_for_one', 'before_you_blink', 'expired_yogurt', 'fire_drill', 'charm_offensive', 'loophole', 'damp_smite',
  'bolt_from_the_blue', 'static_cling', 'forked_lightning', 'jump_start', 'plasma_lance', 'handheld_emp',
  'unsafe_voltage', 'ion_storm',
];
const ENTRY_KEYS = [
  'cost', 'cooldown', 'times', 'shape', 'rooted', 'hits', 'heavy', 'hitPause', 'shake', 'extras', 'seconds',
  'healSeconds', 'share', 'strikes', 'needs', 'behind', 'does', 'safe', 'also', 'trail', 'repeat', 'merge', 'without',
  'onSelf', 'bonus',
];

test('the live skills are the ones with an entry', () => {
  assert.equal(LIVE.length, 35);
  assert.equal(Object.keys(CLASS_SKILLS).length, 23 * 8);
  assert.deepEqual(liveIds(SKILLS).sort(), [...LIVE, ...Object.keys(CLASS_SKILLS)].sort());
  for (const { id, live, does } of Object.values(SKILLS)) if (live) assert.ok(does.length > 10 && does.length <= 125, id);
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
    does: 'A short lunge into the nearest enemy ahead. It bleeds.',
    also: null,
    trail: null,
    safe: false,
  });
  assert.equal(SKILLS.filing_cabinet.recovery, 0.5);
  assert.deepEqual(SKILLS.filing_cabinet.effects.map((effect) => effect.kind), ['damage']);
  assert.deepEqual(SKILLS.make_a_scene.effects, [
    { kind: 'interrupt' },
    { kind: 'status', id: 'taunted', seconds: 6, to: 'target' },
    { kind: 'status', id: 'shielded', seconds: 4, to: 'self' },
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

/** id: kind, type, stat, power, and pace if it has its own. */
const WEAPONS = {
  brass_knuckles: ['fists', 'blunt', 'brawn', 1.15],
  preheated_gauntlets: ['fists', 'fire', 'brawn', 1.25],
  dull_dagger: ['blade', 'sharp', 'brawn', 1.02, 0.85],
  starter_club: ['heavy', 'blunt', 'brawn', 1.7],
  tide_staff: ['spear', 'blunt', 'brawn', 1.25],
  stun_baton: ['blade', 'shock', 'smarts', 1.25],
  ooze_sprayer: ['ranged', 'toxic', 'smarts', 1.1],
  warm_sword: ['blade', 'fire', 'brawn', 1.4],
  opinion_horn: ['ranged', 'emotional', 'charm', 1.1],
  warhammer_dented: ['heavy', 'blunt', 'brawn', 2],
  spear_shortened: ['spear', 'sharp', 'brawn', 1.35],
  arc_lance: ['spear', 'shock', 'smarts', 1.5],
  mostly_fire_wand: ['ranged', 'fire', 'smarts', 1.35],
  swung_shield: ['heavy', 'blunt', 'brawn', 2.1],
  sceptre_of_applause: ['ranged', 'emotional', 'charm', 1.6],
  distant_pike: ['spear', 'sharp', 'brawn', 1.36],
  bell_flail: ['flail', 'blunt', 'brawn', 1.6],
  paired_fangs: ['twin', 'sharp', 'reflex', 0.9],
  loyal_disc: ['thrown', 'shock', 'reflex', 0.8],
  astral_leash: ['lash', 'emotional', 'charm', 1.55],
  seismic_maul: ['quake', 'blunt', 'brawn', 1.6],
  star_blunderbuss: ['scatter', 'fire', 'smarts', 1.38],
  fate_shears: ['twin', 'sharp', 'reflex', 0.94],
  chained_orrery: ['flail', 'shock', 'smarts', 1.7],
  temple_bell: ['quake', 'emotional', 'brawn', 1.68],
  loaded_geode: ['scatter', 'sharp', 'smarts', 1.44],
  leashed_flare: ['lash', 'fire', 'charm', 1.8],
  lent_halo: ['thrown', 'shock', 'reflex', 0.9],
  well_read_blade: ['blade', 'sharp', 'reflex', 1.6],
  inkwell_wand: ['ranged', 'toxic', 'smarts', 1.5],
  comet_mallet: ['heavy', 'fire', 'brawn', 2.4],
  polite_raygun: ['ranged', 'shock', 'smarts', 1.7],
  formal_lance: ['spear', 'blunt', 'brawn', 1.85],
  thirsty_heirloom: ['blade', 'sharp', 'reflex', 1.9],
  chained_moon: ['heavy', 'blunt', 'brawn', 2.8],
  quiet_thunder: ['ranged', 'shock', 'smarts', 1.95],
  last_word: ['blade', 'sharp', 'reflex', 2.3],
  folding_sunrise: ['ranged', 'fire', 'smarts', 2.2],
  moon_hammer: ['heavy', 'blunt', 'brawn', 3.2],
  staff_awake: ['ranged', 'emotional', 'charm', 2.45],
  overdue_comeuppance: ['heavy', 'sharp', 'brawn', 3.45],
  lightning_on_its_word: ['blade', 'shock', 'reflex', 2.7],
  eleven_pound_grudge: ['flail', 'blunt', 'brawn', 3.5],
  full_weight_rumor: ['ranged', 'emotional', 'smarts', 2.85],
  beaming_crook: ['lash', 'shock', 'charm', 3.3],
  late_scythe: ['heavy', 'sharp', 'reflex', 2.05],
  titan_hatpin: ['spear', 'sharp', 'brawn', 3],
  ribbon_scissors: ['twin', 'sharp', 'reflex', 1.95],
};

test('every weapon has a kind, a stat and a power', () => {
  const weapons = Object.values(GEAR).filter((gear) => gear.kind === 'weapon');
  assert.deepEqual(weapons.map((gear) => gear.id).sort(), Object.keys(WEAPONS).sort());
  for (const [id, [kind, type, stat, power, pace]] of Object.entries(WEAPONS)) {
    assert.deepEqual(GEAR[id].attack, { kind, type, stat, power, ...(pace && { pace }) }, id);
  }
});

test("a weapon is ranged exactly when the main game's is", () => {
  const weapons = Object.values(copiedGear).filter((gear) => gear.kind === 'weapon');
  assert.equal(weapons.length, 13);
  for (const { id, attack } of weapons) {
    assert.equal(GEAR[id].attack.kind === 'ranged', !attack.melee, id);
    assert.equal(GEAR[id].attack.type, attack.type, id);
  }
});

test("Live's own weapons", () => {
  const rows = {
    brass_knuckles: {
      name: 'Knuckles, Mostly Brass',
      text: 'Assayed at sixty percent brass. The rest declined to be identified.',
      rarity: 'common', floor: 1, price: 30, stats: { grit: 1 }, live: true,
    },
    preheated_gauntlets: {
      name: 'Gauntlets, Preheated',
      text: 'Preheated for your comfort. Comfort is defined in a separate agreement.',
      rarity: 'uncommon', floor: 1, price: 90, stats: { brawn: 1 }, live: true,
    },
  };
  for (const [id, record] of Object.entries(rows)) {
    const { attack, ...rest } = GEAR[id];
    assert.deepEqual(rest, { id, kind: 'weapon', ...record }, id);
    assert.equal(Object.hasOwn(copiedGear, id), false, id);
  }
});

test('the attack is called Fisticuffs, and is no skill to slot', () => {
  assert.equal(SKILLS.attack.name, 'Fisticuffs');
  assert.equal(SKILLS.attack.live, false);
});

test('perks, races, classes and gear are live when all they use is', () => {
  const known = ['id', 'name', 'text', 'drawback', ...LIVE_PERK_KINDS];
  for (const perk of Object.values(PERKS)) {
    const usable = Object.keys(perk).every((key) => key === 'live' || known.includes(key));
    assert.equal(perk.live, usable, perk.id);
  }
  assert.equal(liveIds(PERKS).length, 256);
  const starters = Object.values(RACES).filter((race) => race.starter);
  assert.equal(starters.length, 12);
  for (const race of starters) assert.equal(race.live, true, race.id);
  for (const race of Object.values(RACES)) assert.equal(race.live, PERKS[race.perk].live, race.id);
  assert.deepEqual(Object.keys(CLASSES).filter((id) => !CLASSES[id].live), ['dog_walker'], 'it needs companions');
  const trinkets = Object.values(GEAR).filter((gear) => gear.floor === 1 && gear.kind === 'trinket' && !gear.keepsake);
  assert.equal(trinkets.length, 15);
  for (const trinket of trinkets) assert.equal(trinket.live, true, trinket.id);
  assert.equal(GEAR.map_scrap.live, false);
  assert.equal(GEAR.rain_whistle.live, true, 'its skill is live');
  assert.equal(GEAR.tide_staff.live, true, 'its skill is live');
  for (const name of TABLES.filter((table) => !['RACES', 'CLASSES', 'PERKS', 'SKILLS', 'GEAR', 'ITEMS'].includes(table))) {
    assert.ok(Object.values(content[name]).every((record) => record.live === false), name);
  }
});

test('every entry in live/ names a copied record', () => {
  for (const [id, entry] of Object.entries({ ...LIVE_SKILLS, ...CLASS_SKILLS })) {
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

test('an entry that cannot mean anything is refused, naming the skill', () => {
  const copied = (id) => ({ ...copiedSkills[id] });
  const entry = (id, over) => ({ ...LIVE_SKILLS[id], ...over });
  const zone = { kind: 'circle', radius: 1, range: 4, delay: 1 };
  const bad = {
    'seconds for a status it lacks': ['stapler', { seconds: { stunned: 1 } }],
    'behind with no damage': ['walk_it_off', { behind: 1.5 }],
    'too few strikes': ['two_for_one', { strikes: [0] }],
    'too many strikes': ['stapler', { strikes: [0, 0.1], shape: LIVE_SKILLS.cheap_shot.shape }],
    'strikes of a delayed circle': ['stapler', { strikes: [0], shape: zone }],
    'strikes of a lingering circle': ['stapler', { strikes: [0], shape: { kind: 'circle', radius: 1, range: 4, duration: 2 } }],
    'strikes of a projectile': ['stapler', { strikes: [0], shape: LIVE_SKILLS.hot_coffee.shape }],
    'strikes of a leap': ['stapler', { strikes: [0], shape: LIVE_SKILLS.gravity_assist.shape }],
    'strikes of a dash': ['stapler', { strikes: [0] }],
    'strikes out of order': ['two_for_one', { strikes: [0.18, 0] }],
    'a strike past the end of the cast': ['two_for_one', { strikes: [0, 0.46] }],
    'a strike before the cast turns active': ['two_for_one', { strikes: [-0.1, 0] }],
    ...Object.fromEntries(['dash', 'leap', 'beam', 'projectile', 'chain', 'blink'].map((kind) => [
      `the downed by a ${kind}`, ['cpr_probably', { shape: { kind } }],
    ])),
  };
  for (const [what, [id, over]] of Object.entries(bad)) {
    assert.throws(() => joinSkill(copied(id), entry(id, over)), new RegExp(`^Error: ${id}: `), what);
  }
  for (const kind of ['arc', 'cone', 'circle', 'self']) {
    assert.doesNotThrow(() => joinSkill(copied('cpr_probably'), entry('cpr_probably', { shape: { kind } })), kind);
  }
  assert.doesNotThrow(() => joinSkill(copied('stapler'), entry('stapler', { seconds: { bleeding: 1 } })));
  // The last step of a cast, 0.3 s of it active and 0.15 of recovery, and two at once.
  for (const strikes of [[0, 0.45], [0.18, 0.18]]) {
    assert.doesNotThrow(() => joinSkill(copied('two_for_one'), entry('two_for_one', { strikes })), `${strikes}`);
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
  assert.equal(PERKS.drawn_to_light.text, 'Your dodge carries you 35% further and costs 2 less Stamina. Each hit you dodge takes a second off your cooldowns.');
  assert.ok(Object.values(PERKS).every(({ live, text }) => !live || !/\bViews\b/.test(text)), 'viewers, in Live');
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
  // "Turns off", "turns out" and "turns gold into violence" are verbs.
  const allowed = ['handheld_emp', 'starweave_robe', 'do_some_harm', 'violent_transmutation', 'day_trader'];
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

test('the number of live skills in the architecture document is the number there are', () => {
  const text = readFileSync(new URL('../../docs/ARCHITECTURE.md', import.meta.url), 'utf8');
  const counts = [...text.matchAll(/(\d+) skills are live/g)].map(([, count]) => Number(count));
  assert.deepEqual(counts, [Object.keys(RUNNING).length]);
});
