// Two browsers, one game. Each runs the whole simulation and steps a tick only when it has
// both contestants' Intents for it, so nothing is ever guessed. What a player does is sent
// for a tick a little ahead, and played then in both browsers at once.
//
// Everything that comes in or out passes through here as text. There is no socket, clock or
// DOM in this file, so a test can run two of them against a network it makes up.

import { clearEdges, createIntent } from '../core/intent.js';
import { FIXED_STEP } from '../core/loop.js';
import { digestSim, sharedState } from './digest.js';
import { MAX_FRAMES, packHash, packInput, packIntent, readHash, readInput, unpackIntent } from './wire.js';

export const LOCKSTEP = Object.freeze({
  minDelay: 2, // ticks between a press and its tick
  maxDelay: 20,
  firstDelay: 4,
  guessDelay: 15, // the most to start with on the lobby's word
  peakTicks: 180, // how long a late moment is remembered
  easeTicks: 120, // the delay comes down by one this often at most
  guessTicks: 60, // how long the start is taken on the lobby's word
  guessEaseTicks: 6, // and how often it comes down after that, until it fits
  hashTicks: 60,
  keptFrames: 1800, // for the relay, after a dropped connection
  bank: 8, // the most ticks one call may owe
  catchUp: 30, // the most ticks one call may run, when far behind
});

const HELD = ['moveX', 'moveZ', 'aimX', 'aimZ', 'hasAim'];
const NO_EDGES = Object.fromEntries(Object.entries(createIntent()).filter(([field]) => !HELD.includes(field)));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * The ticks to start with, from the milliseconds to the relay and back: the way to the other
 * browser is about as long. Learnt in play instead, each tick more costs a pause.
 */
function delayFor(roundTrip) {
  if (!(roundTrip > 0)) return LOCKSTEP.firstDelay;
  return clamp(Math.ceil(roundTrip / 1000 / FIXED_STEP) + 2, LOCKSTEP.firstDelay, LOCKSTEP.guessDelay);
}

export class Lockstep {
  /**
   * `seat` is this browser's place in `game.contestants` as the game starts. `readLocal(dt)`
   * writes what the player is doing to the local contestant's Intent. `send(text)` goes to the
   * other browser. `onDesync(report)` hears once that the two games have come apart.
   * `roundTrip` is the milliseconds to the relay and back, if anybody has measured them.
   */
  constructor({ sim, seat, send, readLocal, onDesync = () => {}, roundTrip = null }) {
    this.sim = sim;
    this.send = send;
    this.readLocal = readLocal;
    this.onDesync = onDesync;
    this.local = sim.game.contestants[seat];
    this.other = sim.game.contestants[1 - seat];
    this.alone = false;
    this.leftAt = null; // the first tick without the other
    this.apart = false;

    this.mine = []; // frames sent, the last of them for tick `mineLast`
    this.mineLast = 0;
    this.sentLast = 0;
    this.theirs = new Map(); // tick -> frame, until it is played
    this.theirsLast = 0;
    this.pressed = null; // edges the page has put on the Intent itself, until they are sent
    this.held = Object.fromEntries(HELD.map((field) => [field, this.local.intent[field]]));

    this.delay = delayFor(roundTrip);
    this.guessed = this.delay > LOCKSTEP.firstDelay; // until play has shown what it should be
    this.easedAt = this.guessed ? LOCKSTEP.guessTicks - LOCKSTEP.guessEaseTicks : 0;
    this.owed = 0; // ticks of time not yet run
    this.waited = 0; // seconds since a tick could last be run, for want of the other's Intent
    this.theirAt = 0; // the tick the other had got to when it last sent
    this.lead = 0; // how far past that we are, smoothed
    this.peaks = []; // [tick, lead], the highest of late first
    this.theirLead = 0;
    this.theirPeak = null;

    this.hashes = new Map(); // tick -> own hash
    this.theirHashes = new Map();
    this.digests = [];
    this.theirDigests = null;
    this.lastState = null; // { tick, text }, for the report
  }

  get tick() {
    return this.sim.game.tick;
  }

  // ---- In -------------------------------------------------------------------

