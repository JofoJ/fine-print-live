// The whole game with nothing drawn: every rule is assembled here, so a floor
// runs in Node as well as in the browser. The shell in `main.js` creates a sim,
// draws what it holds and writes the local contestant's Intent.

import { clearIntent, normalizeMove } from '../core/intent.js';
import { RNG, deriveSeed } from '../core/rng.js';
import { CollisionWorld } from '../world/collision.js';
import { floorAtWorld, generateDungeon, roomAtWorld } from '../world/dungeon.js';
import { layoutFixtureRoom, layoutFloor, wakeSpot } from '../world/floorLayout.js';
import { CLAUSES } from './content/live/clauses.js';
import { updateHouse } from './house.js';
import { buildChamber } from '../world/floors/chambers.js';
import { FLOORS } from '../world/floors/index.js';
import { NavGrid } from '../world/navigation.js';
import { AIController } from './ai.js';
import { AudienceSystem, createAudience, endFight } from './audience.js';
import { installBeatTracker } from './beats.js';
import { PLAYERS } from './botPerson.js';
import { LIVE_MONSTERS } from './content/live/monsters.js';
import { BillingSystem } from './billing.js';
import { cancelCast, clearCasting } from './castState.js';
import { createCheckpoints } from './checkpoints.js';
import { ClassPerks } from './classPerks.js';
import { coolDown, inLiveRoom, updateCasting } from './casting.js';
import { runCommand } from './commands.js';
import { CombatSystem } from './combat.js';
import { ContestantBody } from './contestantBody.js';
import { CLASSES, GEAR, ITEMS, hasId, liveRecord } from './content/index.js';
import { teachDue } from './careers.js';
import { changeSheet, createContestant } from './contestants.js';
import { ATTACK_ID } from './derive.js';
import { updateDowned } from './downed.js';
import { EnemySystem } from './enemies.js';
import { FieldSystem } from './fields.js';
import { Game } from './game.js';
import { holdPresses } from './heldPress.js';
import { HeadlinerSystem } from './headliners.js';
import { HoldingSystem } from './holding.js';
import { InteractableSystem } from './interactables.js';
import { fullLook } from './looks.js';
import { LootSystem } from './loot.js';
import { resizeMonsters } from './party.js';
import { MAX_CARRIED } from './pack.js';
import { installParcelPrizes } from './parcels.js';
import { MachineSystem } from './machines.js';
import { NeighbourSystem } from './neighbours.js';
import { FullHouse } from './fullHouseRules.js';
import { OddPerks } from './oddPerks.js';
import { GravitySystem } from './gravity.js';
import { GrowthSystem } from './growth.js';
import { CookSystem } from './cook.js';
import { PeopleSystem } from './people.js';
import { PerkRules } from './perkRules.js';
import { PickupSystem } from './pickups.js';
import { installGearDrops } from './gearDrops.js';
import { EncoreSystem } from './encore.js';
import { GearPowers } from './gearPowers.js';
import { installHardship } from './hardship.js';
import { watchLastItem } from './lastItem.js';
import { PlacedSystem } from './placed.js';
import { installRecord } from './record.js';
import { crewFactor } from './noStrings.js';
import { crowdFactor } from './otherHost.js';
import { mannersFactor } from './removers.js';
import { RevolveSystem } from './revolve.js';
import { RoomSystem } from './rooms.js';
import { ShortcutSystem } from './shortcuts.js';
import { useStation } from './safeRooms.js';
import { isBackstage, keepArrangement, refillBackstage, useBackstage } from './backstage.js';
import { STARTS, openWayTo, readySheet } from './readyMade.js';
import { MAX_LEVEL, addUse, newSheet, sheetAtLevel } from './sheet.js';
import { answerSwap } from './skillBars.js';
import { installCrowd, updateCrowd } from './crowd.js';
import { installDares, updateDares } from './dares.js';
import { canPay, takePrice } from './price.js';
import { openRematch, pickReruns, settleRun, watchRun } from './afterRun.js';
import { newFile, readFile } from './seasonFile.js';
import { ARRIVAL, GUESTS, LEAVE_SECONDS, SEASON_STOPS, drawBackstage, drawSeason, floorOf, nextRoom, roomOf, seasonSheet, spendPoints } from './season.js';
import { installSeasonRewards } from './seasonRewards.js';
import { SKILLS } from './skills.js';
import { SegmentSystem } from './segments.js';
import { SponsorSystem } from './sponsors.js';
import { standInFor } from './standIns.js';
import { dealFormats } from './subscriberPerks.js';
import { updateTerm } from './term.js';
import { HobRings } from './hobRings.js';
import { TideSystem } from './tide.js';
import { TrapSystem } from './traps.js';
import { TurfSystem } from './turf.js';
import { checkContestantName, checkLook, checkRace } from './validation.js';
import { stepWalkways, walkwaysOf } from './walkways.js';
import { floorToEnter, restoreFloor, restoreSegment } from './worldRestore.js';
import { contestantId } from './worldSave.js';

const STAIRS_HOLD_SECONDS = 0.5;
const DEATH_CARD_SECONDS = 4;
/** In a season it is only a beat before the results card, which waits. */
const RUN_LOST_SECONDS = 1.8;
const START_APART = 1.2;
const SANDBOX_MP_PER_SECOND = 6;
const SANDBOX_LOADOUT = Object.freeze(['hot_coffee', 'localized_weather', 'extension_cord', 'stapler']);

const DUMMY_HP = 600;
const DUMMY_RADIUS = 0.42;
const DUMMY_RESPAWN_SECONDS = 3;
const DUMMY_APART = DUMMY_RADIUS * 2; // Nearer than this, two stand in each other.
/**
 * How far a dummy stands from the start and from the others, and how near to the rest of
 * its group. Where a floor has no such spot, the next line of wishes is tried.
 */
const DUMMY_WISHES = Object.freeze([
  { fromStart: 3, spacing: 1.4, groupReach: 2.5 },
  { fromStart: 3, spacing: 1.4, groupReach: Infinity },
  { fromStart: 3, spacing: DUMMY_APART, groupReach: Infinity },
  { fromStart: DUMMY_APART, spacing: DUMMY_APART, groupReach: Infinity },
]);
/**
 * The dummies of a sandbox. `dx` and `dz` are where each would like to stand,
 * from the start. Those in the group stand close enough for a chain or a combo to
 * jump between them.
 */
