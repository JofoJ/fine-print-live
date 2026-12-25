// The shake of the camera. It is the view's own and no part of the game: each player's
// screen shakes at what that player gives and takes, and not at a partner's fight.

const SETTLES = 2.6; // a full shake is over in less than half a second
const WIDTH = 0.21; // metres, at a full shake
const TAKEN = 1.35; // what is taken is felt more than what is given

export class CameraShake {
  /** `isLocal(id)` says whether an id is the contestant the camera follows. `calm` is for someone who wants no motion. */
  constructor({ events, isLocal, calm = false }) {
    this.calm = calm;
    this.level = 0;
    events.on('hit', ({ sourceId, shake = 0 }) => { if (isLocal(sourceId)) this.add(shake); });
    events.on('blocked', ({ sourceId, shake = 0 }) => { if (isLocal(sourceId)) this.add(shake * 0.5); });
    events.on('contestantHit', ({ id, shake = 0 }) => { if (isLocal(id)) this.add(shake * TAKEN); });
    events.on('bossPhase', () => this.add(0.8));
    for (const type of ['floorChanged', 'chamberChanged']) events.on(type, () => { this.level = 0; });
  }

  /** Shakes do not add up: the bigger one is what is felt. */
  add(level) {
    if (!this.calm) this.level = Math.max(this.level, Math.min(1, level));
  }

  update(dt) {
    this.level = Math.max(0, this.level - Math.max(0, dt) * SETTLES);
  }

  /** How far off the camera is now, in metres. `time` is in seconds. */
  offset(time) {
    if (this.level === 0) return { x: 0, y: 0 };
    const width = WIDTH * this.level ** 1.5;
    return {
      x: (Math.sin(time * 73.1) * 0.7 + Math.sin(time * 41.7) * 0.3) * width,
      y: (Math.cos(time * 67.3) * 0.6 + Math.sin(time * 53.9) * 0.3) * width,
    };
  }
}
