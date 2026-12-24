// The words and numbers over a fight never lie on one another.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EventBus } from '../../src/core/events.js';
import { CombatNumbers } from '../../src/render/hud/combatNumbers.js';
import { TextRoom } from '../../src/render/hud/textRoom.js';

const apart = (list) => list.every((a, i) => list.slice(i + 1).every((b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));

test('what comes later moves up until it is clear, and one that would have to go too far has no place', () => {
  const room = new TextRoom();
  const line = { x: 100, top: 50, width: 40, height: 10 };
  assert.equal(room.place(line), 50);
  assert.ok(room.place(line) <= 40);
  assert.equal(room.place({ ...line, x: 200 }), 50, 'beside it there is room');
  assert.equal(room.place({ ...line, most: 15 }), null);
  assert.equal(room.taken.length, 3);
});

test('a heap of blows on one boss with two statuses over it can all be read, at every moment', () => {
  const events = new EventBus();
  const game = { events, time: 0, localId: 'c1', contestants: [] };
  const numbers = new CombatNumbers({ game, project: () => ({ x: 0.5, y: 0.6 }) });
  const layout = { width: 1440, height: 900, scale: 3 };
  for (const [i, more] of [{ damage: 38 }, { damage: 16, type: 'fire' }, { damage: 66, heavy: true }, { damage: 5, dot: true }, { damage: 124, crit: true }, { damage: 11 }, { damage: 11 }].entries()) {
    game.time = i * 0.06;
    events.emit('hit', { side: 'contestant', sourceId: 'c1', targetId: 'm1', kind: 'ride_operator', type: 'blunt', x: 1, z: 2, ...more });
    const room = new TextRoom();
    room.place({ x: 720, top: 330, width: 140, height: 54 }); // the two statuses
    assert.equal(numbers.placed(layout, room).length, i + 1);
    assert.ok(apart(room.taken), `after blow ${i + 1}`);
  }
});