const SANDBOX_DUMMIES = Object.freeze([
  { name: 'PLAIN', dx: -3.2, dz: -0.4 },
  { name: 'WEAK TO FIRE', weak: ['fire'], dx: -1.2, dz: -3.2 },
  { name: 'WEAK TO SHOCK', weak: ['shock'], dx: 3.1, dz: -0.9, group: true },
  { name: 'RESISTS SHARP', resist: ['sharp'], dx: 2.3, dz: -2.7, group: true },
  { name: 'PLAIN', dx: 4.4, dz: -2.5, group: true },
]);
/** Where the test room's monsters stand, the first of them first: clear of the start, the dummies and the walls. */
const ROOM_MONSTERS = Object.freeze([
  { x: -2.5, z: 2.5 },
  { x: 2.5, z: 1.5 },
  { x: 0.5, z: -3.6 },
  { x: -4.8, z: -1.4 },
]);
/** The most monsters the test room has places for. */
export const MAX_MONSTERS = ROOM_MONSTERS.length;
// Many small steps do not add up exactly.
const EPSILON = 1e-6;

/** Where a monster can stand on a floor. A row of cells asks only the colliders it can touch: of a large floor that is few. */
export function buildNavGrid(collision, bounds, dungeon) {
  const navGrid = new NavGrid({ bounds, cellSize: 0.5, collision, clearance: 0.32 });
  navGrid.buildFromCollision();
  if (!dungeon) return navGrid;
  for (let iz = 0; iz < navGrid.rows; iz += 1) {
    const row = collision.alongRow(navGrid.cellToWorld(0, iz).z, navGrid.clearance);
    for (let ix = 0; ix < navGrid.cols; ix += 1) {
      if (navGrid.isBlocked(ix, iz)) continue;
      const center = navGrid.cellToWorld(ix, iz);
      const open = floorAtWorld(dungeon, center.x, center.z)
        && row.isFree(center.x, center.z, navGrid.clearance, { as: 'monster' }); // Nobody walks over low furniture.
      if (!open) navGrid.setBlocked(ix, iz, true);
    }
  }
  // Who fights on open ground goes no other way round: the Curtain is up.
  for (const roomId of new Set(dungeon.doors.filter(({ edge }) => edge).map((door) => door.roomId))) {
    navGrid.fence(roomId, (x, z) => roomAtWorld(dungeon, x, z)?.id === roomId, dungeon.rooms[roomId]);
  }
  return navGrid;
}

/** What a sim can be asked for: a floor made from the seed, the show's own floors, of which the office is the first, or The Season. */
const MAPS = Object.freeze(['generated', 'office', 'season']);

/** One of the show's floors, as the record of the run leaves it on arrival, with every monster in it one that Live can run. */
function buildShowFloor(number, seed, record) {
  const dungeon = FLOORS[number].build({ seed, record });
  for (const room of dungeon.rooms) room.monsters = room.monsters.map(standInFor);
  return dungeon;
}

/** Block the free cells around a point; returns them so they can be freed. */
function blockNavCircle(navGrid, x, z, radius) {
  const blocked = [];
  const reach = radius + navGrid.clearance + 0.06;
  const minIx = Math.floor((x - reach - navGrid.minX) / navGrid.cellSize);
  const maxIx = Math.floor((x + reach - navGrid.minX) / navGrid.cellSize);
  const minIz = Math.floor((z - reach - navGrid.minZ) / navGrid.cellSize);
  const maxIz = Math.floor((z + reach - navGrid.minZ) / navGrid.cellSize);
  for (let iz = minIz; iz <= maxIz; iz += 1) {
    for (let ix = minIx; ix <= maxIx; ix += 1) {
      if (!navGrid.inBounds(ix, iz)) continue;
      const center = navGrid.cellToWorld(ix, iz);
      if (Math.hypot(center.x - x, center.z - z) > reach) continue;
      if (navGrid.isBlocked(ix, iz)) continue;
      navGrid.setBlocked(ix, iz, true);
      blocked.push({ ix, iz });
    }
  }
  return blocked;
}

/** Where each sandbox dummy stands: the free spot nearest the one it would like. One with none is left out. */
function placeDummies({ start, collision, navGrid }) {
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const cells = [];
  for (let iz = 0; iz < navGrid.rows; iz += 1) {
    for (let ix = 0; ix < navGrid.cols; ix += 1) cells.push(navGrid.cellToWorld(ix, iz));
  }
  const isFree = ({ x, z }) => {
    const { ix, iz } = navGrid.worldToCell(x, z);
    return !navGrid.isBlocked(ix, iz) && collision.isFree(x, z, DUMMY_RADIUS);
  };

  const placed = [];
  const nearestSpot = (wish, group, { fromStart, spacing, groupReach }) => {
    let best = null;
    for (const spot of [wish, ...cells]) {
      if (best && gap(spot, wish) >= gap(best, wish)) continue;
      if (gap(spot, start) < fromStart) continue;
      if (placed.some((other) => gap(spot, other) < spacing)) continue;
      if (group && placed.some((other) => other.group && gap(spot, other) > groupReach)) continue;
      if (isFree(spot)) best = spot;
    }
    return best;
  };
  for (const { dx, dz, group = false, ...dummy } of SANDBOX_DUMMIES) {
    const wish = { x: start.x + dx, z: start.z + dz };
    let spot = null;
    for (const wishes of DUMMY_WISHES) spot ??= nearestSpot(wish, group, wishes);
    if (spot) placed.push({ ...dummy, group, x: spot.x, z: spot.z });
  }
  return placed;
}

/** A contestant's name and look, checked with its race: they may come from outside. A null race is a guest's. */
function checkedWho({ name, race, look }) {
  const problem = checkContestantName(name) ?? (race === null ? null : checkRace(race)) ?? checkLook(look);
  if (problem) throw new TypeError(problem);
  return { name: name.trim(), look: fullLook(look) };
}

/** A member of a saved world, with the sheet it has there. */
const memberContestant = ({ sheet, ...who }) => ({ ...checkedWho(who), sheet, bare: false });

/**
 * The picked contestant's name, look and sheet. They may come from outside, so
 * they are checked first. `bare` says that no level, race, class or gear was given.
 */
