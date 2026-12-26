// Every table that is looked up by a floor's number, or by its look, asked for every floor there
// is. Most of them have an answer for a floor they leave out, so nothing else notices: a shop asks
// the plain price, a boss gives nothing, and the office's music plays.
//
// To add a floor, run this. Each line it fails with names a table and a floor. Fill the entry in,
// or, if the floor is to have none, add it to that table's `except` with the reason.
//
// Not asked here, as they are about certain floors and no floor needs one: HAVEN_PLACES and
// LAST_STANDS (the visits to Lesser Haven), SEGMENT_TUNING's `first` and `deals` (what worlds saved
// long ago were dealt, so they never grow), and PROPS, which goes by boss: propKit.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import { MONSTER_TUNING } from '../../src/game/content/live/monsterTuning.js';
import { SEGMENT_TUNING, byFloor } from '../../src/game/content/live/segments.js';
import { FLOORS } from '../../src/world/floors/index.js';

const NUMBERS = Object.keys(FLOORS).map(Number);
const built = new Map();
const dungeonOf = (floor) => built.get(floor) ?? built.set(floor, FLOORS[floor].build({ seed: 'every floor' })).get(floor);
const SEEDS = Array.from({ length: 40 }, (_, i) => `every floor ${i}`);

const GANGS = { 7: 'gangs hold the floor, and their war is its show' };
const AS_YET = 'made for the first two floors, and for no other yet: without one, it is still';
const FIRST_TWO = Object.fromEntries([3, 4, 5, 6, 7, 8, 9].map((floor) => [floor, AS_YET]));
/** What the other parts of Floors 14 and 15 bring. Each of these fails once it is there, and is taken out then. */
const TO_COME = Object.freeze({
  monsters: { 14: "night/kt-monsters brings its kinds; STAND_INS in theGiantsKitchen.js has Floor 13's until then", 15: "night/db-monsters brings its kinds; STAND_INS in doubleBooked.js has Floor 12's until then" },
  people: { 15: 'night/db-people brings it' },
});

/**
 * What a table says of each floor. `ask(floor)` is true for an entry, false for none, or says what is
 * missing; one that throws is missing too. `except` has the floors that are to have none, and why.
 */
function everyFloor(table, ask, except = {}) {
  test(`${table} has every floor`, async () => {
    const wrong = [];
    for (const floor of NUMBERS) {
      let found;
      try {
        found = await ask(floor);
      } catch (error) {
        found = error.message;
      }
      const excepted = Object.hasOwn(except, floor);
      if (excepted && found === true) wrong.push(`${table}: Floor ${floor} is down as an exception (${except[floor]}), and has an entry`);
      if (!excepted && found !== true) wrong.push(`${table}: nothing for Floor ${floor}${found ? ` (${found})` : ''}`);
    }
    for (const floor of Object.keys(except)) if (!NUMBERS.includes(Number(floor))) wrong.push(`${table}: there is no Floor ${floor} to be an exception`);
    assert.ok(wrong.length === 0, `\n${wrong.join('\n')}`);
  });
}

// What reads these is loaded as it is asked, and not above: the monsters cannot be put together
// without a row of MONSTER_TUNING, and would take this file with them before it could say so.
const from = (path) => import(`../../src/${path}`);
const content = () => from('game/content/index.js');

// ---- Monsters ------------------------------------------------------------------

everyFloor('MONSTER_TUNING.FLOORS', (floor) => {
  const { health, damage, helps, boss } = MONSTER_TUNING.FLOORS[floor];
  return [health, damage, helps, boss.health, boss.damage].every((value) => value > 0);
});

everyFloor('LIVE_MONSTERS (the list of kinds in monsters.js)', async (floor) => {
  const { monstersOfFloor } = await from('game/content/live/monsters.js');
  const kinds = monstersOfFloor(floor);
  return kinds.some(({ boss }) => boss) && kinds.some(({ boss }) => !boss);
}, TO_COME.monsters);

everyFloor('RIDER_TUNING.rooms', async (floor) => {
  const { RIDER_TUNING } = await from('game/content/live/riders.js');
  const [least, most] = RIDER_TUNING.rooms[floor];
  return least > 0 && most >= least;
}, GANGS);

// ---- Segments ------------------------------------------------------------------

/**
 * These step: what a floor has holds until the next that is named, so a floor may be left out. The
 * floors they step at, so that one that goes missing is noticed. The first has to be Floor 1.
 */
const STEPS = {
  'wager.count': [1, 2, 5],
  'wager.seconds': [1, 2, 5],
  'hold.wave': [1],
  'hold.most': [1, 2],
  'delivery.wave': [1, 4],
  'delivery.most': [1, 4, 5],
};

