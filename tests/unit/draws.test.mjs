// A new floor changes nothing that is drawn on the floors before it: worlds saved when there were six are still played.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SEGMENTS, SEGMENT_IDS, SEGMENT_TUNING as TUNING } from '../../src/game/content/live/segments.js';
import { segmentsOf } from '../../src/game/segments.js';
import { DRAWN, SEEDS, drawsOn, segmentText } from './drawTable.mjs';

const TABLE = JSON.parse(readFileSync(new URL('./draws/floors1to6.json', import.meta.url), 'utf8'));
/** The floors of a show that goes on to the ninth, whichever of them there are yet. */
const { 10: TENTH, 11: ELEVENTH, 12: TWELFTH, 13: THIRTEENTH, 14: FOURTEENTH, 15: FIFTEENTH, ...BEFORE_TEN } = TUNING.after;
const NINE = Object.freeze({ ...BEFORE_TEN, 7: [2, 3], 8: [2, 3], 9: [2, 3] });

test('the segments of Floors 1 to 6 are what they were when there were six, whatever floors come after', () => {
  assert.deepEqual(SEGMENT_IDS.slice(0, TABLE.ids.length), TABLE.ids);
  const { 7: seventh, 8: eighth, 9: _, ...six } = NINE;
  for (const [what, after] of [['now', TUNING.after], ['six', six], ['seven', { ...six, 7: seventh }], ['six and the eighth', { ...six, 8: eighth }], ['nine', NINE], ['ten', { ...NINE, 10: TENTH }], ['eleven', { ...NINE, 10: TENTH, 11: ELEVENTH }], ['twelve', { ...NINE, 10: TENTH, 11: ELEVENTH, 12: TWELFTH }], ['thirteen', { ...NINE, 10: TENTH, 11: ELEVENTH, 12: TWELFTH, 13: THIRTEENTH }], ['fourteen', { ...NINE, 10: TENTH, 11: ELEVENTH, 12: TWELFTH, 13: THIRTEENTH, 14: FOURTEENTH }], ['fifteen', { ...NINE, 10: TENTH, 11: ELEVENTH, 12: TWELFTH, 13: THIRTEENTH, 14: FOURTEENTH, 15: FIFTEENTH }]]) {
    const other = SEEDS.filter((seed) => segmentText(segmentsOf(seed, after)) !== TABLE.segments[seed]);
    assert.deepEqual(other, [], `with ${what}`);
  }
});

test('no segment comes twice in a run of nine floors, and one more floor changes none before it', () => {
  const { 9: _, ...eight } = NINE;
  for (const seed of SEEDS) {
    const all = segmentsOf(seed, NINE);
    const ids = Object.values(all).map(({ id }) => id);
    assert.equal(new Set(ids).size, ids.length, seed);
    assert.ok(all[7] && all[8] && all[9], seed);
    assert.ok([1, 2, 3, 4, 5, 6, 7, 8].filter((floor) => SEGMENTS[all[floor]?.id]?.deal).length <= 1, seed);
    const { 9: last, ...before } = all;
    assert.deepEqual(segmentsOf(seed, eight), before, `${seed}, without ${last.id}`);
    const { 10: tenth, ...nine } = segmentsOf(seed, { ...NINE, 10: TENTH });
    assert.deepEqual(nine, all, `${seed}, with a tenth`);
    // With one on Floor 7 too, which the show has not, nine floors have them all: then one is played again.
    const before10 = Object.entries(all).filter(([, { id }]) => id === tenth.id).map(([floor]) => Number(floor));
    assert.ok(before10.length === 1 && before10[0] <= 10 - TUNING.rerun && !SEGMENTS[tenth.id].deal, `${seed}: ${tenth.id} was on Floor ${before10}`);
    const { 11: eleventh, ...ten } = segmentsOf(seed, { ...NINE, 10: TENTH, 11: ELEVENTH });
    assert.deepEqual(ten, { ...all, 10: tenth }, `${seed}, with an eleventh`);
    assert.ok(eleventh && eleventh.id !== tenth.id, seed);
    const { 12: twelfth, ...eleven } = segmentsOf(seed, { ...NINE, 10: TENTH, 11: ELEVENTH, 12: TWELFTH });
    assert.deepEqual(eleven, { ...ten, 11: eleventh }, `${seed}, with a twelfth`);
    assert.ok(twelfth && twelfth.id !== eleventh.id && twelfth.id !== tenth.id, seed);
    const { 13: thirteenth, ...twelve } = segmentsOf(seed, { ...NINE, 10: TENTH, 11: ELEVENTH, 12: TWELFTH, 13: THIRTEENTH });
    assert.deepEqual(twelve, { ...eleven, 12: twelfth }, `${seed}, with a thirteenth`);
    assert.ok(thirteenth && ![twelfth.id, eleventh.id, tenth.id].includes(thirteenth.id), seed);
    const { 14: fourteenth, ...thirteen } = segmentsOf(seed, { ...NINE, 10: TENTH, 11: ELEVENTH, 12: TWELFTH, 13: THIRTEENTH, 14: FOURTEENTH });
    assert.deepEqual(thirteen, { ...twelve, 13: thirteenth }, `${seed}, with a fourteenth`);
    assert.ok(fourteenth && ![thirteenth.id, twelfth.id, eleventh.id].includes(fourteenth.id), seed);
    const { 15: fifteenth, ...fourteen } = segmentsOf(seed, { ...NINE, 10: TENTH, 11: ELEVENTH, 12: TWELFTH, 13: THIRTEENTH, 14: FOURTEENTH, 15: FIFTEENTH });
    assert.deepEqual(fourteen, { ...thirteen, 14: fourteenth }, `${seed}, with a fifteenth`);
    assert.ok(fifteenth && ![fourteenth.id, thirteenth.id, twelfth.id].includes(fifteenth.id), seed);
  }
});

test('nothing else that Floors 1 to 6 draw has changed with the floors after them', () => {
  for (const floor of DRAWN) assert.deepEqual(drawsOn(floor), TABLE.draws[floor], `Floor ${floor}`);
});
