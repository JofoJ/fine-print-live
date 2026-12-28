// Who is watching each contestant, and who stays. Viewers chase what is happening
// from second to second. A highlight turns some of them into subscribers, more of
// them the more are watching, and a room pays those out when it is cleared.
// `docs/superpowers/specs/2026-12-23-audience-and-sponsors-design.md` has the why.

import { VIEWS } from './content/index.js';
import { changeSheet } from './contestants.js';
import { fillOf, isFull } from './fullHouse.js';
import { houseOf } from './house.js';
import { LAST_SAFE } from './season.js';
import { milestonesBetween } from './subscriberPerks.js';

const RESTING_VIEWERS = 200;
/** Of the root of the subscribers, not of the subscribers: a share of them would grow on itself for 18 floors. */
const RESTING_PER_ROOT = 5;
const CLIMB_SECONDS = 1.5;
const DRIFT_SECONDS = 6;
const EXCITEMENT_HALF_LIFE = 5;
const BORED_AFTER = 8;
const CHARM_STEP = 0.08; // The main game's is 0.04.
const VIEWERS_PER_WEIGHT = 1000;

const STAGE = Object.freeze({
  live: 0.5, monster: 0.25, monstersAtMost: 8, rank: 1, miniBoss: 3, boss: 6, danger: 1.5, dangerBelow: 0.3,
});
const EXCITES = Object.freeze({ kill: 0.5, first: 1, overkill: 0.75, combo: 0.75, dodge: 0.5 });
const WEIGHTS = Object.freeze({
  kill: VIEWS.VIEWS_KILL,
  first: VIEWS.VIEWS_FIRST,
  overkill: VIEWS.VIEWS_OVERKILL,
  combo: VIEWS.VIEWS_COMBO,
  closeCall: VIEWS.VIEWS_CLOSE_CALL,
  death: VIEWS.VIEWS_WIPE,
});

/**
 * One contestant's audience, as plain data. `pending` is what the room `roomId`
 * will pay; `combos` has each combo already paid there. `kinds` are the monsters
 * beaten before, and `diedIn` the rooms of this floor whose death has been paid. The
 * subscribers themselves are on the sheet, which outlives all of this.
 */
export function createAudience() {
  return {
    viewers: RESTING_VIEWERS,
    excitement: 0,
    idle: 0, // seconds in a live room since a hit was given or taken
    peak: RESTING_VIEWERS,
    pending: 0,
    roomId: null,
    combos: [],
    kinds: [],
    diedIn: [],
    full: false, // Whether more are watching than the fight alone would draw: fullHouse.js.
    fill: 0, // How near it is to that, 0 to 1.
  };
}

/** Leave the fight it was following, and what that was going to pay. For a death, and for a new floor. */
export function endFight(audience) {
  Object.assign(audience, { roomId: null, pending: 0, combos: [], idle: 0, full: false, fill: 0 });
}

/** How many watch when nothing is happening. */
export function restingViewers(subscribers) {
  return RESTING_VIEWERS + RESTING_PER_ROOT * Math.sqrt(subscribers);
}

export function charmFactor(charm) {
  return Math.max(0.5, 1 + CHARM_STEP * (charm - 5));
}

/**
 * What is in front of the camera, as a share of the resting crowd. `room` is null
 * outside a live one, or { monsters, rank, miniBoss, boss, health, idle }.
 */
export function stageOf(room) {
  if (!room) return 0;
  const { monsters, rank, miniBoss, boss, health, idle } = room;
  const stage = STAGE.live
    + STAGE.monster * Math.min(STAGE.monstersAtMost, monsters)
    + STAGE.rank * (rank ?? 0)
    + (miniBoss ? STAGE.miniBoss : 0)
    + (boss ? STAGE.boss : 0)
    + (health < STAGE.dangerBelow ? STAGE.danger : 0);
  return idle > BORED_AFTER ? stage / 2 : stage;
}

