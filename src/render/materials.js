import * as THREE from 'three';

// Matte material definitions. Texture keys end in "Key" and are resolved
// against the procedural texture library. Shared instances are cached so the
// static room builder can merge geometry by material.

export const MESH_DEFINITIONS = Object.freeze({
  stoneWall: {
    mapKey: 'stoneWall',
    bumpMapKey: 'stoneWallBump',
    bumpScale: 0.08,
    roughness: 0.96,
    metalness: 0,
  },
  flagstone: {
    mapKey: 'flagstone',
    bumpMapKey: 'flagstoneBump',
    bumpScale: 0.06,
    roughness: 0.93,
    metalness: 0,
  },
  wood: {
    mapKey: 'wood',
    bumpMapKey: 'woodBump',
    bumpScale: 0.035,
    roughness: 0.9,
    metalness: 0,
  },
  iron: {
    mapKey: 'iron',
    bumpMapKey: 'ironBump',
    bumpScale: 0.03,
    roughness: 0.64,
    metalness: 0.42,
    color: 0xb4bac4,
  },
  cloth: {
    mapKey: 'cloth',
    bumpMapKey: 'clothBump',
    bumpScale: 0.02,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
  },
  cloak: {
    mapKey: 'cloakCloth',
    bumpMapKey: 'cloakClothBump',
    bumpScale: 0.025,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
  },
  steel: {
    mapKey: 'iron',
    bumpMapKey: 'ironBump',
    bumpScale: 0.02,
    roughness: 0.5,
    metalness: 0.52,
    color: 0xd0d6e0,
  },
  blade: { color: 0xd6dde8, roughness: 0.34, metalness: 0.68 },
  skin: { color: 0xb98a68, roughness: 0.86, metalness: 0 },
  leatherDark: { color: 0x2e251e, roughness: 0.94, metalness: 0 },
  goo: { color: 0x6f9f48, roughness: 0.42, metalness: 0, emissive: 0x16280c, emissiveIntensity: 0.5 },
  puddle: {
    mapKey: 'puddle',
    roughness: 0.16,
    metalness: 0.32,
    color: 0x9db3d2,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  },
  bone: { color: 0xc8bda2, roughness: 0.92, metalness: 0 },
  gold: { color: 0xd8a23c, roughness: 0.42, metalness: 0.55 },
  leather: { color: 0x4c3728, roughness: 0.88, metalness: 0 },
  officeWall: { mapKey: 'officeWall', roughness: 0.92, metalness: 0 },
  officeTrim: { color: 0xd8d2c0, roughness: 0.8, metalness: 0 },
  carpet: { mapKey: 'carpet', roughness: 1, metalness: 0 },
  linoleum: { mapKey: 'linoleum', roughness: 0.7, metalness: 0 },
  walnutWall: { mapKey: 'walnutWall', roughness: 0.7, metalness: 0 },
  walnutWindow: { mapKey: 'walnutWindow', emissiveMapKey: 'skylineLit', emissive: 0xffffff, roughness: 0.7, metalness: 0 },
  cubicleWall: { mapKey: 'cubicleWall', roughness: 0.9, metalness: 0 },
  cubicleWindow: { mapKey: 'cubicleWindow', emissiveMapKey: 'skylineLit', emissive: 0xffffff, roughness: 0.9, metalness: 0 },
  mintWall: { mapKey: 'mintWall', roughness: 0.6, metalness: 0 },
  execWall: { mapKey: 'execWall', roughness: 0.8, metalness: 0 },
  concreteWall: { mapKey: 'concreteWall', roughness: 0.95, metalness: 0 },
  terrazzo: { mapKey: 'terrazzo', roughness: 0.5, metalness: 0 },
  cubicleCarpet: { mapKey: 'cubicleCarpet', roughness: 1, metalness: 0 },
  openCarpet: { mapKey: 'openCarpet', roughness: 1, metalness: 0 },
  breakTile: { mapKey: 'breakTile', roughness: 0.6, metalness: 0 },
  walnutPlanks: { mapKey: 'walnutPlanks', roughness: 0.7, metalness: 0 },
  concrete: { mapKey: 'concrete', roughness: 0.95, metalness: 0 },
  execCarpet: { mapKey: 'execCarpet', roughness: 1, metalness: 0 },
  cornerCarpet: { mapKey: 'cornerCarpet', roughness: 1, metalness: 0 },
  concreteTrim: { color: 0x8c8e8a, roughness: 0.95, metalness: 0 },
  facade: { mapKey: 'facade', emissiveMapKey: 'facadeLit', emissive: 0xffffff, color: 0x8088a0, roughness: 0.8, metalness: 0 },
  roof: { color: 0x1c2234, roughness: 1, metalness: 0 },
  street: { color: 0x0c1020, roughness: 1, metalness: 0 },
  // The ship.
  deckPlanks: { mapKey: 'deckPlanks', roughness: 0.8, metalness: 0 },
  bridgePlanks: { mapKey: 'bridgePlanks', roughness: 0.75, metalness: 0 },
  cabinCarpet: { mapKey: 'cabinCarpet', roughness: 1, metalness: 0 },
  shipCarpet: { mapKey: 'shipCarpet', roughness: 1, metalness: 0 },
  galleyTile: { mapKey: 'galleyTile', roughness: 0.5, metalness: 0 },
  marble: { mapKey: 'marble', roughness: 0.5, metalness: 0 },
  auditorium: { mapKey: 'parquet', color: 0x7a6484, roughness: 0.7, metalness: 0 },
  sea: { mapKey: 'sea', roughness: 0.6, metalness: 0 },
  shipWall: { mapKey: 'shipWall', roughness: 0.8, metalness: 0 },
  portholeWall: { mapKey: 'portholeWall', emissiveMapKey: 'portholeLit', emissive: 0xffffff, roughness: 0.8, metalness: 0 },
  tileWall: { mapKey: 'tileWall', roughness: 0.5, metalness: 0 },
  bridgeWall: { mapKey: 'bridgeWall', roughness: 0.8, metalness: 0 },
  windowWall: { mapKey: 'windowWall', emissiveMapKey: 'windowLit', emissive: 0xffffff, roughness: 0.8, metalness: 0 },
  theaterCurtain: { mapKey: 'theaterCurtain', roughness: 1, metalness: 0 },
  lowerDeck: { mapKey: 'deckPlanks', color: 0x9aa4c0, roughness: 0.9, metalness: 0 },
  hullSide: { mapKey: 'hullSide', emissiveMapKey: 'hullLit', emissive: 0xffffff, roughness: 0.7, metalness: 0 },
  hull: { color: 0x24405f, roughness: 0.7, metalness: 0.1 },
  shipTrim: { color: 0xe6dcc4, roughness: 0.6, metalness: 0 },
  brassTrim: { color: 0x7a5636, roughness: 0.6, metalness: 0 },
  // Backstage of The Season.
  showBoards: { mapKey: 'deckPlanks', color: 0x453e4e, roughness: 0.6, metalness: 0 },
  houseFloor: { color: 0x0b080e, roughness: 1, metalness: 0 },
  // The fair.
  fairGround: { mapKey: 'fairGround', roughness: 1, metalness: 0 },
  grass: { mapKey: 'grass', roughness: 1, metalness: 0 },
  straw: { mapKey: 'straw', roughness: 1, metalness: 0 },
  sawdust: { mapKey: 'sawdust', roughness: 1, metalness: 0 },
  spiral: { mapKey: 'spiral', roughness: 0.6, metalness: 0 },
  redStripes: { mapKey: 'redStripes', roughness: 1, metalness: 0 },
  greenStripes: { mapKey: 'greenStripes', roughness: 1, metalness: 0 },
  goldStripes: { mapKey: 'goldStripes', roughness: 1, metalness: 0 },
  barnBoards: { mapKey: 'barnBoards', roughness: 0.9, metalness: 0 },
  mirrors: { mapKey: 'mirrors', emissiveMapKey: 'mirrors', emissive: 0x3a4460, roughness: 0.4, metalness: 0.2 },
  bulbs: { mapKey: 'bulbs', emissiveMapKey: 'bulbsLit', emissive: 0xffffff, roughness: 0.7, metalness: 0 },
  barnTrim: { color: 0xd8ccb8, roughness: 0.9, metalness: 0 },
  // The Archive.
  bookWall: { mapKey: 'bookWall', roughness: 0.9, metalness: 0 },
  chainedWall: { mapKey: 'chainedWall', roughness: 0.9, metalness: 0 },
  shelfTower: { mapKey: 'shelfTower', roughness: 1, metalness: 0 },
  drawerWall: { mapKey: 'drawerWall', roughness: 0.8, metalness: 0 },
  chartWall: { mapKey: 'chartWall', roughness: 0.95, metalness: 0 },
  vellumWall: { mapKey: 'vellumWall', roughness: 0.95, metalness: 0 },
  libraryWall: { mapKey: 'libraryWall', roughness: 0.85, metalness: 0 },
  libraryWindow: { mapKey: 'libraryWindow', emissiveMapKey: 'libraryGlass', emissive: 0xffffff, roughness: 0.8, metalness: 0 },
  herringbone: { mapKey: 'herringbone', roughness: 0.75, metalness: 0 },
  darkBoards: { mapKey: 'darkBoards', roughness: 0.85, metalness: 0 },
  libraryTile: { mapKey: 'libraryTile', roughness: 0.55, metalness: 0 },
  greenRug: { mapKey: 'greenRug', roughness: 1, metalness: 0 },
  deepDark: { mapKey: 'deepDark', roughness: 1, metalness: 0 },
  shelfTop: { color: 0x241c1c, roughness: 1, metalness: 0 },
  // Departures.
  portWall: { mapKey: 'portWall', roughness: 0.7, metalness: 0.05 },
  starWindow: { mapKey: 'starWindow', emissiveMapKey: 'starsLit', emissive: 0xffffff, roughness: 0.5, metalness: 0 },
  boardWall: { mapKey: 'boardWall', emissiveMapKey: 'boardLit', emissive: 0xffffff, roughness: 0.6, metalness: 0 },
  steelWall: { mapKey: 'steelWall', roughness: 0.6, metalness: 0.1 },
  shopWall: { mapKey: 'shopWall', roughness: 0.7, metalness: 0 },
  portTile: { mapKey: 'portTile', roughness: 0.4, metalness: 0 },
  dutyTile: { mapKey: 'dutyTile', roughness: 0.4, metalness: 0 },
  blackGlass: { mapKey: 'blackGlass', roughness: 0.42, metalness: 0.1 },
  platedFloor: { mapKey: 'platedFloor', roughness: 0.6, metalness: 0.1 },
  padPlate: { mapKey: 'padPlate', roughness: 0.65, metalness: 0.1 },
  stationHull: { mapKey: 'stationHull', roughness: 0.7, metalness: 0.1 },
  gateCarpet: { mapKey: 'gateCarpet', roughness: 1, metalness: 0 },
  starfield: { mapKey: 'starfield', emissiveMapKey: 'starfield', emissive: 0xffffff, roughness: 1, metalness: 0 },
  // The Gated Community.
  castleWall: { mapKey: 'castleWall', roughness: 0.9, metalness: 0 },
  arrowWindow: { mapKey: 'arrowWindow', emissiveMapKey: 'arrowLit', emissive: 0xffffff, roughness: 0.85, metalness: 0 },
  bannerWall: { mapKey: 'bannerWall', roughness: 0.9, metalness: 0 },
  timberWall: { mapKey: 'timberWall', roughness: 0.95, metalness: 0 },
  timberWindow: { mapKey: 'timberWindow', emissiveMapKey: 'arrowLit', emissive: 0xffffff, roughness: 0.9, metalness: 0 },
  cryptWall: { mapKey: 'cryptWall', roughness: 1, metalness: 0 },
  clubWall: { mapKey: 'clubWall', roughness: 0.85, metalness: 0 },
  flagstones: { mapKey: 'flagstones', roughness: 0.9, metalness: 0 },
  cobbles: { mapKey: 'cobbles', roughness: 0.95, metalness: 0 },
  gravelPath: { mapKey: 'gravelPath', roughness: 1, metalness: 0 },
  stripedLawn: { mapKey: 'stripedLawn', roughness: 1, metalness: 0 },
  marbleHall: { mapKey: 'marbleHall', roughness: 0.45, metalness: 0 },
  cryptFloor: { mapKey: 'cryptFloor', roughness: 1, metalness: 0 },
  clubRug: { mapKey: 'clubRug', roughness: 1, metalness: 0 },
  // The Blocks. The street is wet, so it is the one floor here that shines.
  wetStreet: { mapKey: 'wetStreet', emissiveMapKey: 'wetStreetLit', emissive: 0xffffff, roughness: 0.32, metalness: 0.1 },
  underpassRoad: { mapKey: 'underpassRoad', roughness: 0.7, metalness: 0.05 },
  roofTar: { mapKey: 'roofTar', roughness: 0.5, metalness: 0.05 },
  oilFloor: { mapKey: 'oilFloor', roughness: 0.8, metalness: 0 },
  launderTile: { mapKey: 'launderTile', roughness: 0.4, metalness: 0 },
  arcadeCarpet: { mapKey: 'arcadeCarpet', roughness: 1, metalness: 0 },
  loungeFloor: { mapKey: 'loungeFloor', roughness: 0.5, metalness: 0 },
  noodleTile: { mapKey: 'noodleTile', roughness: 0.6, metalness: 0 },
  capsuleFloor: { mapKey: 'capsuleFloor', roughness: 0.5, metalness: 0 },
  towerFloor: { mapKey: 'towerFloor', roughness: 0.3, metalness: 0 },
  brickWall: { mapKey: 'brickWall', roughness: 0.95, metalness: 0 },
  noodleWall: { mapKey: 'noodleWall', roughness: 0.95, metalness: 0 },
  arcadeWall: { mapKey: 'arcadeWall', roughness: 0.9, metalness: 0 },
  loungeWall: { mapKey: 'loungeWall', roughness: 0.9, metalness: 0 },
  shutterWall: { mapKey: 'shutterWall', roughness: 0.7, metalness: 0 },
  underpassWall: { mapKey: 'underpassWall', roughness: 0.9, metalness: 0 },
  launderWall: { mapKey: 'launderWall', roughness: 0.6, metalness: 0 },
  capsuleWall: { mapKey: 'capsuleWall', roughness: 0.6, metalness: 0 },
  towerWall: { mapKey: 'towerWall', roughness: 0.5, metalness: 0 },
  shopFront: { mapKey: 'shopFront', emissiveMapKey: 'shopFrontLit', emissive: 0xffffff, roughness: 0.8, metalness: 0 },
  noodleSign: { mapKey: 'noodleSign', emissiveMapKey: 'noodleSignLit', emissive: 0xffffff, roughness: 0.8, metalness: 0 },
  arcadeSign: { mapKey: 'arcadeSign', emissiveMapKey: 'arcadeSignLit', emissive: 0xffffff, roughness: 0.8, metalness: 0 },
  loungeSign: { mapKey: 'loungeSign', emissiveMapKey: 'loungeSignLit', emissive: 0xffffff, roughness: 0.8, metalness: 0 },
  towerWindow: { mapKey: 'towerWindow', emissiveMapKey: 'towerWindowLit', emissive: 0xffffff, roughness: 0.5, metalness: 0 },
  farRoofs: { mapKey: 'farRoofs', emissiveMapKey: 'farRoofsLit', emissive: 0xffffff, roughness: 1, metalness: 0 },
  blocksTrim: { color: 0x3c4056, roughness: 0.7, metalness: 0.05 },
  goldTrim: { color: 0xa87c34, roughness: 0.5, metalness: 0.1 },
  // Backstage. Cloth lets light through, and timber and black paint give none back.
  flatsWall: { mapKey: 'flatsWall', roughness: 0.95, metalness: 0 },
  flatsNumbered: { mapKey: 'flatsNumbered', roughness: 0.95, metalness: 0 },
  clothWall: { mapKey: 'clothWall', emissiveMapKey: 'clothWallLit', emissive: 0xffffff, roughness: 0.95, metalness: 0 },
  dimFlats: { mapKey: 'dimFlats', roughness: 0.95, metalness: 0 },
  dimCloth: { mapKey: 'dimCloth', emissiveMapKey: 'clothWallLit', emissive: 0xffffff, roughness: 0.95, metalness: 0 },
  ropeWall: { mapKey: 'ropeWall', roughness: 0.95, metalness: 0 },
  blackBrick: { mapKey: 'blackBrick', roughness: 0.95, metalness: 0 },
  ironWall: { mapKey: 'ironWall', roughness: 0.65, metalness: 0.1 },
  houseDrape: { mapKey: 'houseDrape', roughness: 1, metalness: 0 },
  wardrobeWall: { mapKey: 'wardrobeWall', roughness: 0.9, metalness: 0 },
  greenWall: { mapKey: 'greenWall', roughness: 0.9, metalness: 0 },
  stageBoards: { mapKey: 'stageBoards', roughness: 0.85, metalness: 0 },
  trapBoards: { mapKey: 'trapBoards', roughness: 0.85, metalness: 0 },
  rehearsalBoards: { mapKey: 'rehearsalBoards', roughness: 0.6, metalness: 0 },
  paintFloor: { mapKey: 'paintFloor', roughness: 0.8, metalness: 0 },
  treadPlate: { mapKey: 'treadPlate', roughness: 0.6, metalness: 0.15 },
  wardrobeRug: { mapKey: 'wardrobeRug', roughness: 1, metalness: 0 },
  greenCarpet: { mapKey: 'greenCarpet', roughness: 1, metalness: 0 },
  underStage: { mapKey: 'underStage', roughness: 1, metalness: 0 },
  // Undertow. One wall and one floor of stone, tinted by how near the sea it is; all of it is wet, and none of it a mirror.
  tideWall: { mapKey: 'drownedStone', color: 0x8fb49c, roughness: 0.55, metalness: 0 },
  lancetWall: { mapKey: 'lancetWall', emissiveMapKey: 'lancetWallLit', emissive: 0xffffff, color: 0x8fb49c, roughness: 0.55, metalness: 0 },
  nicheWall: { mapKey: 'nicheWall', emissiveMapKey: 'nicheWallLit', emissive: 0xffffff, color: 0x9cb49a, roughness: 0.6, metalness: 0 },
  saltWall: { mapKey: 'drownedStone', color: 0xe4ece4, roughness: 0.9, metalness: 0 },
  cisternWall: { mapKey: 'drownedStone', color: 0x4e6a66, roughness: 0.5, metalness: 0 },
  goldLeafWall: { mapKey: 'goldLeafWall', roughness: 0.45, metalness: 0.2 },
  wetFlags: { mapKey: 'drownedFlags', color: 0x86a892, roughness: 0.42, metalness: 0 },
  marketFlags: { mapKey: 'drownedFlags', color: 0xa09c7c, roughness: 0.5, metalness: 0 },
  saltFlags: { mapKey: 'drownedFlags', color: 0xdce4dc, roughness: 0.85, metalness: 0 },
  cisternFlags: { mapKey: 'drownedFlags', color: 0x4c6864, roughness: 0.42, metalness: 0 },
  belfryBoards: { mapKey: 'deckPlanks', color: 0x86967e, roughness: 0.55, metalness: 0 },
  goldLeafFloor: { mapKey: 'goldLeafFloor', roughness: 0.6, metalness: 0.1 },
  /** The Lido's sea with the daylight taken off it. */
  underSea: { mapKey: 'sea', color: 0x3c6e62, roughness: 0.6, metalness: 0 },
  /** The tops of the walls: darker than any floor beside them, so that an edge is not taken for a step. */
  tideTrim: { color: 0x1d2a26, roughness: 0.7, metalness: 0 },
  // Low Orbit. One wall and one floor of its own, tinted by the room. Its floors are kept to a middling
  // grey, however white they were once: a warning has to be the brightest thing on them.
  cabinWall: { mapKey: 'cabinWall', roughness: 0.75, metalness: 0 },
  cabinWindow: { mapKey: 'cabinWindow', emissiveMapKey: 'planetLit', emissive: 0xffffff, roughness: 0.6, metalness: 0 },
  gardenCabin: { mapKey: 'cabinWall', color: 0xb4cca6, roughness: 0.75, metalness: 0 },
  washCabin: { mapKey: 'cabinWall', color: 0xaecadc, roughness: 0.7, metalness: 0 },
  ventCabin: { mapKey: 'cabinWall', color: 0x8cb8bc, roughness: 0.65, metalness: 0 },
  boardCabin: { mapKey: 'cabinWall', color: 0x8c94ac, roughness: 0.75, metalness: 0 },
  unlitCabin: { mapKey: 'cabinWall', color: 0x5c6478, roughness: 0.8, metalness: 0 },
  cabinFloor: { mapKey: 'cabinFloor', color: 0xd2c6ae, roughness: 0.7, metalness: 0 },
  galleyDeck: { mapKey: 'cabinFloor', color: 0xc8b090, roughness: 0.65, metalness: 0 },
  gardenDeck: { mapKey: 'cabinFloor', color: 0xa0b48c, roughness: 0.8, metalness: 0 },
  windowDeck: { mapKey: 'cabinFloor', color: 0x8c9cb8, roughness: 0.5, metalness: 0 },
  gymMat: { mapKey: 'capsuleFloor', color: 0xd0a078, roughness: 0.95, metalness: 0 },
  washDeck: { mapKey: 'cabinFloor', color: 0xa4c0c4, roughness: 0.5, metalness: 0 },
  bunkCarpet: { mapKey: 'greenCarpet', color: 0xf0b890, roughness: 1, metalness: 0 },
  ventDeck: { mapKey: 'platedFloor', color: 0xc4dcd4, roughness: 0.6, metalness: 0.05 },
  boardCarpet: { mapKey: 'greenCarpet', color: 0xa8a8d8, roughness: 1, metalness: 0 },
  unlitDeck: { mapKey: 'platedFloor', color: 0xa0a4b4, roughness: 0.7, metalness: 0.05 },
  /** The tops of its walls, for the same reason as those of Undertow. */
  orbitTrim: { color: 0x1b1d23, roughness: 0.8, metalness: 0 },
  orbitHull: { mapKey: 'stationHull', color: 0xc8c0b0, roughness: 0.7, metalness: 0.1 },
  /** What the station goes round. It has its own daylight. */
  planet: { mapKey: 'planet', emissiveMapKey: 'planet', emissive: 0x606060, roughness: 1, metalness: 0 },
  // The Glasshouse. One wall of panes, tinted by the wing, with the stars in it; the floors are kept dark and
  // green, as a warning has to be the brightest thing on them, and a lamp the next.
  paneWall: { mapKey: 'gardenPanes', emissiveMapKey: 'gardenPanesLit', emissive: 0xffffff, roughness: 0.5, metalness: 0 },
  sporeWall: { mapKey: 'gardenPanes', emissiveMapKey: 'gardenPanesLit', emissive: 0x8a78c8, color: 0x8c78b8, roughness: 0.6, metalness: 0 },
  blossomWall: { mapKey: 'gardenPanes', emissiveMapKey: 'gardenPanesLit', emissive: 0xffd8e4, color: 0xf0c0cc, roughness: 0.5, metalness: 0 },
  lilyWall: { mapKey: 'gardenPanes', emissiveMapKey: 'gardenPanesLit', emissive: 0xa8e0ff, color: 0x90c8e4, roughness: 0.4, metalness: 0 },
  frostWall: { mapKey: 'gardenPanes', emissiveMapKey: 'gardenPanesLit', emissive: 0xffffff, color: 0xc8e0f4, roughness: 0.4, metalness: 0 },
  shedWall: { mapKey: 'darkBoards', color: 0xe0c098, roughness: 0.9, metalness: 0 },
  seedWall: { mapKey: 'drawerWall', color: 0xd8c8a8, roughness: 0.8, metalness: 0 },
  graftWall: { mapKey: 'tileWall', color: 0xa8d8cc, roughness: 0.4, metalness: 0 },
  coreWall: { mapKey: 'stationHull', color: 0xe09868, roughness: 0.7, metalness: 0.1 },
  toolWall: { mapKey: 'darkBoards', color: 0x98b088, roughness: 0.9, metalness: 0 },
  gardenPath: { mapKey: 'gardenPath', color: 0xb8c8b0, roughness: 0.6, metalness: 0 },
  shedBoards: { mapKey: 'deckPlanks', color: 0xb89878, roughness: 0.85, metalness: 0 },
  seedBoards: { mapKey: 'herringbone', color: 0xd8c4a0, roughness: 0.7, metalness: 0 },
  borderGravel: { mapKey: 'gardenPath', color: 0xc8b898, roughness: 0.9, metalness: 0 },
  sporeDeck: { mapKey: 'platedFloor', color: 0x8478a8, roughness: 0.7, metalness: 0.05 },
  orchardGrass: { mapKey: 'grass', color: 0xe8e8a8, roughness: 1, metalness: 0 },
  lilyDeck: { mapKey: 'deckPlanks', color: 0x789ca0, roughness: 0.5, metalness: 0 },
  coreSoil: { mapKey: 'gardenSoil', color: 0xe8b890, roughness: 1, metalness: 0 },
  graftTile: { mapKey: 'galleyTile', color: 0x84aca4, roughness: 0.4, metalness: 0 },
  frostTile: { mapKey: 'portTile', color: 0x7c98ac, roughness: 0.4, metalness: 0 },
  toolBoards: { mapKey: 'darkBoards', color: 0xc0c8a0, roughness: 0.85, metalness: 0 },
  nightLawn: { mapKey: 'nightLawn', roughness: 1, metalness: 0 },
  gardenTrim: { color: 0x15231c, roughness: 0.8, metalness: 0 },
  gardenHull: { mapKey: 'stationHull', color: 0x7ca890, roughness: 0.7, metalness: 0.1 },
  /** The sky, which is on every side of a ship, and so is under this one too. */
  shipStars: { mapKey: 'starfield', emissiveMapKey: 'starfield', emissive: 0xc8d8e8, roughness: 1, metalness: 0 },
  // The Giant's Kitchen. The floors are pale and even: monsters there are strong in colour, and a warning is red.
  worktopBoards: { mapKey: 'kitchenBoards', color: 0xb8a68e, roughness: 0.85, metalness: 0 },
  binBoards: { mapKey: 'kitchenBoards', color: 0xc4ac88, roughness: 0.85, metalness: 0 },
  rackBoards: { mapKey: 'kitchenBoards', color: 0xb49c84, roughness: 0.85, metalness: 0 },
  drawerBaize: { mapKey: 'kitchenLinen', color: 0x8ca49a, roughness: 1, metalness: 0 },
  recipePage: { mapKey: 'kitchenRecipe', color: 0xb8b0a0, roughness: 1, metalness: 0 },
  drainingGrooves: { mapKey: 'kitchenGrooves', color: 0xa8b4b4, roughness: 0.4, metalness: 0.05 },
  hobEnamel: { mapKey: 'kitchenGlaze', color: 0xa4a2a0, roughness: 0.4, metalness: 0 },
  bowlGlaze: { mapKey: 'kitchenGlaze', color: 0xb0b8bc, roughness: 0.4, metalness: 0 },
  coldGlass: { mapKey: 'kitchenGlaze', color: 0x9cb4bc, roughness: 0.4, metalness: 0 },
  caddyFoil: { mapKey: 'kitchenLinen', color: 0xb8a884, roughness: 0.5, metalness: 0.1 },
  dresserBoards: { mapKey: 'kitchenBoards', color: 0x9cacac, roughness: 0.8, metalness: 0 },
  tableCloth: { mapKey: 'kitchenDamask', color: 0xb8b4ac, roughness: 1, metalness: 0 },
  binWall: { mapKey: 'kitchenEnamel', color: 0xe0d4b4, roughness: 0.4, metalness: 0 },
  rackWall: { mapKey: 'kitchenBoards', color: 0xb07c4c, roughness: 0.85, metalness: 0 },
  drawerSide: { mapKey: 'kitchenBoards', color: 0xb8926a, roughness: 0.85, metalness: 0 },
  spineWall: { mapKey: 'kitchenSpines', roughness: 0.85, metalness: 0 },
  sinkWall: { mapKey: 'kitchenEnamel', color: 0xd8e0e0, roughness: 0.4, metalness: 0 },
  hobWall: { mapKey: 'kitchenEnamel', color: 0x707078, roughness: 0.4, metalness: 0.05 },
  willowWall: { mapKey: 'kitchenWillow', roughness: 0.4, metalness: 0 },
  coldWall: { mapKey: 'kitchenEnamel', color: 0xb4d4e0, roughness: 0.4, metalness: 0 },
  caddyWall: { mapKey: 'kitchenTin', roughness: 0.4, metalness: 0.1 },
  dresserWall: { mapKey: 'kitchenBoards', color: 0x6c98b0, roughness: 0.8, metalness: 0 },
  chinaTrim: { color: 0xdcd6c6, roughness: 0.4, metalness: 0 },
  copperTrim: { color: 0xb8683a, roughness: 0.45, metalness: 0.2 },
  quarryTiles: { mapKey: 'kitchenQuarry', color: 0x8c7c70, roughness: 0.9, metalness: 0 },
  weedTrim: { color: 0x5e7c66, roughness: 0.6, metalness: 0 },
  saltTrim: { color: 0xe2e8dc, roughness: 0.9, metalness: 0 },
  leafTrim: { color: 0x8a6c38, roughness: 0.45, metalness: 0.2 },
  timberTrim: { color: 0x9c7850, roughness: 0.85, metalness: 0 },
  blackTrim: { color: 0x3a3338, roughness: 0.85, metalness: 0 },
  castleTrim: { color: 0xd8cebc, roughness: 0.9, metalness: 0 },
  portTrim: { color: 0x9fb0c0, roughness: 0.5, metalness: 0.1 },
  stoneDark: { color: 0x333740, roughness: 0.96, metalness: 0 },
  stoneLight: { color: 0x6d6a64, roughness: 0.94, metalness: 0 },
});

