// Procedural Web Audio for dungeon ambience and gameplay cues. Nothing is
// created until the first real user gesture; every sound is synthesized on
// demand from what sounds.js and skillSounds.js say, through a compressed master bus
// with per-event throttling and spatial gain. music.js plays beside it. It listens to
// events and reads state, and changes neither.

import { LIVE_MONSTERS, moveById } from '../game/content/live/monsters.js';
import { ATTACK_ID } from '../game/derive.js';
import { recordById } from '../game/items.js';
import { skillById } from '../game/skills.js';
import { cheerFor, crowdLevel } from './crowd.js';
import { Music } from './music.js';
import { castSound, noteOf, refusedSound, swapSound } from './skillSounds.js';
import { madeOf } from '../render/madeOf.js';
import { BOSS_SOUNDS } from './bossSounds.js';
import { MADE_OF_SOUNDS } from './madeOfSounds.js';
import { SOUNDS, UI_SOUNDS, blastSound, cheerSound, comboSound, countersignSound, flightSound, hitSound, killSound, signedSound, swingSound } from './sounds.js';
import { noiseSource } from './synth.js';

/** No sound starts with this many voices already going, and none that hardly matters with half as many. */
const MAX_VOICES = 18;
const BUSY_VOICES = 9;
const SMALL = new Set([
  'footstep', 'swingMiss', 'enemySwing', 'enemyWindup', 'slimeHop', 'coinCollected', 'torchSweep', 'torchRecoil', 'doorOpened', 'hitTick', 'shot', 'ringsOn', 'countSaid',
]);
/** What is a warning is heard however much else is going on. */
const ALWAYS = new Set(['cookSteps', 'cookLooks']);
/** What is heard over and over, and so never twice at quite the same pitch. */
const VARIED = new Set(['footstep', 'swingHit', 'swingMiss', 'swingShot', 'hit', 'kill', 'contestantHit', 'enemySwing', 'coinCollected', 'comesApart', 'shot', 'blast', 'blocked', 'dodge']);
const VARIES_BY = 0.06;
/** And each of its layers by a little more, and by how loud and long: the same blow is never made of quite the same parts. */
const LAYER_PITCH = 0.025;
const LAYER_SOFTER = 0.22;
const LAYER_LENGTH = 0.15;
/** From this radius a burst is heard as a blast. */
const BLAST_RADIUS = 0.8;
const DEFAULT_THROTTLE = 0.03;
const MIN_GAIN = 0.0001;
const CROWD_GAIN = 0.5; // with a full house
const AIR_GAIN = 0.05;
const AIR_SECONDS = 0.9; // to pass from the air of one place to the next's
const CROWD_SECONDS = 0.6; // for the murmur to follow the count
const SOUND_GAIN = 1.5;
const MUSIC_GAIN = 0.45;
/**
 * A turn of Double Booked is told by up to five events, all on the step that a place is cleared, along with the sound of
 * the room itself. These are the seconds after which each is heard, so that they come one after another.
 */
const TOLD_AFTER = Object.freeze({ ours: 0.6, theirs: 1.5, crewPutOut: 1.5, vanSent: 2.7, vanWaits: 3.7 });
/** Seconds that the music is down for a step of the Cook's: less than there are between two, or it would come up again under the next. */
const STEP_DUCK = 0.6;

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
  shot: 0.06,
  blast: 0.1,
  bossWindup: 0.12,
  bossPhase: 0.3,
  cheer: 0.45,
  hitTick: 0.12,
  ringsOn: 0.16,
  switchHeld: 0.25,
  lampLit: 0.12,
  lampOut: 0.12,
  plantsDazzled: 0.12,
  growthCut: 0.2,
  pieceOff: 0.08,
  pieceCleared: 0.05,
  sentOn: 0.05,
  cookSteps: 0.3,
  cookLooks: 1,
  hallGrown: 0.8,
  slammed: 0.06,
  tagged: 0.3,
  combo: 0.12,
  roomLive: 1,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * A narrow filter lets little of the noise through, and that little sounds faint. This is
 * what to turn it up by, so that a `gain` is about as loud in every band.
 */
function noiseBoost({ filterType = 'bandpass', freq, endFreq = freq, q = 0.9 }, sampleRate) {
  if (filterType === 'highpass') return 1;
  const middle = Math.sqrt(freq * endFreq);
  const band = filterType === 'lowpass' ? middle : (Math.PI / 2) * (middle / q);
  return clamp(0.6 / Math.sqrt(band / (sampleRate / 2)), 1, 4);
}

