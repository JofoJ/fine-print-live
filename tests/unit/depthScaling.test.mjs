import test from 'node:test';
import assert from 'node:assert/strict';

import { depthScaling } from '../../src/game/enemies.js';

test('depth scaling grows health, damage, crowding, corridor packs, and boss health', () => {
  const d1 = depthScaling(1);
  assert.equal(d1.hpBonus, 0);
  assert.equal(d1.damageBonus, 0);
  assert.equal(d1.extraRat, 0);
  assert.equal(d1.extraSkeleton, 0);
  assert.equal(d1.extraSlime, 0);
  assert.equal(d1.corridorPackChance, 0.62);
  assert.equal(d1.corridorRats, 1);
  assert.equal(d1.bossHpBonus, 0);

  const d4 = depthScaling(4);
  assert.equal(d4.hpBonus, 1);
  assert.equal(d4.extraRat, 1);
  assert.equal(d4.extraSkeleton, 0);
  assert.equal(d4.damageBonus, 0);

  const d6 = depthScaling(6);
  assert.equal(d6.hpBonus, 1);
  assert.equal(d6.damageBonus, 1);
  assert.equal(d6.bossHpBonus, 4);

  const d7 = depthScaling(7);
  assert.equal(d7.hpBonus, 2);
  assert.equal(d7.extraSkeleton, 1);
  assert.equal(d7.corridorRats, 2);

  const d10 = depthScaling(10);
  assert.equal(d10.hpBonus, 3);
  assert.equal(d10.damageBonus, 1);
  assert.equal(d10.extraSlime, 1);
  assert.ok(d10.corridorPackChance > d1.corridorPackChance);
  assert.ok(d10.corridorPackChance <= 0.85);

  const d12 = depthScaling(12);
  assert.equal(d12.bossHpBonus, 12);
  const d30 = depthScaling(30);
  assert.equal(d30.corridorPackChance, 0.85);
  assert.equal(d30.damageBonus, 2);
  for (let depth = 2; depth <= 30; depth += 1) {
    const prev = depthScaling(depth - 1);
    const cur = depthScaling(depth);
    assert.ok(cur.hpBonus >= prev.hpBonus);
    assert.ok(cur.damageBonus >= prev.damageBonus);
    assert.ok(cur.corridorPackChance >= prev.corridorPackChance);
  }
});
