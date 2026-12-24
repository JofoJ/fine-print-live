import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertPlainData, buildContent } from '../../scripts/copy-content.mjs';

const COPIED = fileURLToPath(new URL('../../src/game/content/copied/', import.meta.url));
const FILES = [
  'achievements', 'classes', 'companions', 'departments', 'encounters', 'gear', 'items', 'knacks',
  'monsters', 'parcels', 'perks', 'races', 'shops', 'skills', 'source', 'views',
].map((name) => `${name}.js`);

const read = (file) => readFileSync(join(COPIED, file), 'utf8');

/** Every export of every copied file, by name. */
async function tables() {
  const modules = await Promise.all(FILES.map((file) => import(`../../src/game/content/copied/${file}`)));
  return Object.assign({}, ...modules);
}

test('every copied file is one export of plain data', () => {
  assert.deepEqual(readdirSync(COPIED).sort(), [...FILES].sort());
  for (const file of FILES) {
    const code = read(file).split('\n').filter((line) => !line.startsWith('//')).join('\n');
    const match = /^export const [A-Z_]+ = ([\s\S]*);\n$/.exec(code);
    assert.ok(match, `${file} is not a single export`);
    assert.doesNotThrow(() => JSON.parse(match[1]), `${file} is not JSON`);
  }
});

test("the tables have the main game's counts", async () => {
  const content = await tables();
  const counts = {
    RACES: 25, CLASSES: 25, DEPTS: 5, PERKS: 86, KNACKS: 25, SKILLS: 341, ITEMS: 66, GEAR: 60, MONSTERS: 38,
    ENCOUNTERS: 44, PARCELS: 6, ACHIEVEMENTS: 31, SHOPS: 3, COMPANIONS: 1,
  };
  const found = Object.fromEntries(Object.keys(counts).map((name) => [name, Object.keys(content[name]).length]));
  assert.deepEqual(found, counts);
  assert.match(content.SOURCE.commit, /^[0-9a-f]{40}$/);
  assert.deepEqual(Object.keys(content.COMPANIONS), ['gary']);
  assert.ok(Object.values(content.ENCOUNTERS).every((encounter) => [1, 2, 3].includes(encounter.floor)));
  assert.deepEqual(
    Object.keys(content.VIEWS).filter((name) => !/^(VIEWS_|SPONSOR_|EXPOSURE_VIEWS|CHARM_VIEWS_STEP|CLOSE_CALL_PCT$)/.test(name)),
    [],
  );
  assert.ok(Object.values(content.VIEWS).flat().every(Number.isFinite));
  for (const name of ['VIEWS_KILL', 'SPONSOR_MILESTONES', 'EXPOSURE_VIEWS', 'CHARM_VIEWS_STEP', 'CLOSE_CALL_PCT']) {
    assert.ok(name in content.VIEWS, name);
  }
});

test('every id a copied record refers to exists', async () => {
  const content = await tables();
  const { RACES, CLASSES, DEPTS, PERKS, KNACKS, SKILLS, ITEMS, GEAR, MONSTERS } = content;
  const { ENCOUNTERS, PARCELS, ACHIEVEMENTS, SHOPS, COMPANIONS } = content;
  const missing = [];
  const need = (table, id, from) => {
    if (!Object.hasOwn(table, id)) missing.push(`${from} -> ${id}`);
  };

  for (const table of [RACES, CLASSES, DEPTS, PERKS, KNACKS, SKILLS, ITEMS, GEAR, MONSTERS, ENCOUNTERS, PARCELS, ACHIEVEMENTS, COMPANIONS]) {
    for (const [key, record] of Object.entries(table)) assert.equal(record.id, key);
  }
  for (const race of Object.values(RACES)) {
    need(PERKS, race.perk, race.id);
    need(KNACKS, race.knack, race.id);
  }
  for (const cls of Object.values(CLASSES)) {
    need(DEPTS, cls.dept, cls.id);
    need(PERKS, cls.perk, cls.id);
    need(PERKS, cls.promotion, cls.id);
    assert.equal(cls.skills.length, 8, cls.id);
    for (const id of cls.skills) {
      need(SKILLS, id, cls.id);
      assert.equal(SKILLS[id]?.cls, cls.id, `${id} belongs to ${cls.id}`);
    }
  }
  for (const skill of Object.values(SKILLS)) if (skill.cls) need(CLASSES, skill.cls, skill.id);
  for (const gear of Object.values(GEAR)) {
    if (gear.perk) need(PERKS, gear.perk, gear.id);
    if (gear.skill) need(SKILLS, gear.skill, gear.id);
    for (const id of Object.keys(gear.skillLevels ?? {})) need(SKILLS, id, gear.id);
  }
  for (const item of Object.values(ITEMS)) if (item.teaches) need(SKILLS, item.teaches, item.id);
  for (const encounter of Object.values(ENCOUNTERS)) {
    for (const id of encounter.monsters) need(MONSTERS, id, encounter.id);
    if (encounter.parcel) need(PARCELS, encounter.parcel, encounter.id);
  }
  for (const monster of Object.values(MONSTERS)) {
    for (const id of [...monster.skills, ...(monster.pattern ?? [])]) need(SKILLS, id, monster.id);
    for (const drop of monster.drops) need(ITEMS, drop.item, monster.id);
    for (const drop of monster.gearDrops ?? []) need(GEAR, drop.gear, monster.id);
  }
  for (const parcel of Object.values(PARCELS)) {
    for (const entry of parcel.table) need(ITEMS, entry.item, parcel.id);
  }
  for (const [floor, shop] of Object.entries(SHOPS)) {
    for (const id of shop.items) need(ITEMS, id, `shop ${floor}`);
    for (const id of shop.gear) need(GEAR, id, `shop ${floor}`);
  }
  for (const achievement of Object.values(ACHIEVEMENTS)) need(PARCELS, achievement.parcel, achievement.id);
  for (const id of COMPANIONS.gary.skills) need(SKILLS, id, 'gary');

  assert.deepEqual(missing, []);
});

test('a table holding a function or undefined is refused', () => {
  assert.doesNotThrow(() => assertPlainData({ a: [1, 'two', false, null] }, 'T'));
  assert.throws(() => assertPlainData({ a: { use: () => {} } }, 'T'), /T\.a\.use is not plain data/);
  assert.throws(() => assertPlainData({ a: [undefined] }, 'T'), /T\.a\.0 is not plain data/);
});

/** Why the copy cannot be compared with the main game here, or false when it can. */
async function cannotCompare() {
  const checkout = process.env.FINE_PRINT_CHECKOUT;
  if (!checkout) return 'set FINE_PRINT_CHECKOUT to a checkout of the main game';
  const { SOURCE } = await import('../../src/game/content/copied/source.js');
  const head = execFileSync('git', ['--no-optional-locks', '-C', checkout, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  return head === SOURCE.commit ? false : `the checkout is at ${head}, the copy at ${SOURCE.commit}`;
}

test('the copy is what the main game says', { skip: await cannotCompare().catch(() => false) }, async () => {
  const checkout = process.env.FINE_PRINT_CHECKOUT;
  const first = await buildContent(checkout);
  const second = await buildContent(checkout);
  assert.deepEqual(second, first);
  assert.deepEqual(Object.keys(first).sort(), [...FILES].sort());
  for (const file of FILES) assert.equal(read(file), first[file], file);
});