function pickedContestant(picked) {
  if (picked === null) return { name: null, look: null, sheet: newSheet(), bare: true };
  const {
    name, race, look, cls = null, second = null, level = 1, gear = [], sheet = {}, file = null,
  } = picked;
  const who = checkedWho({ name, race, look });
  for (const id of [cls, second]) if (id !== null && !liveRecord(CLASSES, id)) throw new TypeError(`No such class: ${String(id)}`);
  if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) {
    throw new TypeError(`Level must be a whole number from 1 to ${MAX_LEVEL}`);
  }
  if (!Array.isArray(gear)) throw new TypeError('Gear must be a list');
  const owned = gear.filter((id) => hasId(GEAR, id));
  return {
    ...who,
    sheet: readySheet(sheetAtLevel({ race, cls, second, level, gear: owned }), sheet),
    file,
    bare: race === null && cls === null && level === 1 && owned.length === 0,
  };
}

/** The sheet with three of every live item that is used in a fight. */
function withKit(sheet) {
  const fighting = Object.values(ITEMS).filter(({ live, use }) => live && use !== 'video');
  return { ...sheet, items: Object.fromEntries(fighting.map(({ id }) => [id, MAX_CARRIED])) };
}

/** The sheet of a sandbox's own contestant: every live skill, four of them at hand. */
function sandboxSheet(sheet) {
  const skills = Object.fromEntries(Object.keys(SKILLS).map((id) => [id, 0]));
  return { ...sheet, skills, loadout: [...SANDBOX_LOADOUT] };
}

/**
 * Assemble a game and load its floor.
 *
 * `seed` is required and read as text, so 12345 and '12345' are the same run.
 * `floor` is the number of the floor to start on, and going down from it leads to the next.
 * `map` is 'office' for the show's own floors, or 'generated', a floor made from the seed with
 * nothing below it. 'season' is The Season, a run of single rooms for a contestant with a class: see
 * season.js. Its first room pays an Addendum of `sponsor`, or of one drawn, and `term` puts a clock on it. With `backstage` it starts in
 * the room before that, where the class, the sponsor and the Term are picked: see backstage.js. With neither given, the floor is a generated one. `fixture` loads the hand-built test room, and
 * `monsters` stands that many skeletons in it, up to four; it does nothing on a floor.
 * `foes` are kinds of live monster to stand there instead, with no dummies about.
 * `ai` lets the bot play, and 'person' or 'firstTimer' has it play as one of them does, for measuring; to change that later, replace `sim.ai.enabled`. In a
 * `sandbox` MP refills by itself and five dummies stand about to be hit. `contestant`
 * is the { name, race, look } a player picked, for the local contestant, with a `cls`, a `second` one,
 * a `level` and the `gear` it owns if it has them, and a `sheet` of choices made already
 * (see readyMade.js), and for a season the `file` its earlier runs left (see seasonFile.js). A sandbox given none of race, class, level and gear knows every live
 * skill; any other contestant knows what it has earned.
 * `startAt` is where on its first floor: 'entrance', or the door of the 'keeper' or the 'boss'.
 * With `kit` 'all', as in every sandbox, it has three of each item that is used in a fight.
 * `signsAs` is for a rehearsal: the desk of the Career Fair, and what a second contract teaches, go by
 * that floor in place of the one it is on.
 * For more than one, give `contestants`, a list of the same, and `local`, the place in it
 * of the one this screen plays. The place changes no rule.
 * `save` is the world to go on in, as `readSave` gives it: the seed and the floor are the
 * world's, and each of the `contestants` is a member, { number, name, race, look, sheet }.
 */
