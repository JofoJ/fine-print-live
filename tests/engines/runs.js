// Runs for one and two, played by bots through Intents rounded as they are for the wire.
// What comes back is a fingerprint of a few numbers for every tick and one of the whole state twice a second.

import { RNG } from '../../src/core/rng.js';
import { AIController } from '../../src/game/ai.js';
import { CLASSES, GEAR, ITEMS, RACES, liveRecord } from '../../src/game/content/index.js';
import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { MAX_LEVEL } from '../../src/game/sheet.js';
import { createSim } from '../../src/game/sim.js';
import { SKILLS } from '../../src/game/skills.js';
import { checkRace } from '../../src/game/validation.js';
import { digestSim, sharedState } from '../../src/net/digest.js';
import { packIntent, unpackIntent } from '../../src/net/wire.js';
import { STARTS } from '../../src/game/readyMade.js';
import { FLOORS } from '../../src/world/floors/index.js';

const live = (table) => Object.keys(table).filter((id) => liveRecord(table, id));
const LOOK = { body: 1, color: 2 };
const SET_TICKS = 300; // how long the masher keeps four skills
/** How long a masher's run is, in which each of the two gets through three sets of skills. */
export const MASH_SECONDS = 15;
/** How many such runs it takes to meet every monster, skill and piece of gear. */
export const MASHES = Math.ceil(Math.max(Object.keys(LIVE_MONSTERS).length / 4, Object.keys(SKILLS).length / 24, Object.keys(GEAR).length / 16));

/** A person at the keys: walks the floor, fights with every skill it has, shops and spends its points. */
function personFor(sim, seat) {
  const contestant = sim.game.contestants[seat];
  const game = Object.create(sim.game, { local: { value: () => contestant } });
  game.mode = 'attract';
  const ai = new AIController({
    game, getFloor: () => sim.floor, pickups: sim.pickups, collision: sim.collision, fields: sim.fields, person: 'person', seed: 100 + seat,
  });
  return () => {
    if (sim.game.gameState !== 'playing') {
      if (sim.game.tick % 60 === 0) contestant.intent.interactPressed = true;
      return;
    }
    game.goal = 'idle';
    ai.update(1 / 60, sim.game.time);
  };
}

/**
 * Somebody who leans on the keyboard and makes for the nearest monster, most of the time. With a `part` it is in the
 * test room, and goes through that part of all the skills; without one it is on a floor, and uses what it has.
 * An `aloof` one keeps some 6 m off and only strikes now and then, for the attacks that are for those far away.
 */
function masherFor(sim, seat, part = null, aloof = false) {
  const contestant = sim.game.contestants[seat];
  const { intent, body } = contestant;
  const rng = new RNG(`masher ${seat} ${part}`);
  const skills = Object.keys(SKILLS);
  const { restorative = [], gadget = [] } = Object.groupBy(live(ITEMS), (id) => ITEMS[id].use);
  const first = part * 24 + seat * 12;
  return () => {
    const { tick } = sim.game;
    const slots = intent.skillPressed.map((_, i) => skills[(first + Math.floor(tick / SET_TICKS) * 4 + i) % skills.length]);
    if (tick % 40 === 1) {
      const angle = rng.float(0, Math.PI * 2);
      const far = (foe) => (foe.x - body.x) * (foe.x - body.x) + (foe.z - body.z) * (foe.z - body.z);
      const foe = [...sim.floor.enemies.enemies.values()].filter(({ alive }) => alive).sort((a, b) => far(a) - far(b))[0];
      const [x, z] = foe && rng.chance(0.7) ? [foe.x - body.x, foe.z - body.z] : [Math.sin(angle), Math.cos(angle)];
      const back = aloof && foe && far(foe) < 36 ? -1 : 1;
      Object.assign(intent, { moveX: x * back, moveZ: z * back, aimX: body.x + x, aimZ: body.z + z, hasAim: true });
    }
    // Asked for again until it is done: nobody may change skills in the middle of a cast.
    if (part !== null && contestant.sheet.loadout.some((id, i) => id !== slots[i])) intent.command = { type: 'setLoadout', slots };
    else if (tick % SET_TICKS === 100) intent.command = { type: 'setBelt', restorative: rng.pick(restorative) ?? null, gadget: rng.pick(gadget) ?? null };
    if (aloof && tick % 600 > 60) return;
    if (tick % 25 === 0) intent.skillPressed[(tick / 25) % intent.skillPressed.length] = true;
    else if (tick % 7 === 0) intent.attackPressed = true;
    if (tick % SET_TICKS === 220 && 'swapPressed' in intent) intent.swapPressed = true;
    if (tick % 35 === 0 && part === null) intent.interactPressed = true;
    if (tick % 170 === 0) intent.dodgePressed = true;
    if (tick % 190 === 0) intent.restorativePressed = true;
    if (tick % 230 === 0) intent.gadgetPressed = true;
  };
}

/** Gear by the four, so that all of it is worn by somebody. */
function gearFor(part, seat) {
  const ids = live(GEAR);
  return Array.from({ length: 8 }, (_, i) => ids[(part * 16 + seat * 8 + i) % ids.length]);
}