const isByFloor = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).length > 0 && Object.keys(value).every((key) => /^\d+$/.test(key));

/** Every table by floor in here, as [path, table], however deep. */
const tablesIn = (value, path = []) => {
  if (isByFloor(value)) return [[path.join('.'), value]];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, each]) => tablesIn(each, [...path, key]));
};

const SEGMENT_TABLES = tablesIn(SEGMENT_TUNING);

// Those that pay or hurt would go on as the floor before: byFloor has an answer for any floor.
for (const [path, table] of SEGMENT_TABLES.filter(([each]) => !Object.hasOwn(STEPS, each))) {
  everyFloor(`SEGMENT_TUNING.${path}`, (floor) => Object.hasOwn(table, floor), GANGS);
}

test('SEGMENT_TUNING has the tables that step, and they step where they did', () => {
  const tables = Object.fromEntries(SEGMENT_TABLES);
  for (const [path, floors] of Object.entries(STEPS)) {
    assert.deepEqual(Object.keys(tables[path] ?? {}).map(Number), floors, `SEGMENT_TUNING.${path} steps at other floors than STEPS has`);
    assert.equal(floors[0], 1);
  }
});

everyFloor('SEGMENTS (one for each floor of a run, and no two the same)', async (floor) => {
  const { segmentsOf } = await from('game/segments.js');
  return SEEDS.every((seed) => segmentsOf(seed)[floor]) || 'segmentsOf draws none: `after` leaves it out, or the floors before it have them all';
}, GANGS);

// ---- Gear, the shop and what is given ------------------------------------------

everyFloor('BOSS_GEAR', async (floor) => {
  const { BOSS_GEAR } = await from('game/content/live/buildGear.js');
  const { piecesOf } = await from('game/gearFit.js');
  const roles = new Set(dungeonOf(floor).rooms.map(({ role }) => role));
  const missing = ['key', 'home', 'outpost', 'exit'].filter((role) => roles.has(role) && !(piecesOf(floor, BOSS_GEAR[floor][role]).length > 0));
  return missing.length === 0 || `no gear for the room that is its ${missing.join(' or ')}`;
}, { 1: 'its rooms and bosses give what FLOOR_GEAR and ARMS say' });

test('FLOOR_GEAR and ARMS, which only the first floors have, have them', async () => {
  const { FLOOR_GEAR } = await from('game/content/live/floorGear.js');
  const { ARMS } = await from('game/content/live/earlyArms.js');
  const { armsOf } = await from('game/arms.js');
  for (const pool of ['room', 'key', 'exit', 'shop']) assert.ok(FLOOR_GEAR[1]?.[pool]?.length > 0, `FLOOR_GEAR: no ${pool} for Floor 1`);
  assert.ok(armsOf('every floor', 1), 'ARMS: no weapons to deal for Floor 1');
  assert.ok(ARMS[2]?.shop?.length > 0, 'ARMS: nothing for the shop of Floor 2');
});

everyFloor('BUILD_GEAR (gear that makes a way of playing)', async (floor) => {
  const { BUILD_GEAR } = await from('game/content/live/buildGear.js');
  return Object.values(BUILD_GEAR).some((gear) => gear.floor === floor && gear.rarity !== 'epic');
}, { 1: 'nobody has a class there, and it is for classes', ...TO_COME.people });

everyFloor('SHOPS', async (floor) => {
  const { SHOPS } = await content();
  const { shopStock } = await from('game/shop.js');
  const { items, gear } = shopStock(floor);
  return Object.hasOwn(SHOPS, floor) && SHOPS[floor].floor === floor && items.length > 0 && gear.length > 0;
});

/** ASKS in shop.js is asked as a buyer asks it: what a piece of the floor costs, against its price. */
everyFloor('ASKS (how much more than its price a shop asks for gear)', async (floor) => {
  const { GEAR } = await content();
  const { priceFor } = await from('game/shop.js');
  const [piece] = Object.values(GEAR).filter((gear) => gear.floor === floor && gear.price > 0);
  if (!piece) return 'there is no gear of it with a price';
  return priceFor({ derived: { stats: { charm: 5 }, priceMult: 1 } }, piece) > piece.price || 'its gear goes at the plain price';
}, { 1: 'its rooms do not pay enough for more', ...TO_COME.people });

/** HARDSHIP.heal steps, and what it steps to is the plain heal of the floor's own shop. */
everyFloor('HARDSHIP.heal', async (floor) => {
  const { HARDSHIP } = await from('game/hardship.js');
  const { shopStock } = await from('game/shop.js');
  const heal = byFloor(HARDSHIP.heal, floor);
  return shopStock(floor).items.includes(heal) || `it gives ${heal}, which the floor's shop has not`;
});

