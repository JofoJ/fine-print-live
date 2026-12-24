// The pieces a contestant is made of: its body, everything a look can choose and
// what a race adds. Local +Z is forward and +Y is up, as on the rig.
//
// `buildParts` hands each piece to the rig, which knows the limbs. Positions on
// the 'body' limb start at the ground between the feet; on any other limb they
// start at its pivot.

import * as THREE from 'three';
import { LOOK_PARTS } from '../game/looks.js';
import { raceById } from '../game/races.js';

const TAU = Math.PI * 2;
const DARK = '#2b2836';
const PALE = '#f2ecdc';
const SHOE = '#3a3040';

const COLORS = Object.fromEntries(LOOK_PARTS.filter(({ colors }) => colors).map(({ key, colors }) => [key, colors]));

/** A darker (factor below 1) or lighter version of a color. */
function shade(hex, factor) {
  const channel = (at) => Math.min(255, Math.round(parseInt(hex.slice(at, at + 2), 16) * factor));
  return `#${[1, 3, 5].map((at) => channel(at).toString(16).padStart(2, '0')).join('')}`;
}

const mix = (a, b, t) => a + (b - a) * t;
const smooth = (from, to, value) => THREE.MathUtils.smoothstep(value, from, to);

// ---- Shapes ----------------------------------------------------------------

/**
 * A surface through a grid of points. Seen from outside, columns run to the
 * right and rows run down. A closed one joins its last column to its first.
 */
