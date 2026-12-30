// The Demised Premises: the small realm the show holds on a lease, which every third floor is a
// visit to. Everything here is there on every visit; who has booked it is in a file of the visit's
// own (Floor 3: fairgrounds.js, Floor 6: lesserHavenAgain.js, Floor 9: theEviction.js, Floor 12:
// holdingOver.js, Floor 15: doubleBooked.js). Its first town is Lesser Haven.
//
// Measured in tiles, x to the east and z to the south, over the whole realm, leased or not. So a
// later visit adds to this file and moves nothing in it: what was walked on Floor 3 is where it was.
//
//          x 0        40        80   96         136        176  192     224
//   z 0      . . . . . . . . . . . . . . . . . . . . . . . . . . . . .
//   z 8      .  THE KEEP (Floor 9)  . . . . . .   THE LOWER TOWN    .
//   z 48     .       KEEPSIDE (Floor 9)  . . . . .  (Floor 6)     . .
//   z 63     ~ ~ ~ ~ ~ ~ ~ the river ~ ~ ~ ~ ~ [the north bridge] ~ ~
//   z 80     . . . . . . . . . . |  Floor 3's lease               | .
//   z 110    . . . . . . . . . . |            LESSER HAVEN        | .
//   z 120    . . .  THE HILL (Floor 6)  . . |                     | .
//   z 144    . . .  MAKESHIFT (Floor 12) . . THE FAR FIELD (Floor 15) . .
//   z 176    . . . . . . . . . . . . . . . . . . . . . . . . . . . .

/**
 * Each mark is a plot of 8 by 8: the floor from which it is leased, or '.' while no lease has it.
 * 'h' is the south of the hill, which goes out of it again on Floor 9 with whoever had it. 'c' is the
 * hollow it left there, and is nobody's until Floor 12, when somebody has built on it. 'f' is the Far
 * Field, from Floor 15.
 */
const LEASES = Object.freeze([
  '............................',
  '...9999999999...............',
  '...9999999999...............',
  '...9999999999....666666.....',
  '...9999999999....666666.....',
  '...9999999999....666666.....',
  '...9999999999666.666666.....', // The Far Bank, in front of its woods.
  '........9999333333333333....',
  '........9999333333333333....',
  '........9999333333333333....',
  '........9999333333333333....',
  '........9999333333333333....',
  '........9999333333333333....',
  '........9999333333333333....',
  '........9999333333333333....',
  '.....6666666663333333333....',
  '.....6666666663333333333....',
  '.....666666666fffffff.......',
  '.....cccccccccfffffff.......',
  '.....cccccccccfffffff.......',
  '.....cccccccccfffffff.......',
  '.....hhhhhhhhhfffffff.......',
]);

const line = (...pairs) => pairs.map(([x, z]) => ({ x, z }));
/** A piece that is not there until this floor. */
const from = (floor, { variants = [], ...piece }) => ({ ...piece, gone: true, variants: [{ from: floor, gone: false }, ...variants] });

/**
 * Lesser Haven, 38 by 22. '#' is under a building, and the stations
 * have their backs to one. Residents stand at the `spots` below.
 *
 *   l  lamp post   v  bench (2 by 1)   Z  the statue (2 by 2)   j  flower tub   W  the well (2 by 2)
 *   Q  the bell, in its frame (2 by 2)   z  the hedge that is thinking
 */
const HAVEN = Object.freeze([
  'l.....l..................l...........l',
  '######................................',
  '######................................',
  '######b..........####....#####.######.',
  '######...........####....#####.######.',
  '######L..........####....#####.######.',
  '######...........####....#####.######.',
  '...........Z_....####....#####.######.',
  '.l.........__....####....#####.######.',
  '.................P.........T.....$....',
  '..v_.......v_.........................',
  '......................................',
  '......................................',
  '......................................',
  '..j.....l.....j.......l.......j....l..',
  '######..######......######..######.Q_.',
  '######..######......######..######.__.',
  '######..######......######..######....',
  '######..######......######..######....',
  '......................................',
  '..W_..j........l..l......v_......j....',
  '..__........................zzzzzz....',
]);

