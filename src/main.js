// The floor's shell: it creates a sim, feeds it input and draws what it holds.
// It starts as it loads, and `boot.js` loads it once a contestant is picked.
// The rules live in `game/sim.js`.

import * as THREE from 'three';
import { SKILL_SLOTS, clearIntent, copyIntent, createIntent } from './core/intent.js';
import { FIXED_STEP, createAccumulator } from './core/loop.js';
import { deriveSeed, randomSeed } from './core/rng.js';
import { AudioSystem } from './audio/audio.js';
import { musicScene, placeScene } from './audio/scene.js';
import { InputController } from './input/input.js';
import { DODGE, HURT } from './game/contestantBody.js';
import { changeSheet } from './game/contestants.js';
import { floorOf, nextRoom } from './game/season.js';
import { laidOver } from './game/readyMade.js';
import { createSim } from './game/sim.js';
import { CameraFollow, screenToGround } from './render/cameraFollow.js';
import { CombatView, combatLabels } from './render/combatView.js';
import { CurtainView } from './render/curtainView.js';
import { isVanished } from './game/encore.js';
import { houseOf } from './game/house.js';
import { ContestantRig } from './render/contestantRig.js';
import { BillingView } from './render/billingView.js';
import { BoardView, isWon } from './render/boardView.js';
import { buildDungeonWorld } from './render/dungeonRenderer.js';
import { EnemyView } from './render/enemyView.js';
import { FieldView } from './render/fieldView.js';
import { FloorLife } from './render/floorLife.js';
import { GateView } from './render/gateView.js';
import { Glimpses, lookOfRoom } from './render/glimpse.js';
import { GravityView } from './render/gravityView.js';
import { CookView } from './render/cookView.js';
import { GrowthView } from './render/growthView.js';
import { BookedView } from './render/bookedView.js';
import { HoldingView } from './render/holdingView.js';
import { HallLights } from './render/hallLights.js';
import { MonsterView } from './render/monsterView.js';
import { RiderView, addRiderNames } from './render/riderView.js';
import { SegmentView, addSignName } from './render/segmentView.js';
import { LiveDropView } from './render/liveDropView.js';
import { SpeakerView } from './render/speakerView.js';
import { TelegraphView } from './render/telegraphView.js';
import { AimView } from './render/aimView.js';
import { markedFoe } from './game/aiming.js';
import { lightAt } from './render/floorLooks.js';
import { InteractableView } from './render/interactableView.js';
import { LightingRig } from './render/lighting.js';
import { createMaterialLibrary } from './render/materials.js';
import { RenderPipeline } from './render/pipeline.js';
import { Hud } from './render/hud.js';
import { PlacedView } from './render/placedView.js';
import { HelpingsView } from './render/helpingsView.js';
import { PerennialView } from './render/perennialView.js';
import { PossessionView } from './render/possessionView.js';
import { FindView } from './render/findView.js';
import { OfferView } from './render/offerView.js';
import { PartnerView } from './render/partnerView.js';
import { backerSigns, backstageHint, backstageSigns, contractSigns, favoriteSigns, gateHint, goalSigns, keptInView, offerSigns, pressHint, rematchSigns, stationSigns } from './render/hud/stationSigns.js';
import { CastView } from './render/castView.js';
import { StationView } from './render/stationView.js';
import { createTestRoom } from './render/testRoom.js';
import { DEFAULT_VIEW_HEIGHT, OUTDOORS_VIEW_HEIGHT } from './render/camera.js';
import { createTextureLibrary, drawTheRest } from './render/textures.js';
import { TrapView } from './render/trapView.js';
import { CameraShake } from './render/shake.js';
import { OddPerkView } from './render/oddPerkView.js';
import { BossShow } from './render/bossShow.js';
import { ShowView } from './render/showView.js';
import { SkillFx } from './render/skillFx.js';
import { VfxSystem } from './render/vfx.js';
import { RevolveView } from './render/revolveView.js';
import { RingView } from './render/ringView.js';
import { TideView } from './render/tideView.js';
import { isDown } from './game/gravity.js';
import { RINGS } from './game/hobRings.js';
import { lowGroundOf, waterOf } from './game/tide.js';
import { TurfView } from './render/turfView.js';
import { WalkwayView } from './render/walkwayView.js';
import { WeatherView } from './render/weatherView.js';
import { boot } from './shell/bootOptions.js';
import { createBossCard } from './shell/bossCard.js';
import { createFloorGuide } from './shell/floorGuide.js';
import { createFloorUi } from './shell/floorUi.js';
import { createLastSave } from './shell/lastSave.js';
import { isNew } from './shell/prompts.js';
import { createPauseRest } from './shell/pauseRest.js';
import { createDuo } from './shell/duo.js';
import { createDuoBot, installTestAtTick } from './shell/duoBot.js';
import { tabStorage } from './shell/storage.js';
import { createWorldKeeper } from './shell/worldKeeper.js';
import { createSafely, throwLater } from './shell/safely.js';
import { createSpeech } from './shell/speech.js';
import { installTestApi } from './test/api.js';
import {
  activeRoomsAt,
  corridorAtWorld,
  floorAtWorld,
  roomAtWorld,
  summarizeDungeon,
  tileKey,
} from './world/dungeon.js';
import { FLOORS } from './world/floors/index.js';

const params = new URLSearchParams(window.location.search);
const fixtureMode = params.get('fixture') === 'test-room' || boot.practice;

/** The seed field, left blank, asks for a new seed even when the address still holds one. */
function initialSeed() {
  return (boot.seed ?? params.get('seed')) || randomSeed();
}

/** `?floor=2` starts there. `?floor=generated` is a floor made from the seed, with nothing below it. */
function whichFloor() {
  if (boot.season) return { map: 'season', backstage: true, term: boot.term };
  if (boot.two) return { floor: 1 }; // Both must start on the same one.
  if (boot.start) return boot.start;
  const asked = params.get('floor');
  if (asked === 'generated') return { map: 'generated' };
  return { floor: Object.hasOwn(FLOORS, asked) ? Number(asked) : 1 };
}

/** What the sim is to build. A saved world has a seed and a floor of its own, whatever the address asks for. */
function whichGame() {
  if (boot.world) return { save: boot.world.world, contestants: boot.world.members, local: boot.world.local };
  return {
    seed: initialSeed(),
    ...whichFloor(),
    ...(boot.two ? { contestants: boot.two.contestants, local: boot.two.seat } : { contestant: boot.contestant }),
  };
}