function surface(columns, rows, at, closed = false) {
  const positions = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) positions.push(...at(column, row));
  }
  const index = [];
  for (let row = 0; row < rows - 1; row += 1) {
    for (let column = 0; column < (closed ? columns : columns - 1); column += 1) {
      const next = (column + 1) % columns;
      const [a, b, c, d] = [[row, column], [row + 1, column], [row, next], [row + 1, next]]
        .map(([atRow, atColumn]) => atRow * columns + atColumn);
      index.push(a, b, c, c, b, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Ovals stacked from the top down: [y, half width, half depth, z of the middle]. A ring given twice is a hard edge. */
function rings(list, segments = 14) {
  return surface(segments, list.length, (column, row) => {
    const angle = (column / segments) * TAU;
    const [y, halfWidth, halfDepth = halfWidth, z = 0] = list[row];
    return [Math.sin(angle) * halfWidth, y, Math.cos(angle) * halfDepth + z];
  }, true);
}

/** The upper half of a ball standing on `y`, closed underneath. */
function dome(y, halfWidth, height, halfDepth = halfWidth, z = 0) {
  const list = [0, 0.22, 0.45, 0.7, 0.9, 1].map((step) => {
    const angle = step * Math.PI * 0.5;
    return [y + Math.cos(angle) * height, Math.sin(angle) * halfWidth, Math.sin(angle) * halfDepth, z];
  });
  return rings([...list, list.at(-1), [y, 0, 0, z]]);
}

function ball(position, radius, scale = [1, 1, 1], segments = 10) {
  return new THREE.SphereGeometry(radius, segments, Math.max(5, Math.round(segments * 0.7)))
    .scale(...scale).translate(...position);
}

function block(size, position) {
  return new THREE.BoxGeometry(...size).translate(...position);
}

/** A tapered cylinder or a cone from one point to another. */
function limb(from, to, radiusFrom, radiusTo, segments = 9) {
  const start = new THREE.Vector3(...from);
  const along = new THREE.Vector3(...to).sub(start);
  const length = along.length();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
  return new THREE.CylinderGeometry(radiusTo, radiusFrom, length, segments)
    .translate(0, length / 2, 0).applyQuaternion(turn).translate(...from);
}

/** A tube along a curve through the points, closed to a point at both ends. `radiusAt` takes 0 to 1 along it. */
function tube(points, radiusAt, { segments = 6, steps = 14 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  const { normals, binormals } = curve.computeFrenetFrames(steps);
  return surface(segments, steps + 1, (column, row) => {
    const angle = -(column / segments) * TAU;
    const radius = row === 0 || row === steps ? 0 : radiusAt(row / steps);
    return curve.getPointAt(row / steps)
      .addScaledVector(normals[row], Math.cos(angle) * radius)
      .addScaledVector(binormals[row], Math.sin(angle) * radius)
      .toArray();
  }, true);
}

/** A flat plate cut to an outline of [x, y] points, its face toward +Z. */
function plate(outline, thickness) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }).translate(0, 0, -thickness / 2);
}

// ---- The torso, and what lies on it ----------------------------------------

/** [y, half width, half depth], from the neck down. Its corners are squarer than an oval's. */
const TORSO = [
  [1.165, 0.075, 0.07], [1.135, 0.15, 0.1], [1.095, 0.245, 0.128], [1.02, 0.268, 0.152],
  [0.9, 0.245, 0.162], [0.76, 0.22, 0.155], [0.64, 0.218, 0.15],
];
const TORSO_CORNER = 2.7;

function torsoSize(y) {
  const below = Math.max(1, TORSO.findIndex(([height]) => height <= y));
  const [[topY, topWidth, topDepth], [lowY, lowWidth, lowDepth]] = [TORSO[below - 1], TORSO[below]];
  const t = THREE.MathUtils.clamp((topY - y) / (topY - lowY), 0, 1);
  return [mix(topWidth, lowWidth, t), mix(topDepth, lowDepth, t)];
}

/**
 * A layer over the torso from one height to another, `out` clear of it.
 * `gapAt` opens it at the front by an angle each side.
 */
function wrapTorso(top, bottom, { out = 0, gapAt = null, columns = 24, rows = 6 } = {}) {
  const hem = out ? 1 : 0; // a layer's edges turn in to meet the torso
  const power = 2 / TORSO_CORNER;
  const bend = (value) => Math.sign(value) * Math.abs(value) ** power;
  return surface(columns, rows + hem * 2, (column, row) => {
    const down = THREE.MathUtils.clamp((row - hem) / (rows - 1), 0, 1);
    const y = mix(top, bottom, down);
    const side = gapAt && (column === 0 || column === columns - 1);
    const turnedIn = hem && (row === 0 || row === rows + 1 || side);
    const [halfWidth, halfDepth] = torsoSize(y).map((size) => size + (turnedIn ? -0.01 : out));
    const gap = gapAt ? gapAt(down) : 0;
    const along = gapAt ? THREE.MathUtils.clamp((column - 1) / (columns - 3), 0, 1) : column / columns;
    const angle = mix(gap, TAU - gap, along);
    return [bend(Math.sin(angle)) * halfWidth, y, bend(Math.cos(angle)) * halfDepth];
  }, !gapAt);
}

/** How far forward the chest is at a point, `out` clear of it. */
function chestDepth(x, y, out) {
  const [halfWidth, halfDepth] = torsoSize(y).map((size) => size + out);
  const across = Math.min(1, Math.abs(x) / halfWidth);
  return halfDepth * (1 - across ** TORSO_CORNER) ** (1 / TORSO_CORNER);
}

/** A flat piece lying on the chest: rows of [y, left x, right x] from the top down. `side` -1 puts it on the back. */
function onChest(rows, out, side = 1) {
  const across = [0, 0, 0.33, 0.67, 1, 1];
  const down = [0, ...rows.keys(), rows.length - 1];
  return surface(across.length, down.length, (column, row) => {
    const [y, left, right] = rows[down[row]];
    const x = mix(left, right, across[column]);
    const edge = column === 0 || column === across.length - 1 || row === 0 || row === down.length - 1;
    return [x * side, y, chestDepth(x, y, edge ? -0.01 : out) * side];
  });
}

/** The same rows for the other side of the chest. */
const mirrored = (rows) => rows.map(([y, left, right]) => [y, -right, -left]);

// ---- The head, and what lies on it -----------------------------------------

const HEAD = { y: 0.2, width: 0.187, height: 0.2, depth: 0.18 };
/** Everything a covering hat hides is above this. A race's pieces keep below it, or outside HAT_REACH. */
const HAT_LINE = 0.285;
const HAT_REACH = 0.23;

/** The share of the head's full width it has at a height. */
function headShare(y) {
  return Math.sqrt(Math.max(0, 1 - ((y - HEAD.y) / HEAD.height) ** 2));
}

/** A strip round the head at eye or forehead height, from one angle to another. 0 is the front. `sag` lowers its middle. */
function onHead(top, bottom, from, to, out, { columns = 13, sag = 0 } = {}) {
  const rows = [[top, 0], [top, out], [bottom, out], [bottom, 0]];
  return surface(columns, rows.length, (column, row) => {
    const angle = mix(from, to, column / (columns - 1));
    const [height, clear] = rows[row];
    const y = height - sag * Math.max(0, 1 - Math.abs(angle) / 0.4);
    const share = headShare(y);
    return [
      Math.sin(angle) * (HEAD.width * share + clear), y, Math.cos(angle) * (HEAD.depth * share + clear),
    ];
  });
}

/**
 * Hair over the head, down to `edgeAt(angle from the front)`. Below its widest
 * it follows the head, or hangs straight as `fall` goes to 1. Under a covering
 * hat, all of it above the hat's edge lies flat on the head and the rest widens
 * from there. A headband (`banded`) draws it in all round.
 */
function headOfHair({ width, depth, z = 0, edgeAt, fall = 0, covered, banded, ...hair }) {
  const { y = HEAD.y, height } = covered ? HEAD : hair;
  const columns = 24;
  const rows = 16;
  const quarter = Math.PI * 0.5;
  const clear = 0.018;
  /** The furthest out hair may reach at a height, on a side where the head is `size` wide. */
  const limitAt = (at, size) => {
    if (covered) return size * headShare(at) + clear + Math.max(0, HAT_LINE - at) * 1.5;
    if (!banded) return Infinity;
    const past = Math.max(0, Math.abs(at - HEADBAND.y) - HEADBAND.half);
    return size * headShare(HEADBAND.y) + clear + past * (at > HEADBAND.y ? 0.8 : 3);
  };
  return surface(columns, rows + 1, (column, row) => {
    const angle = (column / columns) * TAU;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const edge = edgeAt(Math.min(angle, TAU - angle));
    const arc = edge >= y ? Math.acos(Math.min(1, (edge - y) / height)) : quarter;
    const hanging = Math.max(0, y - edge) / height;
    const travelled = Math.min(1, row / (rows - 1)) * (arc + hanging);
    const at = travelled <= arc ? y + Math.cos(travelled) * height : y - (travelled - arc) * height;
    const round = Math.sqrt(Math.max(0, 1 - ((at - y) / height) ** 2));
    if (row === 0) return [0, at, z];
    const share = at < y ? mix(round, 1, fall) : round;
    const onSkin = [HEAD.width, HEAD.depth].map((size) => size * Math.max(headShare(at), at < HEAD.y ? 0.45 : 0));
    if (row === rows) return [sin * (onSkin[0] - 0.01), at, cos * (onSkin[1] - 0.01)]; // the edge turns in to the head
    const reach = (wanted, skin, size) => Math.max(skin + clear, Math.min(Math.abs(wanted), limitAt(at, size)));
    return [
      sin * reach(width * share, onSkin[0], HEAD.width),
      at,
      cos * reach(depth * share + z * share * Math.sign(cos), onSkin[1], HEAD.depth),
    ];
  }, true);
}

// ---- Body ------------------------------------------------------------------

const TORCH_ARM = { elbow: [-0.2, 0.17, 0.04], hand: [-0.15, 0.35, 0.13] };
const SWORD_ARM = { elbow: [0.12, -0.22, 0.08], hand: [0.15, -0.42, 0.18] };
const ARMS = [['torchArm', TORCH_ARM], ['swordArm', SWORD_ARM]];
/** Races whose own ears take the place of a head's. */
const OWN_EARS = ['mallrat', 'bog_goblin'];

/** Dark eyes, or pale ones on a skin too dark to show them. */
function eyeColor(skin) {
  const { r, g, b } = new THREE.Color(skin);
  return r * 0.2126 + g * 0.7152 + b * 0.0722 < 0.1 ? PALE : DARK;
}

function addBody(add, { skin, race }) {
  const ears = OWN_EARS.includes(race) ? [] : [-1, 1].map((side) => (
    ball([side * 0.185, 0.185, -0.005], 0.045, [0.6, 1, 0.8], 7)
  ));
  add('build', 'head', skin, [
    ball([0, HEAD.y, 0], 1, [HEAD.width, HEAD.height, HEAD.depth], 16),
    limb([0, -0.06, 0], [0, 0.06, 0], 0.075, 0.075),
    ball([0, 0.15, 0.178], 0.026, [1, 1, 0.9], 7),
    ...ears,
  ], { castShadow: true });
  add('build', 'head', eyeColor(skin), [-1, 1].map((side) => (
    ball([side * 0.07, 0.205, 0.158], 0.03, [0.85, 1.35, 0.7], 8)
  )));
  for (const [arm, { hand }] of ARMS) add('build', arm, skin, [ball(hand, 0.07)]);
}

function addLegs(add, { legs }) {
  for (const leg of ['leftLeg', 'rightLeg']) {
    add('legs', leg, legs, [
      ball([0, -0.01, 0], 0.098),
      limb([0, 0, 0], [0, -0.29, 0], 0.098, 0.085),
      limb([0, -0.28, 0], [0, -0.52, 0], 0.085, 0.078),
    ], { castShadow: true });
    add('legs', leg, SHOE, [ball([0, -0.555, 0.045], 0.1, [0.85, 0.65, 1.5])]);
  }
  add('legs', 'body', legs, [rings([[0.69, 0.2, 0.135], [0.6, 0.212, 0.138], [0.54, 0.13, 0.1], [0.53, 0, 0]])]);
}

// ---- Tops ------------------------------------------------------------------

const TOPS = [tee, stripedShirt, jacket, suitAndTie, overalls, contestantBib];
const SHORT_SLEEVED = [tee, overalls, contestantBib];

/** A band round an upper arm, part of the way from the shoulder to the elbow. */
function armBand({ elbow }, from, to, radius) {
  const along = (t) => elbow.map((value) => value * t);
  return limb(along(from), along(to), radius, radius);
}

function addTop(add, look, worn) {
  const top = TOPS[look.top];
  const short = SHORT_SLEEVED.includes(top);
  for (const [arm, { elbow, hand }] of ARMS) {
    const shoulder = ball([0, -0.01, 0], 0.098);
    if (short) {
      add('top', arm, worn.color, [shoulder, armBand({ elbow }, 0, 0.72, 0.092)], { castShadow: true });
      add('top', arm, worn.skin, [
        armBand({ elbow }, 0.6, 1, 0.062), ball(elbow, 0.062), limb(elbow, hand, 0.06, 0.05),
      ]);
    } else {
      add('top', arm, worn.color, [
        shoulder, limb([0, 0, 0], elbow, 0.092, 0.08), ball(elbow, 0.08), limb(elbow, hand, 0.08, 0.07),
      ], { castShadow: true });
    }
  }
  const torso = top === jacket ? PALE : worn.color;
  add('top', 'body', torso, [wrapTorso(TORSO[0][0], 0.64, { rows: 12 })], { castShadow: true });
  top(add, worn);
}

const neckband = (from, to, out) => rings([
  [from, 0.085, 0.08], [from, 0.085 + out, 0.08 + out], [to, 0.125 + out, 0.105 + out], [to, 0.1, 0.08],
]);

function tee(add, { accent }) {
  add('top', 'body', accent, [neckband(1.165, 1.13, 0.02)]);
}

function stripedShirt(add, { accent }) {
  add('top', 'body', accent, [[1.05, 0.985], [0.915, 0.85], [0.78, 0.715]].map(([top, bottom]) => (
    wrapTorso(top, bottom, { out: 0.009, rows: 3 })
  )));
  for (const [arm, bones] of ARMS) {
    add('top', arm, accent, [armBand(bones, 0.45, 0.72, 0.096)]);
  }
}

function jacket(add, { color, accent }) {
  const open = (down) => mix(0.3, 0.62, down);
  add('top', 'body', color, [wrapTorso(1.15, 0.6, { out: 0.03, gapAt: open, rows: 7 })], { castShadow: true });
  add('top', 'body', accent, [
    // A stand-up collar, open at the throat.
    surface(14, 5, (column, row) => {
      const angle = mix(0.55, TAU - 0.55, column / 13);
      const [y, out] = [[1.13, 0.005], [1.205, 0.02], [1.205, 0.05], [1.1, 0.085], [1.09, 0.02]][row];
      return [Math.sin(angle) * (0.09 + out), y, Math.cos(angle) * (0.085 + out)];
    }),
  ]);
}

function suitAndTie(add, { color, accent }) {
  add('top', 'body', PALE, [onChest([[1.13, -0.08, 0.08], [1.0, -0.07, 0.07], [0.84, -0.012, 0.012]], 0.01)]);
  const lapel = [[1.13, 0.072, 0.13], [1.03, 0.062, 0.16], [0.99, 0.055, 0.122], [0.8, 0, 0.035]];
  add('top', 'body', shade(color, 0.42), [lapel, mirrored(lapel)].map((rows) => onChest(rows, 0.02)));
  add('top', 'body', accent, [
    onChest([[1.13, -0.032, 0.032], [1.085, -0.022, 0.022], [0.87, -0.04, 0.04], [0.82, -0.006, 0.006]], 0.032),
  ]);
}

function overalls(add, { legs, accent }) {
  const strap = [[1.14, 0.075, 0.125], [1.0, 0.075, 0.125]];
  add('top', 'body', legs, [
    wrapTorso(0.8, 0.62, { out: 0.016, rows: 4 }),
    onChest([[1.0, -0.14, 0.14], [0.9, -0.14, 0.14], [0.78, -0.17, 0.17]], 0.018),
    onChest([[0.92, -0.11, 0.11], [0.78, -0.17, 0.17]], 0.018, -1),
    ...[1, -1].flatMap((side) => [strap, mirrored(strap)].map((rows) => onChest(rows, 0.022, side))),
  ], { castShadow: true });
  add('top', 'body', accent, [-1, 1].map((side) => (
    ball([side * 0.1, 0.985, chestDepth(0.1, 0.985, 0.022)], 0.024, [1, 1, 0.6], 8)
  )));
}

function contestantBib(add, { accent }) {
  const sides = [1, -1];
  add('top', 'body', PALE, sides.map((side) => (
    onChest([[1.075, -0.15, 0.15], [0.9, -0.15, 0.15], [0.74, -0.15, 0.15]], 0.018, side)
  )));
  add('top', 'body', accent, sides.map((side) => (
    onChest([[0.955, -0.152, 0.152], [0.865, -0.152, 0.152]], 0.026, side)
  )));
}

// ---- Hair ------------------------------------------------------------------

const HAIRLINE = 0.3;
/** An edge at the hairline over the face that drops to `low` past the temples. */
const edge = (low, from, to) => (angle) => mix(HAIRLINE, low, smooth(from, to, angle));

const SHORT = { width: 0.204, height: 0.225, depth: 0.2, z: -0.012, edgeAt: edge(0.1, 0.85, 1.9) };

const HAIRS = [
  () => [],
  (fit) => [headOfHair({ ...SHORT, ...fit })],
  (fit) => [headOfHair({ ...SHORT, ...fit, width: 0.21, depth: 0.212, edgeAt: edge(-0.12, 0.95, 1.5), fall: 1 })],
  (fit) => [headOfHair({ ...SHORT, ...fit }), ...spikes(fit)],
  (fit) => [headOfHair({ ...SHORT, ...fit }), ball([0, 0.17, -0.27], 0.1)],
  (fit) => [headOfHair({
    ...fit, width: 0.315, height: 0.29, depth: 0.29, y: 0.23, z: -0.055, edgeAt: edge(0.02, 0.9, 1.25), fall: 0.35,
  })],
];

/** Cones standing out from the head. The ones a covering hat would sit on are left out. */
function spikes({ covered }) {
  const rows = [[0.05, 1, 0], [0.62, 6, 0], [1.2, 5, 1.05], [1.75, 4, 1.7]];
  return rows.flatMap(([down, count, clearOfFace]) => Array.from({ length: count }, (_, place) => {
    const angle = mix(clearOfFace, TAU - clearOfFace, clearOfFace ? place / (count - 1) : place / count);
    const out = [Math.sin(down) * Math.sin(angle), Math.cos(down), Math.sin(down) * Math.cos(angle)];
    const at = (reach) => [out[0] * reach, HEAD.y + out[1] * reach * 1.1, out[2] * reach];
    return { from: at(0.14), to: at(0.33) };
  })).filter(({ from, to }) => !covered || Math.max(from[1], to[1]) < HAT_LINE - 0.05)
    .map(({ from, to }) => limb(from, to, 0.088, 0.006, 7));
}

// ---- Hats ------------------------------------------------------------------

const HEADBAND = { choice: 5, y: 0.3, half: 0.03 };
/** Hats that hide the hair under them; a headband does not. */
const COVERING = [false, true, true, true, true, false, true, true];

const HATS = [
  () => {},
  function cap(add, { accent }) {
    add('hat', 'head', accent, [
      dome(HAT_LINE, 0.215, 0.2, 0.215, -0.01), ball([0, 0.485, -0.01], 0.024, [1, 0.6, 1], 7),
    ], { castShadow: true });
    add('hat', 'head', shade(accent, 0.62), [
      rings([[0.312, 0, 0, 0.16], [0.306, 0.15, 0.2, 0.19], [0.292, 0.155, 0.205, 0.19], [0.288, 0, 0, 0.16]]),
    ]);
  },
  function beanie(add, { accent }) {
    add('hat', 'head', accent, [dome(HAT_LINE + 0.02, 0.208, 0.22, 0.208, -0.01)], { castShadow: true });
    add('hat', 'head', shade(accent, 0.62), [rings([
      [0.365, 0.19, 0.19, -0.01], [0.36, 0.222, 0.225, -0.01], [0.3, 0.226, 0.23, -0.01], [0.286, 0.2, 0.2, -0.01],
    ])]);
    add('hat', 'head', PALE, [ball([0, 0.55, -0.01], 0.058)]);
  },
  function topHat(add, { accent }) {
    add('hat', 'head', accent, [
      rings([[0.31, 0.17, 0.18], [0.31, 0.226, 0.3], [0.31, 0.226, 0.3], [0.287, 0.226, 0.3],
        [0.287, 0.226, 0.3], [0.287, 0.15, 0.15]], 18),
      rings([[0.66, 0, 0], [0.66, 0.198, 0.198], [0.66, 0.198, 0.198], [0.31, 0.178, 0.185]], 16),
    ], { castShadow: true });
    add('hat', 'head', DARK, [
      rings([[0.385, 0.17, 0.17], [0.385, 0.19, 0.194], [0.312, 0.187, 0.193], [0.312, 0.16, 0.16]], 16),
    ]);
  },
  function hardHat(add, { accent }) {
    add('hat', 'head', accent, [
      dome(0.3, 0.213, 0.19, 0.228, -0.005),
      rings([[0.312, 0.2, 0.2], [0.302, 0.226, 0.29, 0.02], [0.288, 0.226, 0.29, 0.02], [0.288, 0.17, 0.17]], 18),
    ], { castShadow: true });
    // The ridge, front to back over the top.
    add('hat', 'head', shade(accent, 1.25), [surface(4, 11, (column, row) => {
      const angle = mix(-1.35, 1.35, row / 10);
      const [x, clear] = [[-0.04, -0.01], [-0.032, 0.022], [0.032, 0.022], [0.04, -0.01]][column];
      return [x, 0.3 + Math.cos(angle) * (0.19 + clear), Math.sin(angle) * (0.228 + clear) - 0.005];
    })]);
  },
  function headband(add, { accent }) {
    const { y, half } = HEADBAND;
    const size = [0.206, 0.203];
    const [top, bottom] = [y + half, y - half];
    add('hat', 'head', accent, [
      rings([[top, 0.17], [top, ...size], [bottom, ...size], [bottom, 0.17]], 18),
    ]);
    add('hat', 'head', shade(accent, 0.75), [
      ball([0, y, -0.215], 0.035, [1, 1, 0.8], 7),
      plate([[-0.01, 0], [0.03, 0.01], [0.07, -0.15], [0.025, -0.17]], 0.014).rotateX(0.35).translate(0, y, -0.225),
      plate([[-0.03, 0.01], [0.01, 0], [-0.02, -0.19], [-0.07, -0.17]], 0.014).rotateX(0.35).translate(0, y, -0.225),
    ]);
  },
  function crown(add, { accent }) {
    const [columns, points, size] = [30, 5, 0.21];
    const topAt = (column) => mix(0.37, 0.5, Math.abs(((column / columns) * points * 2) % 2 - 1));
    const wall = (inside) => surface(columns, 2, (column, row) => {
      const place = inside ? columns - column : column;
      const angle = (place / columns) * TAU;
      const out = (inside ? size - 0.022 : size) + (row === 0 ? 0.012 : 0);
      return [Math.sin(angle) * out, row === 0 ? topAt(place) : HAT_LINE, Math.cos(angle) * out];
    }, true);
    add('hat', 'head', accent, [wall(false), wall(true)], { castShadow: true });
    add('hat', 'head', PALE, Array.from({ length: points }, (_, point) => {
      const angle = (point / points) * TAU;
      return ball([Math.sin(angle) * size, 0.512, Math.cos(angle) * size], 0.028, [1, 1, 1], 7);
    }));
  },
  function partyHat(add, { accent }) {
    const [base, tip, wide] = [HAT_LINE, 0.74, 0.212];
    const at = (y) => wide * ((tip - y) / (tip - base));
    const band = (y) => rings([
      [y + 0.05, at(y + 0.05) - 0.01], [y + 0.05, at(y + 0.05) + 0.007], [y, at(y) + 0.007], [y, at(y) - 0.01],
    ]);
    add('hat', 'head', accent, [rings([[tip, 0.004], [base, wide], [base, wide], [base, 0]])], { castShadow: true });
    add('hat', 'head', PALE, [ball([0, tip, 0], 0.055), band(0.34), band(0.5)]);
  },
];

// ---- Extras ----------------------------------------------------------------

const EXTRAS = [
  () => {},
  function shades(add, { accent }) {
    add('extra', 'head', DARK, [onHead(0.25, 0.165, -1.0, 1.0, 0.028)]);
    add('extra', 'head', accent, [onHead(0.257, 0.236, -1.3, 1.3, 0.031, { columns: 17 })]);
  },
  function scarf(add, { accent }) {
    add('extra', 'body', accent, [
      new THREE.TorusGeometry(0.135, 0.058, 8, 16).rotateX(Math.PI / 2).scale(1.12, 1, 1).translate(0, 1.165, 0.005),
      onChest([[1.12, 0.03, 0.13], [0.95, 0.05, 0.15], [0.76, 0.055, 0.165]], 0.04),
    ], { castShadow: true });
    add('extra', 'body', shade(accent, 0.62), [onChest([[0.81, 0.052, 0.163], [0.73, 0.055, 0.167]], 0.046)]);
  },
  function cape(add, { accent }) {
    const cloth = (inside) => surface(17, 9, (column, row) => {
      const across = mix(-1, 1, column / 16) * (inside ? 1 : -1);
      const down = row / 8;
      const angle = across * 1.3;
      const fold = Math.cos(across * 11) * 0.016 * down;
      const clear = inside ? -0.012 : 0;
      return [
        Math.sin(angle) * (mix(0.27, 0.36, down) + fold + clear),
        -0.8 * down,
        -Math.cos(angle) * (mix(0.17, 0.27, down) + fold + clear) - 0.01,
      ];
    });
    add('extra', 'cloak', accent, [cloth(false)], { castShadow: true });
    add('extra', 'cloak', shade(accent, 0.62), [cloth(true)]);
    // The collar goes over the shoulders and fastens at the throat.
    add('extra', 'mantle', accent, [surface(18, 5, (column, row) => {
      const angle = mix(0.42, TAU - 0.42, column / 17);
      const [y, halfWidth, halfDepth] = [
        [0.09, 0.1, 0.095], [0.1, 0.125, 0.12], [0.055, 0.2, 0.15], [-0.01, 0.285, 0.18], [-0.05, 0.29, 0.185],
      ][row];
      return [Math.sin(angle) * halfWidth, y, Math.cos(angle) * halfDepth];
    })]);
    add('extra', 'body', PALE, [ball([0, 1.1, 0.15], 0.034, [1, 1, 0.6], 8)]);
  },
  function lanyard(add, { accent }) {
    const strap = [[1.14, 0.075, 0.115], [0.92, -0.012, 0.03]];
    add('extra', 'body', accent, [strap, mirrored(strap)].map((rows) => onChest(rows, 0.036)));
    const front = chestDepth(0, 0.85, 0.045);
    add('extra', 'body', PALE, [block([0.15, 0.17, 0.022], [0, 0.85, front])]);
    add('extra', 'body', DARK, [
      block([0.062, 0.062, 0.01], [-0.028, 0.875, front + 0.012]), block([0.11, 0.018, 0.01], [0, 0.805, front + 0.012]),
    ]);
  },
  function belt(add, { accent }) {
    add('extra', 'body', accent, [wrapTorso(0.735, 0.66, { out: 0.036, rows: 3 })]);
    add('extra', 'body', PALE, [block([0.12, 0.1, 0.03], [0, 0.695, chestDepth(0, 0.695, 0.045)])]);
    add('extra', 'body', DARK, [block([0.06, 0.045, 0.012], [0, 0.695, chestDepth(0, 0.695, 0.062)])]);
  },
];

// ---- Races -----------------------------------------------------------------
// Two pieces on either side of the head stay two meshes, and so clear of the hat between them.

const RACE_PIECES = {
  mallrat(add, { main, shade: dark }) {
    const radius = 0.15;
    for (const side of [-1, 1]) {
      const disc = (size, depth, z) => ball([0, 0, 0], 1, [size, size, depth], 14)
        .rotateY(side * 0.2).translate(side * (HAT_REACH + radius), 0.31, -0.06 + z);
      add('race', 'head', main, [disc(radius, 0.038, 0)], { castShadow: true });
      add('race', 'head', dark, [disc(0.1, 0.02, 0.026)]);
      add('race', 'head', main, [ball([side * 0.225, 0.16, -0.055], 1, [0.125, 0.09, 0.034], 12)]);
    }
    // Down from the hips, out under the hem of a cape, and up again at the tip.
    const path = [
      [0, 0.62, -0.13], [0.03, 0.4, -0.27], [0.1, 0.16, -0.45],
      [0.26, 0.09, -0.62], [0.42, 0.2, -0.68], [0.45, 0.38, -0.66],
    ];
    add('race', 'body', main, [tube(path, (along) => mix(0.04, 0.018, along))], { castShadow: true });
  },
  gargoyle(add, { main, shade: dark }) {
    add('race', 'head', main, [onHead(0.257, 0.226, -0.85, 0.85, 0.062, { sag: 0.018 })], { castShadow: true });
    const outline = [
      [0, 0], [0.12, 0.2], [0.34, 0.36], [0.46, 0.3], [0.5, 0.1],
      [0.41, 0.14], [0.36, -0.03], [0.26, 0.05], [0.18, -0.13], [0.09, -0.05],
    ];
    for (const side of [-1, 1]) {
      const place = (geometry) => geometry.rotateY(side * 0.42).translate(side * 0.12, 1.02, -0.2);
      add('race', 'body', dark, [place(plate(outline.map(([x, y]) => [x * side, y]), 0.03))], { castShadow: true });
      const bone = (points) => tube(points.map(([x, y]) => [x * side, y, 0]), () => 0.026, { steps: 8 });
      add('race', 'body', main, [
        place(bone([[0, -0.02], [0.12, 0.2], [0.34, 0.36], [0.47, 0.3], [0.51, 0.08]])),
        place(bone([[0.3, 0.33], [0.36, 0.14], [0.36, -0.04]])),
        place(bone([[0.13, 0.2], [0.18, 0.03], [0.18, -0.14]])),
      ]);
    }
  },
  mothfolk(add, { main, shade: dark }) {
    // Each antenna is a stem with barbs, longest in the middle: the outline goes up one side and down the other.
    const stem = new THREE.CatmullRomCurve3([[0.265, 0.25, 0], [0.33, 0.42, 0], [0.43, 0.55, 0], [0.56, 0.6, 0]]
      .map((point) => new THREE.Vector3(...point)));
    const barbs = Array.from({ length: 11 }, (_, place) => {
      const along = place / 10;
      const [at, onward] = [stem.getPointAt(along), stem.getTangentAt(along)];
      const reach = place % 2 ? 0.05 + Math.sin(along * Math.PI) * 0.07 : 0.04;
      return [1, -1].map((way) => [
        at.x + reach * (onward.x * 0.5 - onward.y * way), at.y + reach * (onward.y * 0.5 + onward.x * way),
      ]);
    });
    const feather = [...barbs.map(([left]) => left), ...barbs.map(([, right]) => right).reverse()]
      .map(([x, y]) => [Math.max(x, HAT_REACH + 0.005), y]);
    for (const side of [-1, 1]) {
      const sided = ([x, y]) => [x * side, y];
      add('race', 'head', dark, [limb([side * 0.12, 0.2, 0.1], [side * 0.275, 0.235, 0.075], 0.022, 0.02, 6)]);
      add('race', 'head', dark, [
        tube(stem.getPoints(4).map(({ x, y }) => [...sided([x, y]), 0.075]), () => 0.018, { steps: 8, segments: 5 }),
      ]);
      add('race', 'head', main, [plate(feather.map(sided), 0.02).translate(0, 0, 0.075)], { castShadow: true });
    }
    const tuft = (count, reach, y, size) => Array.from({ length: count }, (_, place) => {
      const angle = (place / count) * TAU;
      return ball([Math.sin(angle) * reach * 1.15, y, Math.cos(angle) * reach], size, [1, 0.8, 1], 7);
    });
    add('race', 'body', dark, tuft(10, 0.195, 1.045, 0.08));
    add('race', 'body', main, tuft(9, 0.17, 1.1, 0.088), { castShadow: true });
  },
  bog_goblin(add, { main, shade: dark }) {
    for (const side of [-1, 1]) {
      const place = (geometry, forward) => geometry.rotateY(side * 0.5).translate(side * 0.15, 0.185, forward);
      const ear = [[0, 0.06], [0.14, 0.072], [0.45, 0.06], [0.3, -0.04], [0.14, -0.08], [0, -0.06]];
      const inner = [[0.06, 0.035], [0.15, 0.045], [0.34, 0.04], [0.24, -0.015], [0.14, -0.045], [0.06, -0.03]];
      const sided = (outline) => outline.map(([x, y]) => [x * side, y]);
      add('race', 'head', main, [place(plate(sided(ear), 0.045), 0)], { castShadow: true });
      add('race', 'head', dark, [place(plate(sided(inner), 0.02), 0.024)]);
    }
  },
};

// ---- All of it -------------------------------------------------------------

/**
 * Everything one contestant wears and is, piece by piece:
 * `add(part, limb, hex, geometries, { castShadow })` makes one mesh of the geometries.
 */
export function buildParts(look, race, add) {
  const worn = Object.fromEntries(Object.entries(COLORS).map(([key, colors]) => [key, colors[look[key]]]));
  addBody(add, { skin: worn.skin, race });
  addLegs(add, worn);
  addTop(add, look, worn);
  const hair = HAIRS[look.hair]({ covered: COVERING[look.hat], banded: look.hat === HEADBAND.choice });
  if (hair.length) add('hair', 'head', worn.hairColor, hair, { castShadow: true });
  HATS[look.hat](add, worn);
  EXTRAS[look.extra](add, worn);
  const tones = raceById(race)?.tones;
  if (tones) RACE_PIECES[race](add, tones);
}