  /** A text from the other browser. */
  receive(text) {
    if (this.alone) return;
    if (text[0] === 'H') {
      const { tick, hash } = readHash(text) ?? {};
      if (tick) this.#compare(tick, hash);
      return;
    }
    const input = readInput(text);
    if (!input) return;
    input.frames.forEach((frame, index) => {
      // One it has had before comes again after a dropped connection.
      if (input.first + index > this.theirsLast) this.theirs.set(input.first + index, frame);
    });
    while (this.theirs.has(this.theirsLast + 1)) this.theirsLast += 1;
    if (input.at < this.theirAt || input.at === 0) return;
    this.theirAt = input.at;
    this.theirLead = input.lead;
    this.theirPeak = input.peak;
  }

  /** The other has gone, and `tick` is the first with nothing from it. */
  otherLeft(tick) {
    this.leftAt ??= tick;
  }

  /** Our own frames after a tick, for a relay that has them only up to there. */
  framesAfter(tick) {
    const texts = [];
    for (let first = tick + 1; first <= this.sentLast; first += MAX_FRAMES / 2) {
      const from = this.mine.length - (this.mineLast - first + 1);
      const frames = this.mine.slice(from, Math.min(from + MAX_FRAMES / 2, this.mine.length - (this.mineLast - this.sentLast)));
      texts.push(packInput({ first, at: 0, lead: 0, peak: 0, frames }));
    }
    return texts;
  }

  // ---- Time -----------------------------------------------------------------

  /** Run as many ticks as the time asks for and the other's Intents allow. Gives how many ran. */
  advance(seconds) {
    this.#measure();
    this.owed = Math.min(this.owed + (clamp(seconds, 0, 1) / FIXED_STEP) * this.#rate(), LOCKSTEP.bank);
    let ran = 0;
    while (this.owed >= 1 && this.#step()) {
      this.owed -= 1;
      ran += 1;
    }
    if (this.owed >= 1) {
      this.owed = 1; // Nothing is owed for time spent waiting.
      if (ran === 0) this.waited += seconds;
    }
    this.#flush();
    return ran;
  }

  /** With nobody looking, keep level with the other so that it need not wait. Gives how many ticks ran. */
  keepUp() {
    this.#measure();
    // Where the other should be by now: what it last said, and half the way there and back since.
    const now = this.theirAt + (this.lead + this.theirLead) / 2;
    let ran = 0;
    while (ran < LOCKSTEP.catchUp && this.tick < now && this.#step()) ran += 1;
    this.#flush();
    return ran;
  }

  /** Somewhat faster when behind the other, somewhat slower when ahead, so that both wait as little. */
  #rate() {
    if (this.alone || this.theirPeak === null) return 1;
    const ahead = (this.lead - this.theirLead) / 2;
    if (ahead < -5) return 2;
    return Math.abs(ahead) < 0.5 ? 1 : 1 - clamp(ahead * 0.02, -0.08, 0.08);
  }

  #measure() {
    if (this.alone || this.theirAt === 0) return;
    const lead = this.tick - this.theirAt;
    this.lead += (lead - this.lead) * 0.08;
    while (this.peaks.length && this.peaks.at(-1)[1] <= lead) this.peaks.pop();
    this.peaks.push([this.tick, lead]);
    while (this.peaks[0][0] < this.tick - LOCKSTEP.peakTicks) this.peaks.shift();
    if (this.theirPeak === null) return;
    // The other needs our Intent for its next tick when it is `theirPeak` past what it last heard of us.
    const wanted = clamp(this.theirPeak + 1, LOCKSTEP.minDelay, LOCKSTEP.maxDelay);
    if (wanted >= this.delay) this.guessed = false;
    if (wanted > this.delay) {
      this.delay = Math.min(wanted, this.delay + 1);
      this.easedAt = this.tick;
    } else if (wanted < this.delay && this.tick - this.easedAt >= (this.guessed ? LOCKSTEP.guessEaseTicks : LOCKSTEP.easeTicks)) {
      this.delay -= 1;
      this.easedAt = this.tick;
    }
  }

  // ---- One tick -------------------------------------------------------------

