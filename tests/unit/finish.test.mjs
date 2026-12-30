import test from 'node:test';
import assert from 'node:assert/strict';
import { conquests } from '../../src/shell/finish.js';

test('the finish lists the bosses beaten this run by floor, and no others', () => {
  assert.deepEqual(conquests(new Map()), []);
  assert.deepEqual(conquests(new Map([[3, 'The Ringmaster'], [1, 'The Regional Manager']])), [
    { floor: 'Floor 1: Orientation', boss: 'The Regional Manager' },
    { floor: 'Floor 3: The Fairgrounds', boss: 'The Ringmaster' },
  ]);
});
