import test from 'node:test';
import assert from 'node:assert/strict';

import { BOSS_CONFIGS } from '../../src/game/enemies.js';

test('every boss has three telegraphed attacks and boss-scale stats', () => {
  for (const [kind, config] of Object.entries(BOSS_CONFIGS)) {
    assert.ok(config.name.length > 3, kind);
    assert.ok(config.hp >= 160, `${kind} hp`);
    assert.ok(config.radius >= 0.7, `${kind} radius`);
    assert.equal(config.attacks.length, 3, `${kind} attack count`);
    assert.equal(new Set(config.attacks.map((attack) => attack.name)).size, 3);
    for (const attack of config.attacks) {
      assert.ok(attack.windup >= 0.55, `${kind}.${attack.name} windup`);
      assert.ok(attack.swing > 0 && attack.recover > 0);
      assert.ok(attack.damage >= 12);
      assert.ok(attack.range >= 2.3);
      assert.ok(['radial', 'cone', 'charge'].includes(attack.type));
    }
  }
  assert.equal(BOSS_CONFIGS['flood-warden'].attacks.filter((attack) => attack.summon).length, 1);
  assert.equal(BOSS_CONFIGS['forge-tyrant'].attacks.filter((attack) => attack.type === 'charge').length, 1);
});