/** What a town has that is its own, by its mark in the rows above and below. */
export const TOWN_FURNITURE = Object.freeze({
  l: { type: 'lampPost', solid: { radius: 0.2 }, light: { color: 0xffa850, intensity: 34, distance: 11, y: 2.2 } },
  v: { type: 'bench', width: 2, depth: 1, solid: { halfX: 0.92, halfZ: 0.34 }, low: true },
  Z: { type: 'statue', width: 2, depth: 2, solid: { radius: 0.9 } },
  j: { type: 'flowerTub', solid: { radius: 0.42 }, low: true },
  W: { type: 'well', width: 2, depth: 2, solid: { radius: 0.95 } },
  Q: { type: 'bellFrame', width: 2, depth: 2, solid: { halfX: 0.9, halfZ: 0.9 } },
  z: { type: 'oldHedge', joins: true, solid: { halfX: 0.5, halfZ: 0.36 } },
  U: { type: 'horse', width: 2, depth: 1, solid: { halfX: 0.86, halfZ: 0.32 }, low: true }, // Bram's, which stand where he does.
});

const HOUSES = Object.freeze([
  { id: 'inn', name: 'The Inn', x: 0, z: 1, width: 6, depth: 6, style: 'inn', height: 3.4 },
  { id: 'post', name: 'The Post Office', x: 17, z: 3, width: 4, depth: 6, style: 'shop', height: 2.8 },
  { id: 'bank', name: 'The Bank', x: 25, z: 3, width: 5, depth: 6, style: 'stone', height: 3.2 },
  { id: 'store', name: 'The General Store', x: 31, z: 3, width: 6, depth: 6, style: 'shop', height: 2.8 },
  { id: 'cottage_1', x: 0, z: 15, width: 6, depth: 4, style: 'cottage', height: 2 },
  { id: 'cottage_2', x: 8, z: 15, width: 6, depth: 4, style: 'cottage', height: 2 },
  { id: 'cottage_3', x: 20, z: 15, width: 6, depth: 4, style: 'cottage', height: 2 },
  { id: 'cottage_4', x: 28, z: 15, width: 6, depth: 4, style: 'cottage', height: 2 },
]);

/**
 * The Lower Town, 34 by 16, north of the river: whoever could not pay the association's dues,
 * and what they could carry. Marks as Lesser Haven's; G is the coach stop.
 */
const LOWER = Object.freeze([
  '#######...#######...#####...######',
  '#######...#######...#####...######',
  '#######...#######...#####...######',
  '#######...#######...#####...######',
  '#######...b.T.$.....L.P.......G...',
  '..................................',
  'l..........l...........l.........l',
  '..................................',
  '....v_........W_..........v_......',
  '..............__..................',
  '..................................',
  '#####...#####..........#####......',
  '#####...#####..........#####......',
  '#####...#####..........#####......',
  '#####...#####..........#####......',
  'l.....l........l.......l.........l',
]);

/** Keepside, 34 by 18, under the keep: whoever has been put out of the other two, and those who never left. Marks as above. */
const KEEPSIDE = Object.freeze([
  '######...#############...#######..',
  '######...#############...#######..',
  '######...#############...#######..',
  '######...#############...#######..',
  '######...#############...#######..',
  'l..........b...T...L.......$.P...l',
  '..................................',
  '..................................',
  '..................................',
  '..........W_..........v_..........',
  '...j......__................j.....',
  '........l.............l...........',
  '..................................',
  '######..............######..######',
  '######..............######..######',
  '######..............######..######',
  '######..............######..######',
  'l......l..........l........l.....l',
]);

/**
 * Makeshift, 34 by 16, in the hollow south of the estate's drive: a town made of what the show left
 * lying about. The gaps in its north side are where the estate's two walks come down to it. Marks as above.
 */
