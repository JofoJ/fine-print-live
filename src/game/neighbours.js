// Who comes to a last fight because of what was done for them on the way there: on Floor 9,
// the people of Lesser Haven, as HAVEN_STANDS lists them. Nobody has to have been helped, and
// the fight is the same one without them. Who is here goes by the record as the room goes
// live. What each has done yet is the fight's, and starts over with it; a save keeps none of it.
//
//   cart     takes up the first contestant who would have gone down
//   town     is heard at each quarter of the boss's Health, and mends whoever stands
//   bell     rings, and the boss stops to hear it
//   hedge    holds whoever the boss sends for, for a while
//   bridge   lets one fewer of them come
//   lease    is read out from half Health on, and every blow on the boss counts for more

import { LAST_STANDS } from './content/live/people/index.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';
import { hasRecord } from './record.js';

export const NEIGHBOUR_TUNING = Object.freeze({
  cart: Object.freeze({ share: 0.5 }), // of maximum Health
  town: Object.freeze({ share: 0.15, seconds: 3, at: Object.freeze([0.75, 0.5, 0.25]) }),
  bell: Object.freeze({ first: 14, again: 24, seconds: 2 }),
  hedge: Object.freeze({ seconds: 4 }),
  lease: Object.freeze({ below: 0.5, dealt: 1.15 }),
});

export class NeighbourSystem {
  constructor(ctx) {
    this.ctx = ctx;
    this.fight = null; // { roomId, bossId, here, cart, cheers, reading, bellIn } while there is one they came to
    const { events, combat } = ctx;
    const over = ({ roomId }) => { if (this.fight?.roomId === roomId) this.fight = null; };
    events.on('roomLive', ({ roomId }) => this.#gather(roomId));
    for (const type of ['roomReset', 'roomCleared', 'escaped']) events.on(type, over);
    events.on('floorChanged', () => { this.fight = null; });
    events.on('enemySpawned', (spawned) => this.#hold(spawned));
    // Before what a contestant carries for it, which would be used up.
    combat.lastStands.unshift((contestant) => this.#takeUp(contestant));
    combat.terms.push((source, target) => this.#read(target));
  }

  get #boss() {
    return this.fight && this.ctx.combat.byId(this.fight.bossId);
  }

  #is(does) {
    return Boolean(this.fight?.here.includes(does));
  }

  #gather(roomId) {
    const { game, rooms } = this.ctx;
    const last = LAST_STANDS[game.floorNumber];
    const boss = last && [...rooms.enemies.enemies.values()].find((monster) => monster.kind === last.boss && monster.roomId === roomId);
    if (!boss) return;
    const here = last.stands.filter(({ record }) => hasRecord(game, record)).map(({ does }) => does);
    this.fight = { roomId, bossId: boss.id, here, cart: here.includes('cart'), cheers: 0, reading: false, bellIn: NEIGHBOUR_TUNING.bell.first };
  }

  #came(does, { x, z } = this.#boss, extra = {}) {
    this.ctx.events.emit('neighbourCame', { does, x, z, ...extra });
  }

  #takeUp({ id, body }) {
    if (!this.fight?.cart || this.ctx.rooms.roomAt(body)?.id !== this.fight.roomId) return 0;
    this.fight.cart = false;
    this.#came('cart', body, { id });
    return NEIGHBOUR_TUNING.cart.share;
  }

  #read(target) {
    const { below, dealt } = NEIGHBOUR_TUNING.lease;
    return this.#is('lease') && target.id === this.fight.bossId && target.hp <= target.maxHp * below ? dealt : 1;
  }

  /** The hedge shuts on whoever comes after the fight began. */
  #hold({ enemyId, roomId }) {
    if (!this.#is('hedge') || roomId !== this.fight.roomId || enemyId === this.fight.bossId) return;
    const { combat } = this.ctx;
    const monster = combat.byId(enemyId);
    combat.applyStatus(monster, 'stunned', NEIGHBOUR_TUNING.hedge.seconds);
    this.#came('hedge', monster);
  }

  /** Of the kinds a monster sends for, those that get here. */
  letPast(enemy, kinds) {
    if (!this.#is('bridge') || enemy.id !== this.fight.bossId) return kinds;
    this.#came('bridge');
    return kinds.slice(1);
  }

  update(dt) {
    const boss = this.#boss;
    if (!boss?.alive) return;
    const { combat, game, rooms } = this.ctx;
    const { town, bell, lease } = NEIGHBOUR_TUNING;
    const { fight } = this;
    while (this.#is('town') && fight.cheers < town.at.length && boss.hp <= boss.maxHp * town.at[fight.cheers]) {
      fight.cheers += 1;
      for (const { body } of game.contestants) {
        if (body.alive && rooms.roomAt(body)?.id === fight.roomId) combat.heal(body, town.share * body.maxHp, town.seconds);
      }
      this.#came('town');
    }
    if (this.#is('lease') && !fight.reading && boss.hp <= boss.maxHp * lease.below) {
      fight.reading = true;
      this.#came('lease');
    }
    if (!this.#is('bell')) return;
    fight.bellIn = Math.max(0, fight.bellIn - dt);
    // What it does at half Health, everybody gets to see.
    const { signature } = LIVE_MONSTERS[boss.kind];
    const isAtIt = boss.move === signature && ['windup', 'swing'].includes(boss.state);
    if (fight.bellIn > 0 || isAtIt || boss.queued?.move === signature) return;
    fight.bellIn = bell.again;
    combat.applyStatus(boss, 'stunned', bell.seconds);
    this.#came('bell');
  }

  snapshot() {
    return structuredClone({ fight: this.fight });
  }
}
