// The Demised Premises: the small realm the show holds on a lease, which every third floor is a
// visit to. Everything here is there on every visit; who has booked it is in a file of the visit's
// own (Floor 3: fairgrounds.js). Its first town is Lesser Haven.
//
// Measured in tiles, x to the east and z to the south, over the whole realm, leased or not. So a
// later visit adds to this file and moves nothing in it: what was walked on Floor 3 is where it was.
//
//          x 0        40        80   96         136        176  192     224
//   z 0      . . . . . . . . . . . . . . . . . . . . . . . . . . . . .
//   z 8      .  THE KEEP (Floor 9)  . . . . . .   the second town   .
//   z 48     .       third town . . . . . . . . .   (Floor 6)     . .
//   z 63     ~ ~ ~ ~ ~ ~ ~ the river ~ ~ ~ ~ ~ [the north bridge] ~ ~
//   z 80     . . . . . . . . . . |  Floor 3's lease               | .
//   z 110    . . . . . . . . . . |            LESSER HAVEN        | .
//   z 120    . . .  THE HILL (Floor 6)  . . |                     | .
//   z 176    . . . . . . . . . . . . . . . . . . . . . . . . . . . .

/** Each mark is a plot of 8 by 8: the floor from which it is leased, or '.' while no lease has it. */
const LEASES = Object.freeze([
  '............................',
  '...9999999999...............',
  '...9999999999...............',
  '...9999999999....666666.....',
  '...9999999999....666666.....',
  '...9999999999....666666.....',
  '...9999999999....666666.....',
  '............333333333333....',
  '............333333333333....',
  '............333333333333....',
  '............333333333333....',
  '............333333333333....',
  '............333333333333....',
  '............333333333333....',
  '............333333333333....',
  '.....6666666663333333333....',
  '.....6666666663333333333....',
  '.....666666666..............',
  '.....666666666..............',
  '.....666666666..............',
  '.....666666666..............',
  '.....666666666..............',
]);

const line = (...pairs) => pairs.map(([x, z]) => ({ x, z }));

