// Lamps for the tests of Floor 13's monsters. With growth.js in the game they are its own; until then a
// stand-in lights them and puts them out, and nothing grows. Each has a `bed`, so that no lamp costs
// another its power. `out` has each lamp that was put out, as { lampId, why }.

function standIn({ game, events }, lamps) {
  const set = (lampId, lit) => {
    const lamp = lamps.find(({ id }) => id === lampId);
    if (!lamp || lamp.lit === lit) return null;
    lamp.lit = lit;
    return lamp;
  };
  game.growth = { lamps };
  return {
    light: (lampId, by = null) => { if (set(lampId, true)) events.emit('lampLit', { lampId, by }); },
    putOut: (lampId, why) => { if (set(lampId, false)) events.emit('lampOut', { lampId, why }); },
  };
}

/** Give a room, or with null the practice room, these lamps, each { x, z, lit }. In a room, the bed of one that is lit is that of a room that is won. */
export function growWith(sim, roomId, spots) {
  const { ctx, dungeon } = sim.floor.enemies;
  const drawn = spots.map(({ x, z }, i) => ({ id: `lamp-${i}`, roomId, x, z, reach: 4.5, bed: `bed-${i}` }));
  const out = [];
  sim.game.events.on('lampOut', ({ lampId, why }) => out.push({ lampId, why }));
  if (sim.growth) {
    const fights = roomId === null ? [] : dungeon.rooms.filter(({ role }) => role === 'combat');
    const rooms = roomId === null ? null : dungeon.rooms.map((room) => ({ ...room, bed: drawn[fights.indexOf(room)]?.bed ?? null }));
    sim.growth.load({ lamps: drawn, ...(rooms && { rooms, corridors: dungeon.corridors }) });
    if (rooms) spots.forEach(({ lit }, i) => { if (lit) sim.rooms.settle(fights[i].id); });
    sim.growth.tend();
  } else ctx.growth = standIn(ctx, drawn);
  const { lamps } = sim.game.growth;
  lamps.forEach((lamp, i) => { lamp.lit = Boolean(spots[i].lit); });
  return { lamps, out, growth: ctx.growth };
}
