import test from 'node:test';
import assert from 'node:assert/strict';

import { fullLook } from '../../src/game/looks.js';
import { SAFE_STOP, seasonContestant } from '../../src/game/season.js';
import { createSim } from '../../src/game/sim.js';
import { TERM_SECONDS } from '../../src/game/term.js';
import { clockOf } from '../../src/shell/termClock.js';
import { hashSim } from '../../src/game/stateHash.js';
import { local, press, stepFor } from './helpers.mjs';

function season(term, { seed = 'term', ai = false } = {}) {
  const sim = createSim({ seed, ai, map: 'season', term, contestant: seasonContestant({ name: 'Pat', race: 'human', look: fullLook({ body: 0, color: 0 }), cls: 'bouncer' }) });
  const said = [];
  for (const type of ['termWarning', 'termLapsed']) sim.game.events.on(type, ({ seconds = 0 }) => said.push(seconds));
  return { sim, me: local(sim), said };
}
/** Nobody fights: what is lost is the clock's doing. */
const calm = (sim) => { for (const enemy of sim.floor.enemies.enemies.values()) enemy.held = true; };

test('there is no clock unless it was asked for, and then it runs with the run', () => {
  assert.equal(season(false).sim.game.season.term, null);
  const { sim } = season(true);
  calm(sim);
  stepFor(sim, 2);
  assert.ok(Math.abs(sim.game.season.term.left - (TERM_SECONDS - 2)) < 0.05);
  assert.deepEqual(sim.game.state().season.term, sim.game.season.term);
});

test('it is said twice that it runs out, and once that it has', () => {
  const { sim, said } = season(true);
  calm(sim);
  for (const left of [120.1, 30.1, 0.1]) {
    sim.game.season.term.left = left;
    stepFor(sim, 0.3);
  }
  assert.deepEqual(said, [120, 30, 0]);
});

test('once it is up each second takes 3% of maximum Health, rolling or not, and in the end the run', () => {
  const { sim, me } = season(true);
  calm(sim);
  sim.game.season.term.left = 0.01;
  sim.game.step();
  const whole = me.body.hp;
  stepFor(sim, 0.9);
  assert.equal(me.body.hp, whole, 'not before the first second is over');
  press(sim, 'dodgePressed');
  stepFor(sim, 0.2);
  assert.equal(me.body.hp, whole - Math.round(me.body.maxHp * 0.03));
  me.body.hp = 1;
  stepFor(sim, 4);
  assert.deepEqual([sim.game.gameState, sim.game.season.over.won], ['results', false]);
  const { left } = sim.game.season.term;
  stepFor(sim, 2);
  assert.equal(sim.game.season.term.left, left);
  press(sim, 'interactPressed');
  sim.game.step();
  assert.ok(sim.game.season.run === 2 && sim.game.season.term.left > TERM_SECONDS - 1, 'the next run has a whole one');
});

test('it stands still in the safe room, and the same clock is on every room', () => {
  const { sim } = season(true, { seed: 'bot0', ai: 'person' });
  let before = null;
  let inside = 0;
  for (let i = 0; i < 60 * 400 && sim.game.season.stop <= SAFE_STOP && sim.game.gameState === 'playing'; i += 1) {
    const { stop, term } = sim.game.season;
    if (stop === SAFE_STOP) {
      before ??= term.left;
      inside += 1;
      assert.equal(term.left, before);
    }
    sim.game.step();
  }
  assert.ok(inside > 60 && before < TERM_SECONDS - 30, 'it got there, with time gone');
});

test('a run against the clock replays to the same state', () => {
  const play = () => { const { sim } = season(true); sim.game.season.term.left = 1; stepFor(sim, 5); return hashSim(sim); };
  assert.equal(play(), play());
});

test('the clock reads in minutes and seconds', () => {
  assert.deepEqual([720, 61, 59.2, 0.4].map(clockOf), ['12:00', '1:01', '1:00', '0:01']);
});