const MAKESHIFT = Object.freeze([
  '#####...########...######...####..',
  '#####...########...######...####..',
  '#####...########...######...####..',
  '#####...########...######...####..',
  'l.......b...T.$....L..P..........l',
  '..................................',
  '..................................',
  '...v_......W_........l......j.....',
  '...........__.....................',
  '..................................',
  'l................................l',
  '#####...######......#####...#####.',
  '#####...######......#####...#####.',
  '#####...######......#####...#####.',
  '..................................',
  '..l..........l........l........l..',
]);

const LOWER_HOUSES = Object.freeze([
  { id: 'chapel', name: 'The Chapel', x: 0, z: 0, width: 7, depth: 5, style: 'chapel', height: 3.2 },
  { id: 'lodgings', name: 'Lodgings', x: 10, z: 0, width: 7, depth: 4, style: 'shack', height: 2.6 },
  { id: 'swap', name: 'The Swap Shop', x: 20, z: 0, width: 5, depth: 4, style: 'shack', height: 2.4 },
  { id: 'coach_house', name: 'The Coach House', x: 28, z: 0, width: 6, depth: 4, style: 'barn', height: 3 },
  { id: 'shack_1', x: 0, z: 11, width: 5, depth: 4, style: 'shack', height: 1.9 },
  { id: 'shack_2', x: 8, z: 11, width: 5, depth: 4, style: 'shack', height: 1.9 },
  { id: 'shack_3', x: 23, z: 11, width: 5, depth: 4, style: 'shack', height: 1.9 },
]);

