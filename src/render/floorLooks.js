// What each look a theme can have is made of. A room's `style` picks from its look's
// `styles`; a room with none, and every corridor, has the look's own.
//
//   wall     the lower part of a wall, which always stands
//   upper    the taller part of a far wall; the same as `wall` unless given
//   every    one in how many upper parts are `upper`, the others being `wall`
//   cap      along the top of both
//   floor    underfoot
//   edge     'wall', or 'rail', 'fence', 'glassRail' or 'footlights' for a room open to the night or the house, which has no walls to speak of
//   openSides  the sides of a room that have the `edge`, the rest being walls; every side unless given
//   rug      over the floor, but for a border `by` metres wide
//
// Of a look itself: `around` is what lies round the whole floor, `across` metres of it to a picture, and
// `glow` the paint of the light under its lamps.

const OFFICE = { wall: 'officeWall', cap: 'officeTrim', floor: 'carpet', corridor: 'linoleum' };
const DUNGEON = { wall: 'stoneWall', cap: 'stoneLight', floor: 'flagstone', corridor: 'flagstone' };

const LOOKS = Object.freeze({
  dungeon: { ...DUNGEON, rubble: ['stoneWall', 'stoneDark', 'stoneLight'] },
  office: {
    ...OFFICE,
    wall: 'cubicleWall',
    rubble: ['officeWall', 'officeTrim', 'officeWall'],
    /** A long way up, over a city that has not been told. */
    around: { material: 'street', y: -13, towers: { wall: 'facade', roof: 'roof' } },
    skirt: 'facade',
    drop: 10,
    light: { key: 0xffdcb8, power: 0.72 },
    styles: {
      lobby: { wall: 'walnutWall', upper: 'walnutWindow', every: 3, floor: 'terrazzo', cap: 'brassTrim' },
      cubicles: { upper: 'cubicleWindow', every: 2, floor: 'cubicleCarpet' },
      openPlan: { upper: 'cubicleWindow', every: 2, floor: 'openCarpet' },
      copyRoom: { floor: 'linoleum' },
      meeting: { wall: 'walnutWall', floor: 'walnutPlanks', rug: { material: 'execCarpet', by: 1.5 }, cap: 'brassTrim' },
      breakRoom: { wall: 'mintWall', floor: 'breakTile' },
      records: { wall: 'concreteWall', floor: 'concrete', cap: 'concreteTrim' },
      executive: { wall: 'execWall', upper: 'walnutWindow', every: 3, floor: 'walnutPlanks', rug: { material: 'execCarpet', by: 1 }, cap: 'brassTrim' },
      corner: { wall: 'walnutWall', upper: 'walnutWindow', every: 1, floor: 'walnutPlanks', rug: { material: 'cornerCarpet', by: 1 }, cap: 'brassTrim' },
    },
  },
  lido: {
    wall: 'shipWall',
    cap: 'shipTrim',
    floor: 'deckPlanks',
    corridor: 'deckPlanks',
    corridorEdge: 'rail',
    rubble: ['shipWall', 'shipTrim', 'shipWall'],
    /** What lies round the whole floor, how far down, and what the rooms stand on in it. */
    around: { material: 'sea', y: -5.6, drifts: true, ship: { deck: 'lowerDeck', side: 'hullSide' } },
    skirt: 'hull',
    light: { key: 0xffc9a4, power: 0.88 },
    styles: {
      atrium: { upper: 'portholeWall', every: 2, floor: 'marble', cap: 'brassTrim' },
      dining: { upper: 'portholeWall', every: 2, floor: 'bridgePlanks', rug: { material: 'shipCarpet', by: 1 }, cap: 'brassTrim' },
      theater: { wall: 'theaterCurtain', floor: 'auditorium', cap: 'brassTrim' },
      galley: { wall: 'tileWall', floor: 'galleyTile' },
      cabins: { upper: 'portholeWall', every: 3, floor: 'cabinCarpet' },
      bridge: { wall: 'bridgeWall', upper: 'windowWall', every: 1, floor: 'bridgePlanks', rug: { material: 'cornerCarpet', by: 2 }, cap: 'brassTrim' },
      deck: { edge: 'rail' },
    },
  },
  stage: {
    wall: 'theaterCurtain',
    cap: 'bulbs',
    floor: 'showBoards',
    corridor: 'showBoards',
    rubble: ['theaterCurtain', 'brassTrim', 'theaterCurtain'],
    /** The house, a good way down, with the audience in it. */
    around: { material: 'houseFloor', y: -1.6, house: true },
    skirt: 'theaterCurtain',
    drop: 1.1,
    light: { key: 0xffd9a8, power: 0.95 },
    styles: { stage: { edge: 'footlights', openSides: ['south', 'east'] } },
  },
  fair: {
    wall: 'redStripes',
    cap: 'bulbs',
    floor: 'fairGround',
    corridor: 'fairGround',
    corridorEdge: 'fence',
    rubble: ['barnBoards', 'barnTrim', 'barnBoards'],
    around: { material: 'grass', y: -0.04 },
    light: { key: 0x9db4ff, power: 0.62 },
    styles: {
      tent: { floor: 'sawdust' },
      firstAid: { wall: 'greenStripes', floor: 'sawdust' },
      bigTop: { floor: 'sawdust' },
      barn: { wall: 'barnBoards', floor: 'straw', cap: 'barnTrim' },
      funhouse: { wall: 'goldStripes', upper: 'mirrors', every: 1, floor: 'spiral' },
      food: { wall: 'goldStripes' },
      open: { edge: 'fence' },
      town: { edge: 'fence' },
    },
  },
  archive: {
    wall: 'libraryWall',
    cap: 'brassTrim',
    floor: 'darkBoards',
    corridor: 'greenRug',
    rubble: ['bookWall', 'brassTrim', 'bookWall'],
    /** Shelves, on every side, that go down further than anybody has been sent. */
    around: { material: 'deepDark', y: -13, towers: { wall: 'shelfTower', roof: 'shelfTop' } },
    skirt: 'shelfTower',
    drop: 10,
    light: { key: 0xffd9a0, power: 0.66 },
    styles: {
      lobby: { upper: 'libraryWindow', every: 2, floor: 'libraryTile' },
      stacks: { wall: 'bookWall' },
      catalog: { wall: 'drawerWall', floor: 'herringbone' },
      scriptorium: { wall: 'vellumWall', floor: 'herringbone' },
      nook: { wall: 'bookWall', floor: 'herringbone', rug: { material: 'greenRug', by: 1.5 } },
      periodicals: { upper: 'libraryWindow', every: 2, floor: 'libraryTile' },
      restricted: { wall: 'chainedWall', floor: 'darkBoards' },
      maps: { wall: 'chartWall', floor: 'herringbone' },
      collections: { upper: 'libraryWindow', every: 3, floor: 'herringbone', rug: { material: 'greenRug', by: 2 } },
      rotunda: { wall: 'bookWall', floor: 'libraryTile' },
    },
  },
  departures: {
    wall: 'portWall',
    cap: 'portTrim',
    floor: 'portTile',
    corridor: 'blackGlass',
    rubble: ['portWall', 'portTrim', 'portWall'],
    /** Nothing at all, a long way down, and the lights in it. */
    around: { material: 'starfield', y: -18, drifts: true },
    skirt: 'stationHull',
    drop: 7,
    light: { key: 0xcfe4ff, power: 0.7 },
    styles: {
      checkIn: { upper: 'starWindow', every: 2, floor: 'portTile' },
      security: { wall: 'steelWall', floor: 'platedFloor' },
      dutyFree: { wall: 'shopWall', floor: 'dutyTile' },
      concourse: { upper: 'starWindow', every: 1, floor: 'blackGlass' },
      openDeck: { edge: 'glassRail', floor: 'blackGlass' },
      baggage: { wall: 'steelWall', floor: 'platedFloor' },
      lounge: { wall: 'shopWall', upper: 'starWindow', every: 2, floor: 'gateCarpet' },
      gate: { upper: 'boardWall', every: 2, floor: 'gateCarpet' },
      customs: { wall: 'steelWall', upper: 'boardWall', every: 3, floor: 'portTile' },
      pad: { edge: 'glassRail', floor: 'padPlate' },
    },
  },
  estate: {
    wall: 'castleWall',
    cap: 'castleTrim',
    floor: 'flagstones',
    corridor: 'gravelPath',
    corridorEdge: 'hedgeRow',
    rubble: ['castleWall', 'castleTrim', 'castleWall'],
    /** Lawn, as far as the bylaws go. */
    around: { material: 'stripedLawn', y: -0.04 },
    light: { key: 0xffc890, power: 0.78 },
    styles: {
      gatehouse: { upper: 'arrowWindow', every: 2 },
      garden: { edge: 'hedgeRow', floor: 'stripedLawn' },
      cottage: { wall: 'timberWall', upper: 'timberWindow', every: 2, floor: 'cobbles' },
      terrace: { edge: 'battlement', floor: 'flagstones' },
      castle: { wall: 'bannerWall', floor: 'marbleHall' },
      crypt: { wall: 'cryptWall', cap: 'stoneDark', floor: 'cryptFloor' },
      clubhouse: { wall: 'clubWall', upper: 'arrowWindow', every: 3, floor: 'clubRug' },
      hall: { wall: 'bannerWall', upper: 'arrowWindow', every: 2, floor: 'marbleHall' },
      // The country round the estate, which has no floors of its own.
      open: { edge: 'hedgeRow' },
      town: { edge: 'fence' },
    },
  },
  blocks: {
    wall: 'brickWall',
    cap: 'blocksTrim',
    floor: 'wetStreet',
    corridor: 'wetStreet',
    rubble: ['brickWall', 'blocksTrim', 'brickWall'],
    /** Roofs, and whoever is still up under them. */
    around: { material: 'farRoofs', y: -0.04 },
    light: { key: 0x9ab4ff, power: 0.62 },
    /** It rains on the corridors and on each style that is `open`. See weatherView.js. */
    rain: true,
    styles: {
      noodle: { wall: 'noodleWall', upper: 'noodleSign', every: 2, floor: 'noodleTile' },
      street: { upper: 'shopFront', every: 1, floor: 'wetStreet', open: true },
      garage: { wall: 'shutterWall', floor: 'oilFloor' },
      underpass: { wall: 'underpassWall', floor: 'underpassRoad' },
      rooftop: { edge: 'parapet', floor: 'roofTar', open: true },
      laundry: { wall: 'launderWall', floor: 'launderTile' },
      arcade: { wall: 'arcadeWall', upper: 'arcadeSign', every: 2, floor: 'arcadeCarpet' },
      lounge: { wall: 'loungeWall', upper: 'loungeSign', every: 2, floor: 'loungeFloor' },
      capsules: { wall: 'capsuleWall', floor: 'capsuleFloor' },
      penthouse: { wall: 'towerWall', cap: 'goldTrim', upper: 'towerWindow', every: 1, floor: 'towerFloor' },
    },
  },
  backstage: {
    wall: 'flatsWall',
    cap: 'timberTrim',
    floor: 'stageBoards',
    corridor: 'stageBoards',
    rubble: ['flatsWall', 'timberTrim', 'flatsWall'],
    /** The machinery under it all, with the lights off. */
    around: { material: 'underStage', y: -0.04 },
    light: { key: 0xffd2a0, power: 0.7 },
    styles: {
      door: { wall: 'blackBrick', upper: 'ropeWall', every: 3, cap: 'blackTrim', floor: 'stageBoards' },
      store: { upper: 'flatsNumbered', every: 2, floor: 'paintFloor' },
      dock: { upper: 'clothWall', every: 2, floor: 'stageBoards' },
      wardrobe: { wall: 'wardrobeWall', floor: 'wardrobeRug' },
      tower: { wall: 'blackBrick', cap: 'blackTrim', upper: 'ropeWall', every: 1, floor: 'stageBoards' },
      trap: { wall: 'dimFlats', upper: 'dimCloth', every: 4, floor: 'trapBoards' },
      works: { wall: 'ironWall', cap: 'blackTrim', floor: 'treadPlate' },
      green: { wall: 'greenWall', floor: 'greenCarpet' },
      rehearsal: { wall: 'houseDrape', cap: 'blackTrim', floor: 'rehearsalBoards' },
      wrongSide: { upper: 'clothWall', every: 1, floor: 'stageBoards' },
    },
  },
  // The same country with the association gone out of it, in the grey before the morning the lease is up.
  eviction: {
    wall: 'castleWall',
    cap: 'castleTrim',
    floor: 'flagstones',
    corridor: 'gravelPath',
    corridorEdge: 'hedgeRow',
    rubble: ['castleWall', 'castleTrim', 'castleWall'],
    around: { material: 'stripedLawn', y: -0.04 },
    light: { key: 0xcfdde4, power: 1.1 },
    styles: {
      castle: { wall: 'bannerWall', floor: 'marbleHall' },
      hall: { wall: 'bannerWall', upper: 'arrowWindow', every: 2, floor: 'marbleHall', cap: 'stoneDark' },
      open: { edge: 'hedgeRow' },
      town: { edge: 'fence' },
    },
  },
  // The same country put back up out of what the show left behind. It is a long afternoon, and the light goes as the towns are held.
  holding: {
    wall: 'timberWall',
    cap: 'timberTrim',
    floor: 'cobbles',
    corridor: 'gravelPath',
    corridorEdge: 'fence',
    rubble: ['castleWall', 'timberTrim', 'castleWall'],
    around: { material: 'grass', y: -0.04 },
    light: { key: 0xffe4b4, power: 1.9 },
    late: { key: 0xff9e68, power: 0.85 },
    styles: {
      flats: { wall: 'flatsWall', upper: 'flatsNumbered', every: 2, floor: 'stageBoards' },
      castle: { wall: 'bannerWall', cap: 'castleTrim', floor: 'marbleHall' },
      hall: { wall: 'bannerWall', cap: 'castleTrim', upper: 'houseDrape', every: 3, floor: 'marbleHall' },
      open: { edge: 'fence' },
      town: { edge: 'fence' },
    },
  },
  // The same country by night, between two shows: the light is the lanterns' where the village has it, and turns pink where the ship does.
  booked: {
    wall: 'timberWall',
    cap: 'timberTrim',
    floor: 'cobbles',
    corridor: 'gravelPath',
    corridorEdge: 'fence',
    rubble: ['castleWall', 'timberTrim', 'castleWall'],
    around: { material: 'grass', y: -0.04 },
    light: { key: 0xc4c0f0, power: 1.05 },
    late: { key: 0xf0a4dc, power: 1.05 },
    styles: {
      wing: { wall: 'theaterCurtain', cap: 'saltTrim', floor: 'stageBoards', rug: { material: 'shipCarpet', by: 1.5 } },
      open: { edge: 'fence' },
      stage: { edge: 'fence' },
      town: { edge: 'fence' },
    },
  },
  // A town that went under with its churches on. What is gold went black, and what is lit is lit by candles.
  undertow: {
    wall: 'tideWall',
    cap: 'tideTrim',
    floor: 'wetFlags',
    corridor: 'wetFlags',
    rubble: ['tideWall', 'weedTrim', 'saltTrim'],
    /** The rest of the town, which nobody has got the water out of. */
    around: { material: 'underSea', y: -0.04, drifts: true },
    light: { key: 0xbfe8d4, power: 0.78 },
    styles: {
      steps: { upper: 'lancetWall', every: 4 },
      market: { floor: 'marketFlags' },
      cloister: { wall: 'saltWall', cap: 'saltTrim', floor: 'saltFlags' },
      votive: { cap: 'leafTrim', upper: 'nicheWall', every: 1, rug: { material: 'goldLeafFloor', by: 2 } },
      belfry: { upper: 'lancetWall', every: 2, floor: 'belfryBoards' },
      reliquary: { wall: 'goldLeafWall', cap: 'leafTrim', upper: 'nicheWall', every: 3, floor: 'goldLeafFloor' },
      cistern: { wall: 'cisternWall', floor: 'cisternFlags' },
      chapel: { wall: 'goldLeafWall', cap: 'leafTrim', upper: 'nicheWall', every: 2, floor: 'saltFlags' },
      pool: { upper: 'lancetWall', every: 1, floor: 'wetFlags', rug: { material: 'goldLeafFloor', by: 1 } },
      seaDoor: { wall: 'goldLeafWall', upper: 'lancetWall', every: 2, floor: 'wetFlags' },
    },
  },
  // Where the show is sent out from. It was all white once, and all of it has a label.
  orbit: {
    wall: 'cabinWall',
    cap: 'orbitTrim',
    floor: 'cabinFloor',
    corridor: 'cabinFloor',
    rubble: ['cabinWall', 'orbitTrim', 'cabinWall'],
    /** The planet, near enough to be more than half of what there is to see. */
    around: { material: 'planet', y: -16, drifts: true, across: 44 },
    skirt: 'orbitHull',
    drop: 3,
    glow: 'stripGlow',
    light: { key: 0xdce8ff, power: 0.74 },
    styles: {
      airlock: { upper: 'cabinWindow', every: 4 },
      galley: { floor: 'galleyDeck' },
      garden: { wall: 'gardenCabin', floor: 'gardenDeck' },
      gym: { upper: 'cabinWindow', every: 3, floor: 'gymMat' },
      window: { upper: 'cabinWindow', every: 1, floor: 'windowDeck' },
      laundry: { wall: 'washCabin', floor: 'washDeck' },
      unlit: { wall: 'unlitCabin', floor: 'unlitDeck' },
      bunks: { upper: 'cabinWindow', every: 5, floor: 'bunkCarpet' },
      breathing: { wall: 'ventCabin', floor: 'ventDeck' },
      board: { wall: 'boardCabin', floor: 'boardCarpet' },
    },
  },
  // A garden with a ship round it. Glass wherever there is a wall, and the stars wherever there is glass.
  glasshouse: {
    wall: 'paneWall',
    cap: 'gardenTrim',
    floor: 'gardenPath',
    corridor: 'gardenPath',
    rubble: ['coreWall', 'gardenTrim', 'paneWall'],
    around: { material: 'shipStars', y: -18, drifts: true, across: 26 },
    skirt: 'gardenHull',
    drop: 3,
    glow: 'podGlow',
    /** Its round rooms have floor only as far as their walls: past those there is nothing but stars. */
    fitted: true,
    light: { key: 0xb8e4d0, power: 0.72 },
    styles: {
      shed: { wall: 'shedWall', floor: 'shedBoards' },
      seeds: { wall: 'seedWall', floor: 'seedBoards' },
      border: { floor: 'borderGravel' },
      mushrooms: { wall: 'sporeWall', floor: 'sporeDeck' },
      orchard: { wall: 'blossomWall', floor: 'orchardGrass' },
      grafting: { wall: 'graftWall', floor: 'graftTile' },
      lilies: { wall: 'lilyWall', floor: 'lilyDeck' },
      compost: { wall: 'coreWall', floor: 'coreSoil' },
      drawers: { wall: 'frostWall', floor: 'frostTile' },
      tools: { wall: 'toolWall', floor: 'toolBoards' },
      night: { floor: 'nightLawn' },
    },
  },
  // A giant's worktop, an inch high. The halls have no walls: string on cocktail sticks, and then the edge.
  kitchen: {
    wall: 'binWall',
    cap: 'chinaTrim',
    floor: 'worktopBoards',
    corridor: 'worktopBoards',
    corridorEdge: 'cocktailSticks',
    rubble: ['binWall', 'chinaTrim', 'binWall'],
    /** The tiles of the kitchen floor, where the cat is. */
    around: { material: 'quarryTiles', y: -18, across: 30 },
    glow: 'lampGlow',
    fitted: true,
    /** Nobody sees out through its walls: by the lantern, no other room's cast a shadow either. */
    shut: true,
    light: { key: 0xffe2bc, power: 0.84 },
    styles: {
      bread: { floor: 'binBoards' },
      spice: { wall: 'rackWall', cap: 'copperTrim', floor: 'rackBoards' },
      drawer: { wall: 'drawerSide', floor: 'drawerBaize' },
      books: { wall: 'spineWall', floor: 'recipePage' },
      sink: { wall: 'sinkWall', floor: 'drainingGrooves' },
      hob: { wall: 'hobWall', cap: 'copperTrim', floor: 'hobEnamel' },
      bowl: { wall: 'willowWall', floor: 'bowlGlaze' },
      cold: { wall: 'coldWall', floor: 'coldGlass' },
      caddy: { wall: 'caddyWall', cap: 'copperTrim', floor: 'caddyFoil' },
      dresser: { wall: 'dresserWall', floor: 'dresserBoards' },
      table: { edge: 'clothHem', floor: 'tableCloth', byPlot: true }, // As wide as two rooms, and open: drawn where one looks.
    },
  },
});

