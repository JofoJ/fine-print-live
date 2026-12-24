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
    add('sword', HAFT, [rod(-0.2, 0.72, 0.034, 0.03)]);
    if (id === 'starter_club') add('sword', HAFT, [rod(0.3, 0.88, 0.12, 0.06, 8), ball(0.12, [0, 0.88, 0])], { castShadow: true });
    else add('sword', plain ? STEEL : edge, [block([0.46, 0.26, 0.26], [0, 0.78, 0])], { glow: !plain, castShadow: true });
    return 0.95;
  },
  spear(add, { edge, plain, id }) {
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