export class AudioSystem {
  /**
   * `scene()` says which music the moment asks for, as scene.js gives it; without one there
   * is no music. `settings` is what settings.js makes: how loud the player wants it.
   */
  constructor({ game, windowTarget, scene = null, place = null, settings = null } = {}) {
    if (!game) throw new Error('AudioSystem requires a game');
    this.game = game;
    this.scene = scene;
    this.place = place; // what the air sounds like where the listener is: `{ pitch, level }`, whether it is `light` there, and what is `said`
    this.light = false;
    this.said = undefined; // the number of the count that was said last
    this.settings = settings;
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
    this.musicVolume = null;
    this.output = null;
    this.music = null;
    this.noiseBuffer = null;
    this.loops = [];
    this.crowdGain = null;
    this.air = null;
    this.vary = noiseSource(0x9e3779b9);
    this.voiceCount = 0;
    this.mostVoices = 0;
    this.totalVoices = 0;
    this.throttled = 0;
    this.errors = 0;
    this.soundCounts = {};
    this.recent = [];
    this.lastSound = null;
    this.lastGain = 0;
    this.lastDuration = 0;
    this.lastPlayed = new Map();
    this.flying = new Map(); // projectile id -> the type of what it deals
    this.due = []; // sounds that are not to be heard yet: { at, key, layers, event }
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

  /** Play an event's own entry of SOUNDS, where it happened. */
  #hear(...types) {
    for (const type of types) this.#on(type, (event) => this.#play(type, SOUNDS[type](event ?? {}), event));
  }