/** `?loadout=a,b,c,d` as a command: skill ids, with nothing between the commas for an empty slot. Four more are the other bar. */
function loadoutCommand() {
  const text = params.get('loadout');
  if (text === null) return null;
  const slots = text.split(',').map((id) => id.trim() || null);
  while (slots.length % SKILL_SLOTS !== 0) slots.push(null);
  const spare = slots.length > SKILL_SLOTS ? { spare: slots.slice(SKILL_SLOTS) } : {};
  return { type: 'setLoadout', slots: slots.slice(0, SKILL_SLOTS), ...spare };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// The bot is opt-in: without ?ai=1 the player has control from the first tick. In a game for two it is a player like
// the other, and no part of the rules.
let aiEnabled = params.get('ai') === '1' && !boot.two;
const sim = createSim({
  ...whichGame(),
  fixture: fixtureMode,
  ai: aiEnabled,
  monsters: boot.monsters,
  foes: boot.foes,
  signsAs: boot.signsAs,
});
const { game, collision, combat, fields, pickups, loot, ai } = sim;
installTestApi(game);
/** Whether a point is in a room nobody has opened. No view draws what is there. */
const isHidden = (point) => sim.rooms.inUnseenRoom(point);
/** The same for what may be made out through glass: who and what stands in a room, and nothing that happens there. */
const isOutOfSight = (point) => isHidden(point) && !glimpses?.has(sim.rooms.roomAt(point).id);

const canvas = document.getElementById('game');
const hudCanvas = document.getElementById('hud');
const pipeline = new RenderPipeline({ canvas, hudCanvas });
const textureLibrary = createTextureLibrary();
const materials = createMaterialLibrary(textureLibrary);

const lighting = new LightingRig({
  scene: pipeline.scene,
  materials,
  textures: textureLibrary.textures,
  isHidden,
});
const heroRig = new ContestantRig(materials, { look: game.local().look, race: game.local().sheet.race });
pipeline.scene.add(heroRig.group);
lighting.attachTorchTo(heroRig.getTorchAnchor());
const partnerView = new PartnerView({ game, materials, scene: pipeline.scene, isHidden });

const combatView = new CombatView({ combat, materials, scene: pipeline.scene });
/** The room at a point of the floor that is loaded, or null. The practice room is all there is of its floor. */
function roomAt(x, z) {
  if (!floor) return null;
  if (floor.dungeon) return roomAtWorld(floor.dungeon, x, z);
  const { minX, maxX, minZ, maxZ } = floor.layout.bounds;
  return { x: minX, z: minZ, width: maxX - minX, depth: maxZ - minZ };
}
const fieldView = new FieldView({ fields, game, materials, scene: pipeline.scene, isHidden, roomAt });
const vfx = new VfxSystem({
  scene: pipeline.scene,
  materials,
  textures: textureLibrary.textures,
  combat,
  pickups,
  game,
  events: game.events,
  seed: deriveSeed(game.runSeed, 'vfx'),
  isHidden,
  fields,
});
const skillFx = new SkillFx({
  game, combat, scene: pipeline.scene, isHidden, sparks: (...at) => vfx.spawnSparks(...at),
});
const enemyView = new EnemyView({
  game,
  enemies: null,
  combat,
  materials,
  textures: textureLibrary.textures,
  scene: pipeline.scene,
  isHidden: isOutOfSight,
});
const monsterView = new MonsterView({ scene: pipeline.scene, isHidden: isOutOfSight, events: game.events });
const riderView = new RiderView({ scene: pipeline.scene, isHidden });
const oddPerkView = new OddPerkView({
  game, combat, oddPerks: sim.oddPerks, scene: pipeline.scene, isHidden, sparks: (...at) => vfx.spawnSparks(...at),
  rigOf: (id) => (id === game.localId ? heroRig : partnerView.rigOf(id)),
});
const segmentView = new SegmentView({ scene: pipeline.scene, isHidden });
const telegraphView = new TelegraphView({
  scene: pipeline.scene,
  isHidden,
  isWall: (x, z) => Boolean(floor.dungeon?.wallSet.has(tileKey(Math.floor(x), Math.floor(z)))),
  roomAt,
});
const aimView = new AimView({ scene: pipeline.scene, isHidden });
const speech = createSpeech(document.body, { onAnswer: (place) => input.answer(place) });
const cameraFollow = new CameraFollow(pipeline.isoCamera, {
  smoothTime: 0.22,
  lookAheadSmoothTime: 0.16,
  maxLookAhead: 0.85,
  targetHeight: 0.8,
});

let floor = null; // the sim's floor, as last drawn
let floorView = null; // what only the drawing of that floor needs
let interactableView = null;
let trapView = null;
let curtainView = null;
let placedView = null;
let offerView = null;
let findView = null;
let stationView = null;
let castView = null; // Backstage only
let speakerView = null;
let turfView = null;
let gateView = null;
let boardView = null;
let hallLights = null;
let floorLife = null;
let glimpses = null; // the rooms that have been made out through glass
let revolveView = null;
let ringView = null;
let tideView = null;
let gravityView = null;
let growthView = null;
let cookView = null;
let possessionView = null;
let holdingView = null;
let bookedView = null;
let billingView = null;
let helpingsView = null;
let showView = null;
let perennialView = null;
let shownHour = 0; // of the afternoon that is on the screen
let walkwayView = null;
let weatherView = null;
let liveDropView = null;

const perf = {
  frames: 0,
  avgFrameMs: 0,
  maxFrameMs: 0,
  lowFpsTime: 0,
  adaptiveLevel: 0,
  budget: { drawCalls: 240, triangles: 120000 },
};

const heroDemo = {
  override: false,
  action: 'idle',
  speed: 0,
  facing: heroRig.facing,
  startTime: 0,
  moveX: 0,
  moveZ: 0,
};

// A posed model holds the bot still; see testSetHeroAnim.
ai.enabled = () => aiEnabled && !heroDemo.override;

const input = new InputController({
  game,
  ai,
  botEnabled: ai.enabled,
  isPaused: () => floorUi.paused,
  isFighting: () => sim.rooms.isLive(game.local().body),
  questionFor: () => (game.gameState === 'playing' ? sim.floor.interactables.questionFor(game.localId) : null),
  aimAt: (clientX, clientY) => screenToGround(
    pipeline.camera, canvas.getBoundingClientRect(), clientX, clientY,
  ),
});
boot.padMenu.onMenu(() => input.yieldPad());
let bootCommand = loadoutCommand(); // goes out with the first step
/** Write what the player is doing now to the local contestant's Intent. */
function readControls(dt) {
  const { intent } = game.local();
  // Any play action given since the last step ends the posed model.
  if (intent.moveX || intent.moveZ || intent.attackPressed || intent.dodgePressed || intent.restorativePressed
    || intent.gadgetPressed || intent.swapPressed || intent.encorePressed || intent.skillPressed.includes(true)) {
    heroDemo.override = false;
  }
  input.update(dt);
  if (heroDemo.override) clearIntent(intent);
  if (bootCommand) intent.command = bootCommand;
  bootCommand = null;
}
// In a game for two the Intent goes through the lockstep, which reads it a little ahead of its tick.
const duoBot = boot.two && createDuoBot(sim, game.local());
let duoBotOn = params.get('ai') === '1';
const duo = boot.two && createDuo({
  sim,
  table: boot.two.table,
  seat: boot.two.seat,
  readLocal(dt) {
    readControls(dt);
    if (duoBotOn) duoBot(dt);
  },
  onApart: () => keeper?.hold(),
  isHeld: () => keeper?.state === 'held',
  onAlone: () => keeper?.claim(),
});
if (!duo) sim.onBeforeStep(readControls);
if (duo || boot.world) installTestAtTick(sim);
/** What E would act on now for the local contestant, or null. */
const atHand = () => (game.gameState === 'playing' ? sim.floor.interactables.thingInReach(game.local().body) : null);
/** The names over the machines of the safe room the local contestant is in, or what a season's doors pay. */
function signs() {
  const { stations, doors, offers } = sim.floor.interactables;
  if (game.season && game.gameState === 'playing') {
    const near = { atHand: atHand() };
    const { backstage, contracts } = game.season;
    if (backstage) {
      const { file, sheet } = game.local();
      return [...backerSigns({ doors, contracts, ...near }), ...backstageSigns({ stations, backstage, file, own: sheet.cls, ...near })];
    }
    return [
      ...goalSigns(sim.floor.enemies.enemies.values()), ...favoriteSigns(sim.floor.enemies.enemies.values()), ...rematchSigns(sim.floor.enemies.enemies.values()), ...contractSigns({ doors, contracts: game.season.contracts, ...near }), ...offerSigns({ offers, ...near }),
      ...stationSigns({ stations, roomId: 0, sheet: game.local().sheet, ...near }),
    ];
  }
  if (game.gameState !== 'playing' || !sim.floor.dungeon || stations.length === 0) return [];
  const { body, sheet } = game.local();
  return stationSigns({ stations, roomId: roomAtWorld(sim.floor.dungeon, body.x, body.z)?.id ?? null, sheet, atHand: atHand() });
}
/** Where a label would run under the card of a contract, in fractions of the screen. */
const CARD_FROM = 0.67;
/** The labels over the combatants and the machines, placed in fractions of the screen from its top left corner. */
function screenLabels() {
  const reading = atHand()?.way === 'out'; // The contract's card is up, and covers the right of the screen.
  return [...addRiderNames(partnerView.addNames(combatLabels(combat)), sim.floor.enemies.enemies), ...addSignName(signs(), sim.floor.interactables.sign, game.localId)].filter((label) => !isHidden(label)).map(({ x, y, z, lines, kept, pays }) => {
    const point = projectPoint(x, y, z);
    const label = { x: point.x, y: 1 - point.y, lines, ...(pays ? { pays } : {}) };
    return kept ? { ...keptInView(label), kept } : label;
  }).filter(({ x, kept }) => !(reading && kept && x > CARD_FROM));
}
/** Where the mouse is in the window, or null: a touch, or a mouse that has left. */
let mouseAt = null;
window.addEventListener('pointermove', (event) => {
  mouseAt = event.pointerType === 'touch' ? null : { x: event.clientX, y: event.clientY };
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { mouseAt = null; });
/** The same place, measured from the HUD's top left corner. */
function hudPointer() {
  if (!mouseAt) return null;
  const { left, top } = hudCanvas.getBoundingClientRect();
  return { x: mouseAt.x - left, y: mouseAt.y - top };
}
/** Why a gate is shut, over the gate. */
function hintAtGate() {
  if (game.gameState !== 'playing' || !sim.floor.dungeon) return null;
  const { rooms } = sim.floor.dungeon;
  const hint = gateHint({ shortcuts: sim.shortcuts.shortcuts, rooms: game.rooms, nameOf: (id) => rooms[id].name, body: game.local().body });
  if (!hint) return null;
  const point = projectPoint(hint.x, 2.5, hint.z);
  return { text: hint.text, x: point.x, y: 1 - point.y };
}
/** What E does to the thing at hand, and where to say so in fractions of the screen, or null. */
function doorHint() {
  const thing = atHand();
  const text = game.season?.backstage ? backstageHint(thing, { ...game.season, own: game.local().sheet.cls }) : pressHint(thing, { id: game.localId, alone: game.contestants.length === 1, contracts: game.season?.contracts });
  if (!text) return hintAtGate();
  const point = projectPoint(thing.x, { chest: 1.4, 'sign-up': 0.9 }[thing.kind] ?? 2.2, thing.z);
  return { text, x: point.x, y: 1 - point.y };
}
const hud = new Hud({
  canvas: hudCanvas, game, labels: screenLabels, pointer: hudPointer, doorHint, isHidden, project: projectPoint,
  nameOf: (id) => combat.byId(id)?.name ?? null,
  fightOf: (body) => sim.rooms.fightOf(body),
});
const cameraShake = new CameraShake({
  events: game.events,
  isLocal: (id) => id === game.localId,
});
const audio = new AudioSystem({ game, settings: boot.sound, scene: (page) => musicScene(sim, page), place: () => placeScene(sim) });
const keeper = boot.world && createWorldKeeper({
  api: boot.api, code: boot.world.code, key: boot.world.key, shared: Boolean(boot.two), onChange: (state) => floorUi.world.show(state),
  lastSave: createLastSave(tabStorage()),
});
boot.closeVisit = keeper && keeper.close; // For `boot.js`, should anything below fail.
const pauseRest = createPauseRest(); // Before the screens, so that it hears the keys they keep.
boot.settings.onChange(pauseRest.stir); // Settings opens over a pause, and keeps its keys to itself.
boot.padMenu.onNames(pauseRest.stir);
const floorUi = createFloorUi({
  sim, input, hud, two: duo, again: boot.again, toReel: boot.toReel, keepFile: boot.keepFile, keepPicks: boot.keepPicks, arrived: Boolean(boot.start || boot.world || boot.signsAs), sound: boot.sound, settingsCard: boot.settingsCard, play: (sound) => audio.ui(sound),
  teach: boot.world ? isNew(game.local().sheet) : !boot.known, visit: keeper && { keeper, code: boot.world.code },
});
const bossCard = createBossCard(document.getElementById('ui'));
const bossShow = new BossShow({
  events: game.events, recipes: vfx.impacts.recipes, enemies: () => sim.floor.enemies?.enemies ?? new Map(),
  moment: (kind, { name }) => { bossCard.show(kind, name, game.time); audio.moment(kind); },
});
const guide = createFloorGuide({ sim, project: projectPoint });
const soundHintButton = document.getElementById('sound-hint');
soundHintButton?.addEventListener('click', () => {
  audio.enable('sound-hint');
  if (game.mode === 'attract' && game.gameState === 'playing') input.takeOver('sound-hint');
});

let shownPoseSeq = 0; // the body's pose count when the model was last drawn
/** Draw the local contestant's model where and how its body stands. */
function poseHeroRig(dt, time) {
  const { body } = game.local();
  heroRig.wear(game.local());
  heroRig.group.position.set(body.x, 0, body.z);
  heroRig.group.visible = !isVanished(game.local());
  heroRig.update(dt, time, body.pose);
  shownPoseSeq = body.poseSeq;
}

/** Put the local contestant somewhere at once, with its model, camera and lights. */
function placeLocalContestant(x, z, facing, { snapCutaway = true } = {}) {
  const { body } = game.local();
  body.setPosition(x, z, facing);
  poseHeroRig(0, 0);
  cameraFollow.snapTo(body.x, body.z);
  updateActiveLighting();
  floorView.cutaway?.update(body.x, body.z, 0, { snap: snapCutaway });
}

function clearFloorView() {
  if (!floorView) return;
  pipeline.scene.remove(floorView.worldGroup);
  floorView.dispose();
  curtainView.dispose();
  placedView.dispose();
  offerView.dispose();
  findView.dispose();
  stationView.dispose();
  castView?.dispose();
  castView = null;
  speakerView.dispose();
  turfView.dispose();
  gateView.dispose();
  boardView.dispose();
  hallLights.dispose();
  floorLife.dispose();
  revolveView.dispose();
  tideView.dispose();
  ringView.dispose();
  gravityView.dispose();
  growthView.dispose();
  cookView.dispose();
  possessionView.dispose();
  holdingView.dispose();
  bookedView.dispose();
  billingView.dispose();
  helpingsView.dispose();
  showView.dispose();
  perennialView.dispose();
  walkwayView.dispose();
  weatherView.dispose();
  liveDropView.dispose();
  interactableView.dispose();
  interactableView = null;
  trapView?.dispose();
  trapView = null;
  lighting.resetRooms();
  floorView = null;
}

function buildFixtureView({ layout }) {
  const room = createTestRoom({ layout, materials });
  const { cameraBounds, screenBounds, flameSlots, coldAccents } = room.userData;
  pipeline.setViewHeight(DEFAULT_VIEW_HEIGHT);
  lighting.addRoom('test-room', { flameSlots, coldAccents });
  lighting.setAmbient();
  cameraFollow.setBounds(cameraBounds);
  return {
    worldGroup: room,
    cutaway: null,
    stations: [],
    setRoomLook() {},
    setDarkRoom() {},
    dispose: () => room.traverse((object) => object.geometry?.dispose()),
    roomScreenBounds: screenBounds,
    activeRoomIdsFor: () => ['test-room'],
    worldStats: {
      staticMeshes: room.userData.staticMeshes,
      staticTriangles: room.userData.staticTriangles,
      propCount: room.userData.propCount,
      colliders: layout.colliders.length,
      planSummaries: null,
    },
  };
}

function buildDungeonView({ dungeon, layout }) {
  const built = buildDungeonWorld({ dungeon, layout, materials });
  for (const [roomId, lights] of built.lightsByRoom) lighting.addRoom(roomId, lights);
  lighting.setAmbient(lightAt(dungeon.theme));
  cameraFollow.setBounds(built.cameraBounds);
  pipeline.setViewHeight(dungeon.world ? OUTDOORS_VIEW_HEIGHT : DEFAULT_VIEW_HEIGHT);
  return {
    worldGroup: built.group,
    cutaway: built.cutaway,
    stations: built.stations,
    setRoomLook: built.setRoomLook,
    setDarkRoom: built.setDarkRoom,
    onDeck: built.onDeck,
    covers: built.covers,
    hiddenRooms: built.hiddenRooms,
    animate: built.animate,
    setHour: built.country?.setHour,
    dispose: built.dispose,
    roomScreenBounds: { ...dungeon.bounds, floorY: 0, wallTop: 2.72 },
    activeRoomIdsFor: (x, z) => activeRoomsAt(dungeon, x, z),
    worldStats: {
      staticMeshes: built.staticMeshes,
      staticTriangles: built.staticTriangles,
      propCount: built.propCount,
      colliders: layout.colliders.length,
      planSummaries: built.planSummaries,
    },
  };
}

/** On a floor where it gets late, the light and the sky go by how late it is, and on one with two shows in it by whose light it is. */
function showHour(isNew = false) {
  const { hour } = bookedView.places.length > 0 ? bookedView : holdingView;
  if (!floor.dungeon || (isNew ? hour === 0 : Math.abs(hour - shownHour) < 0.004)) {
    if (isNew) shownHour = 0;
    return;
  }
  shownHour = hour;
  lighting.setAmbient(lightAt(floor.dungeon.theme, hour));
  floorView.setHour?.(hour);
}

/** Swap everything drawn for the floor the sim has just loaded. */
function showFloor() {
  clearFloorView();
  floor = sim.floor;
  floorView = floor.fixture ? buildFixtureView(floor) : buildDungeonView(floor);
  floorView.lastActiveRoomKey = null;
  pipeline.scene.add(floorView.worldGroup);
  lighting.setPointScale(pipeline.targetHeight / pipeline.isoCamera.viewHeight);

  const { dungeon = null } = floor;
  glimpses = new Glimpses(dungeon);
  interactableView = new InteractableView({
    system: floor.interactables, materials, scene: pipeline.scene, isHidden: isOutOfSight, look: dungeon?.theme.look,
  });
  if (!floor.fixture) trapView = new TrapView({ traps: floor.traps, materials, scene: pipeline.scene, isHidden: isOutOfSight });
  curtainView = new CurtainView(pipeline.scene);
  placedView = new PlacedView({ placed: sim.placed, scene: pipeline.scene, isHidden });
  offerView = new OfferView({ interactables: floor.interactables, scene: pipeline.scene, isHidden });
  findView = new FindView({ interactables: floor.interactables, scene: pipeline.scene, isHidden });
  stationView = new StationView(pipeline.scene);
  if (game.season?.backstage) {
    castView = new CastView({
      scene: pipeline.scene, materials, stations: floorView.stations, doors: floor.interactables.doors.filter(({ way }) => way === 'out'), contracts: game.season.contracts,
    });
  }
  liveDropView = new LiveDropView(pipeline.scene);
  speakerView = new SpeakerView({
    scene: pipeline.scene, speakers: floor.interactables.speakers, isHidden,
    newsOf: (speaker) => sim.people.has(game.local(), speaker),
  });
  gateView = new GateView({ scene: pipeline.scene, shortcuts: sim.shortcuts.shortcuts, look: dungeon?.theme.look });
  boardView = new BoardView({ scene: pipeline.scene, dungeon, rooms: sim.rooms });
  hallLights = new HallLights({ scene: pipeline.scene, dungeon, materials });
  floorLife = new FloorLife({ scene: pipeline.scene, dungeon, onDeck: floorView.onDeck });
  revolveView = new RevolveView({ scene: pipeline.scene, revolves: floor.dungeon?.revolves ?? [], isHidden });
  tideView = new TideView({
    scene: pipeline.scene, dungeon: floor.dungeon, waterOf, groundOf: lowGroundOf, isHidden, events: game.events, recipes: vfx.impacts.recipes,
  });
  ringView = new RingView({ scene: pipeline.scene, dungeon: floor.dungeon, glowSeconds: RINGS.glow });
  gravityView = new GravityView({ scene: pipeline.scene, dungeon: floor.dungeon, isHidden, events: game.events, recipes: vfx.impacts.recipes });
  growthView = new GrowthView({ scene: pipeline.scene, dungeon: floor.dungeon, isHidden });
  cookView = new CookView({ scene: pipeline.scene, dungeon: floor.dungeon, covers: floorView.covers, isHidden, events: game.events, recipes: vfx.impacts.recipes });
  possessionView = new PossessionView({ scene: pipeline.scene, isHidden });
  helpingsView = new HelpingsView({ scene: pipeline.scene, isHidden, recipes: vfx.impacts.recipes });
  showView = new ShowView({ scene: pipeline.scene, isHidden });
  perennialView = new PerennialView({ scene: pipeline.scene, isHidden });
  holdingView = new HoldingView({
    scene: pipeline.scene, dungeon: floor.dungeon, holding: game.holding, stations: floorView.stations, materials, isHidden, events: game.events,
  });
  bookedView = new BookedView({ scene: pipeline.scene, dungeon: floor.dungeon, billing: game.billing, materials, isHidden });
  billingView = new BillingView({ scene: pipeline.scene, billing: game.billing });
  showHour(true);
  walkwayView = new WalkwayView({ scene: pipeline.scene, walkways: floor.walkways, isHidden });
  turfView = new TurfView({ scene: pipeline.scene, turf: game.turf, dungeon: floor.dungeon, doors: floor.interactables.doors, stations: floorView.stations });
  weatherView = new WeatherView({ scene: pipeline.scene, dungeon: floor.dungeon });
  showSeenRooms({ snap: true });
  enemyView.enemies = floor.enemies;
  vfx.resetFloor();
  skillFx.resetFloor();
  fieldView.resetFloor();

  heroDemo.override = false;
  heroDemo.action = 'idle';
  const { body } = game.local();
  lighting.setTorchPower(body.torchTier);
  poseHeroRig(0, 0);
  cameraFollow.snapTo(body.x, body.z);
  floorView.cutaway?.update(body.x, body.z, 0, { snap: true });
  // Every room on a floor of a season has the same theme, and what was made ready for one does for the next.
  const theme = game.season && floor.dungeon?.theme;
  if (!theme || theme !== readyFor) {
    darkReady = false;
    fightReady = false;
  }
  readyFor = theme;
  // A season can be dark in any room of it, whether or not this one is.
  pipeline.shelf.floorUp(game.season || floor.dungeon?.rooms.some(({ dark }) => dark) ? (fn) => lighting.inTheDark(fn) : null);
  updateActiveLighting();
}

/** Draw each room that has been seen, as it now stands, those made out through glass, and none of the rest. */
function showSeenRooms({ snap = false } = {}) {
  for (const room of game.rooms) {
    const { id, seen } = room;
    floorView.setRoomLook(id, lookOfRoom(room, glimpses.has(id)), { snap });
    lighting.setRoomSeen(id, seen);
  }
}

/**
 * A dark room needs shaders of its own, which stop the game for a third of a second if they are first
 * asked for at its door. The shelf (shaderShelf.js) has them built well before. Where it cannot, or
 * somebody was quicker, they are asked for all at once when a dark room is near. Not before, as it is
 * slow work where there is no graphics card.
 */
let readyFor = null; // the theme the two below are of, in a season
let darkReady = false;
let fightReady = false;
const DARK_NEAR = 10;
function prepareForTheDark({ x, z }) {
  if (darkReady || !floor.dungeon || game.season?.backstage) return;
  const near = (room) => Math.abs(x - room.cx) < room.width / 2 + DARK_NEAR && Math.abs(z - room.cz) < room.depth / 2 + DARK_NEAR;
  // In a season the next room is one step away, so it is made ready as the first is shown.
  if (!game.season && !floor.dungeon.rooms.some((room) => room.dark && near(room))) return;
  darkReady = true;
  if (game.season) lighting.inTheDark(() => pipeline.drawUnseen());
  else if (!pipeline.shelf.askedAll) lighting.inTheDark(() => pipeline.warm());
}

function updateActiveLighting() {
  const { body } = game.local();
  prepareForTheDark(body);
  if (!fightReady && floor.dungeon && (game.season || !roomAtWorld(floor.dungeon, body.x, body.z))) {
    fightReady = true; // in the first corridor, on the way to one, or in the first room of a season
    pipeline.warmForAFight();
  }
  const ids = floorView.activeRoomIdsFor(body.x, body.z);
  // In a corridor it stays as light as the corridor is, and a dark room is dark until it is cleared.
  const room = floor.dungeon && roomAtWorld(floor.dungeon, body.x, body.z);
  const isDark = (Boolean(room?.dark) && !isWon(sim.rooms.byId(room.id))) || houseOf(game).dark;
  const key = `${ids.join(',')}${isDark ? ' dark' : ''}`;
  if (key !== floorView.lastActiveRoomKey) {
    floorView.lastActiveRoomKey = key;
    lighting.setActiveRooms(ids);
    lighting.setDarkness(isDark ? 1 : 0);
    floorView.setDarkRoom(isDark ? room?.id ?? null : null);
  }
}

// ---- Following the sim ------------------------------------------------------
for (const type of ['floorChanged', 'chamberChanged']) game.events.on(type, showFloor);
// For a developer: the show as it is comes nowhere near it.
game.events.on('recordFull', ({ entries }) => console.warn(`The record is full at ${entries} entries. What happens from now on is not written down.`));
// The card at the stairs is read for a while, which is time to draw what the next floor needs.
game.events.on('floorCleared', ({ nextFloor }) => {
  if (nextFloor !== null) drawTheRest();
});
/** After the local contestant is put somewhere at once, the camera is there too. */
function followMove(id = game.localId) {
  if (id !== game.localId) return;
  const { body } = game.local();
  poseHeroRig(0, 0);
  cameraFollow.snapTo(body.x, body.z);
  floorView?.cutaway?.update(body.x, body.z, 0, { snap: true });
}
game.events.on('contestantsWoke', () => followMove());
for (const type of ['broughtIn', 'escaped', 'coachRode', 'craneRode']) game.events.on(type, ({ id }) => followMove(id));
game.events.on('contestantDied', () => {
  if (game.gameState === 'deathCard') heroDemo.override = false;
});

// The rules never touch the model; it follows the body once each tick is done.
// No new pose means the body was not stepped (dead, or the floor is over), so
// the model holds still too.
game.events.on('tick', ({ time, paused }) => {
  if (paused) return;
  vfx.update(FIXED_STEP, time);
  bossShow.update(FIXED_STEP);
  skillFx.update(FIXED_STEP, time);
  oddPerkView.update(FIXED_STEP, time);
  partnerView.update(FIXED_STEP, time);
  if (heroDemo.override || game.local().body.poseSeq === shownPoseSeq) return;
  poseHeroRig(FIXED_STEP, time);
});

// ---- Telemetry -------------------------------------------------------------
/** Where a point is drawn, in fractions of the screen from its bottom left corner. */
function projectPoint(x, y, z) {
  pipeline.camera.updateMatrixWorld();
  const projected = new THREE.Vector3(x, y, z).project(pipeline.camera);
  return { x: projected.x * 0.5 + 0.5, y: projected.y * 0.5 + 0.5 };
}

function heroScreenInfo() {
  const { x, z } = game.local().body;
  const base = projectPoint(x, 0, z);
  const top = projectPoint(x, heroRig.height, z);
  const center = projectPoint(x, heroRig.height * 0.5, z);
  return {
    x: center.x,
    y: center.y,
    baseY: base.y,
    topY: top.y,
    heightFraction: Math.abs(top.y - base.y),
  };
}

function roomScreenInfo() {
  const bounds = floorView.roomScreenBounds;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const x of [bounds.minX, bounds.maxX]) {
    for (const y of [bounds.floorY ?? 0, bounds.wallTop ?? 2.72]) {
      for (const z of [bounds.minZ, bounds.maxZ]) {
        const p = projectPoint(x, y, z);
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
    }
  }
  const width = maxX - minX;
  const height = maxY - minY;
  return {
    x0: minX, y0: minY, x1: maxX, y1: maxY, width, height,
    coverageWidth: Math.min(1, width),
    coverageHeight: Math.min(1, height),
  };
}

function heroTelemetry() {
  const { x, z } = heroRig.group.position;
  const torch = lighting.getTorchPosition();
  const screen = heroScreenInfo();
  return {
    x,
    z,
    bodyHeight: heroRig.height,
    projectedHeightFraction: screen.heightFraction,
    screen,
    torch: {
      x: Number(torch.x.toFixed(4)),
      y: Number(torch.y.toFixed(4)),
      z: Number(torch.z.toFixed(4)),
    },
    anim: heroRig.getInfo(),
  };
}

function cameraTelemetry() {
  const heroScreen = heroScreenInfo();
  return {
    viewHeight: pipeline.isoCamera.viewHeight,
    projection: pipeline.isoCamera.info().projection,
    target: pipeline.isoCamera.target.toArray(),
    follow: cameraFollow.getInfo(),
    heroHeightFraction: heroScreen.heightFraction,
    heroScreen: { x: heroScreen.x, y: heroScreen.y },
    roomScreen: roomScreenInfo(),
  };
}

function worldTelemetry() {
  const activeRooms = lighting.getInfo().activeRooms;
  if (floor.fixture) {
    return {
      fixture: true,
      floorSeed: game.floorSeed,
      theme: 'fixture',
      themeData: null,
      activeRooms,
      currentRoom: 0,
      currentCorridor: null,
      hiddenRooms: [],
      drawnEnemies: enemyView.drawn + monsterView.drawn,
      dungeon: null,
      roomPlans: null,
      cutaway: null,
    };
  }
  const { body } = game.local();
  const currentRoom = roomAtWorld(floor.dungeon, body.x, body.z);
  const currentCorridor = corridorAtWorld(floor.dungeon, body.x, body.z);
  return {
    fixture: false,
    floorSeed: game.floorSeed,
    theme: floor.dungeon.theme.id,
    themeData: {
      id: floor.dungeon.theme.id,
      name: floor.dungeon.theme.name,
      ambientTint: floor.dungeon.theme.ambientTint,
      ambientScale: floor.dungeon.theme.ambientScale,
      flameTint: floor.dungeon.theme.flameTint,
      coldTint: floor.dungeon.theme.coldTint,
      coldKind: floor.dungeon.theme.coldKind,
    },
    activeRooms,
    currentRoom: currentRoom ? currentRoom.id : null,
    currentCorridor: currentCorridor ? currentCorridor.id : null,
    hiddenRooms: floorView.hiddenRooms(),
    drawnEnemies: enemyView.drawn + monsterView.drawn,
    dungeon: summarizeDungeon(floor.dungeon),
    roomPlans: floorView.worldStats.planSummaries ?? null,
    cutaway: floorView.cutaway ? floorView.cutaway.getInfo() : null,
  };
}

game.setTelemetryProvider(() => ({
  render: pipeline.getInfo(),
  renderer: { geometries: pipeline.renderer.info.memory.geometries },
  assets: {
    textures: Object.keys(textureLibrary.textures).length,
    materials: materials.size,
  },
  room: {
    staticMeshes: floorView.worldStats.staticMeshes,
    staticTriangles: floorView.worldStats.staticTriangles,
    propCount: floorView.worldStats.propCount,
    colliders: floorView.worldStats.colliders,
  },
  lighting: lighting.getInfo(),
  hero: heroTelemetry(),
  camera: cameraTelemetry(),
  movement: game.local().body.getInfo(),
  intent: copyIntent(createIntent(), game.local().intent),
  navigation: floor.navGrid.getInfo(),
  world: worldTelemetry(),
  interactables: { ...floor.interactables.getInfo(), stations: floor.interactables.stations, offers: floor.interactables.offers },
  lamps: (game.growth?.lamps ?? []).map(({ id, roomId, x, z, lit, bed }) => ({ id, roomId, x, z, lit, bed })),
  cook: game.cook && { ...cookView.getInfo(), fight: game.cook.fight, open: game.cook.open },
  combat: combat.getInfo(),
  fields: fields.getInfo(),
  fieldView: fieldView.getInfo(),
  pickups: pickups.getInfo(),
  vfx: vfx.getInfo(),
  enemies: floor.enemies.getInfo(),
  traps: floor.traps.getInfo(),
  loot: loot.getInfo(),
  ai: ai.getInfo(),
  input: input.getInfo(),
  duo: duo && { ...duo.getInfo(), partners: partnerView.getInfo() },
  hud: hud.getInfo(),
  ui: floorUi.getInfo(),
  aimedLob: input.aiming?.spot ?? null,
  guide: guide.getInfo(),
  audio: audio.getInfo(),
  perf: {
    frames: perf.frames,
    avgFrameMs: Number(perf.avgFrameMs.toFixed(2)),
    fps: perf.avgFrameMs > 0 ? Number((1000 / perf.avgFrameMs).toFixed(1)) : 0,
    maxFrameMs: Number(perf.maxFrameMs.toFixed(2)),
    adaptiveLevel: perf.adaptiveLevel,
    lowFpsTime: Number(perf.lowFpsTime.toFixed(3)),
    budget: { ...perf.budget },
  },
  feel: {
    combo: game.local().body.swings,
    dodge: DODGE,
    hurt: HURT,
    torchRecoil: {
      baseRadius: 1.55,
      perTier: 0.35,
      currentRadius: Number(game.local().body.getTorchRecoilRadius().toFixed(4)),
      tier: game.local().body.torchTier,
    },
  },
}));

// ---- Test / command API ----------------------------------------------------
function clearIntentMovement() {
  const { intent } = game.local();
  intent.moveX = 0;
  intent.moveZ = 0;
}

game.registerAction('testGiveKey', ({ hasKey = true } = {}) => {
  game.hasKey = Boolean(hasKey);
  return { hasKey: game.hasKey };
});
/** Clear rooms by hand, by id, as if they had been fought for: nothing is paid. Without `ids` it is every room there is to win. */
game.registerAction('testClearRooms', ({ ids = null } = {}) => {
  for (const { id, kind } of floor.dungeon.rooms) {
    if (kind !== 'sealed' || (ids && !ids.includes(id))) continue;
    floor.enemies.removeRoom(id);
    Object.assign(sim.rooms.byId(id), { seen: true, state: 'cleared' });
  }
});
game.registerAction('testOpenAllDoors', () => floor.interactables.openAllDoors());
game.registerAction('testPlaceHero', ({ x, z, facing, snapCutaway = true } = {}) => {
  const px = Number(x);
  const pz = Number(z);
  if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('testPlaceHero requires finite x and z');
  heroDemo.override = false;
  heroDemo.action = 'idle';
  clearIntentMovement();
  const { body } = game.local();
  const nextFacing = Number.isFinite(Number(facing)) ? Number(facing) : body.facing;
  placeLocalContestant(px, pz, nextFacing, { snapCutaway: snapCutaway !== false });
  return body.getInfo();
});
/** Put the show in a state it takes a floor to reach: `sheet` is laid over the local contestant's own. */
game.registerAction('testShow', ({ sheet = {}, viewers = null, health = null, encore = null } = {}) => {
  const contestant = game.local();
  changeSheet(contestant.body.ctx, contestant, laidOver(contestant.sheet, sheet));
  if (viewers !== null) contestant.audience.viewers = Number(viewers);
  if (health !== null) contestant.body.hp = contestant.body.maxHp * Number(health);
  if (encore !== null) contestant.encore.charge = Number(encore);
  return { sheet: structuredClone(contestant.sheet), drops: structuredClone(sim.sponsors.drops) };
});
/** A season's room again, under other terms: `clause`, `monsters` and `later` as a contract has them. */
game.registerAction('testContract', (terms = {}) => {
  Object.assign(game.season.contract, terms);
  return sim.restartFloor();
});
/** A season's `stop`th room, counting from 1, by the first door of each before it. */
game.registerAction('testStop', ({ stop = 1 } = {}) => {
  while (game.season.stop + 1 < Math.min(stop, game.season.stops.length)) {
    game.season = nextRoom(game.runSeed, { ...game.season, leaving: { seconds: 0, contract: 0 } });
  }
  game.floorNumber = floorOf(game.season.stop);
  return sim.restartFloor();
});
/** The clock on a season's run, begun if there is none, with so many seconds `left`. */
game.registerAction('testTerm', ({ left = 1 } = {}) => {
  game.season.term = { left: Number(left), late: 0 };
  return game.season.term;
});
/** Other terms on one of the doors out of a season's room. */
game.registerAction('testDoor', ({ at = 0, contract = {} } = {}) => Object.assign(game.season.contracts[at], contract));
/** What the crowd of a season's room is up to: `lean` for the vote, or an `act` on its way in, in `wait` seconds. */
game.registerAction('testCrowd', ({ lean = null, act = null, wait = 0 } = {}) => {
  const { season } = game;
  season.vote = lean === null ? null : { lean: Number(lean) };
  season.act = act && { id: act, wait: Number(wait), left: 0, landed: false, landing: false };
});
/** One dare for a season's room, made already. */
game.registerAction('testDare', ({ id }) => { game.season.dare = { id, count: 0, time: 0, state: 'open' }; });
game.registerAction('testMoveTorch', ({ x, z } = {}) => {
  const tx = Number(x);
  const tz = Number(z);
  if (!Number.isFinite(tx) || !Number.isFinite(tz)) throw new TypeError('testMoveTorch requires finite x and z');
  const current = lighting.getTorchPosition();
  const { body } = game.local();
  const nextX = body.x + (tx - current.x);
  const nextZ = body.z + (tz - current.z);
  heroDemo.override = false;
  heroDemo.action = 'idle';
  clearIntentMovement();
  placeLocalContestant(nextX, nextZ, body.facing);
  return lighting.getTorchPosition();
});
/** Stand a revolve at one of its quarters, in one of its phases. */
game.registerAction('testSetRevolve', ({ id, at = 0, phase = 'rest', clock = 1 } = {}) => {
  sim.revolves.restore([{ id, at, phase, clock }]);
  return structuredClone(game.revolves);
});
game.registerAction('testFindPath', ({ from, to, allowPartial = false, smooth = true, allowHazards = false } = {}) => {
  if (!from || !to || !Number.isFinite(from.x) || !Number.isFinite(from.z) || !Number.isFinite(to.x) || !Number.isFinite(to.z)) {
    throw new TypeError('testFindPath requires finite from {x,z} and to {x,z}');
  }
  return floor.navGrid.findPath(from, to, {
    allowPartial: Boolean(allowPartial),
    smooth: Boolean(smooth),
    allowHazards: Boolean(allowHazards),
  });
});
game.registerAction('testCheckPath', ({ points, clearance = 0.3 } = {}) => {
  if (!Array.isArray(points) || points.length < 2) throw new TypeError('testCheckPath requires at least two points');
  const free = points.map((point) => collision.isFree(Number(point.x), Number(point.z), clearance));
  const segments = [];
  for (let i = 1; i < points.length; i += 1) {
    segments.push(floor.navGrid.lineOfSight(points[i - 1], points[i], { allowHazards: true, clearance }));
  }
  return { free, segments, allFree: free.every(Boolean), allSegments: segments.every(Boolean) };
});
game.registerAction('testWorldAt', ({ x, z } = {}) => {
  const px = Number(x);
  const pz = Number(z);
  if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('testWorldAt requires finite x and z');
  if (!floor.dungeon) {
    return { fixture: true, floor: { type: 'room', id: 0 }, room: 0, corridor: null, activeRooms: ['test-room'] };
  }
  const floorEntry = floorAtWorld(floor.dungeon, px, pz);
  const room = roomAtWorld(floor.dungeon, px, pz);
  const corridor = corridorAtWorld(floor.dungeon, px, pz);
  return {
    fixture: false,
    floor: floorEntry ? { ...floorEntry } : null,
    room: room ? room.id : null,
    corridor: corridor ? corridor.id : null,
    activeRooms: activeRoomsAt(floor.dungeon, px, pz),
  };
});
game.registerAction('testProjectPoint', ({ x, y = 0, z } = {}) => projectPoint(Number(x), Number(y), Number(z)));
game.registerAction('testTallWalls', () => (floorView.cutaway ? floorView.cutaway.getTallWalls() : []));
game.registerAction('testNavCell', ({ x, z, ix, iz } = {}) => {
  let cell;
  if (Number.isInteger(ix) && Number.isInteger(iz)) {
    cell = { ix, iz };
  } else {
    const px = Number(x);
    const pz = Number(z);
    if (!Number.isFinite(px) || !Number.isFinite(pz)) throw new TypeError('testNavCell requires finite x and z or ix and iz');
    cell = floor.navGrid.worldToCell(px, pz);
  }
  const center = floor.navGrid.cellToWorld(cell.ix, cell.iz);
  return {
    ix: cell.ix,
    iz: cell.iz,
    center,
    blocked: floor.navGrid.isBlocked(cell.ix, cell.iz),
    hazard: floor.navGrid.isHazard(cell.ix, cell.iz),
    free: collision.isFree(center.x, center.z, floor.navGrid.clearance),
    floor: floor.dungeon ? Boolean(floorAtWorld(floor.dungeon, center.x, center.z)) : true,
  };
});
game.registerAction('testAuditFloor', () => {
  if (!floor.dungeon) return { fixture: true, allReachable: true, rooms: [] };
  const start = floor.dungeon.rooms[floor.dungeon.startRoomId];
  const rooms = floor.dungeon.rooms.map((room) => {
    const path = floor.navGrid.findPath({ x: start.cx, z: start.cz }, { x: room.cx, z: room.cz });
    return { roomId: room.id, role: room.role, reached: path.reached, length: Number(path.length.toFixed(3)) };
  });
  return { fixture: false, allReachable: rooms.every((room) => room.reached), rooms };
});
game.registerAction('testFloorPacing', () => {
  if (!floor.dungeon) return { fixture: true };
  const dungeon = floor.dungeon;
  const start = dungeon.rooms[dungeon.startRoomId];
  const key = dungeon.rooms[dungeon.keyRoomId ?? game.turf.blocks[0].roomId];
  const exit = dungeon.rooms[dungeon.exitRoomId];
  const toKey = floor.navGrid.findPath({ x: start.cx, z: start.cz }, { x: key.cx, z: key.cz });
  const toExit = floor.navGrid.findPath({ x: key.cx, z: key.cz }, { x: exit.cx, z: exit.cz });
  const routeLength = toKey.length + toExit.length;
  const enemyInfo = floor.enemies.getInfo();
  const enemiesAlive = enemyInfo.aliveCount;
  const travelSeconds = (routeLength / 3.8) * 1.25;
  const combatSeconds = enemiesAlive * 2.15;
  const overhead = 6;
  return {
    fixture: false,
    routeLength: Number(routeLength.toFixed(2)),
    travelSeconds: Number(travelSeconds.toFixed(1)),
    enemiesAlive,
    combatSeconds: Number(combatSeconds.toFixed(1)),
    estimatedSeconds: Number((travelSeconds + combatSeconds + overhead).toFixed(1)),
  };
});
game.registerAction('takeOver', () => ({
  mode: input.takeOver('api') ? 'player' : game.mode,
  idleSeconds: game.controlIdleSeconds,
}));
game.registerAction('releaseControl', () => ({
  mode: input.releaseControl('api') ? 'attract' : game.mode,
  goal: game.goal,
}));
game.registerAction('testSetAIEnabled', ({ enabled = true } = {}) => {
  aiEnabled = Boolean(enabled);
  game.mode = aiEnabled ? 'attract' : 'player';
  if (!aiEnabled) {
    game.goal = 'idle';
    clearIntentMovement();
  }
  return { enabled: aiEnabled };
});
game.registerAction('testSetDuoBot', ({ enabled = true } = {}) => { duoBotOn = Boolean(enabled); });
game.registerAction('testSetActiveRoom', ({ roomId = null } = {}) => lighting.setActiveRoom(roomId));
game.registerAction('testSetPost', (options = {}) => pipeline.setPostTuning(options));
game.registerAction('testSetHeroAnim', ({
  action = 'idle', speed = 1, facing, x, z, moveX, moveZ,
} = {}) => {
  const allowed = ['idle', 'walk', 'roll', 'flinch', 'auto'];
  if (!allowed.includes(action)) throw new RangeError(`unknown hero animation: ${action}`);
  if (Number.isFinite(Number(facing))) heroDemo.facing = Number(facing);

  const { body } = game.local();
  if (action === 'auto') {
    heroDemo.override = false;
    heroDemo.action = 'idle';
    placeLocalContestant(body.x, body.z, heroDemo.facing);
    return { action: 'auto', speed: 0, facing: heroDemo.facing, moveX: 0, moveZ: 0 };
  }

  const nextX = Number.isFinite(Number(x)) ? Number(x) : body.x;
  const nextZ = Number.isFinite(Number(z)) ? Number(z) : body.z;
  placeLocalContestant(nextX, nextZ, heroDemo.facing);
  clearIntent(game.local().intent);
  heroDemo.override = true;
  heroDemo.action = action;
  heroDemo.speed = action === 'walk' ? clamp(Number(speed) || 0, 0, 1) : 0;
  heroDemo.moveX = Number.isFinite(Number(moveX)) ? clamp(Number(moveX), -1, 1) : 0;
  heroDemo.moveZ = Number.isFinite(Number(moveZ)) ? clamp(Number(moveZ), -1, 1) : 0;
  heroDemo.startTime = performance.now() / 1000;
  return { action: heroDemo.action, speed: heroDemo.speed, facing: heroDemo.facing, moveX: heroDemo.moveX, moveZ: heroDemo.moveZ };
});
game.registerAction('testSpawnDummy', ({ x = 0, z = 0, hp = 60 } = {}) => combat.spawnDummy({ x, z, hp }));
game.registerAction('testClearDummies', () => {
  combat.clearDummies();
  return { targetCount: combat.targets.size };
});
game.registerAction('testDamageHero', ({ amount = 12, fromX, fromZ } = {}) => {
  const { body } = game.local();
  const applied = Boolean(combat.hurt(body, {
    amount: Number(amount),
    type: 'blunt',
    x: Number.isFinite(Number(fromX)) ? Number(fromX) : body.x,
    z: Number.isFinite(Number(fromZ)) ? Number(fromZ) : body.z - 1,
    knockback: HURT.knockback,
    hitPause: 0.06,
    shake: 0.24,
  }));
  return {
    applied,
    hp: body.hp,
    maxHp: body.maxHp,
    dead: body.dead,
    invulnerable: body.isInvulnerable(),
  };
});
game.registerAction('testSetTrapsEnabled', ({ enabled = true } = {}) => {
  floor.traps.enabled = Boolean(enabled);
  return { enabled: floor.traps.enabled };
});
game.registerAction('testSetHeroHp', ({ hp = 1 } = {}) => {
  const { body } = game.local();
  const value = Math.max(0, Math.min(body.maxHp, Number(hp)));
  if (!Number.isFinite(value)) throw new TypeError('hp must be finite');
  body.hp = value;
  body.dead = value <= 0;
  if (value > 0) {
    body.action = 'idle';
    body.flinchTime = 0;
    body.hurtInvuln = 0;
  } else {
    body.action = 'dead';
  }
  return { hp: body.hp, dead: body.dead };
});
game.registerAction('testSetGold', ({ gold = 0 } = {}) => {
  const value = Number(gold);
  if (!Number.isFinite(value)) throw new TypeError('gold must be finite');
  const me = game.local();
  changeSheet(me.body.ctx, me, { ...me.sheet, gold: Math.max(0, Math.floor(value)) });
  return { gold: me.sheet.gold };
});
game.registerAction('testSegment', ({ segment } = {}) => {
  // The room the contestant is in is cleared by hand, and has the sign of this one in it.
  const { id } = sim.rooms.roomAt(game.local().body);
  Object.assign(sim.rooms.byId(id), { state: 'cleared', seen: true, entryDoorId: floor.interactables.doors.find(({ roomId }) => roomId === id).id });
  floor.enemies.removeRoom(id);
  floor.interactables.openRoom(id);
  sim.segments.open(id, segment);
  return { ...floor.interactables.sign };
});
game.registerAction('testSpawnCoins', ({ x, z, count = 4 } = {}) => pickups.spawnCoins(Number(x), Number(z), Number(count)));
game.registerAction('testSpawnItem', ({ x, z, itemId = 'stale_bagel' } = {}) => pickups.spawnItem(Number(x), Number(z), itemId));
game.registerAction('testRestartFloor', () => sim.restartFloor());
game.registerAction('testCommand', (command) => {
  game.local().intent.command = structuredClone(command);
});
game.registerAction('testClearPickups', () => {
  pickups.clear();
  return pickups.getInfo();
});
game.registerAction('testSpawnDebris', ({ kind = 'bone', x = game.local().body.x, z = game.local().body.z, count = 6 } = {}) => {
  vfx.spawnDebris(kind, Number(x), Number(z), Number(count));
  return vfx.getInfo();
});
game.registerAction('testSpawnEnemy', ({ kind = 'skeleton', x = 0, z = 0, hp, attackCooldown, roomId = null, facing = 0, rider = null } = {}) => {
  const info = floor.enemies.spawnEnemy(kind, {
    x: Number(x), z: Number(z), hp, attackCooldown, roomId, facing, rider,
  });
  game.boss = floor.enemies.getBossInfo();
  return info;
});
game.registerAction('testSetEnemyHp', ({ id = null, index = 0, hp = 1 } = {}) => {
  const list = [...floor.enemies.enemies.values()];
  const target = id ? floor.enemies.enemies.get(id) : list[Number(index) || 0];
  if (!target) throw new RangeError('no enemy at that id/index');
  target.hp = Math.max(0, Number(hp));
  if (target.hp <= 0) target.alive = false;
  game.boss = floor.enemies.getBossInfo();
  return floor.enemies.enemyInfo(target);
});
/** Bring the next raid of a turf war, or the end of the notice given of one, to so many seconds from now. */
game.registerAction('testTurf', ({ clock = null, left = null } = {}) => {
  if (clock !== null) game.turf.clock = Number(clock);
  if (left !== null && game.turf.raid) game.turf.raid.left = Number(left);
  return structuredClone(game.turf);
});
game.registerAction('testClearEnemies', () => {
  floor.enemies.clearEnemies();
  game.boss = null;
  return floor.enemies.getInfo();
});
game.registerAction('testRemoveEnemy', ({ id } = {}) => {
  const removed = floor.enemies.enemies.delete(id);
  combat.targets.delete(id);
  game.boss = floor.enemies.getBossInfo();
  return { removed, id };
});
game.registerAction('testSetEnemyCooldown', ({ id, cooldown = 99 } = {}) => {
  const target = floor.enemies.enemies.get(id);
  if (!target) throw new RangeError('no enemy with that id');
  target.attackCooldown = Math.max(0, Number(cooldown) || 0);
  return { id, attackCooldown: target.attackCooldown };
});
game.registerAction('testPointFree', ({ x, z, r = 0.42 } = {}) => collision.isFree(Number(x), Number(z), Number(r)));
game.registerAction('testSetDarkness', ({ level = 0 } = {}) => lighting.setDarkness(level));
game.registerAction('testSetTorchTier', ({ tier = 0 } = {}) => {
  const { body } = game.local();
  const radius = body.setTorchTier(tier);
  lighting.setTorchPower(body.torchTier);
  return { tier: body.torchTier, radius };
});
game.registerAction('testTriggerTrap', ({ index = 0 } = {}) => {
  const trap = floor.traps.traps[Number(index) || 0];
  if (!trap) throw new RangeError('no trap at that index');
  const result = floor.traps.triggerTrap(trap);
  return { result, trap: floor.traps.getInfo().traps.find((entry) => entry.id === trap.id), info: floor.traps.getInfo() };
});
function handleResize() {
  pipeline.resize();
  lighting.setPointScale(pipeline.targetHeight / pipeline.isoCamera.viewHeight);
}
window.addEventListener('resize', handleResize);

// ---- Draw the floor the sim booted with and start the render loop ----------
showFloor();

/** What somebody asked for, when it is what E would take up. */
function findInReach(body) {
  const thing = floor.interactables.thingInReach(body);
  return thing?.kind === 'find' ? thing : null;
}

/** The gravity switch, when it is what E would take up, and what E would do to it. One that somebody holds says so. */
function switchInReach(body) {
  const thing = floor.interactables.thingInReach(body);
  if (thing?.kind !== 'switch') return null;
  const each = sim.gravity.switchOf(thing.roomId);
  const does = each.lock > 0 ? `held for ${Math.ceil(each.lock)} s` : isDown(each) ? 'give the room its weight' : 'make the room light';
  return { kind: 'switch', id: `${thing.id}:${does}`, name: 'Gravity Switch', does };
}

/** A lamp that is out, when it is what E would take up. */
function lampInReach(body) {
  const thing = floor.interactables.thingInReach(body);
  return thing?.kind === 'lamp' ? { kind: 'lamp', id: thing.id, name: 'Lamp, Unlit', does: 'light it' } : null;
}

/** Show the line the local contestant is on, or else the key that starts the speaker at hand. */
function syncSpeech() {
  const { id, body, sheet } = game.local();
  const playing = game.gameState === 'playing';
  speech.sync(
    playing ? floor.interactables.readingOf(id) : null,
    playing ? floor.interactables.speakerInReach(body) ?? floor.interactables.offerInReach(body) ?? findInReach(body) ?? switchInReach(body) ?? lampInReach(body) : null,
    sheet,
  );
}

const accumulator = createAccumulator();
const safely = createSafely(throwLater);
let lastTime = performance.now();

function frame(now) {
  const deltaSeconds = (now - lastTime) / 1000;
  lastTime = now;
  // The results card stands until somebody reads it, over a floor where nothing happens any more.
  const drawFor = pauseRest.turn(standsStill() || game.gameState === 'results', now); // `now` in play, always
  if (drawFor === null) {
    advance(deltaSeconds); // the way on from the results is a step of the rules
    syncPage();
    requestAnimationFrame(frame);
    return;
  }
  const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
  const seconds = drawFor / 1000;

  // Real frame-time monitor with a conservative adaptive fallback. Tests and
  // short interactions stay on the full-quality path; sustained slow frames on
  // a weak/software GPU trim non-primary lights and shadow resolution while
  // keeping the half-resolution target, sharp hero band, and dither intact.
  const frameMs = Math.min(250, Math.max(0, deltaSeconds * 1000));
  perf.frames += 1;
  perf.avgFrameMs = perf.frames === 1 ? frameMs : perf.avgFrameMs * 0.92 + frameMs * 0.08;
  perf.maxFrameMs = Math.max(perf.maxFrameMs * 0.998, frameMs);
  if (perf.frames > 20 && !floor.fixture) {
    if (perf.avgFrameMs > 22) perf.lowFpsTime += deltaSeconds;
    else perf.lowFpsTime = Math.max(0, perf.lowFpsTime - deltaSeconds);
    if (perf.lowFpsTime >= 0.9 && perf.adaptiveLevel < 2) {
      perf.adaptiveLevel += 1;
      perf.lowFpsTime = 0;
      lighting.setAdaptiveLevel(perf.adaptiveLevel);
    }
  }

  advance(deltaSeconds);
  safely('glimpses', () => glimpses.look(game.local().body));
  safely('showSeenRooms', () => showSeenRooms());
  safely('interactableView', () => interactableView.sync());
  safely('combatView', () => combatView.sync());
  safely('fieldView', () => fieldView.sync());
  safely('enemyView', () => enemyView.sync(seconds));
  safely('monsterView', () => monsterView.sync(floor.enemies.enemies, seconds));
  safely('bossCard', () => bossCard.sync(game.time, ['playing', 'victory'].includes(game.gameState)));
  safely('riderView', () => riderView.sync(floor.enemies.enemies, seconds));
  safely('segmentView', () => segmentView.sync({ sign: floor.interactables.sign, segment: game.segment, contestantId: game.localId }, seconds));
  safely('telegraphView', () => telegraphView.sync(floor.enemies.enemies, seconds));
  safely('aimView', () => aimView.sync(game.gameState === 'playing' ? markedFoe(sim, game.local()) : null, seconds));
  safely('speakerView', () => speakerView.sync(game.local().body, seconds, dt));
  safely('turfView', () => turfView.sync(game.turf, game.rooms, seconds));
  safely('gateView', () => gateView.sync(seconds));
  safely('boardView', () => boardView.sync(seconds));
  safely('hallLights', () => hallLights.sync(game.rooms, seconds));
  safely('floorLife', () => floorLife.sync({
    rooms: game.rooms, shortcuts: sim.shortcuts.shortcuts, doors: floor.interactables.doors ?? [],
    bodies: game.contestants.map(({ body }) => body),
  }, seconds, dt));
  safely('revolveView', () => revolveView.sync(game.revolves, seconds));
  safely('tideView', () => tideView.sync(game.tide, floor.enemies.enemies, seconds));
  safely('ringView', () => ringView.sync(game.rings, seconds, dt));
  safely('gravityView', () => gravityView.sync({ game, enemies: floor.enemies.enemies, doors: floor.interactables.doors ?? [], rooms: game.rooms }, seconds));
  safely('growthView', () => growthView.sync({ game }, seconds));
  safely('cookView', () => cookView.sync({ game, enemies: floor.enemies.enemies }, seconds));
  safely('possessionView', () => possessionView.sync({ contestants: game.contestants, enemies: floor.enemies.enemies }, seconds));
  safely('holdingView', () => holdingView.sync(game.holding, { bodies: game.contestants.map(({ body: each }) => each), pointScale: pipeline.targetHeight / pipeline.isoCamera.viewHeight }, seconds, dt));
  safely('bookedView', () => bookedView.sync(game.billing, { at: game.local().body, focus: cameraFollow.current }, seconds, dt));
  safely('billingView', () => billingView.sync(game.billing, floor.enemies.enemies, seconds));
  safely('helpingsView', () => helpingsView.sync({ enemies: floor.enemies.enemies }, seconds));
  safely('showView', () => showView.sync({ enemies: floor.enemies.enemies }, seconds));
  safely('perennialView', () => perennialView.sync({ enemies: floor.enemies.enemies }, seconds));
  safely('hour', () => showHour());
  safely('walkwayView', () => walkwayView.sync(floor.time));
  safely('weatherView', () => weatherView.sync(cameraFollow.current, seconds, pipeline.targetHeight / pipeline.isoCamera.viewHeight));
  safely('floor', () => floorView.animate?.(seconds));
  safely('syncSpeech', () => syncSpeech());
  safely('trapView', () => trapView?.sync(seconds));
  safely('liveDropView', () => liveDropView.sync(sim.sponsors.drops, seconds));
  safely('curtainView', () => curtainView.sync(floor.interactables.doors, game.rooms, seconds));
  safely('placedView', () => placedView.sync(game.rooms, seconds, input.aiming?.spot));
  safely('offerView', () => offerView.sync(game.local(), seconds));
  safely('findView', () => findView.sync(game.localId, seconds));
  safely('stationView', () => stationView.sync(floorView.stations, game.rooms, seconds));
  safely('castView', () => castView?.sync(game.local(), seconds));

  if (heroDemo.override) {
    let heroAnim;
    const elapsed = Math.max(0, seconds - heroDemo.startTime);
    if (heroDemo.action === 'walk') {
      heroAnim = { speed: heroDemo.speed, action: 'walk', facing: heroDemo.facing };
    } else if (heroDemo.action === 'roll') {
      heroAnim = { speed: 0, action: 'roll', actionTime: elapsed % 0.42, rollDuration: 0.42, facing: heroDemo.facing };
    } else if (heroDemo.action === 'flinch') {
      heroAnim = { speed: 0, action: 'flinch', actionTime: elapsed % 0.3, flinchDuration: 0.3, facing: heroDemo.facing };
    } else {
      heroAnim = { speed: 0, action: 'idle', facing: heroDemo.facing };
    }
    heroRig.update(dt, seconds, heroAnim);
  }

  const { body, intent } = game.local();
  safely('updateActiveLighting', () => updateActiveLighting());
  safely('cutaway', () => floorView.cutaway?.update(body.x, body.z, dt));

  const lookX = heroDemo.override ? heroDemo.moveX : intent.moveX;
  const lookZ = heroDemo.override ? heroDemo.moveZ : intent.moveZ;
  cameraFollow.update(dt, body.x, body.z, lookX, lookZ);
  lighting.setFocus(pipeline.isoCamera.target.x, pipeline.isoCamera.target.z);
  pipeline.setFocusScreenY(heroScreenInfo().y);
  cameraShake.update(dt);
  const shake = cameraShake.offset(seconds);
  pipeline.camera.position.x += shake.x;
  pipeline.camera.position.y += shake.y;

  lighting.update(seconds, dt);
  if (!floorUi.covers) { // a panel over the whole screen hides the floor: there is nothing to draw
    safely('picture', () => pipeline.render(seconds));
    safely('hud', () => hud.render());
  }
  syncPage();
  safely('partnerBars', () => partnerView.drawBars(hud.ctx, { left: 16, top: Math.max(56, hud.cornerTop ?? 0, hud.dialBottom + 8), scale: 2 })); // under the hint about sound
  requestAnimationFrame(frame);
}

/** Two cannot stop the clock for each other, but whoever is left can. */
const standsStill = () => floorUi.paused && (!duo || duo.alone);

function advance(deltaSeconds) {
  if (standsStill()) return;
  if (duo) duo.advance(deltaSeconds);
  else accumulator.advance(deltaSeconds, () => game.step());
}

/** What stands beside the picture. It goes on at every refresh, also while a paused floor is not drawn. */
function syncPage() {
  safely('floorUi', () => floorUi.sync());
  safely('guide', () => guide.sync());
  safely('audio', () => audio.sync({ paused: standsStill() }));
}

document.addEventListener('visibilitychange', () => {
  accumulator.reset();
  lastTime = performance.now();
});

// The Curtain lies round open ground from the start, so its shader belongs to the first picture.
safely('curtainView', () => curtainView.sync(floor.interactables.doors, game.rooms, 0));

/**
 * Kept once the floor is on the way to the screen. No time passes on it before its shaders are ready.
 * They are asked for a moment after the floor is made: both at once would hold the page for longer.
 */
export const opened = new Promise((resolve) => { setTimeout(resolve); }).then(() => pipeline.prepare()).then(() => {
  lastTime = performance.now();
  requestAnimationFrame(frame);
});