export class AudienceSystem {
  constructor({ ctx, game, rooms, events }) {
    this.ctx = ctx;
    this.game = game;
    this.rooms = rooms;
    this.events = events;
    events.on('hit', (hit) => this.#onHit(hit));
    events.on('contestantHit', ({ id, dot }) => this.#onHurt(id, dot));
    events.on('kill', (kill) => this.#onKill(kill));
    events.on('combo', (combo) => this.#onCombo(combo));
    events.on('evaded', ({ id }) => this.#excite(this.#byId(id), EXCITES.dodge));
    events.on('contestantDied', ({ id }) => this.#onDeath(this.#byId(id)));
    events.on('roomCleared', ({ roomId }) => this.#onCleared(roomId));
    events.on('segmentOver', ({ roomId }) => this.#onCleared(roomId)); // An encore is watched like any fight.
    // Rooms are numbered afresh on each floor, and in each chamber of a season.
    for (const type of ['floorChanged', 'chamberChanged']) {
      events.on(type, () => {
        for (const { audience } of game.contestants) {
          endFight(audience);
          audience.diedIn = [];
        }
      });
    }
  }

  #byId(id) {
    return this.game.contestants.find((contestant) => contestant.id === id) ?? null;
  }

  /**
   * The live room a contestant is fighting in, or null. One pressed into its shut
   * doorway is out of the room's square but still in the fight.
   */
  liveRoomOf({ body, audience }) {
    const inside = this.rooms.roomAt(body);
    if (inside?.state === 'live') {
      if (audience.roomId !== inside.id) Object.assign(audience, { roomId: inside.id, pending: 0, combos: [], idle: 0 });
      return inside;
    }
    const entered = audience.roomId === null ? null : this.rooms.byId(audience.roomId);
    return entered?.state === 'live' ? entered : null;
  }

  #excite(contestant, amount) {
    if (contestant && this.liveRoomOf(contestant)) contestant.audience.excitement += amount;
  }

  /** Turn viewers into subscribers the room will pay. */
  #highlight({ id, body, audience }, kind) {
    const gained = WEIGHTS[kind] * (audience.viewers / VIEWERS_PER_WEIGHT) * charmFactor(body.stats.charm) * houseOf(this.game).watched;
    audience.pending += gained;
    this.events.emit('highlight', { id, kind, gained });
  }

  #onHit({ sourceId, damage, dot }) {
    const contestant = this.#byId(sourceId);
    if (!contestant || !this.liveRoomOf(contestant)) return;
    contestant.audience.excitement += damage / (50 + 10 * contestant.body.level);
    if (!dot) contestant.audience.idle = 0;
  }

  #onHurt(id, dot) {
    const contestant = this.#byId(id);
    if (contestant && !dot) contestant.audience.idle = 0;
  }

  #onKill({ sourceId, kind, overkill, unpaid }) {
    const contestant = this.#byId(sourceId);
    if (!contestant || !this.liveRoomOf(contestant)) return;
    const { audience } = contestant;
    audience.excitement += EXCITES.kill + (overkill ? EXCITES.overkill : 0);
    if (unpaid) return;
    this.#highlight(contestant, 'kill');
    if (!audience.kinds.includes(kind)) {
      audience.kinds.push(kind);
      audience.excitement += EXCITES.first;
      this.#highlight(contestant, 'first');
    }
    if (overkill) this.#highlight(contestant, 'overkill');
  }

  #onCombo({ id: comboId, sourceId, targetId }) {
    const contestant = this.#byId(sourceId);
    if (!contestant || !this.liveRoomOf(contestant)) return;
    const { audience } = contestant;
    audience.excitement += EXCITES.combo;
    const key = `${targetId} ${comboId}`;
    if (audience.combos.includes(key)) return;
    audience.combos.push(key);
    this.#highlight(contestant, 'combo');
  }

  /** The room's subscribers go with the contestant. The death has its own, the first time in a room. */
  #onDeath(contestant) {
    const room = contestant && this.liveRoomOf(contestant);
    if (!room) return;
    const { audience } = contestant;
    audience.pending = 0;
    if (audience.diedIn.includes(room.id)) return;
    audience.diedIn.push(room.id);
    this.#highlight(contestant, 'death');
    this.#pay(contestant, room.id);
  }

  #onCleared(roomId) {
    for (const contestant of this.game.contestants) {
      const { body, audience } = contestant;
      if (audience.roomId !== roomId || !body.alive) continue;
      if (body.hp <= body.maxHp * VIEWS.CLOSE_CALL_PCT) this.#highlight(contestant, 'closeCall');
      this.#pay(contestant, roomId);
      endFight(audience);
      this.events.emit('roomWon', { id: contestant.id, roomId });
    }
  }

  #pay(contestant, roomId) {
    const { id, audience, sheet } = contestant;
    const gained = Math.round(audience.pending);
    audience.pending = 0;
    if (gained <= 0) return;
    const total = sheet.subscribers + gained;
    changeSheet(this.ctx, contestant, { ...sheet, subscribers: total });
    this.events.emit('subscribersGained', { id, roomId, gained, total });
    if (this.game.season?.stop > LAST_SAFE) return; // A perk is picked at a cot, and no more of those are left.
    for (const at of milestonesBetween(sheet.subscribers, total, sheet)) this.events.emit('milestoneReached', { id, at });
  }

  /** What is in front of a contestant's camera, for `stageOf`. */
  #scene(contestant) {
    const { body, audience } = contestant;
    const room = body.alive ? this.liveRoomOf(contestant) : null;
    if (!room) return null;
    const { dungeon, enemies } = this.rooms;
    const monsters = [...enemies.enemies.values()].filter((monster) => monster.alive && monster.roomId === room.id);
    const boss = monsters.some((monster) => monster.boss);
    const last = room.id === dungeon.exitRoomId;
    return {
      monsters: monsters.length,
      rank: dungeon.rooms[room.id].rank,
      miniBoss: boss && !last,
      boss: boss && last,
      health: body.hp / body.maxHp,
      idle: audience.idle,
    };
  }

  /** Whether the house is full, by the crowd `beyond` what the fight draws by itself. What draws viewers counts, so perks for that help. */
  #fill({ id, audience, derived: { full } }, beyond) {
    const was = audience.full;
    audience.full = isFull(beyond, full, was);
    audience.fill = audience.full ? 1 : fillOf(beyond, full);
    if (audience.full !== was) this.events.emit('fullHouse', { id, on: audience.full, perks: full !== null });
  }

  /** One step. Runs after rooms clear, so a room is paid by who was watching its last kill. */
  update(dt) {
    for (const contestant of this.game.contestants) {
      const { audience, sheet, derived } = contestant;
      const scene = this.#scene(contestant);
      if (scene) audience.idle += dt;
      const resting = restingViewers(sheet.subscribers);
      const stage = stageOf(scene);
      const brink = scene && scene.health < STAGE.dangerBelow ? derived.brinkViews : 1;
      const target = resting * (1 + stage + audience.excitement) * derived.viewsMult * brink;
      const seconds = target > audience.viewers ? CLIMB_SECONDS : DRIFT_SECONDS;
      audience.viewers += (target - audience.viewers) * (1 - Math.exp(-dt / seconds));
      audience.peak = Math.max(audience.peak, audience.viewers);
      this.#fill(contestant, scene ? audience.viewers / resting - 1 - stage : 0);
      audience.excitement *= Math.pow(0.5, dt / EXCITEMENT_HALF_LIFE); // Not `**`: see `exactMath.js`.
    }
  }
}
