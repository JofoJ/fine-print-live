import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BOSS_CONFIGS,
  BOSS_ORDER,
  bossKindForDepth,
} from '../../src/game/enemies.js';

test('bosses appear every third depth and rotate through all three archetypes', () => {
  assert.equal(bossKindForDepth(1), null);
  assert.equal(bossKindForDepth(2), null);
  assert.equal(bossKindForDepth(3), 'bone-colossus');
  assert.equal(bossKindForDepth(4), null);
  assert.equal(bossKindForDepth(5), null);
  assert.equal(bossKindForDepth(6), 'flood-warden');
  assert.equal(bossKindForDepth(9), 'forge-tyrant');
  assert.equal(bossKindForDepth(12), 'bone-colossus');
  assert.equal(bossKindForDepth(15), 'flood-warden');
  assert.equal(bossKindForDepth(18), 'forge-tyrant');
  assert.deepEqual(BOSS_ORDER, ['bone-colossus', 'flood-warden', 'forge-tyrant']);
});

test('every boss has three telegraphed attacks and boss-scale stats', () => {
  for (const [kind, config] of Object.entries(BOSS_CONFIGS)) {
    assert.ok(config.name.length > 3, kind);
    assert.ok(config.hp >= 16, `${kind} hp`);
    assert.ok(config.radius >= 0.7, `${kind} radius`);
    assert.equal(config.attacks.length, 3, `${kind} attack count`);
    assert.equal(new Set(config.attacks.map((attack) => attack.name)).size, 3);
    for (const attack of config.attacks) {
      assert.ok(attack.windup >= 0.55, `${kind}.${attack.name} windup`);
      assert.ok(attack.swing > 0 && attack.recover > 0);
      assert.ok(attack.damage >= 1);
      assert.ok(attack.range >= 2.3);
      assert.ok(['radial', 'cone', 'charge'].includes(attack.type));
    }
  }
  assert.equal(BOSS_CONFIGS['flood-warden'].attacks.filter((attack) => attack.summon).length, 1);
  assert.equal(BOSS_CONFIGS['forge-tyrant'].attacks.filter((attack) => attack.type === 'charge').length, 1);
});
