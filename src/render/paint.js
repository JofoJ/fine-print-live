// Shapes of one colour each, with the colour in their vertices, so that however many of
// them make up a thing it is a single mesh of a single material.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Colour a geometry, turn it, then put it at a point. */
export function paint(geometry, color, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
  const { r, g, b } = new THREE.Color(color);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) colors.set([r, g, b], i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
  return geometry;
}

export const box = (color, size, at, turn) => paint(new THREE.BoxGeometry(...size), color, at, turn);
export const rod = (color, radius, height, at, turn) => (
  paint(new THREE.CylinderGeometry(radius, radius, height, 12), color, at, turn));
export const cone = (color, radius, height, at, turn) => (
  paint(new THREE.ConeGeometry(radius, height, 10), color, at, turn));
/** A ball, or with `scale` an egg. `round` is how many sides it has around and up: fewer for what is small, dark or many. */
export const ball = (color, radius, at, scale = [1, 1, 1], round = [12, 9]) => (
  paint(new THREE.SphereGeometry(radius, ...round).scale(...scale), color, at));

/** One geometry out of many, which are spent. */
export function merged(parts) {
  // Three's many-sided solids come without an index, and it is all or none.
  const mixed = parts.some(({ index }) => !index);
  const geometry = mergeGeometries(mixed ? parts.map((part) => (part.index ? part.toNonIndexed() : part)) : parts, false);
  for (const part of parts) part.dispose();
  return geometry;
}

/** Takes the light. */
export const solidMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
/** Is lit from inside. */
export const glowMaterial = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