/** Every class at least once, two to a run, over every race and every place there is to start: a boss's door too. */
export function floorJobs(seconds) {
  const [classes, races] = [live(CLASSES), Object.keys(RACES).filter((id) => checkRace(id) === null)];
  const places = Object.keys(FLOORS).flatMap((floor) => STARTS.map((startAt) => ({ floor: Number(floor), startAt })));
  return Array.from({ length: Math.max(Math.ceil(classes.length / 2), places.length) }, (_, i) => ({
    kind: 'run', seed: `floor ${i}`, seconds, ...places[i % places.length],
    who: [0, 1].map((seat) => ({ cls: classes[(i * 2 + seat) % classes.length], race: races[(i * 2 + seat) % races.length] })),
  }));
}

export const mashJobs = () => Array.from({ length: MASHES }, (_, mash) => ({ kind: 'run', seed: `mash ${mash}`, mash }));

function simOf({ seed, who, floor, startAt, mash, foes, hurry }) {
  if (mash === undefined) {
    const contestants = who.map(({ cls, race }, seat) => ({ name: `Person ${seat + 1}`, look: LOOK, cls, race, level: hurry ? MAX_LEVEL : 25 }));
    return createSim({ seed, floor, startAt, contestants });
  }
  const kinds = Object.keys(LIVE_MONSTERS);
  const contestants = [0, 1].map((seat) => ({ name: `Masher ${seat + 1}`, race: null, look: LOOK, level: MAX_LEVEL, gear: gearFor(mash, seat) }));
  return createSim({ seed, fixture: true, foes: foes ?? [0, 1, 2, 3].map((i) => kinds[(mash * 4 + i) % kinds.length]), contestants });
}

/**
 * Bring each boss to half its Health after its third attack, so that its second half is seen in a short run. With
 * `keep`, nobody of theirs dies in the first three quarters of it either.
 */
function hurryBosses(sim, { keep, seconds }) {
  const swings = {};
  const halved = new Set();
  sim.game.events.on('enemySwing', ({ enemyId }) => { swings[enemyId] = (swings[enemyId] ?? 0) + 1; });
  return () => {
    for (const enemy of sim.floor.enemies.enemies.values()) {
      if (!enemy.alive) continue;
      if (LIVE_MONSTERS[enemy.kind]?.boss && swings[enemy.id] >= 3 && !halved.has(enemy.id)) {
        halved.add(enemy.id);
        enemy.hp = Math.min(enemy.hp, Math.floor(enemy.maxHp / 2));
      }
      const least = enemy.maxHp * (LIVE_MONSTERS[enemy.kind]?.boss && !halved.has(enemy.id) ? 0.6 : 0.25);
      if (keep && sim.game.tick < seconds * 45 && enemy.hp < least) enemy.hp = Math.ceil(least);
    }
  };
}

/**
 * `who` has one or two of { cls, race }, on a `floor` of the show; or `mash` is a number below
 * MASHES, with four kinds of monster by that number or its own `foes`. `hurry` is for hurryBosses, with
 * everybody strong enough to last, and
 * `textAt` a tick to give the whole state of as text. `bars` keeps everybody's Health up, and a masher's MP, so that a run gets somewhere.
 */
export function runJob({ seconds = MASH_SECONDS, bars = true, wholeEvery = 30, hurry = false, textAt = null, ...options }) {
  const sim = simOf({ ...options, hurry });
  const { game } = sim;
  const readers = game.contestants.map((_, seat) => (options.startAt === 'entrance' ? personFor(sim, seat) : masherFor(sim, seat, options.mash, options.aloof)));
  const seats = [...game.contestants];
  const frames = [];
  const seen = { roomCleared: 0, contestantDied: 0, kill: 0, itemUsed: 0, enemySwing: 0, bossPhase: 0, bossBroken: 0, floorChanged: 0 };
  for (const name of Object.keys(seen)) game.events.on(name, () => { seen[name] += 1; });
  const cast = new Set();
  game.events.on('skillCast', ({ skillId }) => cast.add(skillId));
  const moves = new Set();
  game.events.on('enemySwing', ({ kind, attack }) => moves.add(`${kind}: ${attack}`));
  const hurryUp = hurry ? hurryBosses(sim, { keep: Boolean(options.foes), seconds }) : () => {};
  let text = null;
  const ticks = [];
  const whole = [];
  while (game.tick < seconds * 60) {
    if (bars) {
      for (const { body } of seats) {
        if (body.alive && body.hp < body.maxHp * (hurry ? 1 : 0.3)) body.hp = body.maxHp;
        if (options.mash !== undefined) body.mp = body.maxMp;
      }
    }
    hurryUp();
    seats.forEach(({ intent }, seat) => {
      readers[seat]();
      frames[seat] = packIntent(intent);
    });
    seats.forEach(({ intent }, seat) => unpackIntent(frames[seat], intent));
    game.step();
    ticks.push(digestSim(sim));
    if (game.tick % wholeEvery === 0) whole.push(sharedState(sim).hash);
    if (game.tick === textAt) text = sharedState(sim).text;
  }
  return { ticks: ticks.join(' '), whole: whole.join(' '), seen: { ...seen, floor: game.floorNumber, tick: game.tick }, cast: [...cast].sort(), moves: [...moves].sort(), text };
}
