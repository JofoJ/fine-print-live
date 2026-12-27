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

test('a text that is pushed off the top of the screen finds its place, and the page goes on', () => {
  // These froze the game: worked out in fractions, the place just over another still seemed to touch it.
  const room = new TextRoom();
  room.taken = [
    { left: 211.04074529044124, right: 269.04074529044124, top: 95.97837457070125, bottom: 113.97837457070125 },
    { left: 208.03798128771342, right: 350.0379812877134, top: -11.613611587077237, bottom: 60.38638841292276 },
  ];
  assert.equal(room.place({ x: 325.272366237034, top: 60.56305866677097, width: 154, height: 54 }), -11.613611587077237 - 2 - 54);
  assert.ok(apart(room.taken));
});

test('a door sign stays where it is, and the name of a machine under it moves clear', () => {
  const room = new TextRoom();
  room.reserve({ left: 100, top: 200, width: 180, height: 50 });
  assert.equal(room.place({ x: 190, top: 210, width: 90, height: 16 }), 200 - 2 - 16);
  assert.ok(apart(room.taken));
});
