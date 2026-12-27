// What a contestant's sheet puts on the model: the weapon in its hand, by the kind it
// swings as, and the marks of its class, in the class's colour. The five departments have
// five silhouettes, so that a class can be told from above and in a crowd.
//
// As in contestantParts.js, local +Z is forward and +Y up. A weapon grows along +Y from
// the hand. `add(limb, hex, geometries, { glow, castShadow })` makes one mesh.

import * as THREE from 'three';
import { CLASSES } from '../game/content/index.js';

const HAFT = '#6b4a32';
const STEEL = '#c3cbd6';
const GRIP = '#33291f';
const GOLD = '#e2b04a';

/** What a weapon of each damage type is edged with. */
const EDGES = {
  blunt: '#a9b1bd', sharp: '#eef4ff', fire: '#ff8a2a', shock: '#7cc4ff', toxic: '#9fe04a', emotional: '#ff7fd0',
};

const block = (size, position) => new THREE.BoxGeometry(...size).translate(...position);
const ball = (radius, position, scale = [1, 1, 1]) => new THREE.SphereGeometry(radius, 9, 7).scale(...scale).translate(...position);
const rod = (from, to, top, bottom = top, segments = 7) => new THREE.CylinderGeometry(top, bottom, to - from, segments)
  .translate(0, (from + to) / 2, 0);
const spike = (from, to, radius, segments = 4) => new THREE.ConeGeometry(radius, to - from, segments)
  .translate(0, (from + to) / 2, 0);
const torus = (radius, tube, segments = 18) => new THREE.TorusGeometry(radius, tube, 5, segments);

