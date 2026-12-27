// What a Full House does as a fight goes on: more dealt and less taken, a flash as it
// starts, faster cooldowns, free dodges and lightning. fullHouse.js has the figures.

import { foesOf } from './attacks.js';
import { applyEffects } from './effects.js';
import { houseFor } from './fullHouse.js';
import { rechargeOf } from './pace.js';
import { canReach, inCircle } from './shapes.js';

const FLASH_RADIUS = 5;
const EPSILON = 1e-6;

export class FullHouse {
  constructor(ctx) {
    this.ctx = ctx;
    this.waits = {}; // contestant id -> seconds of a Full House since lightning last struck
    ctx.events.on('fullHouse', ({ id, on }) => { if (on) this.#flash(this.#byId(id)); });
    ctx.combat.terms.push((source, target) => this.#dealt(source) * this.#taken(target));
  }

  #byId(id) {
    return this.ctx.game.contestants.find((contestant) => contestant.id === id) ?? null;
  }

  #of(body) {
    return body?.side === 'contestant' ? this.ctx.game.contestants.find((contestant) => contestant.body === body) ?? null : null;
  }

  #dealt(source) {
    const contestant = this.#of(source);
    return 1 + ((contestant && houseFor(contestant)?.dealt) ?? 0);
  }

  #taken(target) {
    const contestant = this.#of(target);
    return 1 - ((contestant && houseFor(contestant)?.guard) ?? 0);
  }

  #flash(contestant) {
    const seconds = contestant && houseFor(contestant)?.flash;
    if (!seconds || !contestant.body.alive) return;
    const { body, id } = contestant;
    const { combat, collision, events } = this.ctx;
    const from = { x: body.x, z: body.z };
    const record = { id: 'flash', effects: [{ kind: 'status', id: 'stunned', seconds }] };
    for (const foe of foesOf(combat, body.side)) {
      if (!foe.held && inCircle(from, FLASH_RADIUS, foe) && canReach(collision, from, foe)) applyEffects(this.ctx, { source: body, target: foe, record, from });
    }
    events.emit('gearWentOff', { id, on: 'house', type: 'psychic', ...from, radius: FLASH_RADIUS, points: null });
  }

  /** What a Full House takes off cooldowns, beside what every second does. Hit pauses do not stop it. */
  coolDown(dt) {
    for (const contestant of this.ctx.game.contestants) {
      const { body, cooldowns } = contestant;
      const recharge = body.alive ? houseFor(contestant)?.recharge ?? 0 : 0;
      if (!recharge) continue;
      for (const [id, left] of Object.entries(cooldowns)) {
        const after = left - dt * rechargeOf(body) * recharge;
        if (left > 0) cooldowns[id] = after > EPSILON ? after : 0;
      }
    }
  }

  update(dt) {
    this.coolDown(dt);
    for (const contestant of this.ctx.game.contestants) {
      const { id, body } = contestant;
      const house = body.alive ? houseFor(contestant) : null;
      body.surfs = Boolean(house?.freeDodge);
      if (!house?.bolts) continue;
      this.waits[id] = (this.waits[id] ?? 0) + dt;
      if (this.waits[id] < house.bolts - EPSILON) continue;
      this.waits[id] = 0;
      this.ctx.events.emit('houseStrikes', { id });
    }
  }

  snapshot() {
    return { waits: { ...this.waits } };
  }
}
