// What each look a theme can have is made of. A room's `style` picks from its look's
// `styles`; a room with none, and every corridor, has the look's own.
//
//   wall     the lower part of a wall, which always stands
//   upper    the taller part of a far wall; the same as `wall` unless given
//   every    one in how many upper parts are `upper`, the others being `wall`
//   cap      along the top of both
//   floor    underfoot
//   edge     'wall', or 'rail', 'fence' or 'footlights' for a room open to the night or the house, which has no walls to speak of
//   open     the sides of a room that have the `edge`, the rest being walls; every side unless given
//   rug      over the floor, but for a border `by` metres wide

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
  backstage: {
    wall: 'theaterCurtain',
    cap: 'bulbs',
    floor: 'stageBoards',
    corridor: 'stageBoards',
    rubble: ['theaterCurtain', 'brassTrim', 'theaterCurtain'],
    /** The house, a good way down, with the audience in it. */
    around: { material: 'houseFloor', y: -1.6, house: true },
    skirt: 'theaterCurtain',
    drop: 1.1,
    light: { key: 0xffd9a8, power: 0.95 },
    styles: { stage: { edge: 'footlights', open: ['south', 'east'] } },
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
    },
  },
});

export const lookOf = (theme) => LOOKS[theme.look] ?? LOOKS.dungeon;

/** What a room is made of, or, with no style, a corridor or whatever stands between two rooms. */
export function styleOf(look, room = null) {
  const own = look.styles?.[room?.style] ?? {};
  const { wall, cap, floor } = look;
  const edge = room ? 'wall' : look.corridorEdge ?? 'wall';
  return { wall, cap, floor, edge, every: 1, ...own, upper: own.upper ?? own.wall ?? wall };
}
