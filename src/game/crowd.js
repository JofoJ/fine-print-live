// The vote of The Season: the crowd decides what lands in the next fight, help or trouble. How a
// contestant fights sways it. It wants a close fight, so one who coasts is sent trouble and
// one who is losing is sent help. See docs/superpowers/specs/2026-12-26-the-audience-acts-design.md.
//
// All of it is plain data on the season:
//   vote     { lean } while one is open, from -1, all for trouble, to 1, all for help
//   verdict  the id of what it chose, from the clear until the next room
//   act      { id, wait, left, landed, landing } in the fight it lands in: `wait` until it does, `left` of what
//            lasts, and `landing` on the very step
//   sent     the ids of all it chose in this run, so that none comes twice

import { RNG, deriveSeed } from '../core/rng.js';
import { isDark } from '../world/floors/chambers.js';
import { CROWD_ACTS } from './content/live/crowdActs.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';
import { chargeEncore } from './encore.js';
import { SAFE_STOP } from './season.js';

/** What moves the vote. Being hurt is by the share of maximum Health that went. */
const SWAY = Object.freeze({
  coasting: 0.12, coastsAbove: 0.7, // A kill by somebody with more of their Health than that.
  hurt: 1.2,
  idle: 0.1, idleAfter: 8, // A second, once that long has gone by with no hit given or taken.
  brink: 0.15, brinkBelow: 0.3, // A second, for somebody with less than that.
});
/** Trouble does not land while anybody has less than this share of their Health. It waits. */
export const SPARED_BELOW = 0.25;

const shareOf = ({ hp, maxHp }) => hp / maxHp;
/** Which side is ahead. Level, it is help. */
export const sideOf = ({ lean }) => (lean < 0 ? 'trouble' : 'help');

const sway = ({ vote }, by) => {
  if (vote) vote.lean = Math.max(-1, Math.min(1, vote.lean + by));
};

/** What the side that won sends, out of what makes sense behind every door there is. */
function choose(runSeed, { run, stop, stops, sent, vote, contracts }) {
  const clauses = contracts.map(({ clause }) => clause);
  const open = Object.values(CROWD_ACTS).filter(({ id, side, clashes, dark }) => side === sideOf(vote) && !sent.includes(id)
    && !clashes.some((clause) => clauses.includes(clause)) && !(dark && isDark(stops[stop + 1])));
  return new RNG(deriveSeed(runSeed, 'crowd', run, stop)).pick(open)?.id ?? null;
}

export function installCrowd(ctx) {
  const { game, events } = ctx;
  const isLive = () => ctx.rooms.byId(0)?.state === 'live';
  const byId = (id) => game.contestants.find((each) => each.id === id);

  events.on('contestantHit', ({ id, damage }) => {
    const contestant = byId(id);
    if (contestant && isLive()) sway(game.season, SWAY.hurt * damage / contestant.body.maxHp);
  });
  events.on('kill', ({ sourceId, targetId, x, z }) => {
    const { act } = game.season;
    const { favorite = 0 } = ctx.rooms.enemies.enemies.get(targetId) ?? {};
    if (favorite > 0) ctx.rooms.byId(0).pay.gold.push({ x, z, amount: favorite });
    const contestant = byId(sourceId);
    // What the crowd did itself says nothing of whoever it did it for.
    if (contestant && !act?.landing && shareOf(contestant.body) > SWAY.coastsAbove) sway(game.season, -SWAY.coasting);
  });
  events.on('roomCleared', () => {
    const { season } = game;
    season.act = null;
    if (!season.vote) return;
    const id = choose(game.runSeed, season);
    season.vote = null;
    if (id === null) return;
    season.verdict = id;
    season.sent.push(id);
    events.emit('voteClosed', { act: id, side: CROWD_ACTS[id].side });
  });
}

/** What is done as one lands, by its kind. `living` are the contestants still up. Each returns the monsters it was done to, if it shows on them. */
const DOES = Object.freeze({
  item(ctx, { itemId }, living) {
    for (const { body } of living) ctx.pickups.spawnItem(body.x + Math.sin(body.facing) * 1.4, body.z + Math.cos(body.facing) * 1.4, itemId);
  },
  strike({ combat }, { type, share }, [{ body }], foes) {
    for (const foe of foes) {
      if (foe.alive) combat.hurt(foe, { amount: foe.maxHp * share, type, source: body, x: foe.x, z: foe.z, bypassGuard: true, shake: 0.2 });
    }
    return foes;
  },
  status({ combat }, { id, seconds }, living, foes) {
    for (const foe of foes) combat.applyStatus(foe, id, seconds);
  },
  encore(ctx, { amount }, living) {
    for (const contestant of living) chargeEncore(ctx, contestant, amount);
  },
  guests({ rooms }, { count }) {
    rooms.enemies.admitGuests(0, rooms.guests, count);
  },
  favorite({ game }, { health, gold }, living, foes) {
    const fit = foes.filter(({ kind }) => !LIVE_MONSTERS[kind]?.errand);
    const foe = fit.reduce((best, each) => (best && best.maxHp >= each.maxHp ? best : each), null);
    if (!foe) return [];
    const more = Math.round(foe.maxHp * (health - 1));
    Object.assign(foe, { maxHp: foe.maxHp + more, hp: foe.hp + more, favorite: game.season.stop < SAFE_STOP ? gold.early : gold.late });
    return [foe];
  },
});

function land(ctx, act, living) {
  const { does, seconds, side } = CROWD_ACTS[act.id];
  const foes = [...ctx.rooms.enemies.enemies.values()].filter(({ alive, roomId }) => alive && roomId === 0);
  Object.assign(act, { landed: true, left: seconds, landing: true });
  const points = ((does && DOES[does.kind](ctx, does, living, foes)) ?? []).map(({ x, z }) => ({ x, z }));
  act.landing = false;
  ctx.events.emit('crowdActed', { act: act.id, side, points });
}

/** One step of the vote that is open, and of what an earlier one sent. */
export function updateCrowd(ctx, dt) {
  const { game, rooms } = ctx;
  const { season } = game;
  if (!season || season.over || season.leaving || rooms.byId(0)?.state !== 'live') return;
  const living = game.contestants.filter(({ body }) => body.alive);
  if (living.length === 0) return;
  for (const { body, audience } of living) {
    if (audience.idle > SWAY.idleAfter) sway(season, -SWAY.idle * dt);
    if (shareOf(body) < SWAY.brinkBelow) sway(season, SWAY.brink * dt);
  }
  const { act } = season;
  if (!act) return;
  if (act.landed) {
    act.left = Math.max(0, act.left - dt);
    return;
  }
  act.wait = Math.max(0, act.wait - dt);
  if (act.wait > 0) return;
  const spared = CROWD_ACTS[act.id].side === 'trouble' && living.some(({ body }) => shareOf(body) < SPARED_BELOW);
  if (!spared) land(ctx, act, living);
}
