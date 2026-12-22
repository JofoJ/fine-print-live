import test from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../../src/core/events.js';
import { ProgressionSystem } from '../../src/game/progression.js';

function makeHarness(gold = 0) {
  const events = new EventBus();
  const game = { gold, hero: { potions: 0 } };
  const hero = {
    maxHp: 4,
    hp: 2,
    swordTier: 0,
    torchTier: 0,
    setSwordTier(value) { this.swordTier = value; return value; },
    setTorchTier(value) { this.torchTier = value; return 1.55 + value * 0.35; },
    getComboDamages() {
      return [1, 1, 2].map((base, step) => base + Math.floor(this.swordTier * (step === 2 ? 1.5 : 1)));
    },
  };
  const lighting = {
    tier: 0,
    setTorchPower(value) { this.tier = value; return value; },
  };
  const progression = new ProgressionSystem({ heroController: hero, game, lighting, events });
  return { events, game, hero, lighting, progression };
}

test('upgrade costs escalate, gold is deducted, and insufficient funds change nothing', () => {
  const h = makeHarness(5);
  const failed = [];
  h.events.on('purchaseFailed', (payload) => failed.push(payload));
  assert.equal(h.progression.getCost('vitality'), 25);
  assert.equal(h.progression.getCost('blade'), 20);
  assert.equal(h.progression.getCost('torch'), 20);

  const denied = h.progression.buy('blade');
  assert.equal(denied.ok, false);
  assert.equal(denied.reason, 'insufficient-gold');
  assert.equal(h.game.gold, 5);
  assert.equal(h.progression.levels.blade, 0);
  assert.equal(h.hero.swordTier, 0);
  assert.equal(failed.length, 1);

  const unknown = h.progression.buy('speed');
  assert.equal(unknown.ok, false);
  assert.equal(unknown.reason, 'unknown-track');

  h.game.gold = 200;
  const vit = h.progression.buy('vitality');
  assert.equal(vit.ok, true);
  assert.equal(vit.cost, 25);
  assert.equal(h.game.gold, 175);
  assert.equal(h.hero.maxHp, 5);
  assert.equal(h.hero.hp, 3, 'Vitality also heals one heart');
  assert.equal(h.progression.getCost('vitality'), 45);

  const blade = h.progression.buy('blade');
  assert.equal(blade.ok, true);
  assert.equal(blade.cost, 20);
  assert.equal(h.game.gold, 155);
  assert.equal(h.hero.swordTier, 1);
  assert.deepEqual(blade.effects.comboDamage, [2, 2, 3]);
  assert.equal(h.progression.getCost('blade'), 40);

  const torch = h.progression.buy('torch');
  assert.equal(torch.ok, true);
  assert.equal(torch.cost, 20);
  assert.equal(h.game.gold, 135);
  assert.equal(h.hero.torchTier, 1);
  assert.equal(h.lighting.tier, 1);
  assert.equal(torch.effects.torchRecoilRadius, 1.9);
  assert.equal(h.progression.getCost('torch'), 35);
  assert.equal(h.progression.getInfo().totalSpent, 65);
  assert.equal(h.progression.getInfo().purchases, 3);
});

test('tracks cap at level three and cannot be bought past the cap', () => {
  const h = makeHarness(999);
  assert.equal(h.progression.buy('blade').level, 1);
  assert.equal(h.progression.buy('blade').level, 2);
  const third = h.progression.buy('blade');
  assert.equal(third.level, 3);
  assert.equal(third.cost, 65);
  assert.deepEqual(third.effects.comboDamage, [4, 4, 6]);
  assert.equal(h.progression.getCost('blade'), null);

  const goldBefore = h.game.gold;
  const denied = h.progression.buy('blade');
  assert.equal(denied.ok, false);
  assert.equal(denied.reason, 'max-level');
  assert.equal(h.game.gold, goldBefore);
  assert.equal(h.progression.levels.blade, 3);
  assert.equal(h.hero.swordTier, 3);
});

test('shrine interaction auto-buys the first affordable track in priority order', () => {
  const h = makeHarness(100);
  h.events.emit('shrineInteract', {});
  assert.equal(h.progression.levels.blade, 1);
  assert.equal(h.game.gold, 80);
  h.events.emit('shrineInteract', {});
  assert.equal(h.progression.levels.blade, 2);
  assert.equal(h.game.gold, 40);
  assert.equal(h.progression.levels.torch, 0);
  h.events.emit('shrineInteract', {});
  assert.equal(h.progression.levels.torch, 1);
  assert.equal(h.game.gold, 20);
  assert.equal(h.progression.levels.vitality, 0);
  // Remaining costs: blade 65, torch 35, vitality 25; only 20 gold left.
  const none = h.progression.autoBuy();
  assert.equal(none.ok, false);
  assert.equal(none.reason, 'nothing-affordable');
  assert.equal(h.game.gold, 20);
});

test('reset clears every upgrade for a new run', () => {
  const h = makeHarness(500);
  h.progression.buy('vitality');
  h.progression.buy('blade');
  h.progression.buy('torch');
  h.hero.hp = 2;
  assert.equal(h.hero.maxHp, 5);
  assert.equal(h.hero.swordTier, 1);
  assert.equal(h.hero.torchTier, 1);
  assert.equal(h.lighting.tier, 1);

  h.progression.reset();
  assert.deepEqual(h.progression.levels, { vitality: 0, blade: 0, torch: 0 });
  assert.equal(h.hero.maxHp, 4);
  assert.equal(h.hero.hp, 2);
  assert.equal(h.hero.swordTier, 0);
  assert.equal(h.hero.torchTier, 0);
  assert.equal(h.lighting.tier, 0);
  assert.equal(h.progression.purchases, 0);
  assert.equal(h.progression.totalSpent, 0);
  assert.equal(h.progression.getCost('blade'), 20);
});
