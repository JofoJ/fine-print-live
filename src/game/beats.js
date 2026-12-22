// First-occurrence beat tracker for the attract-mode showcase and HUD/tests.
// Beats are timestamps (seconds) recorded once per run, keyed by mechanic.

export const BEAT_NAMES = Object.freeze([
  'fight',
  'damage',
  'kill',
  'combo',
  'dodge',
  'torchRecoil',
  'pickup',
  'coin',
  'chest',
  'potion',
  'potionDrunk',
  'key',
  'unlock',
  'shrine',
  'purchase',
  'descend',
  'boss',
  'death',
  'restart',
]);

export class BeatTracker {
  constructor({ game, events = game?.events } = {}) {
    if (!game) throw new Error('BeatTracker requires a game');
    this.game = game;
    this.events = events;
    this.runs = 0;
    this.initialized = false;
    this._listeners = [];
    if (this.events) this.#subscribe();
    if (this.game && !this.game.beats) this.game.beats = {};
  }

  #record(name) {
    if (!name) return;
    const beats = this.game.beats || (this.game.beats = {});
    if (beats[name] !== undefined) return;
    beats[name] = Number((this.game.time ?? 0).toFixed(2));
  }

  #on(type, handler) {
    if (!this.events) return;
    this.events.on(type, handler);
    this._listeners.push([type, handler]);
  }

  #subscribe() {
    this.#on('hit', (payload) => {
      if (payload?.source !== 'hero') return;
      this.#record('fight');
      if ((payload.comboStep ?? 0) >= 1) this.#record('combo');
    });
    this.#on('swingHit', (payload) => {
      if (payload?.hits > 0) this.#record('fight');
    });
    this.#on('heroHit', () => this.#record('damage'));
    this.#on('kill', (payload) => {
      if (payload?.kind !== 'dummy') this.#record('kill');
    });
    this.#on('dodge', () => this.#record('dodge'));
    this.#on('torchRecoil', () => this.#record('torchRecoil'));
    this.#on('coinCollected', () => {
      this.#record('pickup');
      this.#record('coin');
    });
    this.#on('potionCollected', () => {
      this.#record('pickup');
      this.#record('potion');
    });
    this.#on('potionDrunk', () => this.#record('potionDrunk'));
    this.#on('keyCollected', () => {
      this.#record('pickup');
      this.#record('key');
    });
    this.#on('chestOpened', () => this.#record('chest'));
    this.#on('doorUnlocked', () => this.#record('unlock'));
    this.#on('shrineReached', () => this.#record('shrine'));
    this.#on('upgradePurchased', () => this.#record('purchase'));
    this.#on('bossPhase', () => this.#record('boss'));
    this.#on('heroDied', () => this.#record('death'));
    this.#on('floorChanged', (payload) => {
      if ((payload?.depth ?? 1) > 1) this.#record('descend');
    });
    this.#on('runStarted', () => {
      this.runs += 1;
      this.game.beats = {};
      if (this.runs > 0) this.#record('restart');
      this.initialized = true;
    });
  }

  getInfo() {
    return {
      beats: { ...(this.game.beats ?? {}) },
      runs: this.runs,
    };
  }

  dispose() {
    for (const [type, handler] of this._listeners) this.events?.off(type, handler);
    this._listeners = [];
  }
}

export function installBeatTracker(game) {
  return new BeatTracker({ game, events: game.events });
}