export const lookOf = (theme) => LOOKS[theme.look] ?? LOOKS.dungeon;

/**
 * The light of a floor, as `setAmbient` of the lighting takes it, `hour` of the way from the time it
 * starts at to the last there is. A look with no `late` has the one hour.
 */
export function lightAt(theme, hour = 0) {
  const { light = {}, late = light } = lookOf(theme);
  const mix = (a, b) => (a === b ? a : [16, 8, 0].reduce((sum, bits) => sum + (Math.round((a >> bits & 255) + ((b >> bits & 255) - (a >> bits & 255)) * hour) << bits), 0));
  const day = { tint: mix(theme.ambientTint, theme.ambientLate ?? theme.ambientTint), scale: theme.ambientScale, ...light };
  if (late !== light) Object.assign(day, { key: mix(light.key, late.key), power: light.power + (late.power - light.power) * hour });
  return day;
}

/** What a room is made of, or, with no style, a corridor or whatever stands between two rooms. */
export function styleOf(look, room = null) {
  const own = look.styles?.[room?.style] ?? {};
  const { wall, cap, floor } = look;
  const edge = room ? 'wall' : look.corridorEdge ?? 'wall';
  return { wall, cap, floor, edge, every: 1, ...own, upper: own.upper ?? own.wall ?? wall };
}