  #hearLocal(...types) {
    for (const type of types) this.#onLocal(type, (event) => this.#play(type, SOUNDS[type](event), event));
  }

  #heldBy(id) {
    return this.game.contestants?.find((entry) => entry.id === id)?.derived?.attack.kind;
  }

  #subscribe() {
    this.#on('userGesture', ({ source } = {}) => this.enable(source ?? 'gesture'));
    this.#hear(
      'footstep', 'dodge', 'blocked', 'guardBroken', 'enemyWindup', 'enemySwing', 'slimeHop', 'slimeSplit',
      'coinCollected', 'itemPicked', 'itemStarted', 'chestOpened', 'keyCollected', 'keySpawned', 'doorOpened', 'doorUnlocked',
      'doorLocked', 'stairsReached', 'trapTriggered', 'torchRecoil', 'torchSweep', 'bossWindup', 'bossPhase',
      'roomLive', 'roomCleared', 'shortcutOpened', 'floorCleared', 'liveDrop', 'liveDropLanded', 'crateLeft',
      'blockTaken', 'gangBroken', 'towerUnsealed', 'raidCalled', 'raidWon', 'blockLost',
      'revolveWarned', 'revolveTurning', 'revolveSet', 'tideTurning', 'bossEbbed', 'bossReturned',
      'bossWilted', 'bossStirs', 'bossRegrown',
      'pieceOff', 'pieceCleared', 'piecesBack', 'pieFell', 'secondHelping', 'sentOn', 'jellySet', 'jellyLoose', 'cameOff',
      'switchThrown', 'gravitySet', 'switchHeld', 'slammed',
      'lampLit', 'lampOut', 'plantsDazzled', 'growthCut', 'hallGrown', 'cookSteps', 'cookLooks',
      'noticeServed', 'noticeAnswered', 'greenHeld', 'greenLost', 'greenRetaken', 'machineStarted',
      'putDown', 'turnedOver', 'turnedBack', 'lotTaken', 'lotRetaken',
      'boxTaken', 'boxDropped', 'boxDelivered', 'rowsLit', 'rowsLanded', 'runnerCaught', 'plateLit', 'plateRight', 'plateWrong',
      'encoreBegan', 'encoreLanded', 'voteClosed', 'crowdActed', 'dareMade', 'dareMet',
    );
    this.#hearLocal(
      'contestantHit', 'contestantDied', 'levelUp', 'milestoneReached', 'sponsorOffer', 'sponsorSigned',
      'sponsorDelivery', 'parcelGranted', 'parcelOpened', 'liveDropTaken', 'encoreReady', 'tagged', 'tagLost', 'carriedOff',
    );
    this.#onLocal('encoreRefused', () => { if (this.game.season) this.#play('encoreRefused', SOUNDS.encoreRefused(), this.game.local().body); });

    // ---- A fight ---------------------------------------------------------------
    for (const type of ['swingHit', 'swingMiss']) {
      this.#on(type, (event) => this.#play(type, swingSound(this.#heldBy(event.sourceId), Boolean(event.heavy)), event));
    }
    this.#on('hit', (event) => {
      // Only a basic attack has a step, and what is held may have changed since a shot left it.
      const held = Number.isInteger(event.comboStep) ? this.#heldBy(event.sourceId) : null;
      const layers = hitSound({ ...event, weapon: held });
      // The thump of a hit that kills is the kill's own.
      this.#play(event.dot ? 'hitTick' : 'hit', event.killed && !event.dot ? layers.slice(1) : layers, event);
      if (this.light && !event.dot) this.#play('ringsOn', SOUNDS.ringsOn(), event);
    });
    this.#on('kill', (event) => {
      const boss = LIVE_MONSTERS[event.kind]?.boss ?? String(event.kind).includes('-');
      this.#play('kill', killSound({ ...event, boss }), event);
      if (!boss) this.#play('comesApart', MADE_OF_SOUNDS[madeOf(event.kind)[0]] ?? [], event);
      if (boss) this.music?.duck(0.15, 0.9);
      else if (event.overkill) this.music?.duck(0.45, 0.2);
    });
    this.#on('combo', (event) => this.#play('combo', comboSound(event.id), event));
    this.#on('bossPhase', () => this.music?.duck(0.2, 0.5));
    // The band goes quieter with each step, as anybody would.
    this.#on('cookSteps', ({ step = 1, of = 6 } = {}) => this.music?.duck(1 - 0.6 * (step / of), STEP_DUCK));
    this.#on('cookLooks', () => this.music?.duck(0.3, 0.9));
    // A star of the other show: the band stops for it, and then has its tune in it as well.
    this.#on('starEnters', (event) => {
      this.#play('starEnters', SOUNDS.starEnters(event));
      this.music?.duck(0.25, 0.5);
    });
    // Both sides may win a place on one step, and each is heard.
    this.#on('actWon', (event) => this.#playIn(TOLD_AFTER[event.by], `actWon:${event.by}`, SOUNDS.actWon(event)));
    for (const type of ['crewPutOut', 'vanSent', 'vanWaits']) this.#on(type, (event) => this.#playIn(TOLD_AFTER[type], type, SOUNDS[type](event)));
    this.#on('headlinerWorked', (event) => {
      this.#play(`headliner:${event.act}`, SOUNDS.headlinerWorked(event), event);
      this.#playIn(event.seconds ?? 0, `headlinerComes:${event.act}`, SOUNDS.headlinerComes(event), event);
    });
    this.#on('wentDown', (event) => this.#play('guardBroken', SOUNDS.guardBroken(), event));
    this.#on('gotUp', (event) => this.#play('trapTriggered', SOUNDS.trapTriggered(), event));
    this.#on('slipped', (event) => this.#play('dodge', SOUNDS.dodge(), event));
    this.#on('decoyBurst', (event) => this.#play('guardBroken', SOUNDS.guardBroken(), event));

    // ---- Skills ----------------------------------------------------------------
    this.#on('skillCast', (event) => {
      const skill = skillById(event.skillId);
      if (['dash', 'leap'].includes(skill?.shape.kind)) this.#play('dodge', SOUNDS.dodge(), event);
      if (skill) this.#play('skillCast', castSound(skill), event);
    });
    this.#on('countersigned', (event) => this.#play('countersigned', countersignSound(noteOf(event.cls), noteOf(event.by)), event));
    this.#on('blink', (event) => this.#play('dodge', SOUNDS.dodge(), event));
    this.#onLocal('barSwapped', ({ bar }) => this.#play('barSwapped', swapSound(bar), this.game.local().body));
    // Busy is no refusal to be told of: the key was only pressed early.
    this.#onLocal('skillFailed', ({ reason }) => {
      if (reason !== 'busy') this.#play('skillFailed', refusedSound(reason), this.game.local().body);
    });
    // A cleanse and a strip make no hit and no heal, so such a skill is heard as it lands, at its caster.
    this.#on('effectsLanded', ({ id, skillId }) => {
      const kinds = skillById(skillId)?.effects.map(({ kind }) => kind) ?? [];
      const heard = kinds.includes('damage') || kinds.includes('heal');
      if (heard || !(kinds.includes('cleanse') || kinds.includes('strip'))) return;
      this.#zap(this.game.contestants.find((entry) => entry.id === id)?.body);
    });
    // A weapon's own shot is told by who holds it; any other by what it is.
    this.#on('swingShot', (event) => {
      const type = this.game.contestants?.find((entry) => entry.id === event.sourceId)?.derived?.attack.type;
      this.#play('swingShot', [...SOUNDS.swingShot({ ...event, weapon: this.#heldBy(event.sourceId) }), ...flightSound(type)], event);
    });
    this.#on('waveSpawned', (event) => {
      if (event.skillId === 'aftershock') this.#play('blast', blastSound('blunt'), event);
    });
    this.#on('projectileSpawned', (event) => {
      if (event.skillId === ATTACK_ID) return;
      const type = this.#typeOf(event.skillId);
      this.flying.set(event.id, type);
      this.#play('shot', flightSound(type), event);
    });
    this.#on('projectileBurst', (event) => {
      const type = this.flying.get(event.id);
      this.flying.delete(event.id);
      if (event.radius >= BLAST_RADIUS) this.#play('blast', blastSound(type ?? 'blunt'), event);
    });
    this.#on('floorChanged', () => {
      this.flying.clear();
      this.due = [];
    });
    this.#on('chain', ({ points }) => this.#zap(points[0]));
    this.#on('beam', ({ points }) => this.#zap(points[0]));
    this.#on('zoneSpawned', (event) => {
      if (recordById(event.skillId)?.shape.lobbed) this.#play('torchSweep', SOUNDS.torchSweep(), event);
    });
    this.#on('heal', ({ targetId }) => {
      if (targetId === this.game.localId) this.#restored();
    });
    this.#on('restored', ({ targetId, hp }) => {
      // One that gave Health is heard as a heal.
      if (targetId === this.game.localId && hp <= 0) this.#restored();
    });

    // ---- The show: a class, gear, the crowd ---------------------------------------
    this.#onLocal('classSigned', ({ cls }) => {
      this.#play('classSigned', signedSound(noteOf(cls)));
      this.music?.duck(0.3, 0.8);
    });
    this.#on('chestLooted', ({ gear }) => {
      if (gear?.length > 0) this.#play('gearFound', SOUNDS.gearFound());
    });
    this.#on('tick', () => {
      this.#playDue();
      this.#followCrowd();
      this.#followPlace();
    });
    this.#onLocal('highlight', ({ kind }) => this.#cheer(cheerFor(kind, this.#viewers())));
    this.#on('crowdActed', () => this.#cheer(1));
    this.#onLocal('stoodUp', () => this.#cheer(1));
    this.#onLocal('fullHouse', ({ on, perks }) => { if (on && perks) this.#cheer(1); });
    this.#onLocal('liveDropLanded', () => this.#cheer(0.9));
  }

  #zap(at) {
    this.#play('trapTriggered', SOUNDS.trapTriggered(), at);
  }

  /** What a skill, an item or a move deals, as a damage type, or null. */
  #typeOf(id) {
    return (recordById(id) ?? moveById(id))?.effects?.find(({ kind }) => kind === 'damage')?.type ?? null;
  }

  #restored() {
    this.#play('restored', SOUNDS.restored(), this.game.local().body);
  }

  #cheer(force) {
    if (force > 0) this.#play('cheer', cheerSound(force));
  }

  /** One of a boss's moments, for bossShow.js. */
  moment(kind) {
    this.#play(`boss:${kind}`, BOSS_SOUNDS[kind]());
  }

  /** A sound the panels ask for by name. One there is no such sound for does nothing. */
  ui(name) {
    if (Object.hasOwn(UI_SOUNDS, name)) this.#play(`ui:${name}`, UI_SOUNDS[name]());
  }

  /** A browser may not take a pad's button for leave to make a sound. Then it is on once the browser says so. */
  enable(source = 'gesture') {
    if (!this.supported) return false;
    if (!this.context) this.#createGraph();
    if (!this.context) return false;
    try {
      if (this.context.state === 'suspended' && typeof this.context.resume === 'function') {
        const result = this.context.resume();
        if (result && typeof result.catch === 'function') {
          result.then(() => { if (source === 'gamepad' && this.context.state === 'running') this.enable(source); }).catch(() => {});
        }
      }
    } catch {
      this.errors += 1;
    }
    if (source === 'gamepad' && this.context.state !== 'running') return false;
    if (!this.enabled) {
      this.enabled = true;
      this.game.audioEnabled = true;
      this.game.events?.emit('audioEnabled', { source });
    }
    return true;
  }

  /** Once a frame: the music follows the moment. */
  sync({ paused = false } = {}) {
    if (this.enabled && this.music && this.scene) this.music.follow(this.scene({ paused }));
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

      // Everything a hit can make goes through one compressor, the music beside it, so that
      // the band does not pump with every blow. A last limiter keeps the two from clipping.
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
      this.soundVolume = ctx.createGain();
      this.musicVolume = ctx.createGain();
      this.output = ctx.createGain();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 0;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.001;
      limiter.release.value = 0.12;
      this.sfxBus.connect(this.master);
      this.loopBus.connect(this.master);
      this.master.connect(this.compressor);
      this.compressor.connect(this.soundVolume);
      this.soundVolume.connect(this.output);
      this.musicVolume.connect(this.output);
      this.output.connect(limiter);
      limiter.connect(ctx.destination);

      // Shared noise buffer for footsteps, swings and impacts.
      const length = Math.max(1, Math.floor(ctx.sampleRate * 2));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      const next = noiseSource();
      for (let i = 0; i < length; i += 1) data[i] = next();
      this.noiseBuffer = buffer;
      this.#startLoops(ctx);
      if (this.scene) this.music = new Music({ ctx, out: this.musicVolume });
      if (this.settings) this.settings.onChange((choice) => this.#setVolumes(choice));
      else this.#setVolumes({ sound: 1, music: 1, muted: false });
    } catch {
      this.errors += 1;
      this.context = null;
    }
  }

  /** What the ear calls half as loud is a good deal less than half. */
  #setVolumes({ sound, music, muted }) {
    const now = this.context.currentTime;
    this.soundVolume.gain.setTargetAtTime(SOUND_GAIN * sound ** 1.6, now, 0.02);
    this.musicVolume.gain.setTargetAtTime(MUSIC_GAIN * music ** 1.6, now, 0.02);
    this.output.gain.setTargetAtTime(muted ? 0 : 1, now, 0.02);
  }

  #startLoops(ctx) {
    try {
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
        { name: 'crowd', nodes: [crowd, breath] },
      ];
      if (this.place) this.#startAir(ctx);
    } catch {
      this.errors += 1;
    }
  }

  /** The air of the place: the same noise, low, with a swell in it slow enough for a sea. */
  #startAir(ctx) {
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const swell = ctx.createGain();
    swell.gain.value = 0.75;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    noise.connect(filter);
    filter.connect(swell);
    swell.connect(gain);
    gain.connect(this.loopBus);
    noise.start();
    const tide = ctx.createOscillator();
    tide.type = 'sine';
    tide.frequency.value = 0.13;
    const depth = ctx.createGain();
    depth.gain.value = 0.25;
    tide.connect(depth);
    depth.connect(swell.gain);
    tide.start();
    this.air = { filter, gain };
    this.loops.push({ name: 'air', nodes: [noise, tide] });
  }

  /** Whether there is room for one more sound of this kind. A sound is asked for once, however many layers it has. */
  #mayPlay(key) {
    if (!this.enabled || !this.context || this.context.state === 'closed') return false;
    const now = this.context.currentTime;
    const full = !ALWAYS.has(key) && this.voiceCount >= (SMALL.has(key) ? BUSY_VOICES : MAX_VOICES);
    if (full || now - (this.lastPlayed.get(key) ?? -Infinity) < (THROTTLES[key] ?? DEFAULT_THROTTLE)) {
      this.throttled += 1;
      return false;
    }
    this.lastPlayed.set(key, now);
    return true;
  }

  /** Play a sound's layers together, at the event's place if it has one. */
  #play(key, layers, event = null) {
    if (layers.length === 0 || !this.#mayPlay(key)) return;
    this.soundCounts[key] = (this.soundCounts[key] ?? 0) + 1;
    if (!VARIED.has(key)) {
      for (const layer of layers) this.#voice(key, layer, event, 1);
      return;
    }
    const pitch = 1 + VARIES_BY * this.vary();
    for (const [i, layer] of layers.entries()) {
      // The first is the weight of it, and always as written.
      const gain = (layer.gain ?? 0.18) * (i === 0 ? 1 : 1 - LAYER_SOFTER * Math.abs(this.vary()));
      const duration = (layer.duration ?? 0.15) * (i === 0 ? 1 : 1 + LAYER_LENGTH * this.vary());
      this.#voice(key, { ...layer, gain, duration }, event, pitch * (1 + LAYER_PITCH * this.vary()));
    }
  }

  /** Play a sound so many seconds from now. Until then it takes no voice from any other. */
  #playIn(seconds, key, layers, event = null) {
    if (this.enabled) this.due.push({ at: this.context.currentTime + seconds, key, layers, event });
  }

  #playDue() {
    if (this.due.length === 0 || !this.context) return;
    const now = this.context.currentTime;
    const ready = this.due.filter(({ at }) => at <= now);
    this.due = this.due.filter(({ at }) => at > now);
    for (const { key, layers, event } of ready) this.#play(key, layers, event);
  }

  /** Where a sound comes from: to one side of the listener, and fainter with distance. */
  #spatial(event) {
    let pan = 0;
    let gain = 1;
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

  #track(key, source, amp, gain, duration) {
    this.voiceCount += 1;
    this.mostVoices = Math.max(this.mostVoices, this.voiceCount);
    this.totalVoices += 1;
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
        amp.disconnect();
      } catch {
        // already disconnected
      }
    };
  }

  /** One layer: a tone, or noise through a filter. Both glide from `freq` to `endFreq`. */
  #voice(key, {
    noise = false,
    type = 'sine',
    filterType = 'bandpass',
    freq = 440,
    endFreq = null,
    q = 0.9,
    duration = 0.15,
    gain = 0.18,
    attack = noise ? 0.004 : 0.006,
    pan = null,
    delay = 0,
  }, event, pitch) {
    try {
      const ctx = this.context;
      const spatial = pan === null ? this.#spatial(event) : { pan, gain: 1 };
      const boost = noise ? noiseBoost({ filterType, freq, endFreq: endFreq ?? freq, q }, ctx.sampleRate) : 1;
      const finalGain = clamp(gain * boost * spatial.gain, MIN_GAIN, 0.85);
      const start = ctx.currentTime + delay;
      const source = noise ? ctx.createBufferSource() : ctx.createOscillator();
      const shaped = noise ? ctx.createBiquadFilter() : source;
      shaped.type = noise ? filterType : type;
      shaped.frequency.setValueAtTime(Math.max(20, freq * pitch), start);
      if (endFreq !== null) shaped.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq * pitch), start + duration);
      if (noise) {
        source.buffer = this.noiseBuffer;
        source.loop = true;
        shaped.Q.value = q;
        source.connect(shaped);
      }
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(MIN_GAIN, start);
      amp.gain.exponentialRampToValueAtTime(Math.max(MIN_GAIN * 2, finalGain), start + Math.min(attack, duration * 0.5));
      amp.gain.exponentialRampToValueAtTime(MIN_GAIN, start + duration);
      shaped.connect(amp);
      this.#route(amp, spatial.pan);
      this.#track(key, source, amp, finalGain, duration);
      if (noise) source.start(start, (this.totalVoices * 0.137) % 1.5);
      else source.start(start);
      source.stop(start + duration + 0.03);
    } catch {
      this.errors += 1;
    }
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

  #followPlace() {
    if (!this.enabled || !this.air) return;
    const { pitch, level, light = false, said = null } = this.place();
    this.light = light;
    this.#sayCount(said);
    const share = 1 / 60 / AIR_SECONDS;
    const { gain, filter } = this.air;
    gain.gain.value += (AIR_GAIN * level - gain.gain.value) * share;
    filter.frequency.value = pitch;
  }

  /** Each number once, as it comes up: not the one that was already up when the listener came by. */
  #sayCount(said) {
    const number = said?.number ?? null;
    if (number !== null && this.said !== undefined && this.said !== null && number !== this.said) this.#play('countSaid', SOUNDS.countSaid(said));
    this.said = number;
  }

  getInfo() {
    return {
      supported: this.supported,
      created: this.created,
      enabled: this.enabled,
      contextState: this.context ? this.context.state : 'none',
      masterGain: this.master ? Number(this.master.gain.value.toFixed(3)) : 0,
      compressor: Boolean(this.compressor),
      volumes: this.settings ? { ...this.settings.now } : null,
      music: this.music?.getInfo() ?? null,
      loops: this.loops.map((loop) => loop.name),
      air: this.air ? Number(this.air.gain.gain.value.toFixed(3)) : 0,
      crowd: this.crowdGain ? Number(this.crowdGain.gain.value.toFixed(3)) : 0,
      activeVoices: this.voiceCount,
      mostVoices: this.mostVoices,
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
      this.music?.dispose();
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
