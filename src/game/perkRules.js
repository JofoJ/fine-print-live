// The perks that do something at a moment, rather than change a number: as a room goes
// live, at a hit, at a kill, at a last breath. Each is a kind on a perk record that
// `derive` passes on, so nothing here asks what race, class or gear anyone has.

import { LIVE_MONSTERS } from './content/live/monsters.js';
import { STATUS_TURN_SECONDS } from './derive.js';
import { houseFor } from './fullHouse.js';
import { hasten } from './pace.js';

/** How much of the main game's gauge is a second of a rush. */
const GAUGE_PER_RUSH_SECOND = 50;
/** How near a dodge has to pass, from edge to edge, to count as going through somebody. */
const HAUNT_GAP = 0.15;
const VIEWERS_PER_GOLD = 200;
const GATE_COINS = 8;

/** The damage a monster deals: that of the first of its moves to deal any, or null. */
function blowOf(kind) {
  const effects = LIVE_MONSTERS[kind]?.moves.flatMap((move) => move.effects) ?? [];
  return effects.find((effect) => effect.kind === 'damage')?.type ?? null;
}

export class PerkRules {
  constructor({ game, rooms, combat, pickups, events }) {
    Object.assign(this, { game, rooms, combat, pickups, events });
    this.stood = []; // ids of the contestants who have stood up on this floor, one for each time
    this.stoodHere = []; // and in this room, for a perk that is back in the next
    this.beaten = {}; // contestant id -> how many it has beaten since its skills were last readied
    this.picked = []; // "contestant monster" for each pocket picked
    events.on('floorChanged', () => { this.stood = []; this.picked = []; });
    // Monsters are numbered afresh in each chamber of a season. A stand is still one for the whole run.
    events.on('chamberChanged', () => { this.picked = []; });
    for (const type of ['roomLive', 'waveArrived']) events.on(type, ({ roomId }) => this.#onLive(roomId));
    for (const over of ['roomCleared', 'roomReset', 'segmentOver', 'floorChanged', 'chamberChanged']) events.on(over, () => this.#undress());
    events.on('roomLive', ({ roomId }) => {
      // For whoever is on the way in, too, but not for somebody in the middle of another fight.
      for (const { body, derived } of this.game.contestants) {
        if (this.rooms.roomAt(body)?.id === roomId || !this.rooms.countsAsLive(body)) body.waived = derived.waiver;
      }
    });
    events.on('roomWon', ({ id }) => this.#gatePay(this.#byId(id)));
    events.on('hit', (hit) => this.#onHit(hit));
    events.on('kill', (kill) => this.#onKill(kill));
    events.on('statusApplied', (applied) => this.#onStatus(applied));
    combat.terms.push((source, target) => (target.boss ? this.#byId(source?.id)?.derived.bossDealt ?? 1 : 1));
    combat.lastStands.push((contestant) => this.#stand(contestant));
  }

  #byId(id) {
    return this.game.contestants.find((contestant) => contestant.id === id) ?? null;
  }

  #onLive(roomId) {
    this.stoodHere = [];
    for (const { body, derived } of this.game.contestants) {
      Object.assign(body, { hide: null, bare: derived.bareTaken });
      if (!body.alive || this.rooms.roomAt(body)?.id !== roomId) continue;
      if (derived.startGauge) body.rush = Math.max(body.rush, derived.startGauge / GAUGE_PER_RUSH_SECOND);
      const { startStatus } = derived;
      if (startStatus) this.combat.applyStatus(body, startStatus.status, startStatus.turns * STATUS_TURN_SECONDS, { source: body });
    }
  }

  /** A Shield that mends whoever is behind it, while there is a fight to be shielded from. */
  #onStatus({ targetId, id, seconds }) {
    const holder = id === 'shielded' ? this.#byId(targetId) : null;
    const { shieldHeal = 0 } = holder?.body.mods ?? {};
    if (shieldHeal > 0 && this.rooms.countsAsLive(holder.body)) this.combat.heal(holder.body, shieldHeal * seconds * holder.body.maxHp, seconds);
  }

  /** A fight is over: nobody wears a hide, or misses one. */
  #undress() {
    for (const { body } of this.game.contestants) Object.assign(body, { hide: null, bare: 1, waived: false, surfs: false });
  }

  /** Gold for whoever was watching as a room was won. */
  #gatePay({ id, body, audience, derived: { gatePay } }) {
    const gold = Math.min(gatePay, Math.round(audience.viewers / VIEWERS_PER_GOLD));
    const coins = Math.min(gold, GATE_COINS);
    if (coins === 0) return;
    const each = Math.floor(gold / coins);
    const odd = gold - each * coins;
    this.pickups.spawnCoins(body.x, body.z, coins - odd, { value: each, ownerId: id });
    this.pickups.spawnCoins(body.x, body.z, odd, { value: each + 1, ownerId: id });
  }

  /** Every tenth readies every skill. */
  #count({ id, cooldowns, derived }) {
    if (!derived.tenth) return;
    this.beaten[id] = ((this.beaten[id] ?? 0) + 1) % 10;
    if (this.beaten[id] !== 0) return;
    for (const skillId of Object.keys(cooldowns)) cooldowns[skillId] = 0;
    this.events.emit('skillsReadied', { id });
  }

  /** The gold is the monster's own, so one sent in or split off has none, and each pays once. */
  #onHit({ sourceId, targetId, x, z }) {
    const thief = this.#byId(sourceId);
    const monster = this.combat.byId(targetId);
    if (!thief?.derived.pickpocket || !monster?.isEnemy || monster.unpaid) return;
    const key = `${sourceId} ${targetId}`;
    if (this.picked.includes(key)) return;
    this.picked.push(key);
    this.pickups.spawnCoins(x, z, thief.derived.pickpocket);
  }

  /** Wear the hide of what was killed. Whatever it was, its killer goes bare no longer. */
  #wear({ id, body, derived }, kind) {
    if (!derived.wearsHide) return;
    body.bare = 1;
    const type = blowOf(kind);
    if (!type || type === body.hide) return;
    body.hide = type;
    this.events.emit('hideWorn', { id, type });
  }

  #onKill({ sourceId, kind, unpaid, x, z }) {
    const killer = this.#byId(sourceId);
    if (!killer) return;
    this.#wear(killer, kind);
    if (unpaid) return;
    const { killStatus, killCooldown, killHeal, killGold } = killer.derived;
    if (killStatus) {
      const { status, seconds, most } = killStatus;
      const time = Math.min(most, (killer.body.statuses[status]?.time ?? 0) + seconds);
      this.combat.applyStatus(killer.body, status, time, { source: killer.body });
    }
    if (killGold) this.pickups.spawnCoins(x, z, killGold);
    if (killCooldown) hasten(killer, killCooldown);
    this.#count(killer);
    if (killHeal) this.combat.heal(killer.body, killHeal * killer.body.maxHp);
  }

