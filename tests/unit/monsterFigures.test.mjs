// Every monster of the three floors has a model of its own, on the floor and of a sensible size.

import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { FIGURE_NAMES, buildFigure } from '../../src/render/monsterFigures.js';

for (const kind of Object.keys(LIVE_MONSTERS)) {
  test(`${kind} has a model`, () => {
    assert.ok(FIGURE_NAMES.includes(kind));
    const { solid, folded } = buildFigure(kind);
    for (const shape of [solid, folded].filter(Boolean)) {
      shape.computeBoundingBox();
      const { min, max } = shape.boundingBox;
      assert.ok(min.y > -0.1 && max.y < 3, `${min.y} to ${max.y}`);
      assert.ok(max.x - min.x < 2.2 && max.z - min.z < 2.2);
    }
    assert.equal(Boolean(folded), Boolean(LIVE_MONSTERS[kind].folds));
  });
}
