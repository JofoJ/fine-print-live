import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../../src/core/events.js';
import { AudienceHud, audienceResults, countText } from '../../src/render/audienceHud.js';

const stateWith = (audience = {}, rest = {}) => ({
  localId: 'c1',
  rooms: [{ id: 0 }],
  contestants: [{
    id: 'c1', audience: { viewers: 200, resting: 200, subscribers: 0, pending: 0, peak: 200, ...audience },
  }],
  ...rest,
});
function makeHud() {
  const game = { events: new EventBus(), tick: 0, time: 0, localId: 'c1' };
  const hud = new AudienceHud({ game });
  const tell = (kind, gained, id = 'c1') => game.events.emit('highlight', { id, kind, gained });
  const at = (tick) => Object.assign(game, { tick, time: tick / 60 });
  return { game, hud, tell, at };
}

test('large numbers have commas', () => {
  assert.deepEqual([0, 999.6, 1284.4, 1234567].map(countText), ['0', '1,000', '1,284', '1,234,567']);
});

test('the count, the following, and what the room is holding', () => {
  const { hud } = makeHud();
  const { lines } = hud.readout(stateWith({ viewers: 1284.4, subscribers: 168, pending: 22.4 }));
  assert.deepEqual(lines, ['VIEWERS 1,284', 'SUBSCRIBERS 168 +22']);
  assert.deepEqual(hud.readout(stateWith({ pending: 0.4 })).lines, ['VIEWERS 200', 'SUBSCRIBERS 0']);
});

test('nothing is shown where nobody watches', () => {
  const { hud } = makeHud();
  assert.equal(hud.readout(stateWith({}, { rooms: [] })), null);
  assert.equal(hud.readout(stateWith({}, { contestants: [] })), null);
});

test('the arrow says which way the count is going, and rests with it', () => {
  const { hud, at } = makeHud();
  const trend = (tick, viewers) => {
    at(tick);
    return hud.readout(stateWith({ viewers })).trend;
  };
  assert.equal(trend(0, 200), 0);
  assert.equal(trend(30, 400), 1);
  assert.equal(trend(31, 401), 1, 'held between looks');
  assert.equal(trend(60, 300), -1);
  assert.equal(trend(90, 300.2), 0);
});

test('what one blow did is one line, under its best name', () => {
  const { hud, tell, at } = makeHud();
  at(10);
  tell('kill', 5);
  tell('first', 25);
  tell('overkill', 10);
  at(12);
  tell('kill', 0.2);
  assert.deepEqual(hud.readout(stateWith()).highlights, ['KILL +1', 'FIRST OF ITS KIND +40']);
  at(12 + 60 * 3);
  assert.deepEqual(hud.readout(stateWith()).highlights, []);
});

test('three highlights at most, the newest first, and only the local contestant\'s', () => {
  const { hud, tell, at } = makeHud();
  for (const [tick, kind] of [[1, 'kill'], [2, 'combo'], [3, 'overkill'], [4, 'closeCall']]) {
    at(tick);
    tell(kind, 3);
  }
  tell('death', 9, 'c2');
  assert.deepEqual(hud.readout(stateWith()).highlights, ['CLOSE CALL +3', 'OVERKILL +3', 'COMBO +3']);
  hud.clear();
  assert.deepEqual(hud.readout(stateWith()).highlights, []);
});

test('the results card says who stayed and how many came', () => {
  assert.deepEqual(audienceResults(stateWith({ subscribers: 1167, peak: 4254.3 })), ['SUBSCRIBERS 1,167', 'MOST WATCHED 4,254']);
});