  #step() {
    const { game } = this.sim;
    const tick = game.tick + 1;
    if (this.leftAt !== null && tick >= this.leftAt && !this.alone) this.#standDown();
    this.#keepPresses();
    while (this.mineLast < tick + (this.alone ? 0 : this.delay)) this.#readLocal();
    const theirs = this.alone ? null : this.theirs.get(tick);
    if (theirs === undefined) return false;
    this.waited = 0;
    unpackIntent(this.mine[this.mine.length - 1 - (this.mineLast - tick)], this.local.intent);
    if (theirs !== null) {
      unpackIntent(theirs, this.other.intent);
      this.theirs.delete(tick);
    }
    game.step();
    if (!this.alone) this.#check(tick);
    return true;
  }

  /** Playing a tick writes over the Intent, and not every tick reads the player: when the delay comes down, none may. */
  #keepPresses() {
    const { intent } = this.local;
    const edges = Object.keys(NO_EDGES).filter((field) => JSON.stringify(intent[field]) !== JSON.stringify(NO_EDGES[field]));
    if (edges.length === 0) return;
    this.pressed = { ...this.pressed, ...structuredClone(Object.fromEntries(edges.map((field) => [field, intent[field]]))) };
    clearEdges(intent);
  }

  /** Take what the player is doing now as the frame for the next tick that has none. */
  #readLocal() {
    const { intent } = this.local;
    // The Intent still holds the tick just played, which is older than what is held down now.
    Object.assign(intent, this.held, this.pressed);
    this.pressed = null;
    this.readLocal(FIXED_STEP);
    for (const field of HELD) this.held[field] = intent[field];
    this.mine.push(packIntent(intent));
    this.mineLast += 1;
    clearEdges(intent);
    if (this.mine.length > LOCKSTEP.keptFrames * 1.2) this.mine.splice(0, this.mine.length - LOCKSTEP.keptFrames);
  }

  #flush() {
    if (this.alone) return;
    while (this.sentLast < this.mineLast) {
      const frames = this.mine.slice(this.mine.length - (this.mineLast - this.sentLast)).slice(0, MAX_FRAMES / 2);
      this.send(packInput({
        first: this.sentLast + 1, at: this.tick, lead: this.lead, peak: this.peaks[0]?.[1] ?? 0, frames,
      }));
      this.sentLast += frames.length;
    }
  }

  #standDown() {
    this.alone = true;
    this.sim.game.removeContestant(this.other.id);
  }

  // ---- Whether the two are still one game -------------------------------------

  #check(tick) {
    this.digests.push(digestSim(this.sim));
    if (this.digests.length > LOCKSTEP.hashTicks) this.digests.shift();
    if (tick % LOCKSTEP.hashTicks !== 0) return;
    const { text, hash } = sharedState(this.sim);
    if (!this.apart) this.lastState = { tick, text, digests: [...this.digests] };
    this.hashes.set(tick, hash);
    this.hashes.delete(tick - LOCKSTEP.hashTicks * 20);
    this.send(packHash(tick, hash));
    const theirs = this.theirHashes.get(tick);
    if (theirs) this.#compare(tick, theirs);
  }

  #compare(tick, hash) {
    const own = this.hashes.get(tick);
    if (!own) {
      this.theirHashes.set(tick, hash);
      return;
    }
    this.theirHashes.delete(tick);
    if (own === hash || this.apart) return;
    this.apart = true;
    const { digests, text } = this.lastState;
    const first = this.lastState.tick - digests.length + 1;
    this.onDesync({ tick, first, trace: `${first}|${digests.join(' ')}`, state: text });
  }

  /** Our own frames that have been read and not yet played, the next to be played first. */
  coming() {
    return this.mine.slice(this.mine.length - (this.mineLast - this.tick));
  }

  getInfo() {
    return {
      tick: this.tick,
      delay: this.delay,
      lead: Number(this.lead.toFixed(2)),
      theirLead: this.theirLead,
      buffered: this.theirsLast - this.tick,
      waited: Number(this.waited.toFixed(3)),
      alone: this.alone,
      apart: this.apart,
      hashes: Object.fromEntries([...this.hashes].slice(-5)),
    };
  }
}
