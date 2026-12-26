// Plays the music: songs.js has the notes, synth.js draws them. A floor's loops are drawn
// a few notes at a time once the floor is known, and each starts sounding when it is
// ready. The layers of a piece run in step whenever they join, so a live room only turns
// one up.

import { PARTS, songsOf } from './songs.js';
import { RATE, createLoop } from './synth.js';

/**
 * Milliseconds of drawing at a time, and between two times: a frame must not wait for it.
 * Where frames are slow already there are few turns, so each is this share of the wait.
 */
const DRAW_MS = 4;
const REST_MS = 14;
const DRAW_SHARE = 0.18;
const LONGEST_MS = 45;
const NOTES_AT_ONCE = 2;
/** How fast each change comes, as the time constant of its curve in seconds. */
const JOIN = 0.18;
const LEAVE = 0.9;
const SWAP = 0.3;
const START_IN = 0.05;
const OPEN_HZ = 16_000;
const HUSHED_HZ = 420;

export class Music {
  /** `out` is where it plays; `later(fn, ms)` calls back, and `clock()` is in milliseconds. */
  constructor({ ctx, out, later = (fn, ms) => setTimeout(fn, ms), clock = () => performance.now() }) {
    this.ctx = ctx;
    this.later = later;
    this.clock = clock;
    this.floor = null;
    this.part = null;
    this.boss = null; // the kind of the boss whose own piece is asked for
    this.guest = false; // whether somebody else's band is in the room
    this.hushed = false;
    this.playing = null; // { name, startedAt, layers: Map(layer -> { source, gain }) }
    this.buffers = {}; // 'floor:calm' -> its AudioBuffer
    this.queue = [];
    this.drawing = false;
    this.drewAt = 0; // when the last turn ended
    // A hush closes the filter: the band goes on playing, next door.
    this.door = ctx.createBiquadFilter();
    this.door.type = 'lowpass';
    this.door.frequency.value = OPEN_HZ;
    this.ducker = ctx.createGain();
    this.door.connect(this.ducker);
    this.ducker.connect(out);
  }

  /** Play what the moment asks for. Called every frame; it only acts on a change. */
  follow({ floor, part, hush, boss = null, guest = false }) {
    if (floor !== this.floor) this.#load(floor);
    if (hush !== this.hushed) {
      this.hushed = hush;
      this.door.frequency.setTargetAtTime(hush ? HUSHED_HZ : OPEN_HZ, this.ctx.currentTime, 0.12);
    }
    if (part === this.part && boss === this.boss && guest === this.guest) return;
    this.part = part;
    this.boss = boss;
    this.guest = guest;
    this.#mix();
  }

  /** Step back for a moment, so that something else is heard. */
  duck(share, seconds) {
    const now = this.ctx.currentTime;
    this.ducker.gain.setTargetAtTime(share, now, 0.015);
    this.ducker.gain.setTargetAtTime(1, now + seconds, 0.25);
  }

  #load(floor) {
    this.floor = floor;
    this.buffers = {};
    this.#fade(this.playing, SWAP);
    this.playing = null;
    const songs = songsOf(floor);
    this.queue = Object.entries(songs).flatMap(([piece, { seconds, layers }]) => (
      Object.entries(layers).map(([layer, { notes, level }]) => ({
        key: `${piece}:${layer}`, notes, seconds, rms: level, loop: null,
      }))));
    if (this.drawing) return;
    this.drawing = true;
    this.drewAt = this.clock();
    this.later(() => this.#draw(), 0);
  }

  #draw() {
    const now = this.clock();
    const until = now + Math.max(DRAW_MS, Math.min(LONGEST_MS, (now - this.drewAt) * DRAW_SHARE));
    while (this.queue.length > 0 && this.clock() < until) {
      const next = this.queue[0];
      next.loop ??= createLoop(next);
      if (!next.loop.draw(NOTES_AT_ONCE)) continue;
      this.queue.shift();
      const buffer = this.ctx.createBuffer(1, next.loop.data.length, RATE);
      buffer.getChannelData(0).set(next.loop.data);
      this.buffers[next.key] = buffer;
      this.#mix();
    }
    this.drawing = this.queue.length > 0;
    this.drewAt = this.clock();
    if (this.drawing) this.later(() => this.#draw(), REST_MS);
  }

  /** Bring in, start and take out layers until what sounds is what the part asks for. */
  #mix() {
    if (!this.part) return;
    const asked = this.boss ? { ...PARTS[this.part], piece: this.boss } : PARTS[this.part];
    // A boss whose music is not drawn yet is met with the room's.
    const { piece, layers: own } = asked.layers.every((layer) => this.buffers[`${asked.piece}:${layer}`]) ? asked : PARTS.live;
    const wanted = { piece, layers: this.guest && piece === 'floor' ? [...own, 'guest'] : own };
    const ready = wanted.layers.filter((layer) => this.buffers[`${wanted.piece}:${layer}`]);
    if (ready.length === 0) return;
    const now = this.ctx.currentTime;
    if (this.playing?.name !== wanted.piece) {
      this.#fade(this.playing, SWAP);
      this.playing = { name: wanted.piece, startedAt: now + START_IN, layers: new Map() };
    }
    const { layers, startedAt } = this.playing;
    for (const layer of ready) if (!layers.has(layer)) layers.set(layer, this.#start(layer, startedAt));
    for (const [layer, { gain }] of layers) {
      const on = wanted.layers.includes(layer);
      gain.gain.setTargetAtTime(on ? 1 : 0, now, on ? JOIN : LEAVE);
    }
  }

  #start(layer, startedAt) {
    const { ctx } = this;
    const buffer = this.buffers[`${this.playing.name}:${layer}`];
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(gain);
    gain.connect(this.door);
    // One that joins later comes in where the others are.
    const at = Math.max(startedAt, ctx.currentTime + START_IN);
    source.start(at, (at - startedAt) % (buffer.length / RATE));
    return { source, gain };
  }

  #fade(playing, seconds) {
    if (!playing) return;
    const now = this.ctx.currentTime;
    for (const { source, gain } of playing.layers.values()) {
      gain.gain.setTargetAtTime(0, now, seconds);
      source.stop(now + seconds * 8);
    }
  }

  getInfo() {
    return {
      floor: this.floor,
      part: this.part,
      piece: this.playing?.name ?? null,
      layers: [...(this.playing?.layers.keys() ?? [])],
      ready: Object.keys(this.buffers),
      hushed: this.hushed,
    };
  }

  dispose() {
    this.queue = [];
    for (const { source } of this.playing?.layers.values() ?? []) source.stop();
    this.playing = null;
  }
}
