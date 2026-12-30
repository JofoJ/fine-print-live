import { EventBus } from '../core/events.js';
import { clearEdges } from '../core/intent.js';
import { FIXED_STEP } from '../core/loop.js';
import { RNG, normalizeSeed } from '../core/rng.js';
import { arenaById } from '../world/floors/chambers.js';
import { FLOOR_STOPS, placeOf, roomOf } from './season.js';
import { restingViewers } from './audience.js';
import { newGravity } from './gravity.js';
import { createHardship } from './hardship.js';

/** Seconds after one hit pause in which only a longer one counts. */
const PAUSE_APART = 0.15;

export const GAME_VERSION = '0.1.0';

/**
 * Central game object: the clock, seed, event bus, command registry, contestants
 * and run state. `sim.js` registers the play actions and the systems.
 */
export class Game {
  /** `save` is the world a run goes on from, as worldSave.js has it, or null. */
  constructor({ seed, save = null } = {}) {
    if (seed === undefined || seed === null || seed === '') throw new TypeError('Game requires a seed');
    this.version = GAME_VERSION;
    this.seed = String(seed); // as it was given, for the record of a saved world
    this.runSeed = normalizeSeed(seed);
    this.rng = new RNG(this.runSeed);
    this.events = new EventBus();
    this.actions = new Map();
    this.systems = [];
    this.pausedSystems = []; // what goes on while a hit stops the clock
    this.contestants = [];
    this.localId = null;

    this.tick = 0;
    this.time = 0;
    this.mode = 'player';
    this.gameState = 'playing';
    this.goal = 'idle';

    this.floorNumber = 1;
    this.nextFloor = null; // where the stairs of the floor just cleared lead, or null: the run is over
    this.slain = save?.slain ?? 0;
    this.deaths = save?.deaths ?? 0; // times everyone was down at once
    this.beaten = (save?.beaten ?? []).map((each) => ({ ...each })); // { floor, name } of each boss beaten this run
    this.liveBoss = null; // { roomId, name } of the boss in the live room, or null
    this.saved = save !== null; // whether the run is of a saved world
    this.saves = save?.saves ?? 0; // how many times that world has been saved
    this.playedBefore = save?.seconds ?? 0; // seconds played in it before this visit
    this.record = [...(save?.record ?? [])]; // what has happened in this run: record.js
    this.floorSeed = null;
    this.currentRoom = null;
    this.clearedRooms = [];
    this.rooms = []; // RoomSystem's own list
    this.enemiesAlive = 0;
    this.boss = null;
    this.segment = null; // the one being played: segments.js
    this.turf = null; // who holds what, on a floor that gangs hold: turf.js
    this.holding = null; // which towns are held, on the floor where they can be lost: holding.js
    this.revolves = []; // the rounds of floor that turn: revolve.js
    this.gravity = newGravity(null); // which way the switches of the floor stand, where it has any: gravity.js
    this.tide = null; // { phase, clock } on a floor that the sea comes into: tide.js
    this.growth = null; // the lamps, and what has grown where none of them reaches, on a floor that has them: growth.js
    this.billing = null; // whose each place is, on the floor that two shows have booked: billing.js
    this.cook = null; // when the Cook looks in, and what there is to be under, on her floor: cook.js
    this.hardship = createHardship(); // who keeps falling where: hardship.js
    this.controlIdleSeconds = 0;
    this.progressAge = 0;
    this.beats = {};
    this.deathCard = null;
    this.lastToast = null;
    this.audioEnabled = false;
    this.hasKey = false;
    this.hitPause = 0;
    this.lastPause = { seconds: 0, until: 0 }; // the longest of late, and until when it counts
    this.season = null; // the run of The Season, from season.js, or null on the show's floors
    this.sandbox = false; // a room to practise in, where MP refills
    this.nextCastId = 1; // numbers every skill cast
    this.telemetryProvider = null;

    this.#registerCoreActions();
  }

  #registerCoreActions() {
    this.registerAction('ping', () => 'pong');