/** Each kind draws itself and returns how far its tip is from the hand. */
const WEAPONS = {
  fists(add, { edge, bare }) {
    if (bare) return 0.12;
    add('sword', GRIP, [ball(0.1, [0, 0, 0], [1, 1.1, 1])]);
    add('sword', edge, [block([0.19, 0.1, 0.15], [0, 0.09, 0])], { glow: true });
    return 0.2;
  },
  blade(add, { edge, plain }) {
    add('sword', GRIP, [rod(-0.13, 0.05, 0.032, 0.036)]);
    add('sword', GOLD, [ball(0.05, [0, -0.145, 0]), block([0.25, 0.055, 0.075], [0, 0.055, 0])]);
    add('sword', plain ? STEEL : edge, [
      block([0.08, 0.6, 0.03], [0, 0.385, 0]), spike(0.68, 0.84, 0.056).scale(1, 1, 0.38),
    ], { glow: !plain, castShadow: true });
    return 0.84;
  },
  heavy(add, { edge, plain, id }) {
    if (id === 'swung_shield') {
      add('sword', STEEL, [block([0.56, 0.78, 0.07], [0, 0.42, 0.05])], { castShadow: true });
      add('sword', GOLD, [ball(0.11, [0, 0.42, 0.1], [1, 1, 0.5]), block([0.62, 0.07, 0.09], [0, 0.79, 0.05]), block([0.62, 0.07, 0.09], [0, 0.05, 0.05])]);
      return 0.85;
    }
    if (id === 'late_scythe') {
      // A long haft with two grips, and a blade that curves away from it. The one inside it is a little behind.
      add('sword', HAFT, [rod(-0.42, 1.02, 0.03, 0.028), block([0.17, 0.035, 0.035], [0.08, 0.02, 0]), block([0.17, 0.035, 0.035], [0.08, 0.42, 0])]);
      const curve = (drop, thick) => [[0.12, 1.0, 0.02], [0.32, 0.95, 0.3], [0.49, 0.82, 0.62], [0.61, 0.66, 0.95]]
        .map(([x, y, tilt], i) => block([0.24, thick - i * 0.025, 0.028], [0, 0, 0]).rotateZ(-tilt).translate(x, y - drop, 0));
      add('sword', edge, curve(0, 0.15), { castShadow: true });
      add('sword', GOLD, [ball(0.055, [0, 1.02, 0])]);
      add('sword', '#8fe3ff', curve(0.11, 0.06), { glow: true });
      return 1.1;
    }
    add('sword', HAFT, [rod(-0.2, 0.72, 0.034, 0.03)]);
    if (id === 'starter_club') add('sword', HAFT, [rod(0.3, 0.88, 0.12, 0.06, 8), ball(0.12, [0, 0.88, 0])], { castShadow: true });
    else add('sword', plain ? STEEL : edge, [block([0.46, 0.26, 0.26], [0, 0.78, 0])], { glow: !plain, castShadow: true });
    return 0.95;
  },
  spear(add, { edge, plain, id }) {
    if (id === 'titan_hatpin') {
      // Steel from end to end, with a pearl the size of a fist to hold on by.
      add('sword', STEEL, [rod(-0.5, 1.08, 0.022, 0.018), spike(1.06, 1.42, 0.03)], { castShadow: true });
      add('sword', GOLD, [ball(0.055, [0, -0.36, 0]), torus(0.05, 0.014).rotateX(Math.PI / 2).translate(0, 0.16, 0)]);
      add('sword', '#f6ecff', [ball(0.135, [0, -0.52, 0])], { glow: true });
      return 1.4;
    }
    add('sword', HAFT, [rod(-0.55, 0.95, 0.026, 0.028)]);
    if (id === 'tide_staff') add('sword', '#5fb4ff', [ball(0.11, [0, 1.03, 0]), torus(0.16, 0.022).translate(0, 1.03, 0)], { glow: true, castShadow: true });
    else add('sword', plain ? STEEL : edge, [spike(0.93, 1.3, 0.085).scale(1, 1, 0.45)], { glow: !plain, castShadow: true });
    return 1.3;
  },
  ranged(add, { edge, id }) {
    if (id === 'opinion_horn') {
      add('sword', GOLD, [rod(-0.05, 0.42, 0.17, 0.035, 10)], { castShadow: true });
      return 0.45;
    }
    if (id === 'ooze_sprayer') {
      add('sword', '#5b6572', [rod(0, 0.42, 0.04), block([0.12, 0.2, 0.12], [0, 0, -0.08])]);
      add('sword', edge, [ball(0.12, [0, 0.12, -0.1]), ball(0.055, [0, 0.45, 0])], { glow: true, castShadow: true });
      return 0.5;
    }
    add('sword', id === 'sceptre_of_applause' ? GOLD : HAFT, [rod(-0.12, 0.42, 0.024, 0.032)]);
    add('sword', edge, [ball(0.095, [0, 0.5, 0])], { glow: true, castShadow: true });
    return 0.6;
  },
  // A short haft, a chain, and something heavy at the end of it.
  flail(add, { edge, plain, id }) {
    add('sword', HAFT, [rod(-0.18, 0.34, 0.034, 0.036)]);
    add('sword', plain ? GRIP : GOLD, [0.4, 0.49, 0.58].map((y, i) => torus(0.045, 0.016, 8).rotateY(i % 2 ? Math.PI / 2 : 0).translate(0, y, 0)));
    if (id === 'chained_orrery') {
      add('sword', GOLD, [torus(0.23, 0.018).rotateX(1.2).translate(0, 0.8, 0), torus(0.18, 0.016).rotateY(1.1).translate(0, 0.8, 0)], { castShadow: true });
      add('sword', edge, [ball(0.12, [0, 0.8, 0]), ball(0.045, [0.23, 0.8, 0]), ball(0.05, [-0.12, 0.8, 0.14])], { glow: true });
      return 1.02;
    }
    const spikes = [[0, 0], [Math.PI, 0], [Math.PI / 2, 0], [-Math.PI / 2, 0], [0, Math.PI / 2], [0, -Math.PI / 2]]
      .map(([x, z]) => spike(0.12, 0.24, 0.05).rotateX(x).rotateZ(z).translate(0, 0.77, 0));
    add('sword', plain ? STEEL : edge, [ball(0.15, [0, 0.77, 0]), ...spikes], { glow: !plain, castShadow: true });
    return 1;
  },
  // Two of them out of one grip: fangs side by side, or shears that are open.
  twin(add, { edge, id }) {
    if (id === 'fate_shears') {
      add('sword', GOLD, [-1, 1].map((side) => torus(0.075, 0.022, 12).translate(side * 0.08, -0.08, 0)));
      add('sword', edge, [-1, 1].map((side) => block([0.07, 0.46, 0.03], [0, 0.24, 0]).rotateZ(side * 0.3)), { castShadow: true });
      add('sword', edge, [-1, 1].map((side) => spike(0.46, 0.64, 0.05).scale(1, 1, 0.4).rotateZ(side * 0.3)));
      add('sword', GOLD, [ball(0.035, [0, 0.03, 0.02])]);
      return 0.62;
    }
    add('sword', GRIP, [block([0.3, 0.07, 0.07], [0, 0, 0])]);
    add('sword', '#f3ecd6', [-1, 1].flatMap((side) => [
      rod(0, 0.24, 0.045, 0.055).translate(side * 0.13, 0.02, 0),
      spike(0, 0.3, 0.046, 7).rotateZ(side * 0.28).translate(side * 0.13, 0.25, 0),
    ]), { castShadow: true });
    add('sword', '#7fce5a', [-1, 1].map((side) => ball(0.045, [side * 0.13, 0.05, 0], [1.3, 0.6, 1.3])));
    return 0.56;
  },
  thrown(add, { edge, id }) {
    if (id === 'lent_halo') {
      add('sword', '#ffe9a0', [torus(0.27, 0.04, 26).translate(0, 0.3, 0)], { glow: true, castShadow: true });
      return 0.58;
    }
    add('sword', STEEL, [rod(-0.025, 0.025, 0.27, 0.27, 18).rotateX(Math.PI / 2).translate(0, 0.26, 0)], { castShadow: true });
    add('sword', edge, [torus(0.27, 0.03, 24).translate(0, 0.26, 0), rod(-0.04, 0.04, 0.08, 0.08, 10).rotateX(Math.PI / 2).translate(0, 0.26, 0)], { glow: true });
    return 0.55;
  },
  // A handle, and a line of light that hangs in a curl until it is let go.
  lash(add, { edge }) {
    add('sword', GRIP, [rod(-0.14, 0.16, 0.036, 0.042)]);
    add('sword', GOLD, [ball(0.05, [0, -0.15, 0]), torus(0.05, 0.018, 10).rotateX(Math.PI / 2).translate(0, 0.17, 0)]);
    const beads = Array.from({ length: 13 }, (_, i) => {
      const turn = i * 0.52;
      const wide = 0.06 + 0.017 * i;
      return ball(0.05 - i * 0.0022, [Math.sin(turn) * wide, 0.22 + i * 0.058, (1 - Math.cos(turn)) * wide * 0.6], [1, 1.35, 1]);
    });
    add('sword', edge, beads, { glow: true, castShadow: true });
    return 0.95;
  },
  // Its head is as long as a forearm, and there is light in the crack.
  quake(add, { edge, plain, id }) {
    add('sword', HAFT, [rod(-0.24, 0.74, 0.036, 0.034)]);
    if (id === 'temple_bell') {
      add('sword', GOLD, [rod(0.62, 0.92, 0.13, 0.23, 12), ball(0.13, [0, 0.92, 0], [1, 0.7, 1]), torus(0.225, 0.028, 16).rotateX(Math.PI / 2).translate(0, 0.63, 0)], { castShadow: true });
      add('sword', edge, [ball(0.08, [0, 0.57, 0])], { glow: true });
      return 1.02;
    }
    add('sword', plain ? '#77706a' : edge, [block([0.58, 0.3, 0.3], [0, 0.8, 0]), block([0.12, 0.36, 0.36], [0.2, 0.8, 0]), block([0.12, 0.36, 0.36], [-0.2, 0.8, 0])], { castShadow: true });
    add('sword', '#ffb347', [block([0.05, 0.31, 0.31], [0.05, 0.8, 0]), block([0.59, 0.035, 0.31], [0, 0.84, 0])], { glow: true });
    return 1;
  },
  // A barrel that opens like a flower.
  scatter(add, { edge, id }) {
    add('sword', HAFT, [rod(-0.12, 0.2, 0.05, 0.045), block([0.09, 0.2, 0.1], [0, -0.06, -0.09])]);
    if (id === 'loaded_geode') {
      add('sword', '#7d7484', [ball(0.2, [0, 0.36, 0], [1, 1.15, 1])], { castShadow: true });
      add('sword', '#b58cff', [[0, 0], [0.4, 0.3], [-0.4, 0.3], [0.3, -0.4], [-0.3, -0.4]]
        .map(([x, z]) => spike(0.12, 0.33, 0.06, 6).rotateX(z).rotateZ(x).translate(0, 0.36, 0)), { glow: true });
      return 0.7;
    }
    add('sword', GOLD, [rod(0.18, 0.42, 0.06), rod(0.42, 0.6, 0.17, 0.065, 12), torus(0.17, 0.02, 16).rotateX(Math.PI / 2).translate(0, 0.6, 0)], { castShadow: true });
    add('sword', edge, [ball(0.09, [0, 0.57, 0]), ball(0.03, [0.1, 0.66, 0.04]), ball(0.03, [-0.08, 0.69, -0.05])], { glow: true });
    return 0.66;
  },
};

