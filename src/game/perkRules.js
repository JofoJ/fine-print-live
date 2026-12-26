// The perks that do something at a moment, rather than change a number: as a room goes
// live, at a hit, at a kill, at a last breath. Each is a kind on a perk record that
// `derive` passes on, so nothing here asks what race, class or gear anyone has.

import { hasten } from './pace.js';

/** How much of the main game's gauge is a second of a rush. */
const GAUGE_PER_RUSH_SECOND = 50;

export class PerkRules {
  constructor({ game, rooms, combat, pickups, events }) {
    Object.assign(this, { game, rooms, combat, pickups, events });
    this.stood = []; // ids of the contestants who have stood up on this floor
    this.picked = []; // "contestant monster" for each pocket picked
    events.on('floorChanged', () => { this.stood = []; this.picked = []; });
    // Monsters are numbered afresh in each chamber of a season. A stand is still one for the whole run.
    events.on('chamberChanged', () => { this.picked = []; });
    for (const type of ['roomLive', 'waveArrived']) events.on(type, ({ roomId }) => this.#onLive(roomId));
    events.on('hit', (hit) => this.#onHit(hit));
    events.on('kill', (kill) => this.#onKill(kill));
    events.on('statusApplied', (applied) => this.#onStatus(applied));
    combat.lastStands.push((contestant) => this.#stand(contestant));
  }

  #byId(id) {
    return this.game.contestants.find((contestant) => contestant.id === id) ?? null;
  }

  #onLive(roomId) {
    for (const { body, derived } of this.game.contestants) {
      if (!derived.startGauge || !body.alive || this.rooms.roomAt(body)?.id !== roomId) continue;
      body.rush = Math.max(body.rush, derived.startGauge / GAUGE_PER_RUSH_SECOND);
    }
  }

  /** A Shield that mends whoever is behind it, while there is a fight to be shielded from. */
  #onStatus({ targetId, id, seconds }) {
    const holder = id === 'shielded' ? this.#byId(targetId) : null;
    const { shieldHeal = 0 } = holder?.body.mods ?? {};
    if (shieldHeal > 0 && this.rooms.countsAsLive(holder.body)) this.combat.heal(holder.body, shieldHeal * seconds * holder.body.maxHp, seconds);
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

  #onKill({ sourceId, unpaid, x, z }) {
    const killer = this.#byId(sourceId);
    if (!killer || unpaid) return;
    const { killCooldown, killHeal, killGold } = killer.derived;
    if (killGold) this.pickups.spawnCoins(x, z, killGold);
    if (killCooldown) hasten(killer, killCooldown);
    if (killHeal) this.combat.heal(killer.body, killHeal * killer.body.maxHp);
  }

  #stand({ id, derived }) {
    if (!derived.standUp || this.stood.includes(id)) return 0;
    this.stood.push(id);
    return derived.standUp;
  }

  snapshot() {
    return { stood: [...this.stood], picked: [...this.picked] };
  }
}