export const BASIC_DEFINITIONS = Object.freeze({
  rune: {
    mapKey: 'runeSigil',
    color: 0x9fc6ff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  },
  // Light that is only painted: a pool of it on the floor and a halo in the air.
  lampGlow: {
    mapKey: 'lampGlow', color: 0xffa550, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  },
  poolGlow: {
    mapKey: 'lampGlow', color: 0x38c8ff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  },
  /** A strip along the ceiling, or a planet. */
  stripGlow: {
    mapKey: 'lampGlow', color: 0x8cbcf0, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  },
  /** What a pod gives, and what a spore does. */
  podGlow: {
    mapKey: 'lampGlow', color: 0x58d088, transparent: true, opacity: 0.36, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  },
  /** The sun, through the window over the sink, wherever on the floor it gets to. */
  sunPatch: {
    mapKey: 'kitchenSun', color: 0xffc070, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  },
  sporeGlow: {
    mapKey: 'lampGlow', color: 0x5ab0f0, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  },
  neonGlow: {
    mapKey: 'lampGlow', color: 0xff4f9a, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  },
  moon: { color: 0x9cc4f2, toneMapped: false, transparent: true, opacity: 0.72 },
  flameCore: { color: 0xfff0c2, toneMapped: false },
  emberForge: { color: 0xff7a2a, toneMapped: false },
  cobweb: {
    mapKey: 'cobweb',
    color: 0xa9b7c9,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  },
});

