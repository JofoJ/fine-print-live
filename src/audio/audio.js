// Lazy Web Audio synthesizer: no AudioContext is created until the first user
// gesture. All sounds are generated from oscillators and filtered noise, routed
// through a compressed master bus with per-event throttling and spatial gain.

import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { recordById } from '../game/items.js';
import { skillById } from '../game/skills.js';
import { cheerFor, crowdLevel } from './crowd.js';
import { castSound, refusedSound } from './skillSounds.js';

const MAX_VOICES = 28;
const DEFAULT_THROTTLE = 0.03;
const MIN_GAIN = 0.0001;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

const THROTTLES = Object.freeze({
  footstep: 0.085,
  swingHit: 0.04,
  swingMiss: 0.04,
  dodge: 0.08,
  hit: 0.025,
  blocked: 0.03,
  guardBroken: 0.08,
  contestantHit: 0.06,
  enemyWindup: 0.06,
  enemySwing: 0.05,
  slimeHop: 0.08,
  slimeSplit: 0.08,
  kill: 0.04,
  coinCollected: 0.03,
  itemPicked: 0.05,
  itemStarted: 0.1,
  restored: 0.1,
  chestOpened: 0.1,
  keyCollected: 0.15,
  keySpawned: 0.15,
  doorOpened: 0.08,
  doorUnlocked: 0.12,
  doorLocked: 0.12,
  stairsReached: 0.2,
  contestantDied: 0.3,
  trapTriggered: 0.06,
  torchRecoil: 0.06,
  torchSweep: 0.06,
  bossWindup: 0.12,
  bossPhase: 0.3,
  cheer: 0.45,
});

/** The murmur of a full house, and how many seconds it takes to follow the count. */
const CROWD_GAIN = 0.5;
const CROWD_SECONDS = 0.6;

export class AudioSystem {
  constructor({ game, windowTarget = null } = {}) {
    if (!game) throw new Error('AudioSystem requires a game');
    this.game = game;
    this.windowTarget = windowTarget ?? (typeof window !== 'undefined' ? window : null);
    this.supported = Boolean(this.windowTarget
      && (this.windowTarget.AudioContext || this.windowTarget.webkitAudioContext));
    this.context = null;
    this.created = false;
    this.enabled = false;
    this.master = null;
    this.compressor = null;
    this.sfxBus = null;
    this.loopBus = null;
    this.noiseBuffer = null;
    this.loops = [];
    this.crowdGain = null;
    this.voiceCount = 0;
    this.totalVoices = 0;
    this.throttled = 0;
    this.errors = 0;
    this.soundCounts = {};
    this.recent = [];
    this.lastSound = null;
    this.lastGain = 0;
    this.lastDuration = 0;
    this.lastPlayed = new Map();
    this.subscriptions = [];
    this.#subscribe();
  }