/** The five departments' outfits, each in the class's colour. */
const GARB = {
  // Wide: a plate on each shoulder, and a buckler of a belt.
  logistics(add, { color, dark }) {
    for (const side of [-1, 1]) {
      add('body', color, [ball(0.185, [side * 0.33, 1.1, 0], [1, 0.72, 1.05])], { castShadow: true });
      add('body', dark, [torus(0.17, 0.028).rotateX(Math.PI / 2).translate(side * 0.33, 1.05, 0)]);
    }
  },
  // Lopsided: one shoulder guard, and two canisters on the back that glow.
  trades(add, { color, dark }) {
    add('body', dark, [ball(0.16, [0.32, 1.1, 0], [1, 0.7, 1])], { castShadow: true });
    for (const side of [-1, 1]) {
      add('body', color, [new THREE.CapsuleGeometry(0.075, 0.26, 3, 8).translate(side * 0.1, 0.98, -0.24)], { glow: true });
    }
    add('body', dark, [block([0.34, 0.05, 0.08], [0, 1.0, -0.2])]);
  },
  // Tall: a high collar, and a page of the contract that follows the reader about.
  office(add, { color, dark }) {
    const collar = new THREE.CylinderGeometry(0.27, 0.19, 0.24, 14, 1, true, Math.PI * 0.28, Math.PI * 1.44);
    add('body', dark, [collar.clone().translate(0, 1.2, -0.01), collar.scale(0.97, 1, 0.97).scale(-1, 1, 1).translate(0, 1.2, -0.01)]);
    add('float', color, [block([0.2, 0.27, 0.025], [0.44, 1.52, -0.08])], { glow: true });
    add('float', dark, [0.06, 0, -0.06].map((y) => block([0.13, 0.018, 0.032], [0.44, 1.52 + y, -0.08])));
  },
  // Round: a ring of light behind the head.
  wellness(add, { color }) {
    add('float', color, [torus(0.27, 0.022, 26).translate(0, 1.42, -0.2)], { glow: true });
    add('body', color, [torus(0.225, 0.034, 20).rotateX(Math.PI / 2).rotateZ(0.5).scale(1.1, 1, 0.8).translate(0, 0.92, 0)]);
  },
  // Trailing: a long scarf with two ends, and a star on the chest.
  talent(add, { color, dark }) {
    add('body', color, [torus(0.15, 0.06, 14).rotateX(Math.PI / 2).translate(0, 1.13, 0.01)]);
    for (const side of [-1, 1]) {
      add('cloak', side < 0 ? color : dark, [
        block([0.12, 0.62, 0.03], [0, -0.31, 0]).rotateX(0.3).rotateZ(side * 0.16).translate(side * 0.08, 0.02, 0.16),
      ], { castShadow: side < 0 });
    }
    add('body', color, [new THREE.OctahedronGeometry(0.075).scale(1, 1, 0.4).translate(0, 0.98, 0.185)], { glow: true });
  },
};

