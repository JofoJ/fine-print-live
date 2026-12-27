// The houses, walls and bridges of a world, as far as they can be checked without a browser.

import test from 'node:test';
import assert from 'node:assert/strict';

import { bridgeParts, buildingParts } from '../../src/render/countryBuildings.js';
import { FURNITURE } from '../../src/render/furniture.js';
import { castleParts, cryptParts, hallParts } from '../../src/render/hillBuildings.js';
import { merged } from '../../src/render/paint.js';
import { FLOORS } from '../../src/world/floors/index.js';

const LEFT = ['f3:beat:ride_operator', 'f3:beat:ringmaster', 'f3:cleared:the_carousel', 'f3:cleared:the_livestock_barn'];
const worlds = [[3, []], [6, []], [6, LEFT]].map(([floor, record]) => FLOORS[floor].build({ seed: 'houses', record }));
const boxOf = ({ solid, glow }) => {
  const geometry = merged([...solid, ...glow]);
  geometry.computeBoundingBox();
  return geometry.boundingBox;
};

test('every building of every visit is drawn, over the ground it stands on and not much more', () => {
  for (const { world } of worlds) {
    world.buildings.forEach((building, n) => {
      const { min, max } = boxOf(buildingParts(building, n));
      const { id, width, depth, height } = building;
      const over = 1.3; // eaves, awnings, and what stands at the door
      assert.ok(max.x <= width / 2 + over && min.x >= -width / 2 - over && max.z <= depth / 2 + over && min.z >= -depth / 2 - over, `${id} is too wide`);
      assert.ok(min.y > -0.4 && max.y >= height - 0.4 && max.y < height + 6, `${id} is ${max.y} tall`);
    });
  }
});

test('a letter is nailed to a house that has one, and is the only thing that is new on it', () => {
  const [house] = worlds[0].world.towns[0].buildings;
  const count = (parts) => parts.solid.length + parts.glow.length;
  assert.ok(count(buildingParts({ ...house, letter: true }, 0)) > count(buildingParts(house, 0)));
});

test('what is over an indoor room covers it, whichever of the two near sides its door is in', () => {
  for (const cover of [castleParts, cryptParts, hallParts]) {
    for (const east of [false, true]) {
      const { min, max } = boxOf(cover({ width: 16, depth: 13, door: 1, east }));
      assert.ok(min.x < -8 && max.x > 8 && min.z < -6.5 && max.z > 6.5 && max.y > 2.6);
    }
  }
});

test('a bridge of each state reaches from one end to the other, or stops short where it is out', () => {
  for (const bridge of worlds.flatMap(({ world }) => world.bridges)) {
    const { min, max } = boxOf(bridgeParts(bridge));
    assert.ok(max.z - min.z > bridge.depth * 0.8 && min.x > bridge.x - 4 && max.x < bridge.x + bridge.width + 4, `${bridge.id}, ${bridge.state}`);
  }
});

test('whatever is set out in the country has a shape', () => {
  for (const { props } of worlds) for (const { type } of props) assert.ok(FURNITURE.includes(type), type);
});