/**
 * Lesser Haven, 38 by 22. '#' is under a building, and the stations
 * have their backs to one. Residents stand at the `spots` below.
 *
 *   l  lamp post   v  bench (2 by 1)   Z  the statue (2 by 2)   j  flower tub   W  the well (2 by 2)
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
  '######..######......######..######....',
  '######..######......######..######....',
  '######..######......######..######....',
  '######..######......######..######....',
  '......................................',
  '..W_..j........l..l......v_......j....',
  '..__..................................',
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
    },
    {
      id: 'south', name: 'South Road', half: 1.5, kind: 'dirt', points: line([148.5, 128], [148.5, 150], [152, 172]),
      survey: 'SOUTH ROAD. It goes on. The show does not, and asks that you follow its example.',
    },
    {
      id: 'east', name: 'Mill Lane', half: 1.6, kind: 'dirt', points: line([168, 122.5], [184, 122.5], [204, 121], [222, 116]),
      survey: 'MILL LANE. The mill is not in the lease. Neither is the bread.',
    },
    {
      id: 'lookout', name: 'The Lookout', half: 1.4, kind: 'dirt', points: line([112, 102.4], [104, 103], [90, 103]),
      survey: 'LOOKOUT. The Keep is not in the lease. It can see you as well as you can see it.',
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
  ],

  bridges: [
    {
      id: 'north_bridge', name: 'The North Bridge', x: 154, z: 59, width: 3, depth: 9, runs: 'z',
      // Out, on Floor 3: two planks of it from this bank. The Gated Community mends it, for a toll.
      state: 'out', decks: [{ x: 154, z: 64, width: 3, depth: 3 }],
      variants: [{ from: 6, state: 'mended', decks: [{ x: 154, z: 59, width: 3, depth: 9 }] }],
    },
  ],

  // Woods and rock are solid. A road through one is cut out of it.
  woods: [
    { x: 97, z: 89, rx: 4.5, rz: 10.5 }, { x: 99, z: 115.5, rx: 6, rz: 5 }, { x: 125, z: 95, rx: 3.2, rz: 5.5 },
    { x: 121, z: 132, rx: 11, rz: 6.5 }, { x: 137, z: 139, rx: 9, rz: 5 }, { x: 181, z: 133, rx: 15, rz: 7 }, { x: 162, z: 138, rx: 10, rz: 4 },
    { x: 192, z: 104, rx: 5, rz: 14 }, { x: 191, z: 76, rx: 4, rz: 12 }, { x: 160, z: 89, rx: 2.4, rz: 4.4 }, { x: 171, z: 90, rx: 8, rz: 2.6 },
    { x: 163, z: 107.3, rx: 4, rz: 1.4 }, { x: 127, z: 81.5, rx: 2, rz: 2 }, { x: 137, z: 67.6, rx: 6, rz: 1.4 },
    // Out past the line, where nobody has been yet.
    { x: 83, z: 92, rx: 7, rz: 16 }, { x: 74, z: 104, rx: 10, rz: 9 }, { x: 112, z: 50, rx: 16, rz: 7 }, { x: 134, z: 52, rx: 7, rz: 4 },
    { x: 176, z: 53, rx: 12, rz: 4 }, { x: 204, z: 88, rx: 9, rz: 24 }, { x: 200, z: 140, rx: 14, rz: 12 }, { x: 128, z: 148, rx: 14, rz: 7 },
  ],
  rocks: [
    { x: 101, z: 70.5, rx: 4.6, rz: 5.5 }, { x: 99, z: 79, rx: 3.6, rz: 4 }, { x: 103.2, z: 76.5, rx: 1.1, rz: 1.8 },
    { x: 44, z: 20, rx: 17, rz: 13 }, // The far hill, that the keep stands on.
  ],

  // `buildings` are in tiles of the town. Their fronts face the camera: south and east.
  towns: [
    {
      id: 'lesser_haven', name: 'Lesser Haven', x: 132, z: 110, rows: HAVEN,
      buildings: [
        { id: 'inn', name: 'The Inn', x: 0, z: 1, width: 6, depth: 6, style: 'inn', height: 3.4 },
        { id: 'post', name: 'The Post Office', x: 17, z: 3, width: 4, depth: 6, style: 'shop', height: 2.8 },
        { id: 'bank', name: 'The Bank', x: 25, z: 3, width: 5, depth: 6, style: 'stone', height: 3.2 },
        { id: 'store', name: 'The General Store', x: 31, z: 3, width: 6, depth: 6, style: 'shop', height: 2.8 },
        { id: 'cottage_1', x: 0, z: 15, width: 6, depth: 4, style: 'cottage', height: 2 },
        { id: 'cottage_2', x: 8, z: 15, width: 6, depth: 4, style: 'cottage', height: 2 },
        { id: 'cottage_3', x: 20, z: 15, width: 6, depth: 4, style: 'cottage', height: 2 },
        { id: 'cottage_4', x: 28, z: 15, width: 6, depth: 4, style: 'cottage', height: 2 },
      ],
      // Where a resident stands, whoever it is and whatever they are doing on that visit. `facing` as a person's.
      spots: [
        { id: 'inn_step', x: 7, z: 6, facing: Math.PI / 2 }, // the innkeeper, who counts the guests in and out
        { id: 'statue', x: 13, z: 9, facing: 0 }, // whoever remembers the Undersigned, or says so
        { id: 'post_counter', x: 19, z: 9, facing: 0 }, // the postmistress: letters from the show, and about hedges
        { id: 'bank_door', x: 25, z: 9, facing: 0 }, // a clerk on a break that has been approved
        { id: 'store_front', x: 36, z: 9, facing: 0 }, // the grocer, who has never sold so much sugar
        { id: 'north_gate', x: 26, z: 1, facing: 0 }, // someone who wants the bridge mended
        { id: 'high_street_west', x: 1, z: 13, facing: Math.PI / 2 }, // the hill's last tenant, looking at it
        { id: 'south_lane', x: 16, z: 19, facing: 0 }, // whoever watches the survey line
        { id: 'well', x: 5, z: 20, facing: 0 }, // the gossip: what is heard of on other floors is heard of here
        { id: 'back_gardens', x: 27, z: 19, facing: 0 }, // a gardener, who will be written to on Floor 6
      ],
    },
  ],

  // Painted under everything: { kind, x, z, rx, rz } or with a width and depth.
  patches: [
    { kind: 'field', x: 163, z: 82.4, width: 7, depth: 5 }, { kind: 'field', x: 187, z: 78, width: 5, depth: 12 },
    { kind: 'field', x: 173, z: 109, width: 9, depth: 10 },
    { kind: 'green', x: 142, z: 116.5, rx: 8, rz: 5.5 },
  ],

  // In sight, and out of reach until a later visit makes a place of them.
  sights: [
    { id: 'far_bank_crate', kind: 'crate', x: 121, z: 58.4 },
    { id: 'cliff_door', kind: 'cliffDoor', x: 102, z: 76.5, facing: Math.PI / 2 }, // Behind fallen rock.
    { id: 'sold_sign', kind: 'soldSign', x: 109.6, z: 126.4, variants: [{ from: 6, gone: true }] },
  ],

  // What is too far off to stand on, and what ground is spoken for: `x` and `z` are its middle.
  landmarks: [
    // The Undersigned's. Floor 9 lights its windows.
    { id: 'keep', name: 'The Keep', x: 44, z: 20, state: 'dark', variants: [{ from: 9, state: 'lit' }] },
    // 72 by 56, for the Gated Community: its ten rooms are 2,409 tiles, over 88 by 55 as they were first laid out.
    { id: 'hill', name: 'The Hill', x: 76, z: 148, width: 72, depth: 56, state: 'sold', variants: [{ from: 6, state: 'gated' }] },
    { id: 'second_town', name: 'reserved', x: 160, z: 40, width: 48, depth: 32 },
    { id: 'third_town', name: 'reserved', x: 84, z: 38, width: 40, depth: 28 },
  ],
});
