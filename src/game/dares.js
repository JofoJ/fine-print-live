// The dares of The Season: in some fights a sponsor asks for something, and pays if it is done.
// There is nothing to accept, and nothing is lost by leaving it. What each asks is a record in
// content/live/dares.js; `season.dare` is the one there is, as plain data:
//   { id: null, wait } until it is made, then { id, count, time, state }, whose state is open, met or lost.
// `season.favors` has the sponsors whose next three Addenda come a rarity up.

import { RNG, deriveSeed } from '../core/rng.js';
import { changeSheet } from './contestants.js';
import { addendumById } from './content/live/addenda.js';
import { DARES, DARE_GOLD } from './content/live/dares.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';
import { chargeEncore } from './encore.js';
import { changeGold, countOf } from './pack.js';
import { AILMENTS } from './perkFactors.js';
import { floorOf } from './season.js';

/** `hurting` is somebody with less of their Health than this: a potion nobody needs is no dare. */
const HURTING_BELOW = 0.7;
const WHOLE_FROM = 0.75;
/** How much likelier a sponsor is that somebody has an Addendum of. */
const KEENER = 3;

/** What there is to dare anybody with, for `asks`. */
function factsOf({ game, rooms }, living) {
  const foes = [...rooms.enemies.enemies.values()].filter(({ alive, roomId }) => alive && roomId === 0);
  return {
    attackers: foes.some(({ kind }) => LIVE_MONSTERS[kind]?.moves?.length > 0),
    crowd: foes.length >= 2,
    many: foes.length >= 3,
    traps: rooms.dungeon.plans.get(0).trapSlots.length > 0,
    combined: game.season.combined,
    skills: living.some(({ sheet }) => sheet.loadout.some(Boolean)),
    potion: living.some(({ sheet }) => sheet.belt.restorative && countOf(sheet.items, sheet.belt.restorative) > 0),
    item: living.some(({ sheet }) => Object.values(sheet.belt).some((id) => id && countOf(sheet.items, id) > 0)),
    ailments: game.season.ailed,
    whole: living.some(({ body }) => body.hp >= body.maxHp * WHOLE_FROM),
    hurting: living.some(({ body }) => body.hp < body.maxHp * HURTING_BELOW),
  };
}

function drawDare(ctx, living) {
  const { game } = ctx;
  const { run, stop } = game.season;
  const facts = factsOf(ctx, living);
  const courting = new Set(living.flatMap(({ sheet }) => Object.values(sheet.addenda ?? {}).flatMap(({ id }) => addendumById(id).sponsor ?? [])));
  const open = Object.values(DARES).filter(({ asks }) => asks.every((fact) => facts[fact]))
    .flatMap((dare) => Array(courting.has(dare.sponsor) ? KEENER : 1).fill(dare.id));
  return new RNG(deriveSeed(game.runSeed, 'dare', run, stop)).pick(open) ?? null;
}

/** The gold a dare pays at this point of a run. */
export const dareGold = ({ stop }) => DARE_GOLD[floorOf(stop)];

function pay(ctx, { sponsor, pays: { kind, amount } }) {
  const { game, combat } = ctx;
  const { favors } = game.season;
  if (kind === 'favor' && !favors.includes(sponsor)) favors.push(sponsor);
  for (const contestant of game.contestants.filter(({ body }) => body.alive)) {
    if (kind === 'encore') chargeEncore(ctx, contestant, amount);
    if (kind === 'first_aid') combat.heal(contestant.body, contestant.body.maxHp * amount);
    if (kind === 'gold') changeSheet(ctx, contestant, changeGold(contestant.sheet, dareGold(game.season)));
  }
}

/** It is over, one way or the other: `state` is met or lost. */
function end(ctx, state) {
  const { dare } = ctx.game.season;
  const record = DARES[dare.id];
  dare.state = state;
  if (state === 'met') pay(ctx, record);
  ctx.events.emit(state === 'met' ? 'dareMet' : 'dareLost', { dare: dare.id, sponsor: record.sponsor });
}

export function installDares(ctx) {
  const { game, events } = ctx;
  const openDare = () => (game.season.dare?.state === 'open' ? DARES[game.season.dare.id] : null);

  /** Something was done that a dare may be about. */
  function saw(what) {
    if (what === 'combo') game.season.combined = true;
    if (what === 'ailing') game.season.ailed = true;
    const record = openDare();
    if (record?.counts !== what) return;
    const { dare } = game.season;
    if (record.kind === 'abstain') end(ctx, 'lost');
    else if (record.kind === 'last') dare.time = 0;
    else {
      if (record.within && dare.count > 0 && dare.time > record.within) dare.count = 0;
      if (dare.count === 0) dare.time = 0;
      dare.count += 1;
      if (dare.count >= record.need) end(ctx, 'met');
    }
  }
  const isOurs = (id) => game.contestants.some((each) => each.id === id);
  const isLive = () => ctx.rooms.byId(0)?.state === 'live';
  events.on('evaded', ({ id }) => { if (isOurs(id)) saw('evaded'); });
  events.on('contestantHit', ({ dot }) => { if (!dot) saw('hurt'); });
  events.on('combo', ({ sourceId }) => { if (isOurs(sourceId)) saw('combo'); });
  events.on('skillCast', ({ id }) => { if (isOurs(id) && isLive()) saw('skill'); });
  events.on('itemUsed', ({ slot }) => {
    if (!isLive()) return;
    saw('item');
    if (slot === 'restorative') saw('potion');
  });
  events.on('kill', ({ sourceId, overkill, statuses = {} }) => {
    if (!isOurs(sourceId)) return;
    saw('kill');
    if (overkill) saw('overkill');
    if (AILMENTS.some((id) => Object.hasOwn(statuses, id))) saw('ailing');
  });
  events.on('trapTriggered', ({ enemiesKilled }) => { if (enemiesKilled > 0) saw('trapped'); });
  events.on('roomCleared', () => {
    const record = openDare();
    if (!record) return;
    const met = record.kind === 'abstain' || (record.kind === 'finish' && game.season.dare.count > 0);
    end(ctx, met ? 'met' : 'lost');
  });
}

/** One step: make the dare there is to be, or run the clock of the one that is made. */
export function updateDares(ctx, dt) {
  const { game, rooms, events } = ctx;
  const { dare, over, leaving } = game.season ?? {};
  if (!dare || over || leaving || rooms.byId(0)?.state !== 'live') return;
  if (dare.id === null) {
    dare.wait -= dt;
    if (dare.wait > 0) return;
    const living = game.contestants.filter(({ body }) => body.alive);
    const id = living.length > 0 ? drawDare(ctx, living) : null;
    game.season.dare = id && { id, count: 0, time: 0, state: 'open' };
    if (id) events.emit('dareMade', { dare: id, sponsor: DARES[id].sponsor });
    return;
  }
  if (dare.state !== 'open') return;
  dare.time += dt;
  const { kind, need, below, above } = DARES[dare.id];
  const meets = ({ alive, hp, maxHp }) => alive && (below === null ? hp >= maxHp * above : hp <= maxHp * below);
  // Kept up as the fight goes: what clearing the room pays may be a level, and that fills Health.
  if (kind === 'finish') dare.count = game.contestants.some(({ body }) => meets(body)) ? 1 : 0;
  if (kind === 'last' && dare.time >= need) end(ctx, 'met');
}