    this.registerAction('advance', ({ seconds } = {}) => {
      const duration = Number(seconds);
      if (!Number.isFinite(duration) || duration < 0 || duration > 3600) {
        throw new RangeError('advance.seconds must be between 0 and 3600');
      }
      const steps = Math.round(duration / FIXED_STEP);
      for (let i = 0; i < steps; i += 1) this.step();
      return { steps, tick: this.tick, time: this.time };
    });
  }

  registerAction(name, handler) {
    if (typeof name !== 'string' || name.length === 0) throw new TypeError('Action name required');
    if (typeof handler !== 'function') throw new TypeError('Action handler must be a function');
    this.actions.set(name, handler);
    return () => this.actions.delete(name);
  }

  addContestant(contestant) {
    if (this.contestants.some(({ id }) => id === contestant.id)) {
      throw new Error(`Contestant id already taken: ${contestant.id}`);
    }
    this.contestants.push(contestant);
    return contestant;
  }

  /** One has left the game for good. The rest play on without it. */
  removeContestant(id) {
    const index = this.contestants.findIndex((contestant) => contestant.id === id);
    if (index < 0) return;
    const [{ name }] = this.contestants.splice(index, 1);
    this.events.emit('contestantLeft', { id, name });
  }

  /** The contestant this screen plays and follows, or null. */
  local() {
    return this.contestants.find(({ id }) => id === this.localId) ?? null;
  }

  /** Register a fixed-step simulation system: fn(dt, time, game). */
  addSystem(system) {
    if (typeof system !== 'function') throw new TypeError('System must be a function');
    this.systems.push(system);
    return () => {
      const index = this.systems.indexOf(system);
      if (index >= 0) this.systems.splice(index, 1);
    };
  }

  /** Register what is done instead of every system on a step that a hit pause holds: fn(dt). */
  addPausedSystem(system) {
    this.pausedSystems.push(system);
  }

  act(name, args = {}) {
    const handler = this.actions.get(name);
    if (!handler) return { ok: false, error: `unknown action: ${String(name)}` };
    try {
      const result = handler(args && typeof args === 'object' ? args : {}, this);
      return { ok: true, result };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  /**
   * Freeze simulation systems briefly to sell impact (hit-stop). Only for one alone: it
   * stops everybody, and nobody should stumble at each hit another contestant lands. Soon
   * after a pause only a longer one counts, so that a flurry of blows does not stutter.
   */
  triggerHitPause(seconds) {
    if (this.contestants.length > 1) return this.hitPause;
    const value = Number(seconds);
    if (Number.isFinite(value) && value > 0) {
      if (this.time < this.lastPause.until && value <= this.lastPause.seconds) return this.hitPause;
      this.hitPause = Math.max(this.hitPause, value);
      this.lastPause = { seconds: value, until: this.time + this.hitPause + PAUSE_APART };
    }
    return this.hitPause;
  }

  /** One fixed simulation step. Every system can read a press; then it is gone. In a hit pause a press waits, and only cooldowns run. */
  step() {
    this.tick += 1;
    this.time = this.tick / 60;
    if (this.hitPause > 0) {
      this.hitPause = Math.max(0, this.hitPause - FIXED_STEP);
      for (const system of this.pausedSystems) system(FIXED_STEP);
      this.events.emit('tick', { tick: this.tick, time: this.time, paused: true });
      return;
    }
    for (const system of this.systems) system(FIXED_STEP, this.time, this);
    for (const { intent } of this.contestants) clearEdges(intent);
    this.events.emit('tick', { tick: this.tick, time: this.time });
  }

  state() {
    return {
      version: this.version,
      contestants: this.contestants.map(({ id, name, look, body, sheet, derived, cooldowns, cast, countersign, audience, encore }) => ({
        id,
        name,
        race: sheet.race,
        cls: sheet.cls,
        second: sheet.second,
        look: look ? { ...look } : null,
        x: body.x,
        z: body.z,
        vx: body.vx,
        vz: body.vz,
        facing: body.facing,
        action: body.action,
        hp: body.hp,
        maxHp: body.maxHp,
        mp: body.mp,
        maxMp: body.maxMp,
        stamina: body.stamina,
        maxStamina: body.maxStamina,
        level: body.level,
        xp: sheet.xp,
        unspent: sheet.unspent,
        gold: sheet.gold,
        banked: sheet.banked,
        items: { ...sheet.items },
        locker: { ...sheet.locker },
        belt: { ...sheet.belt },
        gear: { ...sheet.gear },
        equipped: { ...sheet.equipped },
        stats: { ...body.stats },
        dead: body.dead,
        loadout: [...sheet.loadout],
        spare: [...sheet.spare],
        bar: sheet.bar,
        known: [...derived.known],
        skillLevels: { ...derived.skillLevels },
        cooldowns: { ...cooldowns },
        encore: { charge: encore.charge, act: encore.act?.act ?? null },
        countersign: countersign ? { ...countersign } : null,
        cast: cast ? { skillId: cast.skillId, itemId: cast.itemId ?? null, phase: cast.phase } : null,
        audience: {
          viewers: audience.viewers,
          resting: restingViewers(sheet.subscribers) * derived.viewsMult,
          subscribers: sheet.subscribers,
          pending: audience.pending,
          peak: audience.peak,
          full: audience.full,
          fill: audience.fill,
          perks: derived.full !== null,
        },
      })),
      localId: this.localId,
      season: this.season && {
        run: this.season.run, backstage: this.season.backstage && { ...this.season.backstage }, over: this.season.over, stop: this.season.stop + 1, stops: this.season.stops.length, place: placeOf(this.season.stop) + 1, places: FLOOR_STOPS.length, kind: arenaById(roomOf(this.season)).kind, reward: this.season.contract.reward, clause: this.season.contract.clause, rematch: this.season.contract.rematch ? this.season.rematch : null, goal: this.season.contract.goal, term: this.season.term && { ...this.season.term }, contracts: this.season.contracts,
        vote: this.season.vote && { ...this.season.vote }, verdict: this.season.verdict, act: this.season.act && { ...this.season.act }, dare: this.season.dare && { ...this.season.dare }, favors: [...this.season.favors],
      },
      floorNumber: this.floorNumber,
      nextFloor: this.nextFloor,
      gold: this.local()?.sheet.gold ?? 0, // the local contestant's own purse
      banked: this.local()?.sheet.banked ?? 0,
      slain: this.slain,
      deaths: this.deaths,
      record: [...this.record],
      goal: this.goal,
      mode: this.mode,
      gameState: this.gameState,
      runSeed: this.runSeed,
      floorSeed: this.floorSeed,
      currentRoom: this.currentRoom,
      clearedRooms: [...this.clearedRooms],
      rooms: this.rooms.map(({ id, kind, state, seen }) => ({ id, kind, state, seen })),
      enemiesAlive: this.enemiesAlive,
      boss: this.boss ? { ...this.boss } : null,
      controlIdleSeconds: Number(this.controlIdleSeconds.toFixed(4)),
      progressAge: Number(this.progressAge.toFixed(4)),
      beats: { ...this.beats },
      deathCard: this.deathCard
        ? { ...this.deathCard, goldLost: this.deathCard.lost?.[this.localId] ?? 0, timeLeft: Number(this.deathCard.timeLeft.toFixed(3)) }
        : null,
      lastToast: this.lastToast,
      hasKey: this.hasKey,
      hitPause: Number(this.hitPause.toFixed(4)),
      audioEnabled: this.audioEnabled,
      time: Number(this.time.toFixed(6)),
      tick: this.tick,
    };
  }

  /**
   * Everything that can change a later step, as plain data. The toast and the
   * audio flag are left out: the HUD and the audio system write them, and no
   * rule reads them. The rooms are in RoomSystem's snapshot.
   */
  snapshot() {
    const {
      events, actions, systems, pausedSystems, telemetryProvider, lastToast, audioEnabled, rng, contestants, rooms, cook, billing, ...state
    } = this;
    return structuredClone({
      ...state,
      ...(cook && { cook }), // Said only where there is one, so that no other floor's hash knows of it.
      ...(billing && { billing }), // The same.
      rng: rng.snapshot(),
      contestants: contestants.map(({ body, ...entry }) => ({ ...entry, body: body.snapshot() })),
    });
  }

  setTelemetryProvider(provider) {
    this.telemetryProvider = typeof provider === 'function' ? provider : null;
  }

  telemetry() {
    const extra = this.telemetryProvider ? this.telemetryProvider() : {};
    return {
      tick: this.tick,
      time: Number(this.time.toFixed(6)),
      mode: this.mode,
      gameState: this.gameState,
      runSeed: this.runSeed,
      actionCount: this.actions.size,
      systemCount: this.systems.length,
      listeners: this.events.listenerCount(),
      ...extra,
    };
  }
}
