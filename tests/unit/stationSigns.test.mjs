// What stands over the machines of a safe room, and what E does to the thing at hand.

import test from 'node:test';
import assert from 'node:assert/strict';

import { contractSigns, offerSigns, keptInView, pressHint, stationSigns, waitingFor } from '../../src/render/hud/stationSigns.js';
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

test('a door out of a season says what it pays, and at hand, what signing it takes', () => {
  const contracts = [{ monsters: ['intern'], reward: { kind: 'gold', amount: 40 } }, { monsters: ['chair'], reward: { kind: 'first_aid' } }];
  const doorOf = (id, contract, more = {}) => ({ id, kind: 'door', way: 'out', contract, x: id * 5, z: 0, barred: false, collider: {}, ...more });
  const doors = [doorOf(0, 0), doorOf(1, 1), { id: 2, kind: 'door', way: 'in', barred: true, collider: {} }];
  const words = (options) => contractSigns({ doors, contracts, ...options }).map(({ lines }) => lines[0].text);
  assert.deepEqual(words(), ['40 GOLD', 'FIRST AID']);
  assert.deepEqual(words({ atHand: doors[1] }), ['40 GOLD']);
  assert.deepEqual(contractSigns({ doors: [doorOf(0, 0, { barred: true }), doorOf(1, null)], contracts }), []);
  assert.equal(pressHint(doors[1], { contracts }), 'E  SIGN: FIRST AID');
  assert.equal(pressHint(doorOf(0, null), { contracts }), 'E  FINISH THE RUN');
});

test('a label that is kept in view stays where it is on the screen, and comes to the edge, with an arrow, off it', () => {
  const lines = [{ text: '40 GOLD', color: '#fff' }];
  assert.deepEqual(keptInView({ x: 0.5, y: 0.5, lines }), { x: 0.5, y: 0.5, lines });
  const { x, y, lines: [{ text }] } = keptInView({ x: -3, y: 1.4, lines });
  assert.ok(x > 0 && x < 0.15 && y > 0.7 && y < 0.8);
  assert.equal(text, '← 40 GOLD');
  assert.equal(keptInView({ x: 1.2, y: 0.4, lines }).lines[0].text, '40 GOLD →');
});

test('a sponsor is on a door with what they are about, and over their desk until it is at hand', () => {
  const contracts = [{ monsters: ['intern'], reward: { kind: 'addendum', sponsor: 'vex' } }, { monsters: ['chair'], reward: { kind: 'upgrade' } }];
  const doors = contracts.map((_, contract) => ({ id: contract, kind: 'door', way: 'out', contract, x: 0, z: 0, barred: false, collider: {} }));
  assert.deepEqual(contractSigns({ doors, contracts }).map(({ lines, pays }) => [lines.at(-1).text, pays.kind]), [['VEX HALLORAN', 'addendum'], ['UPGRADE', 'upgrade']]);
  const [signed] = contractSigns({ doors, contracts: contracts.map((contract) => ({ ...contract, clause: 'haste' })) });
  assert.deepEqual(signed.lines.map(({ text }) => text), ['FINE PRINT', 'DODGES AND CRITS', 'VEX HALLORAN'], 'from the bottom up');
  const kept = keptInView({ ...signed, x: 2, y: 0 });
  assert.deepEqual([kept.lines.at(-1).text, kept.pays.sponsor], ['VEX HALLORAN →', 'vex']);
  assert.ok(kept.y > keptInView({ x: 2, y: 0, lines: [{ text: 'GOLD' }] }).y, 'a taller sign stays further under the bars');
  const desk = (from, more) => [0, 1, 2].map((i) => ({ id: `${from}${i}`, kind: 'offer', desk: true, roomId: 0, from, x: 0, z: 0, ...more }));
  const says = (offers, atHand) => offerSigns({ offers, atHand }).map(({ lines }) => lines.map(({ text }) => text));
  const offers = desk('duchess', { addendum: { id: 'old_money', rarity: 0 } });
  assert.deepEqual(says(offers), [['WATER AND LIGHTNING', 'THE DUCHESS']], 'one sign for the three');
  assert.deepEqual(says(offers, offers[2]), []);
  assert.deepEqual([says(desk(null, { skillId: 'bulwark' }))[0][1], says(desk(null, { addendum: { id: 'recoil', rarity: 1 } }))[0][1]], ['COACHING', 'UPGRADE']);
  assert.deepEqual(says([{ id: 'c', kind: 'offer', gearId: 'dull_dagger', x: 4, z: 0 }]), []);
});

test('a stall that is shut has no name over it', () => {
  const stall = { station: 'shop', roomId: 0, x: 0, z: 0, closed: true };
  assert.deepEqual(stationSigns({ stations: [stall], roomId: 0, sheet: sheet() }), []);
  assert.deepEqual(words(stationSigns({ stations: [{ ...stall, closed: false }], roomId: 0, sheet: sheet() })), [['SHOP']]);
});