  #stand({ id, derived }) {
    if (derived.roomStand && !this.stoodHere.includes(id)) {
      this.stoodHere.push(id);
      return derived.roomStand;
    }
    const share = derived.stands[this.stood.filter((each) => each === id).length] ?? 0;
    if (share > 0) this.stood.push(id);
    return share;
  }

  /** Whoever a dodge has just gone through, once a dodge. */
  #haunt({ body, derived }) {
    if (!body.dodge) return;
    for (const monster of this.combat.combatants()) {
      if (monster.side === body.side || monster.held || body.dodge.passed.includes(monster.id)) continue;
      if (Math.hypot(monster.x - body.x, monster.z - body.z) > monster.radius + body.radius + HAUNT_GAP) continue;
      body.dodge.passed.push(monster.id);
      this.combat.applyStatus(monster, 'demoralized', derived.dodgeHaunt, { source: body });
    }
  }

  update(dt) {
    for (const contestant of this.game.contestants) {
      const { body, derived } = contestant;
      if (!body.alive) continue;
      if (derived.dodgeHaunt) this.#haunt(contestant);
      const regen = derived.regen + (houseFor(contestant)?.regen ?? 0);
      if (!regen) continue;
      // Too little at a time to say so: a point now and then.
      body.sprout = body.hp < body.maxHp ? body.sprout + regen * body.maxHp * dt : 0;
      const points = Math.floor(body.sprout);
      body.sprout -= points;
      body.hp = Math.min(body.maxHp, body.hp + points);
    }
  }

  snapshot() {
    return { beaten: { ...this.beaten }, stood: [...this.stood], stoodHere: [...this.stoodHere], picked: [...this.picked] };
  }
}
