// Shrine upgrades: Vitality (more hearts), Blade (stronger, longer sword), and
// Torch (wider, brighter light and torch recoil). All purchases go through
// buy(), which validates gold and level caps before applying anything.

export const UPGRADE_TRACKS = Object.freeze({
  vitality: { name: 'Vitality', costs: [25, 45, 70], maxLevel: 3, effect: '+1 max heart, heal 1' },
  blade: { name: 'Blade', costs: [20, 40, 65], maxLevel: 3, effect: 'stronger sword, longer blade, warm aura' },
  torch: { name: 'Torch', costs: [20, 35, 55], maxLevel: 3, effect: 'brighter, wider torch pool and recoil radius' },
});

export const SHRINE_PRIORITY = Object.freeze(['blade', 'torch', 'vitality']);

export class ProgressionSystem {
  constructor({ heroController, game, lighting = null, events = null } = {}) {
    this.heroController = heroController;
    this.game = game;
    this.lighting = lighting;
    this.events = events;
    this.levels = { vitality: 0, blade: 0, torch: 0 };
    this.totalSpent = 0;
    this.purchases = 0;
    this.lastPurchase = null;

    if (events) {
      events.on('shrineInteract', (payload) => this.autoBuy('shrine', payload?.preferredUpgrade ?? null));
    }
  }

  getCost(track) {
    const definition = UPGRADE_TRACKS[track];
    if (!definition) return null;
    const level = this.levels[track] ?? 0;
    return level < definition.maxLevel ? definition.costs[level] : null;
  }

  canBuy(track, gold = this.game?.gold ?? 0) {
    const definition = UPGRADE_TRACKS[track];
    if (!definition) return false;
    const cost = this.getCost(track);
    return cost !== null && gold >= cost;
  }

  #fail(track, reason, extra = {}) {
    const result = { ok: false, track, reason, ...extra };
    this.events?.emit('purchaseFailed', result);
    return result;
  }

  #apply(track, level) {
    if (track === 'vitality') {
      this.heroController.maxHp += 1;
      this.heroController.hp = Math.min(this.heroController.maxHp, this.heroController.hp + 1);
    } else if (track === 'blade') {
      this.heroController.setSwordTier(level);
    } else if (track === 'torch') {
      this.heroController.setTorchTier(level);
      this.lighting?.setTorchPower(level);
    }
  }

  buy(track, { source = 'shrine', free = false } = {}) {
    const definition = UPGRADE_TRACKS[track];
    if (!definition) return this.#fail(track, 'unknown-track');
    const level = this.levels[track] ?? 0;
    if (level >= definition.maxLevel) {
      return this.#fail(track, 'max-level', { level, gold: this.game?.gold ?? 0 });
    }
    const cost = definition.costs[level];
    const gold = this.game?.gold ?? 0;
    if (!free && gold < cost) {
      return this.#fail(track, 'insufficient-gold', { cost, gold, level });
    }
    if (!free && this.game) this.game.gold = gold - cost;

    const nextLevel = level + 1;
    this.levels[track] = nextLevel;
    this.#apply(track, nextLevel);
    this.totalSpent += free ? 0 : cost;
    this.purchases += 1;
    this.lastPurchase = {
      track,
      level: nextLevel,
      cost: free ? 0 : cost,
      gold: this.game?.gold ?? 0,
      source,
    };
    const result = {
      ok: true,
      track,
      level: nextLevel,
      cost: free ? 0 : cost,
      gold: this.game?.gold ?? 0,
      source,
      effects: {
        maxHp: this.heroController.maxHp,
        hp: this.heroController.hp,
        swordTier: this.heroController.swordTier,
        comboDamage: this.heroController.getComboDamages(),
        torchTier: this.heroController.torchTier,
        torchRecoilRadius: typeof this.heroController.getTorchRecoilRadius === 'function'
          ? this.heroController.getTorchRecoilRadius()
          : 1.55 + this.heroController.torchTier * 0.35,
      },
    };
    this.events?.emit('upgradePurchased', result);
    return result;
  }

  /** Buy the requested track when affordable, else the highest-priority track. */
  autoBuy(source = 'shrine', preferredTrack = null) {
    if (preferredTrack && this.canBuy(preferredTrack)) {
      return this.buy(preferredTrack, { source });
    }
    for (const track of SHRINE_PRIORITY) {
      if (this.canBuy(track)) return this.buy(track, { source });
    }
    return { ok: false, reason: 'nothing-affordable', gold: this.game?.gold ?? 0 };
  }

  /** Reset all upgrades for a brand-new run. */
  reset() {
    this.levels = { vitality: 0, blade: 0, torch: 0 };
    this.totalSpent = 0;
    this.purchases = 0;
    this.lastPurchase = null;
    this.heroController.maxHp = 4;
    this.heroController.hp = Math.min(4, this.heroController.hp);
    this.heroController.setSwordTier(0);
    this.heroController.setTorchTier(0);
    this.lighting?.setTorchPower(0);
  }

  getInfo() {
    const nextCosts = {};
    for (const track of Object.keys(UPGRADE_TRACKS)) nextCosts[track] = this.getCost(track);
    return {
      levels: { ...this.levels },
      nextCosts,
      maxLevels: Object.fromEntries(Object.entries(UPGRADE_TRACKS).map(([key, value]) => [key, value.maxLevel])),
      tracks: Object.fromEntries(Object.entries(UPGRADE_TRACKS).map(([key, value]) => [key, {
        name: value.name,
        costs: [...value.costs],
        maxLevel: value.maxLevel,
        effect: value.effect,
      }])),
      totalSpent: this.totalSpent,
      purchases: this.purchases,
      lastPurchase: this.lastPurchase ? { ...this.lastPurchase } : null,
      gold: this.game?.gold ?? 0,
    };
  }
}