const darker = (hex) => `#${new THREE.Color(hex).multiplyScalar(0.45).getHexString()}`;

/** Draw what is in the hand; returns the distance of its tip. `id` is the gear's, or null for bare hands. */
export function buildWeapon({ kind, type, weapon: id }, add) {
  return WEAPONS[kind](add, { id, edge: EDGES[type], bare: id === null, plain: type === 'sharp' || type === 'blunt' });
}

/** Draw the marks of a class, if there is one. */
export function buildGarb(cls, add) {
  if (!cls || !CLASSES[cls].color) return;
  const { dept, color } = CLASSES[cls];
  GARB[dept](add, { color, dark: darker(color) });
}

const TRIM = '#fff4d6';

/**
 * Draw what a second class adds to the marks of the first: a sash from the left shoulder to the
 * right hip, edged in white so that it shows on a garb of its own colour, and the four-cornered
 * mark that stands for a second contract wherever there is one.
 */
export function buildSash(second, add) {
  if (!second || !CLASSES[second].color) return;
  const { color } = CLASSES[second];
  const band = (radius, width) => new THREE.CylinderGeometry(radius, radius, width, 20, 1, true)
    .rotateZ(0.72).scale(1.02, 1.2, 0.84).translate(0, 0.9, 0);
  add('body', TRIM, [band(0.268, 0.125)]);
  add('body', color, [band(0.276, 0.095)], { castShadow: true });
  add('body', color, [block([0.09, 0.3, 0.03], [0, -0.15, 0]).rotateZ(-0.12).translate(-0.24, 0.68, 0.08)]);
  add('body', TRIM, [new THREE.OctahedronGeometry(0.075).scale(1, 1.25, 0.5).translate(0.02, 0.96, 0.24)], { glow: true });
}