export const SPRITE_DEFINITIONS = Object.freeze({
  flame: {
    mapKey: 'flame',
    color: 0xffd9a6,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 0.95,
  },
  glint: {
    mapKey: 'glint',
    color: 0xffd28a,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  },
  ember: {
    mapKey: 'ember',
    color: 0xffb060,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  },
});

function resolveParams(definition, textures) {
  const params = {};
  for (const [key, value] of Object.entries(definition)) {
    if (key === 'mapKey') {
      params.map = textures[value];
    } else if (key.endsWith('MapKey')) {
      params[`${key.slice(0, -6)}Map`] = textures[value];
    } else if (key.endsWith('Key')) {
      params[key.slice(0, -3)] = textures[value];
    } else {
      params[key] = value;
    }
  }
  return params;
}

/**
 * @param {{textures: Record<string, THREE.Texture>}} textureLibrary
 */
export function createMaterialLibrary(textureLibrary) {
  const textures = textureLibrary?.textures ?? textureLibrary ?? {};
  const cache = new Map();
  let disposed = false;

  function makeCached(kind, name, definitions, MaterialClass) {
    const cacheKey = `${kind}:${name}`;
    const existing = cache.get(cacheKey);
    if (existing) return existing;

    const definition = definitions[name];
    if (!definition) throw new Error(`Unknown ${kind} material: ${name}`);
    const material = new MaterialClass(resolveParams(definition, textures));
    material.name = cacheKey;
    material.userData.matte = kind === 'mesh';
    material.userData.cacheKey = cacheKey;
    cache.set(cacheKey, material);
    return material;
  }

  return {
    get(name) {
      return makeCached('mesh', name, MESH_DEFINITIONS, THREE.MeshStandardMaterial);
    },
    getBasic(name) {
      return makeCached('basic', name, BASIC_DEFINITIONS, THREE.MeshBasicMaterial);
    },
    getSprite(name) {
      return makeCached('sprite', name, SPRITE_DEFINITIONS, THREE.SpriteMaterial);
    },
    has(name) {
      return cache.has(`mesh:${name}`) || cache.has(`basic:${name}`) || cache.has(`sprite:${name}`);
    },
    get size() {
      return cache.size;
    },
    dispose() {
      for (const material of cache.values()) material.dispose();
      cache.clear();
      disposed = true;
    },
    get disposed() {
      return disposed;
    },
  };
}
