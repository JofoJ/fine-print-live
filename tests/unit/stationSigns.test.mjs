// What stands over the machines of a safe room, and what E does to the thing at hand.

import test from 'node:test';
import assert from 'node:assert/strict';

import { pressHint, stationSigns, waitingFor } from '../../src/render/hud/stationSigns.js';
import { newSheet } from '../../src/game/sheet.js';

const sheet = (more = {}) => ({ ...newSheet('human'), ...more });
const stations = ['cot', 'bank', 'mail'].map((station, i) => ({ station, roomId: 0, x: i * 2, z: 0 }));
const words = (signs) => signs.map(({ lines }) => lines.map(({ text }) => text));

test('each machine in the room says what it is, and none in another room does', () => {
  assert.deepEqual(words(stationSigns({ stations, roomId: 0, sheet: sheet() })), [['COT'], ['BANK'], ['MAIL SLOT']]);
  assert.deepEqual(stationSigns({ stations, roomId: 3, sheet: sheet() }), []);
});

test('one that has something for the contestant says so', () => {
  const owed = sheet({ unspent: 3, subscribers: 120, parcels: [{ id: 'p1', tier: 'standard' }], offers: [{ id: 'grubb' }] });
  assert.deepEqual(waitingFor(owed), { cot: ['3 points', 'a perk'], mail: ['1 Parcel', 'sponsors'] });
  const [cot, bank, mail] = stationSigns({ stations, roomId: 0, sheet: owed });
  assert.deepEqual(words([cot, bank, mail]), [['3 POINTS, A PERK', 'COT'], ['BANK'], ['1 PARCEL, SPONSORS', 'MAIL SLOT']]);
  assert.notEqual(cot.lines[1].color, bank.lines[0].color);
  assert.deepEqual(waitingFor(sheet()), { cot: [], mail: [] });
});

test('the machine at hand and its neighbour leave their place to the hint, which says what E does', () => {
  assert.deepEqual(words(stationSigns({ stations, roomId: 0, sheet: sheet(), atHand: stations[0] })), [['MAIL SLOT']]);
  assert.equal(pressHint({ kind: 'station', station: 'cot' }), 'E  COT: REST, SPEND POINTS');
  assert.equal(pressHint({ kind: 'door' }), 'E  OPEN');
  assert.equal(pressHint({ kind: 'chest' }), 'E  OPEN');
  assert.equal(pressHint({ kind: 'door', barred: true }), null);
  assert.equal(pressHint({ kind: 'chest', sealed: true }), null);
  assert.equal(pressHint({ kind: 'person' }), null, 'people have words of their own');
  assert.equal(pressHint(null), null);
});

test('a stall that is shut has no name over it', () => {
  const stall = { station: 'shop', roomId: 0, x: 0, z: 0, closed: true };
  assert.deepEqual(stationSigns({ stations: [stall], roomId: 0, sheet: sheet() }), []);
  assert.deepEqual(words(stationSigns({ stations: [{ ...stall, closed: false }], roomId: 0, sheet: sheet() })), [['SHOP']]);
});
