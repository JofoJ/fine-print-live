// The few words under a boss's bar for a move that is unlike the rest.

import test from 'node:test';
import assert from 'node:assert/strict';

import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { hintFor } from '../../src/shell/bossHint.js';
import { duel, windUp } from './monsterHelpers.mjs';

const moves = Object.values(LIVE_MONSTERS).flatMap((live) => live.moves.map((move) => ({ live, move })));

test('every move that can be stopped says so, and a hint fits on one line', () => {
  for (const { live, move } of moves) {
    if (move.breakable) assert.ok(move.hint, move.id);
    if (move.hint) assert.ok(move.hint.length <= 48 && !move.hint.endsWith('.'), move.id);
  }
});

test('the hint is up while the bell winds up, and its bar empties as she is hurt', () => {
  const { sim, body, enemy } = duel('head_librarian', { gap: 3 });
  assert.equal(hintFor([enemy]), null);
  windUp(sim, enemy, 'closing_time');
  const { text, left } = hintFor([enemy]);
  assert.match(text, /stop the bell/);
  assert.ok(left > 0.999);
  const { share } = LIVE_MONSTERS.head_librarian.moves.find(({ id }) => id === 'closing_time').breakable;
  enemy.hp -= share * enemy.maxHp * 0.5;
  assert.ok(Math.abs(hintFor([enemy]).left - 0.5) < 0.01);
  sim.combat.hurt(enemy, { amount: 1e4 * share, type: 'sharp', x: 0, z: 1, source: body, bypassGuard: true });
  for (let i = 0; i < 5 && enemy.state === 'windup'; i += 1) sim.game.step();
  assert.equal(hintFor([enemy]), null, 'gone once it is stopped');
});

test('one who is no boss has its hint too, and a boss goes before it', () => {
  const { sim, enemy } = duel('misfiled_turnip', { gap: 3 });
  windUp(sim, enemy, 'full_scream');
  assert.match(hintFor([enemy]).text, /scream/);
  const { sim: other, enemy: boss } = duel('autopilot', { gap: 3 });
  windUp(other, boss, 'brace_for_impact');
  assert.equal(hintFor([enemy, boss]).text, 'Stand close to it');
});

test('one that cannot be stopped has no bar', () => {
  const { sim, enemy } = duel('autopilot', { gap: 3 });
  windUp(sim, enemy, 'brace_for_impact');
  assert.deepEqual(hintFor([enemy]), { text: 'Stand close to it', left: null });
});