  #on(type, handler) {
    this.game.events?.on(type, handler);
    this.subscriptions.push([type, handler]);
  }

  /** For sounds that are about the listener, not about something in the room. */
  #onLocal(type, handler) {
    this.#on(type, (event) => {
      if (event.id === this.game.localId) handler(event);
    });
  }

  #subscribe() {
    this.#on('userGesture', ({ source } = {}) => this.enable(source ?? 'gesture'));
    this.#on('footstep', (event) => this.#playFootstep(event));
    this.#on('swingHit', (event) => this.#playSwing(event));
    this.#on('swingMiss', (event) => this.#playSwing(event));
    this.#on('dodge', (event) => this.#playDodge(event));
    this.#on('skillCast', (event) => {
      const skill = skillById(event.skillId);
      if (['dash', 'leap'].includes(skill?.shape.kind)) this.#playDodge(event);
      if (skill) this.#playLayers('skillCast', castSound(skill), event);
    });
    this.#on('blink', (event) => this.#playDodge(event));
    this.#on('swingShot', (event) => this.#playSwingShot(event));
    // Busy is no refusal to be told of: the key was only pressed early.
    this.#onLocal('skillFailed', ({ reason }) => {
      if (reason !== 'busy') this.#playLayers('skillFailed', refusedSound(reason), this.game.local().body);
    });
    this.#on('decoyBurst', (event) => this.#playGuardBroken(event));
    this.#onLocal('classSigned', () => this.#playSigned(this.game.local().body));
    // A cleanse and a strip make no hit and no heal, so such a skill is heard as it lands, at its caster.
    this.#on('effectsLanded', ({ id, skillId }) => {
      const kinds = skillById(skillId)?.effects.map(({ kind }) => kind) ?? [];
      const heard = kinds.includes('damage') || kinds.includes('heal');
      if (heard || !(kinds.includes('cleanse') || kinds.includes('strip'))) return;
      this.#playTrap(this.game.contestants.find((entry) => entry.id === id)?.body);
    });
    this.#on('projectileSpawned', (event) => this.#playTorch(event, 'torchSweep'));
    this.#on('chain', ({ points }) => this.#playTrap(points[0]));
    this.#on('beam', ({ points }) => this.#playTrap(points[0]));
    this.#on('zoneSpawned', (event) => {
      if (recordById(event.skillId)?.shape.lobbed) this.#playTorch(event, 'torchSweep');
    });
    this.#on('heal', ({ targetId }) => {
      if (targetId === this.game.localId) this.#playRestored(this.game.local().body);
    });
    this.#on('hit', (event) => this.#playHit(event));
    this.#on('blocked', (event) => this.#playBlocked(event));
    this.#on('guardBroken', (event) => this.#playGuardBroken(event));
    this.#onLocal('contestantHit', (event) => this.#playContestantHit(event));
    this.#on('enemyWindup', (event) => this.#playEnemyWindup(event));
    this.#on('enemySwing', (event) => this.#playEnemySwing(event));
    this.#on('slimeHop', (event) => this.#playSlimeHop(event));
    this.#on('slimeSplit', (event) => this.#playSlimeSplit(event));
    this.#on('kill', (event) => this.#playKill(event));
    this.#on('coinCollected', (event) => this.#playCoin(event));
    this.#on('itemPicked', (event) => this.#playItemPickup(event));
    this.#on('itemStarted', (event) => this.#playItemUse(event));
    this.#on('restored', ({ targetId, hp }) => {
      // One that gave Health is heard as a heal.
      if (targetId === this.game.localId && hp <= 0) this.#playRestored(this.game.local().body);
    });
    this.#on('chestOpened', (event) => this.#playChest(event));
    this.#on('keyCollected', (event) => this.#playKey(event, true));
    this.#on('keySpawned', (event) => this.#playKey(event, false));
    this.#on('doorOpened', (event) => this.#playDoorOpened(event));
    this.#on('doorUnlocked', (event) => this.#playDoorUnlocked(event));
    this.#on('doorLocked', (event) => this.#playDoorLocked(event));
    this.#on('stairsReached', (event) => this.#playStairs(event));
    this.#onLocal('contestantDied', (event) => this.#playDeath(event));
    this.#on('trapTriggered', (event) => this.#playTrap(event));
    this.#on('torchRecoil', (event) => this.#playTorch(event, 'torchRecoil'));
    this.#on('torchSweep', (event) => this.#playTorch(event, 'torchSweep'));
    this.#on('bossWindup', (event) => this.#playBossWindup(event));
    this.#on('bossPhase', (event) => this.#playBossPhase(event));
    // The show: the crowd, and what comes in the mail.
    this.#on('tick', () => this.#followCrowd());
    this.#onLocal('highlight', ({ kind }) => this.#playCheer(cheerFor(kind, this.#viewers())));
    this.#onLocal('stoodUp', () => this.#playCheer(1));
    this.#onLocal('milestoneReached', () => this.#playFanfare('milestone', [523, 659, 784, 1047]));
    this.#onLocal('sponsorOffer', () => this.#playFanfare('sponsorOffer', [587, 880]));
    this.#onLocal('sponsorSigned', () => this.#playFanfare('sponsorSigned', [440, 554, 659, 880]));
    this.#onLocal('sponsorDelivery', () => this.#playFanfare('delivery', [784, 988]));
    this.#onLocal('parcelGranted', () => this.#playFanfare('parcel', [659, 784]));
    this.#onLocal('parcelOpened', ({ contents }) => {
      this.#playFanfare('parcelOpened', contents.some(({ kind }) => kind === 'gear') ? [523, 659, 784, 1047, 1319] : [523, 659, 784]);
    });
    this.#on('liveDrop', (event) => {
      this.#tone('liveDrop', { event, type: 'sine', freq: 1500, endFreq: 260, duration: event.seconds, gain: 0.12, attack: 0.1 });
    });
    this.#on('liveDropLanded', (event) => {
      this.#tone('liveDropLanded', { event, type: 'triangle', freq: 130, endFreq: 40, duration: 0.35, gain: 0.34 });
      this.#noise('liveDropThud', { event, duration: 0.3, gain: 0.24, filterType: 'lowpass', freq: 700, q: 0.7 });
      if (event.id === this.game.localId) this.#playCheer(0.9);
    });
    this.#onLocal('liveDropTaken', () => this.#playFanfare('liveDropTaken', [784, 1175]));
  }

  enable(source = 'gesture') {
    if (!this.supported) return false;
    if (!this.context) this.#createGraph();
    if (!this.context) return false;
    try {
      if (this.context.state === 'suspended' && typeof this.context.resume === 'function') {
        const result = this.context.resume();
        if (result && typeof result.catch === 'function') result.catch(() => {});
      }
    } catch {
      this.errors += 1;
    }
    if (!this.enabled) {
      this.enabled = true;
      this.game.audioEnabled = true;
      this.game.events?.emit('audioEnabled', { source });
    }
    return true;
  }

  #createGraph() {
    try {
      const AC = this.windowTarget.AudioContext || this.windowTarget.webkitAudioContext;
      if (!AC) {
        this.supported = false;
        return;
      }
      const ctx = new AC({ latencyHint: 'interactive' });
      this.context = ctx;
      this.created = true;

      this.master = ctx.createGain();
      this.master.gain.value = 0.55;
      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -18;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.25;
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.9;
      this.loopBus = ctx.createGain();
      this.loopBus.gain.value = 0.4;
      this.sfxBus.connect(this.master);
      this.loopBus.connect(this.master);
      this.master.connect(this.compressor);
      this.compressor.connect(ctx.destination);

      // Shared noise buffer for footsteps, swings, impacts, and crackle.
      const length = Math.max(1, Math.floor(ctx.sampleRate * 2));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let seed = 0x1234567;
      for (let i = 0; i < length; i += 1) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        data[i] = (seed / 0xffffffff) * 2 - 1;
      }
      this.noiseBuffer = buffer;
      this.#startLoops(ctx);
    } catch {
      this.errors += 1;
      this.context = null;
    }
  }

  #startLoops(ctx) {
    try {
      // Low dungeon drone: two detuned low oscillators through a lowpass.
      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.06;
      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 170;
      droneFilter.Q.value = 0.7;
      const oscA = ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.value = 46;
      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.value = 69;
      const oscBGain = ctx.createGain();
      oscBGain.gain.value = 0.32;
      oscA.connect(droneFilter);
      oscB.connect(oscBGain);
      oscBGain.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(this.loopBus);
      oscA.start();
      oscB.start();

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.13;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.025;
      lfo.connect(lfoGain);
      lfoGain.connect(droneGain.gain);
      lfo.start();

      // Torch crackle: looping bandpassed noise with a slow flutter.
      const crackle = ctx.createBufferSource();
      crackle.buffer = this.noiseBuffer;
      crackle.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 950;
      band.Q.value = 0.9;
      const high = ctx.createBiquadFilter();
      high.type = 'highpass';
      high.frequency.value = 380;
      const crackleGain = ctx.createGain();
      crackleGain.gain.value = 0.026;
      crackle.connect(band);
      band.connect(high);
      high.connect(crackleGain);
      crackleGain.connect(this.loopBus);
      crackle.start();

      const flutter = ctx.createOscillator();
      flutter.type = 'sawtooth';
      flutter.frequency.value = 6.7;
      const flutterGain = ctx.createGain();
      flutterGain.gain.value = 0.012;
      flutter.connect(flutterGain);
      flutterGain.connect(crackleGain.gain);
      flutter.start();

      // The crowd: noise in the band where voices sit, with a slow surge in it. Silent until there is one.
      const crowd = ctx.createBufferSource();
      crowd.buffer = this.noiseBuffer;
      crowd.loop = true;
      const voices = ctx.createBiquadFilter();
      voices.type = 'bandpass';
      voices.frequency.value = 520;
      voices.Q.value = 0.8;
      const surge = ctx.createGain();
      surge.gain.value = 0.8;
      this.crowdGain = ctx.createGain();
      this.crowdGain.gain.value = 0;
      crowd.connect(voices);
      voices.connect(surge);
      surge.connect(this.crowdGain);
      this.crowdGain.connect(this.loopBus);
      crowd.start();
      const breath = ctx.createOscillator();
      breath.type = 'sine';
      breath.frequency.value = 0.31;
      const breathGain = ctx.createGain();
      breathGain.gain.value = 0.2;
      breath.connect(breathGain);
      breathGain.connect(surge.gain);
      breath.start();

      this.loops = [
        { name: 'dungeonDrone', nodes: [oscA, oscB, lfo] },
        { name: 'torchCrackle', nodes: [crackle, flutter] },
        { name: 'crowd', nodes: [crowd, breath] },
      ];
    } catch {
      this.errors += 1;
    }
  }

  #canPlay(key) {
    if (!this.enabled || !this.context) return false;
    if (this.context.state === 'closed') return false;
    if (this.voiceCount >= MAX_VOICES) {
      this.throttled += 1;
      return false;
    }
    const interval = THROTTLES[key] ?? DEFAULT_THROTTLE;
    const now = this.context.currentTime;
    const last = this.lastPlayed.get(key) ?? -Infinity;
    if (now - last < interval) {
      this.throttled += 1;
      return false;
    }
    this.lastPlayed.set(key, now);
    return true;
  }

  #spatial(event, baseGain = 1) {
    let pan = 0;
    let gain = baseGain;
    const x = Number(event?.x);
    const z = Number(event?.z);
    if (Number.isFinite(x) && Number.isFinite(z)) {
      const listener = this.game.local()?.body ?? { x: 0, z: 0 };
      const dx = x - listener.x;
      const dz = z - listener.z;
      const screenRight = (dx - dz) / Math.SQRT2;
      const distance = Math.hypot(dx, dz);
      pan = clamp(screenRight / 8, -1, 1);
      gain *= clamp(1 - distance / 16, 0.18, 1);
    }
    return { pan, gain: clamp(gain, MIN_GAIN, 0.85) };
  }

  #route(node, pan) {
    const ctx = this.context;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = clamp(pan, -1, 1);
      node.connect(panner);
      panner.connect(this.sfxBus);
      return panner;
    }
    node.connect(this.sfxBus);
    return null;
  }

  #track(key, source, gainNode, gain, duration) {
    this.voiceCount += 1;
    this.totalVoices += 1;
    this.soundCounts[key] = (this.soundCounts[key] ?? 0) + 1;
    this.lastSound = key;
    this.lastGain = Number(gain.toFixed(4));
    this.lastDuration = Number(duration.toFixed(4));
    this.recent.push({
      key,
      gain: this.lastGain,
      duration: this.lastDuration,
      at: Number(this.context.currentTime.toFixed(3)),
    });
    if (this.recent.length > 16) this.recent.shift();
    source.onended = () => {
      this.voiceCount = Math.max(0, this.voiceCount - 1);
      try {
        gainNode.disconnect();
      } catch {
        // already disconnected
      }
    };
  }

  #tone(key, {
    event = null,
    type = 'sine',
    freq = 440,
    endFreq = null,
    duration = 0.15,
    gain = 0.18,
    attack = 0.006,
    pan = null,
    delay = 0,
    baseGain = 1,
  } = {}) {
    if (!this.#canPlay(key)) return false;
    try {
      const ctx = this.context;
      const spatial = pan === null ? this.#spatial(event, baseGain) : { pan, gain: baseGain };
      const finalGain = clamp(gain * spatial.gain, MIN_GAIN, 0.85);
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(1, freq), start);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), start + duration);
      }
      amp.gain.setValueAtTime(MIN_GAIN, start);
      amp.gain.exponentialRampToValueAtTime(Math.max(MIN_GAIN * 2, finalGain), start + Math.min(attack, duration * 0.5));
      amp.gain.exponentialRampToValueAtTime(MIN_GAIN, start + duration);
      osc.connect(amp);
      this.#route(amp, spatial.pan);
      this.#track(key, osc, amp, finalGain, duration);
      osc.start(start);
      osc.stop(start + duration + 0.03);
      return true;
    } catch {
      this.errors += 1;
      return false;
    }
  }

  #noise(key, {
    event = null,
    duration = 0.16,
    gain = 0.16,
    filterType = 'bandpass',
    freq = 800,
    endFreq = null,
    q = 0.9,
    attack = 0.004,
    pan = null,
    delay = 0,
    baseGain = 1,
  } = {}) {
    if (!this.#canPlay(key)) return false;
    try {
      const ctx = this.context;
      const spatial = pan === null ? this.#spatial(event, baseGain) : { pan, gain: baseGain };
      const finalGain = clamp(gain * spatial.gain, MIN_GAIN, 0.85);
      const start = ctx.currentTime + delay;
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      source.loop = false;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(Math.max(20, freq), start);
      if (endFreq !== null) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
      }
      filter.Q.value = q;
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(MIN_GAIN, start);
      amp.gain.exponentialRampToValueAtTime(Math.max(MIN_GAIN * 2, finalGain), start + Math.min(attack, duration * 0.5));
      amp.gain.exponentialRampToValueAtTime(MIN_GAIN, start + duration);
      source.connect(filter);
      filter.connect(amp);
      this.#route(amp, spatial.pan);
      this.#track(key, source, amp, finalGain, duration);
      source.start(start, (this.totalVoices * 0.137) % 1.5, duration + 0.03);
      return true;
    } catch {
      this.errors += 1;
      return false;
    }
  }

  /** Several sounds that make one. Each layer keeps its own time, or the first would silence the rest. */
  #playLayers(key, layers, event) {
    layers.forEach(({ noise, ...sound }, i) => {
      const name = i === 0 ? key : `${key}:${i}`;
      if (noise) this.#noise(name, { event, ...sound });
      else this.#tone(name, { event, ...sound });
    });
  }

  #playSwingShot(event) {
    const heavy = Boolean(event?.heavy);
    this.#playLayers('swingShot', [
      { type: 'triangle', freq: heavy ? 520 : 720, endFreq: heavy ? 180 : 300, duration: heavy ? 0.16 : 0.1, gain: heavy ? 0.16 : 0.12 },
      { noise: true, filterType: 'bandpass', freq: 1700, endFreq: 700, q: 1.3, duration: 0.09, gain: 0.08 },
    ], event);
  }

  #playSigned(event) {
    this.#playLayers('classSigned', [262, 330, 392, 523].map((freq, i) => ({
      type: 'triangle', freq, duration: i === 3 ? 0.6 : 0.18, gain: 0.16, delay: i * 0.11,
    })), event);
  }

  #playFootstep(event) {
    const speed = clamp(Number(event?.speedFraction) || 0.6, 0.25, 1);
    const gain = 0.075 + speed * 0.055;
    this.#noise('footstep', { event, duration: 0.07, gain, filterType: 'bandpass', freq: 210, q: 1.1 });
    this.#tone('footstep', { event, type: 'sine', freq: 92, endFreq: 58, duration: 0.06, gain: gain * 0.6 });
  }

  #playSwing(event) {
    const key = event?.hits > 0 || event?.blocked > 0 ? 'swingHit' : 'swingMiss';
    const heavy = Boolean(event?.heavy);
    this.#noise(key, {
      event,
      duration: heavy ? 0.2 : 0.14,
      gain: heavy ? 0.17 : 0.13,
      filterType: 'bandpass',
      freq: heavy ? 700 : 950,
      endFreq: 320,
      q: 1.4,
    });
  }

  #playDodge(event) {
    this.#noise('dodge', {
      event,
      duration: 0.22,
      gain: 0.14,
      filterType: 'bandpass',
      freq: 600,
      endFreq: 260,
      q: 1.1,
    });
  }

  #playHit(event) {
    const heavy = Boolean(event?.heavy);
    const gain = event?.dot ? 0.07 : heavy ? 0.3 : 0.22;
    this.#tone('hit', { event, type: 'triangle', freq: heavy ? 170 : 210, endFreq: 85, duration: 0.12, gain });
    this.#noise('hit', { event, duration: 0.09, gain: gain * 0.65, filterType: 'lowpass', freq: 900, q: 0.7 });
    if (!event?.crit) return;
    this.#tone('hitCrit', { event, type: 'triangle', freq: 1900, endFreq: 2700, duration: 0.14, gain: 0.13 });
  }

  #playBlocked(event) {
    this.#tone('blocked', { event, type: 'square', freq: 520, endFreq: 360, duration: 0.09, gain: 0.12 });
    this.#noise('blocked', { event, duration: 0.08, gain: 0.1, filterType: 'highpass', freq: 1800, q: 0.8 });
  }

  #playGuardBroken(event) {
    this.#tone('guardBroken', { event, type: 'sawtooth', freq: 240, endFreq: 70, duration: 0.26, gain: 0.22 });
    this.#noise('guardBroken', { event, duration: 0.18, gain: 0.16, filterType: 'bandpass', freq: 1400, q: 0.9 });
  }

  #playContestantHit(event) {
    const gain = event?.dot ? 0.08 : 0.24;
    this.#noise('contestantHit', { event, duration: 0.16, gain, filterType: 'lowpass', freq: 520, q: 0.7 });
    this.#tone('contestantHit', { event, type: 'sine', freq: 96, endFreq: 52, duration: 0.2, gain });
  }

  #playEnemyWindup(event) {
    if (event?.kind === 'rat') {
      this.#tone('enemyWindup', { event, type: 'square', freq: 980, endFreq: 1420, duration: 0.12, gain: 0.07 });
    } else if (event?.kind === 'slime') {
      this.#tone('enemyWindup', { event, type: 'sine', freq: 190, endFreq: 290, duration: 0.18, gain: 0.1 });
    } else {
      this.#tone('enemyWindup', { event, type: 'triangle', freq: 190, endFreq: 140, duration: 0.2, gain: 0.1 });
      this.#noise('enemyWindup', { event, duration: 0.14, gain: 0.06, filterType: 'bandpass', freq: 620, q: 1 });
    }
  }

  #playEnemySwing(event) {
    this.#noise('enemySwing', {
      event,
      duration: 0.14,
      gain: event?.hit ? 0.14 : 0.09,
      filterType: 'bandpass',
      freq: event?.kind === 'rat' ? 1500 : 520,
      endFreq: 240,
      q: 1.2,
    });
  }

  #playSlimeHop(event) {
    this.#tone('slimeHop', { event, type: 'sine', freq: 210, endFreq: 340, duration: 0.12, gain: 0.08 });
  }

  #playSlimeSplit(event) {
    this.#noise('slimeSplit', { event, duration: 0.22, gain: 0.18, filterType: 'bandpass', freq: 420, endFreq: 180, q: 0.9 });
    this.#tone('slimeSplit', { event, type: 'sine', freq: 280, endFreq: 120, duration: 0.18, gain: 0.1 });
  }

  #playKill(event) {
    const boss = LIVE_MONSTERS[event?.kind]?.boss ?? String(event?.kind).includes('-');
    const gain = boss ? 0.32 : 0.18;
    this.#tone('kill', { event, type: 'triangle', freq: boss ? 110 : 180, endFreq: boss ? 42 : 90, duration: boss ? 0.42 : 0.16, gain });
    this.#noise('kill', { event, duration: boss ? 0.35 : 0.16, gain: gain * 0.7, filterType: 'lowpass', freq: boss ? 700 : 1200, q: 0.8 });
  }

  #playCoin(event) {
    this.#tone('coinCollected', { event, type: 'sine', freq: 1180, endFreq: 1620, duration: 0.09, gain: 0.1 });
    this.#tone('coinCollected', { event, type: 'triangle', freq: 1760, duration: 0.07, gain: 0.06, delay: 0.035 });
  }

  #playItemPickup(event) {
    this.#tone('itemPicked', { event, type: 'sine', freq: 520, endFreq: 760, duration: 0.12, gain: 0.09 });
  }

  #playItemUse(event) {
    this.#tone('itemStarted', { event, type: 'sine', freq: 240, endFreq: 180, duration: 0.16, gain: 0.1 });
    this.#noise('itemStarted', { event, duration: 0.14, gain: 0.08, filterType: 'bandpass', freq: 520, q: 1.2 });
  }

  #playRestored(event) {
    this.#tone('restored', { event, type: 'sine', freq: 660, endFreq: 990, duration: 0.2, gain: 0.09 });
  }

  #playChest(event) {
    this.#noise('chestOpened', { event, duration: 0.26, gain: 0.16, filterType: 'bandpass', freq: 420, endFreq: 240, q: 1.1 });
    this.#tone('chestOpened', { event, type: 'triangle', freq: 130, endFreq: 88, duration: 0.2, gain: 0.14 });
  }

  #playKey(event, collected) {
    const key = collected ? 'keyCollected' : 'keySpawned';
    this.#tone(key, { event, type: 'sine', freq: 880, duration: 0.14, gain: 0.1 });
    this.#tone(key, { event, type: 'sine', freq: 1320, duration: 0.18, gain: 0.09, delay: 0.07 });
  }

  #playDoorOpened(event) {
    this.#noise('doorOpened', { event, duration: 0.22, gain: 0.11, filterType: 'bandpass', freq: 360, endFreq: 190, q: 1.2 });
  }

  #playDoorUnlocked(event) {
    this.#tone('doorUnlocked', { event, type: 'triangle', freq: 420, endFreq: 620, duration: 0.12, gain: 0.12 });
    this.#tone('doorUnlocked', { event, type: 'sine', freq: 840, duration: 0.2, gain: 0.08, delay: 0.08 });
  }

  #playDoorLocked(event) {
    this.#tone('doorLocked', { event, type: 'square', freq: 160, endFreq: 110, duration: 0.12, gain: 0.12 });
  }

  #playStairs(event) {
    this.#tone('stairsReached', { event, type: 'sine', freq: 520, endFreq: 210, duration: 0.34, gain: 0.12 });
    this.#noise('stairsReached', { event, duration: 0.28, gain: 0.08, filterType: 'lowpass', freq: 600, q: 0.7 });
  }

  #playDeath(event) {
    this.#tone('contestantDied', { event, type: 'sawtooth', freq: 240, endFreq: 52, duration: 0.85, gain: 0.22 });
    this.#noise('contestantDied', { event, duration: 0.6, gain: 0.16, filterType: 'lowpass', freq: 480, q: 0.7 });
  }

  #playTrap(event) {
    this.#noise('trapTriggered', { event, duration: 0.1, gain: 0.16, filterType: 'highpass', freq: 1500, q: 0.8 });
    this.#tone('trapTriggered', { event, type: 'square', freq: 760, endFreq: 280, duration: 0.1, gain: 0.1 });
  }

  #playTorch(event, key = 'torchRecoil') {
    this.#noise(key, { event, duration: 0.16, gain: 0.1, filterType: 'bandpass', freq: 820, endFreq: 420, q: 1.2 });
  }

  #playBossWindup(event) {
    this.#tone('bossWindup', { event, type: 'sawtooth', freq: 84, endFreq: 60, duration: 0.34, gain: 0.16 });
    this.#noise('bossWindup', { event, duration: 0.3, gain: 0.1, filterType: 'lowpass', freq: 420, q: 0.7 });
  }

  #playBossPhase(event) {
    this.#tone('bossPhase', { event, type: 'sawtooth', freq: 130, endFreq: 48, duration: 0.6, gain: 0.22 });
    this.#noise('bossPhase', { event, duration: 0.45, gain: 0.15, filterType: 'bandpass', freq: 520, q: 0.8 });
  }

  #viewers() {
    return this.game.local()?.audience?.viewers ?? 0;
  }

  /** The murmur follows the count, a little behind it. Heard once a step, so it is only ever nudged. */
  #followCrowd() {
    if (!this.enabled || !this.crowdGain) return;
    const { gain } = this.crowdGain;
    const target = CROWD_GAIN * crowdLevel(this.#viewers()) ** 1.5;
    gain.value += (target - gain.value) * (1 / 60 / CROWD_SECONDS);
  }

  /** A roar, and a few people in it who whistle. */
  #playCheer(force) {
    if (force <= 0) return;
    const made = this.#noise('cheer', {
      pan: 0, duration: 0.7 + 0.7 * force, gain: 0.3 * force, freq: 620, endFreq: 1150, q: 0.7, attack: 0.18,
    });
    if (!made) return;
    this.#noise('cheerHigh', { pan: 0, duration: 0.5 + 0.5 * force, gain: 0.1 * force, freq: 1900, endFreq: 2600, q: 1.2, attack: 0.12, delay: 0.06 });
    if (force > 0.6) this.#tone('whistle', { pan: 0.4, freq: 1700, endFreq: 2500, duration: 0.32, gain: 0.035, delay: 0.16, attack: 0.05 });
  }

  /** Notes one after another. Each has a key of its own, or the throttle would stop all but the first. */
  #playFanfare(key, notes) {
    notes.forEach((freq, i) => {
      const last = i === notes.length - 1;
      this.#tone(`${key}${i}`, { pan: 0, type: 'triangle', freq, duration: last ? 0.4 : 0.14, gain: 0.11, delay: i * 0.09 });
    });
  }

  getInfo() {
    return {
      supported: this.supported,
      created: this.created,
      enabled: this.enabled,
      contextState: this.context ? this.context.state : 'none',
      masterGain: this.master ? Number(this.master.gain.value.toFixed(3)) : 0,
      compressor: Boolean(this.compressor),
      loops: this.loops.map((loop) => loop.name),
      crowd: this.crowdGain ? Number(this.crowdGain.gain.value.toFixed(3)) : 0,
      activeVoices: this.voiceCount,
      maxVoices: MAX_VOICES,
      totalVoices: this.totalVoices,
      throttled: this.throttled,
      errors: this.errors,
      soundCounts: { ...this.soundCounts },
      recent: this.recent.map((entry) => ({ ...entry })),
      lastSound: this.lastSound,
      lastGain: this.lastGain,
      lastDuration: this.lastDuration,
    };
  }

  dispose() {
    for (const [type, handler] of this.subscriptions) this.game.events?.off(type, handler);
    this.subscriptions = [];
    try {
      for (const loop of this.loops) {
        for (const node of loop.nodes) {
          try {
            node.stop?.();
          } catch {
            // already stopped
          }
        }
      }
      this.context?.close?.();
    } catch {
      // ignore teardown errors
    }
    this.context = null;
  }
}
