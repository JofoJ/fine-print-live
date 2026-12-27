// The rings of the Hob, on Floor 14: one at a time glows, and then is hot, and then it is the next one's turn.
// `dungeon.rings` says where they are, { id, roomId, x, z, radius }, in the order that they were put in, and they
// take their turns round and round in it. Nothing is by chance, so whoever has seen one round knows the next.
//
// A ring only does so while its room is being fought in. What burns is a zone of the game's own, as a monster's
// is that lingers, once for each side: so it is drawn and heard as any other warning is, a dodge takes one through
// it, and monsters burn on it as well. All that is kept is plain data, `game.rings`:
//   { roomId, at, id, phase: 'glow' | 'hot', clock }
// where `at` is whose turn it is and `clock` the seconds of its phase. It is there only while the room is being fought
// in, so that no other floor's hash knows of it. No fight is ever saved, so a save holds nothing of it.

/** The numbers to turn. `damage` is what each `tick` takes from a contestant, and `toMonsters` how many times that from the rest. */
export const RINGS = Object.freeze({ first: 3, glow: 3, hot: 2.4, tick: 0.6, damage: 24, toMonsters: 8, burning: 2 });

const SOURCE = Object.freeze({ id: 'hob', side: 'monster' });
const SKILL = 'hob_ring';

const ringRecord = (radius, hits) => ({
  id: SKILL, name: 'Hot Ring', hits, heavy: false, hitPause: 0, shake: 0,
  shape: { kind: 'circle', range: 0, radius, delay: RINGS.glow, duration: RINGS.hot - RINGS.tick, tick: RINGS.tick },
  effects: [
    { kind: 'damage', type: 'fire', amount: RINGS.damage * (hits === 'allies' ? RINGS.toMonsters : 1), flat: true },
    ...(hits === 'foes' ? [{ kind: 'status', id: 'burning', seconds: RINGS.burning }] : []),
  ],
});

export class HobRings {
  constructor(ctx) {
    this.ctx = ctx;
    this.rings = [];
  }

  load(dungeon) {
    this.rings = dungeon?.rings ?? [];
    delete this.ctx.game.rings;
  }

  update(dt) {
    if (this.rings.length === 0) return;
    const { game, rooms } = this.ctx;
    const { roomId } = this.rings[0];
    if (rooms.byId(roomId).state !== 'live') {
      if (game.rings) this.#putOut();
      return;
    }
    if (!game.rings) {
      game.rings = { roomId, at: this.rings.length - 1, id: null, phase: 'hot', clock: RINGS.hot - RINGS.first };
    }
    const now = game.rings;
    now.clock += dt;
    if (now.phase === 'glow' && now.clock >= RINGS.glow) Object.assign(now, { phase: 'hot', clock: now.clock - RINGS.glow });
    else if (now.phase === 'hot' && now.clock >= RINGS.hot) this.#light(now);
  }

  #light(now) {
    now.at = (now.at + 1) % this.rings.length;
    const { id, x, z, radius } = this.rings[now.at];
    Object.assign(now, { id, phase: 'glow', clock: now.clock - RINGS.hot });
    for (const hits of ['foes', 'allies']) this.ctx.fields.spawnZone({ source: SOURCE, record: ringRecord(radius, hits), x, z });
  }

  /** The room is won, or everybody has gone: the gas is off, and nobody is burnt by a room that is over. */
  #putOut() {
    const { game, fields } = this.ctx;
    delete game.rings;
    for (const zone of fields.zones) if (zone.skillId === SKILL) zone.harmless = true;
  }
}