// ---- People --------------------------------------------------------------------

everyFloor('people (somebody on the map to talk to)', (floor) => dungeonOf(floor).speakers.some(({ kind }) => kind === 'person'));

const ONLY_LINES = 'its people have lines to say and nothing to ask';
everyFloor('FAVOURS', async (floor) => {
  const { FAVOURS } = await from('game/content/live/people/index.js');
  return Object.values(FAVOURS).some((favour) => favour.floor === floor);
}, { 4: ONLY_LINES, 5: ONLY_LINES, 7: ONLY_LINES, ...TO_COME.people });

// ---- What is seen and heard ----------------------------------------------------

everyFloor('the songs (FLOORS in songs.js)', async (floor) => {
  const { SONG_FLOORS, songsOf } = await from('audio/songs.js');
  if (!SONG_FLOORS.includes(floor)) return 'the office\'s play in place of its own';
  const { floor: piece, boss } = songsOf(floor);
  return Boolean(piece && boss);
});

/** A page with just enough to it for the title's nodes. */
const fakePage = () => ({
  createElement: (tag) => ({
    tag, dataset: {}, children: [],
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; },
  }),
});

everyFloor('the line under a floor\'s title (FEET in floorTitle.js)', async (floor) => {
  const { createFloorTitle } = await from('shell/floorTitle.js');
  const before = globalThis.document;
  globalThis.document = fakePage();
  try {
    const parent = globalThis.document.createElement('main');
    createFloorTitle(parent).show(floor, 0);
    const line = parent.children[0].children.find(({ tag }) => tag === 'em');
    return line.children.join('').length > 0;
  } finally {
    globalThis.document = before;
  }
});

everyFloor('LOOKS in floorLooks.js, by the theme\'s look', async (floor) => {
  const { lookOf } = await from('render/floorLooks.js');
  return lookOf(FLOORS[floor].theme) !== lookOf({ look: 'none' }) || 'it is drawn as the bare dungeon';
});

for (const [table, thing] of [['DOORS', (fixtures) => fixtures.door(2)], ['STAIRS', (fixtures) => fixtures.stairs()]]) {
  everyFloor(`${table} in fixtures.js, by the theme's look`, async (floor) => {
    const { fixturesOf } = await from('render/fixtures.js');
    return Boolean(thing(fixturesOf(FLOORS[floor].theme.look)).solid);
  });
}

everyFloor('PAINTS in gateView.js, by the theme\'s look', async (floor) => {
  const [{ GateView }, THREE] = await Promise.all([from('render/gateView.js'), import('three')]);
  // Only a shutter is painted by the floor: on open ground a gate is a line of barriers.
  const shortcuts = dungeonOf(floor).shortcuts.map((each) => ({ ...each, doors: each.doors.filter(({ edge }) => !edge) }));
  if (shortcuts.every(({ doors }) => doors.length === 0)) return true;
  const paintOf = (look) => {
    const colors = [];
    new GateView({ scene: new THREE.Scene(), shortcuts, look }).group.traverse(({ geometry }) => {
      if (geometry?.attributes.color) colors.push(...geometry.attributes.color.array);
    });
    return colors.join();
  };
  return paintOf(FLOORS[floor].theme.look) !== paintOf('none') || 'its shutters are painted as the office\'s';
}, { 1: 'the paint of the office is what every other falls back on' });

everyFloor('LIFE in floorLife.js, by the theme\'s look', async (floor) => {
  const [{ FloorLife }, THREE] = await Promise.all([from('render/floorLife.js'), import('three')]);
  return new FloorLife({ scene: new THREE.Scene(), dungeon: dungeonOf(floor) }).kinds.length > 0;
}, FIRST_TWO);

everyFloor('LOOKS in hallLights.js, by the theme\'s look', async (floor) => {
  const [{ HallLights }, THREE] = await Promise.all([from('render/hallLights.js'), import('three')]);
  return new HallLights({ scene: new THREE.Scene(), dungeon: dungeonOf(floor), materials: { getBasic: () => new THREE.MeshBasicMaterial() } }).lights.length > 0;
}, { ...FIRST_TWO, 12: 'it is out of doors, and the lamps round its greens say what is won', 15: 'it is out of doors, and the posts round its places say whose they are' });

everyFloor('PLACES in audio/scene.js, by the theme\'s look', async (floor) => {
  const { placeScene } = await from('audio/scene.js');
  const nowhere = { local: () => ({ body: { x: -999, z: -999 } }) };
  return placeScene({ game: nowhere, floor: { dungeon: dungeonOf(floor) } }).level > 0;
}, FIRST_TWO);