export function createSim({
  save = null, seed = save?.seed, floor: firstFloor = save && floorToEnter(save), map = firstFloor === null ? 'generated' : 'office', fixture = false, ai: aiEnabled = false, sandbox = fixture, contestant = null, monsters = 0,
  foes = [], kit = sandbox ? 'all' : null, startAt = 'entrance', contestants = [contestant], local = 0, signsAs = null, sponsor = null, term = false, backstage = false,
} = {}) {
  if (seed === undefined || seed === null || seed === '') throw new TypeError('createSim requires a seed');
  if (!MAPS.includes(map)) throw new TypeError(`No such map: ${map}`);
  if (firstFloor !== null && !Object.hasOwn(FLOORS, firstFloor)) throw new TypeError(`No such floor: ${firstFloor}`);
  if (!STARTS.includes(startAt)) throw new TypeError(`No such start: ${startAt}`);
  if (!Number.isInteger(monsters) || monsters < 0 || monsters > MAX_MONSTERS) {
    throw new TypeError(`Monsters must be a whole number from 0 to ${MAX_MONSTERS}`);
  }

  if (foes.length > MAX_MONSTERS || !foes.every((kind) => hasId(LIVE_MONSTERS, kind))) throw new TypeError(`No such foes: ${foes}`);

  const game = new Game({ seed: String(seed), save });
  game.sandbox = Boolean(sandbox);
  const cast = contestants.map(save ? memberContestant : pickedContestant);
  if (map === 'season') {
    for (const each of cast) each.file = each.file ? readFile(each.file) : newFile();
    const rematch = openRematch(cast);
    game.season = backstage ? drawBackstage(game.runSeed, 1, { term, rematch }) : drawSeason(game.runSeed, 1, { sponsor, term, rematch });
  }
  const { events } = game;
  const collision = new CollisionWorld();
  const combat = new CombatSystem({ events, game, collision });
  const fields = new FieldSystem({ combat, collision, events });
  const rooms = new RoomSystem({ game, combat, collision, events, guests: GUESTS });
  const shortcuts = new ShortcutSystem({ collision, events, rooms });
  /** What an attack needs to resolve. The same object goes to everything that attacks. */
  const ctx = { game, combat, events, collision, fields, rooms, shortcuts };
  const ids = contestants.map((picked, index) => contestantId(save ? picked.number : index + 1));
  cast.forEach(({ bare, ...picked }, index) => {
    const id = ids[index];
    // Dealt once: a sheet from a save keeps its own, though there may be more to deal by now. A season deals none.
    picked.sheet = { ...picked.sheet, formats: picked.sheet.formats ?? (game.season ? [] : dealFormats(game.runSeed, id)) };
    if (game.sandbox && bare) picked.sheet = sandboxSheet(picked.sheet);
    if (game.season && !picked.sheet.cls) throw new TypeError('A season needs a class');
    if (game.season) picked.sheet = seasonSheet(picked.sheet, picked.file);
    if (kit === 'all') picked.sheet = withKit(picked.sheet);
    game.addContestant(createContestant({
      id,
      body: new ContestantBody({ id, collision, ctx, events }),
      ...picked,
    }));
  });
  game.localId = ids[local];
  game.floorNumber = firstFloor ?? 1;
  if (signsAs !== null) game.signsAs = signsAs;

  /** The seed of a generator that rolls on through the run. Each save starts it afresh, so that coming back does not repeat its rolls. */
  const rollSeed = (name) => deriveSeed(game.runSeed, name, ...(game.saves > 0 ? [game.saves] : []));
  const pickupSeed = rollSeed('pickups');
  const lootSeed = rollSeed('loot');
  const pickups = new PickupSystem({ events, ctx, seed: pickupSeed });
  installBeatTracker(game);
  installRecord(ctx); // First to hear of a clear, so that whoever else does can go by it.
  const audience = new AudienceSystem({ ctx, game, rooms, events });
  // After the audience, which judges a clear by the Health it was won with: the pay may bring a level, and full bars.
  const loot = new LootSystem({ events, pickups, ctx, seed: lootSeed });
  watchLastItem(ctx);
  const perks = new PerkRules({ game, rooms, combat, pickups, events });
  const gearDrops = installGearDrops(ctx, { isDrawn: () => !fixture && map === 'office' });
  installParcelPrizes(ctx);
  // After what a clear lays out, so that its sign goes up beside it.
  const segments = new SegmentSystem(ctx, { pickups, isDrawn: () => !fixture && map === 'office' });
  const sponsors = new SponsorSystem({ ctx, audience });
  const turf = new TurfSystem(ctx);
  const holding = new HoldingSystem(ctx);
  ctx.holding = holding;
  const people = new PeopleSystem(ctx);
  ctx.people = people;
  const classPerks = new ClassPerks(ctx, { pickups });
  const gearPowers = new GearPowers(ctx);
  const encores = new EncoreSystem(ctx);
  const oddPerks = new OddPerks(ctx);
  const fullHouse = new FullHouse(ctx);
  const revolves = new RevolveSystem(ctx, { pickups, sponsors });
  ctx.revolves = revolves;
  const tide = new TideSystem(ctx);
  ctx.tide = tide;
  const gravity = new GravitySystem(ctx);
  ctx.gravity = gravity;
  combat.gravity = gravity;
  const growth = new GrowthSystem(ctx);
  ctx.growth = growth;
  combat.terms.push((source, target) => growth.coverOf(target));
  const hobRings = new HobRings(ctx);
  const cook = new CookSystem(ctx);
  ctx.cook = cook;
  combat.terms.push((source, target) => gravity.softenedBy(target));
  combat.terms.push((source, target) => cook.softerOf(target));
  combat.terms.push((source, target) => mannersFactor(combat, source, target));
  combat.terms.push((source, target) => crewFactor(combat, source) * crowdFactor(target));
  installHardship(ctx);
  const neighbours = new NeighbourSystem(ctx);
  ctx.neighbours = neighbours;
  const machines = new MachineSystem(ctx);
  ctx.machines = machines;
  const billing = new BillingSystem(ctx);
  const headliners = new HeadlinerSystem(ctx, { pickups });
  const perkSeed = rollSeed('perks');
  combat.rng = new RNG(perkSeed);

  let floor = null;
  const placed = new PlacedSystem({ ctx, events, collision, getNavGrid: () => floor?.navGrid ?? null });
  ctx.placed = placed;
  ctx.pickups = pickups;
  const ai = new AIController({
    game,
    getFloor: () => floor,
    pickups,
    collision,
    fields,
    enabled: () => Boolean(aiEnabled),
    seed: deriveSeed(game.runSeed, 'ai'),
    person: Object.hasOwn(PLAYERS, String(aiEnabled)) ? aiEnabled : null,
  });
  const startingMode = () => (ai.enabled() ? 'attract' : 'player');
  game.mode = startingMode();

  // ---- Floors ----------------------------------------------------------------
  function disposeFloor() {
    if (!floor) return;
    floor.enemies.dispose();
    pickups.clear();
    placed.clear();
    fields.clear();
    combat.targets.clear();
    collision.clear();
    game.hitPause = 0;
    game.lastPause = { seconds: 0, until: 0 };
    floor = null;
  }

  /** The first stands on the spot and each other beside it, or on it too where there is no room. */
  function besideStart(index, { x, z }) {
    const { radius } = game.contestants[index].body;
    const spots = [{ x: x + index * START_APART, z }, { x: x - index * START_APART, z }, { x, z: z + index * START_APART }];
    return spots.find((spot) => collision.isFree(spot.x, spot.z, radius)) ?? { x, z };
  }

  /** Stand everyone up, each at the { x, z } that `spotOf` gives for them, or beside it. `fill` fills their bars, as all but the next room of a season does. */
  function placeContestants(spotOf, facing, { fill = true } = {}) {
    for (const [index, contestant] of game.contestants.entries()) {
      const { body, intent } = contestant;
      const { x, z } = spotOf(contestant);
      cancelCast(contestant);
      body.dead = false;
      body.slowed = 0;
      body.refreshBars({ fill });
      clearIntent(intent);
      const beside = index === 0 ? { x, z } : besideStart(index, { x, z });
      body.setPosition(beside.x, beside.z, facing);
    }
  }

  /** Set the sandbox's dummies up; returns the id and the spot of each. */
  function spawnDummies(start, navGrid) {
    return placeDummies({ start, collision, navGrid }).map(spawnDummy);
  }
  function spawnDummy({ x, z, name, weak, resist }) {
    const { id } = combat.spawnDummy({ x, z, hp: DUMMY_HP, radius: DUMMY_RADIUS, name, weak, resist });
    return { id, x, z };
  }

  /** Stand a dummy that has been dead long enough up again on its spot. */
  function respawnDummies() {
    for (const { id, x, z } of floor.dummies) {
      const dummy = combat.byId(id);
      if (dummy && !dummy.alive && dummy.deadTimer >= DUMMY_RESPAWN_SECONDS - EPSILON) combat.respawn(dummy, { x, z });
    }
  }

  /** The seed of one of this floor's generators. The first floor's are named without their number. */
  const seedOf = (name) => deriveSeed(game.runSeed, name, ...(game.season ? ['season', game.season.run, game.season.stop]
    : game.floorNumber === 1 ? [] : [game.floorNumber]));

  function makeFloor(from) {
    if (game.season) {
      const { contract, contracts } = game.season;
      return buildChamber({ arena: roomOf(game.season), monsters: contract.monsters, later: contract.later, goal: contract.goal, terms: CLAUSES[contract.clause]?.room, contracts: contracts.length, seed: from });
    }
    return map === 'generated' ? generateDungeon({ seed: from }) : buildShowFloor(game.floorNumber, from, [...game.record]);
  }

  /**
   * Fill the floor, with what has been done on it if it is that of a saved `world`. `next` is for the
   * next room of a season: nobody's bars are filled, and no floor has changed.
   */
  function loadFloor(world = null, { next = false } = {}) {
    disposeFloor();
    const floorSeed = fixture ? null : seedOf('floor');
    const dungeon = fixture ? null : makeFloor(floorSeed);
    const layout = fixture ? layoutFixtureRoom() : layoutFloor(dungeon);
    const plans = layout.plans ?? null;
    turf.load(dungeon);
    holding.load(dungeon);
    billing.load(dungeon);

    collision.setBounds(layout.bounds);
    collision.addMany(layout.colliders);
    collision.setGround(dungeon?.floorMap ?? null); // A revolve moves its scenery and no floor.
    revolves.load(dungeon);
    tide.load(dungeon);
    gravity.load(dungeon);
    growth.load(dungeon);
    hobRings.load(dungeon);
    cook.load(dungeon);
    const navGrid = buildNavGrid(collision, layout.bounds, dungeon);
    shortcuts.load({ dungeon, navGrid });

    const interactables = new InteractableSystem({ dungeon, collision, events, plans, people, growth });
    revolves.useFloor(navGrid, interactables);
    tide.useFloor(navGrid);
    const chestCells = new Map();
    for (const chest of interactables.chests) {
      chestCells.set(chest.id, blockNavCircle(navGrid, chest.x, chest.z, 0.55));
    }

    const enemies = new EnemySystem({
      collision,
      navGrid,
      combat,
      contestants: game.contestants,
      events,
      game,
      dungeon,
      plans,
      seed: seedOf('enemies'),
      ctx,
    });
    enemies.populateFloor();
    if (fixture) {
      const kinds = foes.length > 0 ? foes : Array(monsters).fill('skeleton');
      kinds.forEach((kind, i) => enemies.spawnEnemy(kind, ROOM_MONSTERS[i]));
    }
    for (const { body } of game.contestants) {
      body.onTorchSweep = (payload) => enemies.applyTorchRecoil(payload);
    }

    const traps = new TrapSystem({
      dungeon,
      plans,
      navGrid,
      combat,
      contestants: game.contestants,
      events,
      game,
      seed: seedOf('traps'),
    });

    game.floorSeed = floorSeed;
    game.hasKey = false;
    game.nextFloor = null;
    game.boss = enemies.getBossInfo();
    floor = {
      fixture,
      dungeon,
      layout,
      navGrid,
      interactables,
      enemies,
      traps,
      walkways: walkwaysOf(plans),
      chestCells, // chest id -> nav cells to free when it opens
      time: 0, // seconds since this floor loaded
      stairsHold: 0, // seconds spent on the stairs so far
      dummies: game.sandbox && foes.length === 0 ? spawnDummies(layout.start, navGrid) : (dungeon?.dummies ?? []).map(spawnDummy), // { id, x, z } of each there is to practise on
    };
    rooms.load({ dungeon, interactables, enemies });
    turf.tendStalls();
    holding.tend();
    people.load({ dungeon, interactables, navGrid });
    const start = startAt === 'entrance' || map !== 'office' || game.floorNumber !== firstFloor ? layout.start
      : openWayTo(startAt, { game, rooms, floor, shortcuts, turf, holding, billing });
    for (const contestant of game.contestants) contestant.cotRoomId = null; // Room ids are the floor's own.
    if (world) restoreFloor(world, { game, rooms, floor, pickups, gearDrops, turf, holding, billing, revolves, tide, gravity, growth });
    growth.tend();
    placeContestants(() => start, start.facing ?? 0, { fill: !next });
    if (next) {
      events.emit('chamberChanged', { stop: game.season.stop + 1, floorSeed });
      rooms.updateCrossings(game.contestants); // It is live before it is seen: they are inside.
      return;
    }
    events.emit('floorChanged', {
      floor: game.floorNumber, ...(fixture ? { fixture: true } : { floorSeed, theme: dungeon.theme.id }),
    });
    if (world) restoreSegment(world, { floor, segments });
    for (const contestant of game.contestants) teachDue(ctx, contestant);
  }

  /**
   * On to the next room of a season, and with it perhaps the next floor, which gives some Health back. Health, MP, cooldowns and what a perk does once a run
   * are as they were; what lay about goes along, and what ailed anyone does not.
   */
  function nextChamber() {
    pickups.takeAll(game.contestants);
    for (const contestant of game.contestants) {
      cancelCast(contestant);
      combat.clearStatuses(contestant.body);
    }
    game.season = nextRoom(game.runSeed, game.season);
    const floorNumber = floorOf(game.season.stop);
    const arrived = floorNumber !== game.floorNumber;
    game.floorNumber = floorNumber;
    loadFloor(null, { next: true });
    if (!arrived) return;
    for (const { body } of game.contestants) if (body.alive) combat.heal(body, body.maxHp * ARRIVAL);
    events.emit('seasonFloor', { floor: floorNumber });
  }

  /** The `run`th run of the season from its first room, with the sheets they begin with and nothing of what went before. */
  function beginRun(run, { sponsor: paying, term: timed }) {
    game.season = { ...drawSeason(game.runSeed, run, { sponsor: paying, term: timed, rematch: openRematch(game.contestants) }), began: game.time };
    startOver();
  }

  /** Another run, in other rooms, with the same sponsor and the Term as it was. */
  const nextRun = () => beginRun(game.season.run + 1, { sponsor: game.season.sponsor, term: game.season.term !== null });

  /** Out of Backstage, by the door of whoever pays for the first room. */
  function goOn() {
    const { run, contracts, leaving, backstage: picked } = game.season;
    for (const contestant of game.contestants) keepArrangement(contestant);
    beginRun(run, { sponsor: contracts[leaving.contract].reward.sponsor, term: picked.term });
  }

  /** The seed of a generator that starts over with each run. Each run of a season has its own. */
  const runSeedOf = (first) => (game.season && game.season.run > 1 ? deriveSeed(first, game.season.run) : first);

  /**
   * Take everyone to the entrance of a floor. What they are and carry goes with them: the sheet,
   * gold, items and the audience. Bars are full, and nothing of a fight is left on them.
   */
  function goToFloor(number) {
    if (fixture || map !== 'office' || !Object.hasOwn(FLOORS, number)) throw new RangeError(`No floor ${number} to go to`);
    disposeFloor();
    game.floorNumber = Number(number);
    game.deathCard = null;
    game.gameState = 'playing';
    game.mode = startingMode();
    game.controlIdleSeconds = 0;
    for (const contestant of game.contestants) {
      clearCasting(contestant);
      combat.clearStatuses(contestant.body);
    }
    loadFloor();
  }

  /** The run again, from the floor and the sheets it started with. */
  function startOver() {
    game.floorNumber = firstFloor ?? 1;
    for (const contestant of game.contestants) changeSheet(ctx, contestant, contestant.firstSheet);
    restartFloor();
  }

  /** Start the run again on the same floor, with the same drops. */
  function restartFloor() {
    disposeFloor();
    game.slain = 0;
    game.deaths = 0;
    game.record = [];
    game.beaten = [];
    game.deathCard = null;
    game.gameState = 'playing';
    game.mode = startingMode();
    game.controlIdleSeconds = 0;
    for (const contestant of game.contestants) {
      const { body } = contestant;
      clearCasting(contestant);
      contestant.audience = createAudience();
      contestant.downedBy = null;
      changeSheet(ctx, contestant, { ...contestant.sheet, gold: game.season ? contestant.firstSheet.gold : 0, talks: {}, favours: {} });
      combat.clearStatuses(body);
      body.setTorchTier(0);
    }
    pickups.rng = new RNG(runSeedOf(pickupSeed));
    loot.rng = new RNG(runSeedOf(lootSeed));
    combat.rng = new RNG(runSeedOf(perkSeed));
    combat.openings = {};
    combat.pulled = {};
    combat.hitCount = 0;
    combat.killCount = 0;
    combat.blockedCount = 0;
    combat.comboCounts = [0, 0, 0];
    combat.lastHit = null;
    loadFloor();
    events.emit('runStarted', { seed: game.runSeed });
  }

  /**
   * After a death: everyone stands up by the last cot they used on this floor, or the one
   * it starts from. The rooms they were fighting in are as if never opened; cleared ones
   * stay cleared, and what lies about stays there. Carried gold and unopened Parcels are
   * gone, and nothing else.
   */
  function wake() {
    if (fixture) {
      restartFloor();
      return;
    }
    if (game.season) {
      endRun(false);
      return;
    }
    for (const { id, state } of rooms.rooms) if (state === 'live') rooms.reset(id);
    fields.clear();
    gravity.still();
    game.boss = floor.enemies.getBossInfo();
    game.deathCard = null;
    game.gameState = 'playing';
    game.mode = startingMode();
    game.controlIdleSeconds = 0;
    for (const contestant of game.contestants) {
      clearCasting(contestant);
      contestant.downTime = 0;
      combat.clearStatuses(contestant.body);
      // The fight they were being watched in is over, and pays nothing.
      endFight(contestant.audience);
      changeSheet(ctx, contestant, { ...contestant.sheet, gold: 0, parcels: [] });
    }
    const roomOf = ({ cotRoomId }) => cotRoomId ?? floor.dungeon.startRoomId;
    placeContestants((contestant) => wakeSpot(floor.layout.plans, roomOf(contestant)), 0);
    events.emit('contestantsWoke', {
      rooms: Object.fromEntries(game.contestants.map((contestant) => [contestant.id, roomOf(contestant)])),
    });
  }

  // ---- Events that change state ----------------------------------------------
  events.on('kill', (kill) => {
    if (kill.kind !== 'dummy') game.slain += 1;
  });
  // A boss may be long gone by the time its room is cleared, so its name is kept.
  events.on('roomLive', ({ roomId }) => {
    const boss = [...floor.enemies.enemies.values()].find((monster) => monster.boss && monster.roomId === roomId);
    game.liveBoss = boss ? { roomId, name: boss.bossName ?? boss.name } : null;
  });
  events.on('roomCleared', ({ roomId }) => {
    if (game.liveBoss?.roomId !== roomId) return;
    const { floorNumber, liveBoss: { name }, beaten } = game;
    game.liveBoss = null;
    const { exitRoomId } = floor.dungeon;
    if (roomId !== exitRoomId && rooms.byId(exitRoomId)?.state === 'cleared') return; // Whoever was there is the floor's.
    game.beaten = [...beaten.filter((each) => each.floor !== floorNumber), { floor: floorNumber, name }];
  });
  events.on('chestOpened', ({ chestId }) => {
    for (const { ix, iz } of floor.chestCells.get(chestId) ?? []) floor.navGrid.setBlocked(ix, iz, false);
    floor.chestCells.delete(chestId);
  });
  // A use of a skill: a cast that did something, where there was still a fight to be had.
  events.on('effectsLanded', ({ id, skillId }) => {
    const contestant = game.contestants.find((entry) => entry.id === id);
    if (!contestant || skillId === ATTACK_ID || !inLiveRoom(ctx, contestant)) return;
    const sheet = addUse(contestant.sheet, skillId);
    if (sheet === contestant.sheet) return; // A skill that only gear gives keeps no count.
    const before = contestant.derived.skillLevels[skillId];
    changeSheet(ctx, contestant, sheet);
    const level = contestant.derived.skillLevels[skillId];
    if (level > before) events.emit('skillLevelUp', { id, skillId, level });
  });
  if (game.season) {
    events.on('levelUp', ({ id }) => {
      const contestant = game.contestants.find((entry) => entry.id === id);
      changeSheet(ctx, contestant, spendPoints(contestant.sheet));
    });
    events.on('doorOpened', ({ doorId }) => {
      const { way, contract } = floor.interactables.doors.find(({ id }) => id === doorId);
      if (way !== 'out') return;
      game.season.leaving = { seconds: LEAVE_SECONDS, contract };
      if (contract === null) return;
      takePrice(ctx, game.season.contracts[contract].price);
      events.emit('contractSigned', { contract });
    });
    watchRun(ctx);
    installCrowd(ctx);
    installDares(ctx); // Before the pay, which one that is met may better.
    installSeasonRewards(ctx); // After what the monsters in the room were worth.
  }
  events.on('stationUsed', ({ id, station, roomId, cls }) => {
    const contestant = game.contestants.find((each) => each.id === id);
    if (isBackstage(game)) useBackstage(ctx, contestant, { station, cls });
    else useStation(ctx, contestant, { station, roomId });
  });
  events.on('switchUsed', ({ id, switchId }) => gravity.press(id, switchId));
  events.on('lampUsed', ({ id, lampId }) => growth.light(lampId, id));
  events.on('contestantLeft', () => {
    const count = game.contestants.length;
    resizeMonsters(floor.enemies.enemies.values(), count + 1, count);
  });
  /** Bring up the death card, if everyone is down. `x` and `z` are where the last one fell. */
  function endIfAllDown({ x, z }) {
    if (game.gameState !== 'playing' || game.contestants.some(({ body }) => !body.dead)) return;
    const seconds = game.season ? RUN_LOST_SECONDS : DEATH_CARD_SECONDS;
    game.gameState = 'deathCard';
    game.mode = startingMode();
    game.controlIdleSeconds = 0;
    game.deaths += 1;
    game.deathCard = {
      slain: game.slain,
      roomId: rooms.roomAt({ x, z })?.id ?? null,
      lost: Object.fromEntries(game.contestants.map((contestant) => [contestant.id, contestant.sheet.gold])),
      timeLeft: seconds,
      total: seconds,
    };
    for (const { intent } of game.contestants) clearIntent(intent);
  }
  events.on('contestantDied', ({ id, x, z }) => {
    cancelCast(game.contestants.find((contestant) => contestant.id === id));
    endIfAllDown({ x, z });
  });
  // The one who left may have been the last one standing.
  events.on('contestantLeft', () => {
    if (game.contestants.length > 0) endIfAllDown(game.contestants[0].body);
  });

  // ---- Fixed-step systems, in the order they run -----------------------------
  const beforeStep = [];
  game.addSystem((dt, time) => {
    for (const fn of beforeStep) fn(dt, time);
  });

  game.addSystem((dt, time) => {
    if (!ai.enabled() || game.mode !== 'attract' || game.gameState !== 'playing') return;
    ai.update(dt, time);
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'playing') return;
    updateHouse(ctx);
    for (const contestant of game.contestants) {
      answerSwap(ctx, contestant);
      holdPresses(contestant, dt);
    }
    encores.update(dt); // First, as an act that has the body lets nothing be cast.
    updateCasting(ctx, game.contestants, dt);
    perks.update(dt);
    classPerks.update(dt);
    gearPowers.update(dt);
    oddPerks.update(dt);
    fullHouse.update(dt);
  });
  // A hit stops the fight for a moment, but no cooldown: blow after blow, that would be a third of the time and more.
  game.addPausedSystem((dt) => {
    if (game.gameState !== 'playing') return;
    coolDown(game.contestants, dt);
    oddPerks.coolDown(dt);
    fullHouse.coolDown(dt);
  });

  game.addSystem((dt, time) => {
    if (game.gameState !== 'playing') return;
    for (const { body, intent } of game.contestants) {
      body.update(dt, time, intent);
      if (game.sandbox && body.alive) body.mp = Math.min(body.maxMp, body.mp + SANDBOX_MP_PER_SECOND * dt);
    }
    if (isBackstage(game)) refillBackstage(game.contestants, dt);
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'playing') return;
    rooms.updateCrossings(game.contestants, dt);
    // Once the rooms know who has walked in: what is asked for on that step is asked for in a live room.
    for (const contestant of game.contestants) runCommand(ctx, contestant);
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'playing') return;
    fields.update(dt, ctx);
    placed.update(dt);
    stepWalkways(floor.walkways, [
      ...game.contestants.map(({ body }) => body).filter(({ dead }) => !dead),
      ...[...floor.enemies.enemies.values()].filter(({ alive, held, charge }) => alive && !held && !charge),
    ], collision, dt);
    revolves.update(dt);
    tide.update(dt);
    gravity.update(dt);
    growth.update(dt);
    hobRings.update(dt);
    cook.update(dt);
  });

  game.addSystem((dt, time) => {
    combat.update(dt, time);
    respawnDummies();
  });

  game.addSystem((dt, time) => {
    if (game.gameState !== 'playing') return;
    floor.enemies.update(dt, time);
    game.boss = floor.enemies.getBossInfo();
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'playing') return;
    combat.updateStatuses(dt);
    game.boss = floor.enemies.getBossInfo();
  });

  game.addSystem(() => {
    game.enemiesAlive = [...floor.enemies.enemies.values()].filter(({ alive }) => alive).length;
    if (floor.dungeon) {
      const body = game.local()?.body;
      const room = body ? roomAtWorld(floor.dungeon, body.x, body.z) : null;
      game.currentRoom = room ? room.id : null;
    } else {
      game.currentRoom = 0;
    }
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'playing') return;
    floor.time += dt;
    floor.traps.update(dt, floor.time);
  });

  // After everything that can kill a monster, so a room clears on that step.
  game.addSystem((dt) => {
    if (game.gameState === 'playing') {
      updateTerm(ctx, dt);
      updateCrowd(ctx, dt); // Whoever it sends in is there before the room could clear.
      updateDares(ctx, dt);
      segments.update(dt);
      neighbours.update(dt);
      machines.update(dt);
      billing.update(); // Before the clears: a star may be owed.
      headliners.update(dt);
      rooms.updateClears(game.contestants, dt);
      turf.update(dt);
      holding.update(dt);
      shortcuts.update(dt);
      updateDowned(ctx, game.contestants, dt);
    }
    // The rooms with nothing in them to fight, safe ones included.
    game.clearedRooms = rooms.rooms
      .filter(({ state }) => state === 'safe' || state === 'cleared')
      .map(({ id }) => id);
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'playing') return;
    audience.update(dt);
    sponsors.update(dt);
  });

  // Only while playing: gold is final once floorCleared has reported it.
  game.addSystem((dt, time) => {
    if (game.gameState !== 'playing') return;
    pickups.update(dt, time, game.contestants);
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'playing') return;
    people.update(dt); // What it lays out can be picked up on the same step.
    floor.interactables.update(dt, game.contestants, {
      hasKey: game.hasKey && billing.opensLast,
      stairsOpen: rooms.byId(floor.dungeon?.exitRoomId)?.state === 'cleared',
      maySign: (contract) => game.contestants.every((each) => each.body.dead || canPay(game.season.contracts[contract]?.price ?? null, each)),
    });

    // Standing on the stairs ends the floor after a short, readable beat.
    if (floor.interactables.stairs?.inside) {
      floor.stairsHold += dt;
      if (floor.stairsHold >= STAIRS_HOLD_SECONDS) {
        people.settle(); // Before the gold is final.
        endFloor(map === 'office' && FLOORS[game.floorNumber + 1] ? game.floorNumber + 1 : null);
      }
    } else {
      floor.stairsHold = 0;
    }
  });

  /** A run of the season is over, one way or the other. The results card says which, and waits. */
  function endRun(won) {
    const earned = settleRun(game, won);
    game.season = { ...game.season, leaving: null, over: { won, seconds: game.time - game.season.began, earned } };
    game.deathCard = null;
    events.emit('runEnded', { won });
    if (won) {
      endFloor(null);
      return;
    }
    game.gameState = 'results';
    game.nextFloor = null;
    for (const { intent } of game.contestants) clearIntent(intent);
  }

  /** The floor is over: say what comes next, or that nothing does. */
  function endFloor(nextFloor) {
    game.gameState = 'results';
    for (const { intent } of game.contestants) clearIntent(intent);
    game.nextFloor = nextFloor;
    events.emit('floorCleared', { floor: game.floorNumber, nextFloor, floorSeed: game.floorSeed, slain: game.slain });
  }

  // Through the way out: into the next room of the season, or past the last of them.
  if (game.season) {
    game.addSystem((dt) => {
      const { season } = game;
      if (game.gameState !== 'playing' || season.leaving === null) return;
      season.leaving.seconds -= dt;
      if (season.leaving.seconds > EPSILON) return;
      if (season.backstage) goOn();
      else if (season.stop + 1 < SEASON_STOPS) nextChamber();
      else endRun(true);
    });
  }

  // The results card waits for anyone to press interact. The press that is held
  // as the floor ends does not count: the system above has just cleared it.
  game.addSystem(() => {
    if (game.gameState !== 'results') return;
    const again = game.season !== null && pickReruns(game.contestants);
    if (!again && !game.contestants.some(({ intent }) => intent.interactPressed)) return;
    if (game.season) nextRun();
    else if (game.nextFloor !== null) goToFloor(game.nextFloor);
    else if (game.saved) return; // The world is finished, and what was won in it is kept.
    else if (map === 'generated') restartFloor();
    else startOver();
  });

  game.addSystem((dt) => {
    if (game.gameState !== 'deathCard' || !game.deathCard) return;
    game.deathCard.timeLeft = Math.max(0, game.deathCard.timeLeft - dt);
    if (game.deathCard.timeLeft <= 0) wake();
  });

  // ---- Play actions ----------------------------------------------------------
  game.registerAction('move', ({ x = 0, z = 0 } = {}) => {
    const mx = Number(x);
    const mz = Number(z);
    if (!Number.isFinite(mx) || !Number.isFinite(mz)) throw new TypeError('move requires finite x and z');
    const move = normalizeMove(mx, mz);
    const { intent } = game.local();
    intent.moveX = move.x;
    intent.moveZ = move.z;
    return { moveX: move.x, moveZ: move.z };
  });
  game.registerAction('releaseMove', () => {
    const { intent } = game.local();
    intent.moveX = 0;
    intent.moveZ = 0;
    return { moveX: 0, moveZ: 0 };
  });
  game.registerAction('aim', ({ x, z } = {}) => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new TypeError('aim requires finite x and z');
    Object.assign(game.local().intent, { aimX: x, aimZ: z, hasAim: true });
    return { aimX: x, aimZ: z };
  });
  game.registerAction('skill', ({ slot } = {}) => {
    const { skillPressed } = game.local().intent;
    if (!Number.isInteger(slot) || slot < 0 || slot >= skillPressed.length) {
      throw new RangeError(`skill requires a slot from 0 to ${skillPressed.length - 1}`);
    }
    skillPressed[slot] = true;
    return { slot };
  });
  const registerPress = (name, field) => {
    game.registerAction(name, () => {
      game.local().intent[field] = true;
      return { [field]: true };
    });
  };
  registerPress('attack', 'attackPressed');
  registerPress('dodge', 'dodgePressed');
  registerPress('potion', 'restorativePressed');
  registerPress('interact', 'interactPressed');
  registerPress('encore', 'encorePressed');
  registerPress('swap', 'swapPressed');

  loadFloor(save?.finished ? null : save); // Nothing has been done yet on the floor after a finished one.

  const sim = {
    game,
    collision,
    combat,
    fields,
    rooms,
    shortcuts,
    perks,
    sponsors,
    people,
    pickups,
    placed,
    revolves,
    tide,
    gravity,
    growth,
    hobRings,
    cook,
    /** What has been lobbed into a room, as [{ itemId }]. */
    placedIn: (roomId) => placed.inRoom(roomId).map(({ itemId }) => ({ itemId })),
    loot,
    gearPowers,
    encores,
    neighbours,
    machines,
    billing,
    headliners,
    oddPerks,
    fullHouse,
    gearDrops,
    segments,
    turf,
    holding,
    ai,
    get floor() {
      return floor;
    },
    loadFloor,
    restartFloor,
    wake,
    goToFloor,
    /** Run fn(dt, time) first in every step the game is not frozen by a hit. */
    onBeforeStep(fn) {
      if (typeof fn !== 'function') throw new TypeError('onBeforeStep requires a function');
      beforeStep.push(fn);
    },
    checkpoints: null, // only a saved world has them
    /** What a page that is closing sends, or null. */
    closingSave: () => sim.checkpoints?.closingSave() ?? null,
  };
  if (save) {
    sim.checkpoints = createCheckpoints(sim);
    game.addSystem((dt) => sim.checkpoints.update(dt)); // the last system
  }
  return sim;
}