export const PREMISES = Object.freeze({
  id: 'premises',
  name: 'The Demised Premises',
  width: 224,
  depth: 176,
  plot: 8,
  leases: LEASES,

  rivers: [
    { id: 'river', name: 'The River Lesser', half: 2.6, points: line([-4, 86], [40, 79], [76, 66], [100, 62], [128, 65], [156, 63], [176, 66], [200, 60], [228, 62]) },
  ],

  // `survey` is what the sign says where the road leaves the lease.
  roads: [
    {
      id: 'north', name: 'North Road', half: 1.6, kind: 'dirt', points: line([155.5, 111], [155.5, 66], [155.5, 58], [152, 44]),
      survey: 'NORTH ROAD. The bridge has been mended. The far side of it has not been discussed.', // Until then the river stops it.
    },
    {
      id: 'west', name: 'Hill Road', half: 1.6, kind: 'dirt', points: line([133, 122.5], [118, 123.5], [106, 123], [92, 134], [80, 146]),
      survey: 'HILL ROAD. The hill has been sold. The buyers ask that you admire it from there.',
      variants: [{ from: 6, points: line([133, 122.5], [118, 123.5], [106, 123]) }], // As far as the estate's gate.
    },
    // On through the wood that was past the line, and over the river to the town under the keep.
    {
      id: 'south', name: 'South Road', half: 1.5, kind: 'dirt', points: line([148.5, 128], [148.5, 150], [152, 172]),
      survey: 'SOUTH ROAD. It goes on. The show does not, and asks that you follow its example.',
      // Round what has come down beside it.
      variants: [{ from: 15, survey: null, points: line([148.5, 128], [148.5, 138], [151.5, 146], [155, 154], [156, 163], [151, 173]) }],
    },
    {
      id: 'east', name: 'Mill Lane', half: 1.6, kind: 'dirt', points: line([168, 122.5], [184, 122.5], [204, 121], [222, 116]),
      survey: 'MILL LANE. The mill is not in the lease. Neither is the bread.',
    },
    {
      id: 'lookout', name: 'The Lookout', half: 1.4, kind: 'dirt', points: line([112, 102.4], [104, 103], [90, 103]),
      survey: 'LOOKOUT. The Keep is not in the lease. It can see you as well as you can see it.',
      variants: [{
        from: 9, survey: null,
        points: line([112, 102.4], [104, 103], [92, 102], [82, 97], [76, 91], [74.5, 80], [74.5, 56], [81, 49], [84, 44]),
      }, {
        from: 15, // A bean has come up in it, so it goes round.
        points: line([112, 102.4], [104, 103], [92, 102], [85, 97], [83, 91], [83, 79], [79, 74.5], [74.5, 70], [74.5, 56], [81, 49], [84, 44]),
      }],
    },
    { id: 'fields', half: 1.4, kind: 'dirt', points: line([184.5, 122], [184.5, 108], [185, 92], [179, 86]) },
    { id: 'fields_back', half: 1.4, kind: 'dirt', points: line([172, 79], [165, 80.5], [155.5, 81]) },
    { id: 'food', half: 1.3, kind: 'dirt', points: line([155.5, 100], [162, 100]) },
    { id: 'food_back', half: 1.3, kind: 'dirt', points: line([181, 100], [185, 100]) },
    { id: 'tent_back', half: 1.4, kind: 'dirt', points: line([155.5, 87.6], [128, 87.6], [119, 91]) },
    { id: 'tent_side', half: 1.3, kind: 'dirt', points: line([128.6, 87.6], [128.6, 108], [127, 118], [127, 122.5]) },
    { id: 'hall', half: 1.3, kind: 'dirt', points: line([114, 78], [113, 85]) },
    { id: 'bank', half: 1.3, kind: 'dirt', points: line([124, 80], [126, 74], [131, 75]) },
    { id: 'bank_back', half: 1.3, kind: 'dirt', points: line([125, 76], [120, 84]) },
    { id: 'green', half: 1.3, kind: 'dirt', points: line([110, 104], [110, 100]) },
    { id: 'forecourt', half: 1.6, kind: 'cobble', points: line([142, 109], [142, 118]) },
    { id: 'high_street', half: 1.9, kind: 'cobble', points: line([132, 122.5], [170, 122.5]) },
    { id: 'north_street', half: 1.6, kind: 'cobble', points: line([155.5, 109], [155.5, 122]) },
    { id: 'south_street', half: 1.5, kind: 'cobble', points: line([148.5, 122], [148.5, 132]) },
    // Over the river by the stones, and round to the lower town without a word to the troll.
    from(6, { id: 'stones_south', half: 1.3, kind: 'dirt', points: line([126, 74], [127, 69.4]) }),
    from(6, {
      id: 'stones_north', half: 1.3, kind: 'dirt', points: line([127, 60], [128.5, 58.4], [139, 58], [143.5, 53], [144, 43.6], [149.5, 43], [149.5, 33]),
    }),
    from(6, {
      id: 'far_bank', half: 1.2, kind: 'dirt', points: line([128.5, 58.4], [118, 58.4]),
      variants: [{ from: 9, points: line([128.5, 58.4], [118, 58.4], [110, 57], [105, 50], [100, 39.5]) }], // As far as Keepside.
    }),
    from(6, { id: 'lower_street', half: 1.6, kind: 'dirt', points: line([152, 44], [157.5, 41.5], [157.5, 32], [172, 31.4]) }),
    // Inside the estate, where the gravel is raked in one direction.
    from(6, { id: 'estate_drive', half: 1.6, kind: 'cobble', points: line([106, 123], [97, 126.5], [88, 126.5], [88, 137.5], [52, 137.5]) }),
    from(6, { id: 'estate_walk', half: 1.4, kind: 'cobble', points: line([68.4, 137.5], [68.4, 164]) }),
    from(6, { id: 'estate_back', half: 1.3, kind: 'cobble', points: line([68.4, 156], [86.4, 156], [86.4, 172.6], [98, 172.6]) }),
    from(6, { id: 'wizards_way', half: 1.2, kind: 'cobble', points: line([89.4, 137.5], [89.4, 156]) }),
    // Out by a hole in the estate's north wall, to the road through the wood.
    from(9, { id: 'the_breach', half: 1.3, kind: 'dirt', points: line([63.9, 137], [63.9, 119], [67, 111], [72, 101], [78, 94]) }),
    // Round the outside of the estate's east wall to the hollow, by where the washing is carried.
    from(12, { id: 'washing_way', half: 1.3, kind: 'dirt', points: line([110, 124], [109.4, 136], [109.4, 149]) }),
    // From the bottom of the hollow to the light in the Far Field, through what was a wood with nothing behind it.
    from(15, { id: 'light_way', half: 1.5, kind: 'dirt', points: line([96, 157.5], [112, 159], [118, 160.5], [129, 160]) }),
    from(15, { id: 'washing_end', half: 1.3, kind: 'dirt', points: line([109.4, 148], [110, 159]) }),
    from(9, { id: 'keep_road', name: 'The Keep Road', half: 1.6, kind: 'dirt', points: line([70, 40], [62, 42], [52, 41], [44, 34.5], [44, 27]) }),
  ],

  bridges: [
    {
      id: 'north_bridge', name: 'The North Bridge', x: 154, z: 59, width: 3, depth: 9, runs: 'z',
      // Out, on Floor 3: two planks of it from this bank. The Gated Community mends it, for a toll.
      state: 'out', decks: [{ x: 154, z: 64, width: 3, depth: 3 }],
      variants: [{ from: 6, state: 'mended', decks: [{ x: 154, z: 59, width: 3, depth: 9 }] }],
    },
    // Two stones wide. Where the Ride Operator has no more use for his rides, it is planked with them.
    from(6, {
      id: 'stones', name: 'The Stepping Stones', x: 126, z: 61, width: 2, depth: 8, runs: 'z', state: 'stones',
      decks: [{ x: 126, z: 61, width: 2, depth: 8 }],
      variants: [{ from: 6, when: 'f3:beat:ride_operator', state: 'mended', x: 125, width: 3, decks: [{ x: 125, z: 61, width: 3, depth: 8 }] }],
    }),
    from(9, { id: 'keep_bridge', name: 'The Keep Bridge', x: 73, z: 62, width: 3, depth: 9, runs: 'z', state: 'mended', decks: [{ x: 73, z: 62, width: 3, depth: 9 }] }),
  ],

  // Woods and rock are solid. A road through one is cut out of it.
  woods: [
    { x: 97, z: 89, rx: 4.5, rz: 10.5 }, { x: 99, z: 115.5, rx: 6, rz: 5 }, { x: 125, z: 95, rx: 3.2, rz: 5.5 },
    { x: 121, z: 132, rx: 11, rz: 6.5 }, { x: 137, z: 139, rx: 9, rz: 5, variants: [{ from: 15, z: 135.6, rz: 2.8 }] }, { x: 181, z: 133, rx: 15, rz: 7 }, { x: 162, z: 138, rx: 10, rz: 4, variants: [{ from: 15, x: 169, rx: 6, rz: 9 }] },
    { x: 192, z: 104, rx: 5, rz: 14 }, { x: 191, z: 76, rx: 4, rz: 12 }, { x: 160, z: 89, rx: 2.4, rz: 4.4 }, { x: 171, z: 90, rx: 8, rz: 2.6 },
    { x: 163, z: 107.3, rx: 4, rz: 1.4 }, { x: 127, z: 81.5, rx: 2, rz: 2 }, { x: 137, z: 67.6, rx: 6, rz: 1.4 },
    // Out past the line, where nobody has been yet.
    { x: 83, z: 92, rx: 7, rz: 16 }, { x: 74, z: 104, rx: 10, rz: 9 }, { x: 112, z: 50, rx: 16, rz: 7 }, { x: 134, z: 52, rx: 7, rz: 4, variants: [{ from: 15, z: 50.6, rz: 3 }] },
    { x: 176, z: 53, rx: 12, rz: 4 }, { x: 204, z: 88, rx: 9, rz: 24 }, { x: 200, z: 140, rx: 14, rz: 12 },
    { x: 128, z: 148, rx: 14, rz: 7, variants: [{ from: 15, gone: true }] }, // Under a ship, which has said that it is sorry.
    // Between the estate's east wall and the end of the lease, so that nobody walks round it.
    from(6, { x: 108.5, z: 134, rx: 3, rz: 4.5 }), from(6, { x: 109.5, z: 156, rx: 4, rz: 22 }),
    // Round the lower town, on the sides that lead nowhere.
    from(6, { x: 138.5, z: 34, rx: 4, rz: 11 }), from(6, { x: 181, z: 36, rx: 4.5, rz: 13 }), from(6, { x: 173, z: 49, rx: 7, rz: 4 }),
    // And along the far bank either side of the ways over, where there is nothing to walk to.
    from(6, { x: 187, z: 57.5, rx: 19, rz: 5 }), from(6, { x: 102, z: 57.5, rx: 8, rz: 5 }),
    // Round the third town and the keep, and either side of the road to them.
    from(9, { x: 84, z: 15, rx: 21, rz: 9 }), from(9, { x: 31, z: 45, rx: 11, rz: 14 }), from(9, { x: 54, z: 55, rx: 13, rz: 5 }),
    from(9, { x: 62, z: 27, rx: 4, rz: 8 }), from(9, { x: 91, z: 53, rx: 7, rz: 4 }), from(9, { x: 89, z: 63, rx: 9, rz: 6 }),
    from(9, { x: 66, z: 74, rx: 4, rz: 8 }), from(9, { x: 87, z: 76, rx: 8, rz: 4.5 }), from(9, { x: 86, z: 112, rx: 11, rz: 6 }),
    // And over the estate's lawns, as nobody cuts them now.
    from(9, { x: 51, z: 142, rx: 11, rz: 4 }), from(9, { x: 78, z: 142.5, rx: 9, rz: 4 }), from(9, { x: 98, z: 141, rx: 9, rz: 5 }),
    // Three floors later they are a wood, and so is what was clipped. It shuts the hollow in, but for the walks down to it.
    from(12, { x: 80, z: 129.5, rx: 9.5, rz: 7 }), from(12, { x: 51, z: 146, rx: 13, rz: 4 }), from(12, { x: 79, z: 146, rx: 10, rz: 3.8 }),
    // Round the Far Field, so that it ends in trees.
    from(15, { x: 141, z: 178, rx: 30, rz: 4 }), from(15, { x: 169, z: 162, rx: 5, rz: 17 }), from(15, { x: 119, z: 139, rx: 8, rz: 2.6 }), from(15, { x: 115, z: 173, rx: 8, rz: 5 }),
    from(12, { x: 98, z: 146, rx: 9, rz: 4 }), from(12, { x: 50, z: 166.5, rx: 11, rz: 3.6 }), from(12, { x: 103, z: 165.5, rx: 9, rz: 3.6 }),
  ],
  rocks: [
    { x: 101, z: 70.5, rx: 4.6, rz: 5.5 }, { x: 99, z: 79, rx: 3.6, rz: 4 }, { x: 103.2, z: 76.5, rx: 1.1, rz: 1.8, variants: [{ from: 15, gone: true }] },
    // The far hill, that the keep stands on. There is more of it than could be seen from the other end of the lease.
    { x: 44, z: 20, rx: 17, rz: 13, variants: [{ from: 9, x: 42, rx: 23, rz: 17 }] },
  ],

  // `buildings` are in tiles of the town. Their fronts face the camera: south and east.
  towns: [
    {
      id: 'lesser_haven', name: 'Lesser Haven', x: 132, z: 110, rows: HAVEN,
      buildings: HOUSES,
      // By Floor 6 the association has written to every one of them, and nailed the letter up.
      variants: [{ from: 6, buildings: HOUSES.map((house) => ({ ...house, letter: true })) }],
      // Where a resident may stand, and by whose door. Clear of the doors, the stations and the
      // roads, and with nothing tall to the south-east, where the camera is. `facing` as a person's.
      spots: [
        { id: 'inn_step', x: 4, z: 7, facing: 0 },
        { id: 'high_street_west', x: 1, z: 9, facing: 0 }, // the end that looks at the hill
        { id: 'green', x: 13, z: 10, facing: 0 },
        { id: 'post_counter', x: 19, z: 10, facing: 0 },
        { id: 'store_front', x: 37, z: 10, facing: 0 },
        { id: 'south_lane', x: 18, z: 18, facing: 0 }, // the last of the town before the survey line
        { id: 'bell', x: 36, z: 18, facing: 0 },
        { id: 'well', x: 5, z: 20, facing: 0 },
        { id: 'back_gardens', x: 35, z: 21, facing: 0 }, // at the end of the hedge
      ],
    },
    from(6, {
      id: 'lower_town', name: 'The Lower Town', x: 143, z: 26, rows: LOWER,
      buildings: LOWER_HOUSES,
      // By Floor 9 everybody here has had a notice too.
      variants: [{ from: 9, buildings: LOWER_HOUSES.map((house) => ({ ...house, letter: house.style === 'shack' })) }],
      spots: [
        { id: 'chapel_yard', x: 8, z: 6, facing: 0 }, // before the horses, which have the side of the chapel
        { id: 'swap_shop', x: 26, z: 3, facing: 0 },
        { id: 'lower_well', x: 17, z: 9, facing: 0 }, // someone who used to live across the river
        { id: 'coach_stop', x: 28, z: 5, facing: 0 }, // the driver, when there is one
        { id: 'lower_lane', x: 17, z: 13, facing: 0 }, // whoever watches the road from the bridge
      ],
    }),
    from(9, {
      id: 'keepside', name: 'Keepside', x: 68, z: 28, rows: KEEPSIDE,
      buildings: [
        { id: 'gatekeepers', name: 'The Gatekeeper\'s Lodge', x: 0, z: 0, width: 6, depth: 5, style: 'stone', height: 3 },
        { id: 'long_house', name: 'The Long House', x: 9, z: 0, width: 13, depth: 5, style: 'inn', letter: true, height: 3.4 },
        { id: 'keepside_store', name: 'Provisions', x: 25, z: 0, width: 7, depth: 5, style: 'stone', height: 2.8 },
        { id: 'keepside_cottage_1', x: 0, z: 13, width: 6, depth: 4, style: 'cottage', letter: true, height: 2 },
        { id: 'keepside_cottage_2', x: 20, z: 13, width: 6, depth: 4, style: 'cottage', letter: true, height: 2 },
        { id: 'keepside_cottage_3', x: 28, z: 13, width: 6, depth: 4, style: 'cottage', letter: true, height: 2 },
      ],
      spots: [
        { id: 'keep_gate', x: 2, z: 7, facing: 0 }, // whoever would open the gate the other way
        { id: 'keepside_well', x: 13, z: 9, facing: 0 },
        { id: 'keepside_cart', x: 24, z: 8, facing: 0 },
        { id: 'keepside_lane', x: 18, z: 15, facing: 0 },
      ],
    }),
    from(12, {
      id: 'makeshift', name: 'Makeshift', x: 62, z: 150, rows: MAKESHIFT,
      buildings: [
        { id: 'flats', name: 'The Flats', x: 0, z: 0, width: 5, depth: 4, style: 'flats', height: 2.3 },
        { id: 'crate_row', name: 'Crate Row', x: 8, z: 0, width: 8, depth: 4, style: 'cases', height: 3.2 },
        { id: 'rig_house', name: 'The Rig House', x: 19, z: 0, width: 6, depth: 4, style: 'rig', height: 2.6 },
        { id: 'prompt_corner', name: 'Prompt Corner', x: 28, z: 0, width: 4, depth: 4, style: 'gantry', height: 3.2 },
        { id: 'makeshift_1', x: 0, z: 11, width: 5, depth: 3, style: 'rig', height: 2.2 },
        { id: 'makeshift_2', x: 8, z: 11, width: 6, depth: 3, style: 'flats', height: 2 },
        { id: 'makeshift_3', x: 20, z: 11, width: 5, depth: 3, style: 'gantry', height: 2.4 },
        { id: 'makeshift_4', x: 28, z: 11, width: 5, depth: 3, style: 'flats', height: 2 },
      ],
      spots: [
        { id: 'flats_step', x: 2, z: 5, facing: 0 },
        { id: 'crane_foot', x: 29, z: 5, facing: 0 }, // beside where the crane sets down
        { id: 'makeshift_well', x: 14, z: 8, facing: 0 },
        { id: 'makeshift_lane', x: 17, z: 12, facing: 0 },
        { id: 'washing_line', x: 26, z: 9, facing: 0 },
      ],
    }),
  ],

  // The same, for whoever lives out of town. In tiles of the world.
  spots: [
    { id: 'bridge_foot', x: 152, z: 67, facing: 0 }, // on this bank, whether there is a bridge or not
    from(12, { id: 'career_desk', x: 146, z: 117, facing: 0 }), // whoever has the desk of the Career Fair
    from(6, { id: 'estate_gate', x: 109, z: 119, facing: 0 }), // the side of the gate that the Gatekeeper has not got
    from(15, { id: 'landing_light', x: 115, z: 160, facing: 0 }), // whoever sweeps it
    from(15, { id: 'field_gate', x: 145, z: 137, facing: 0 }), // where the road comes out of the wood and the ship is all there is
    from(15, { id: 'ship_foot', x: 126, z: 158, facing: 0 }), // by the wing, for one of theirs who has come out for some air
    from(15, { id: 'stage_side', x: 157, z: 168, facing: 0 }), // whoever has come early, for a good place
  ],

  // Painted under everything: { kind, x, z, rx, rz } or with a width and depth.
  patches: [
    { kind: 'field', x: 163, z: 82.4, width: 7, depth: 5 }, { kind: 'field', x: 187, z: 78, width: 5, depth: 12 },
    { kind: 'field', x: 173, z: 109, width: 9, depth: 10 },
    { kind: 'green', x: 142, z: 116.5, rx: 8, rz: 5.5 },
  ],

  // In sight, and out of reach until a later visit makes a place of them.
  sights: [
    { id: 'far_bank_crate', kind: 'crate', x: 121, z: 58.4, variants: [{ from: 6, gone: true }] }, // It is reached, and is a real one.
    { id: 'cliff_door', kind: 'cliffDoor', x: 102, z: 76.5, facing: Math.PI / 2, variants: [{ from: 15, kind: 'hillDoor', x: 101.9 }] }, // Behind fallen rock, until somebody on the other side has tidied up. It is Floor 18's.
    // Floor 15's: somebody out in the far field keeps it swept.
    { id: 'landing_light', kind: 'landingLight', x: 118, z: 158, gone: true, variants: [{ from: 12, gone: false }, { from: 15, kind: 'landingLamp' }] },
    from(15, { id: 'stage_round', kind: 'stageRound', x: 141.5, z: 164 }),
    { id: 'sold_sign', kind: 'soldSign', x: 109.6, z: 126.4, variants: [{ from: 6, gone: true }] },
  ],

  // What is too far off to stand on, and what ground is spoken for: `x` and `z` are its middle.
  landmarks: [
    // The Undersigned's. Floor 9 lights its windows.
    { id: 'keep', name: 'The Keep', x: 44, z: 20, state: 'dark', variants: [{ from: 9, state: 'lit' }] },
    // 72 by 56, for the Gated Community: its ten rooms are 2,409 tiles, over 88 by 55 as they were first laid out.
    { id: 'hill', name: 'The Hill', x: 76, z: 148, width: 72, depth: 56, state: 'sold', variants: [{ from: 6, state: 'gated' }] },
  ],
});
