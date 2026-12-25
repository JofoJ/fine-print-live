// The glass between a hall and a room: a pane on top of the low wall, in a frame. A room that is
// open to the night has a rail there instead, which one can see over as it is.

import * as THREE from 'three';
import { tileKey } from '../world/dungeon.js';
import { box, merged } from './paint.js';

const BOTTOM = 0.9;
const TOP = 1.95;
const FRAME = 0x2c333c;

/** The wall tiles that have a pane on them. `isWalled` tells whether a wall tile is a wall and not a rail. */
export function paneTiles({ panes = [], floorMap }, isWalled) {
  const tiles = panes.map(({ x, z }) => ({ x: x - 0.5, z: z - 0.5 })).filter((tile) => isWalled(tile));
  // A pane runs along the wall, which has floor on the two sides that it does not.
  return tiles.map(({ x, z }) => ({ x, z, along: floorMap.has(tileKey(x, z - 1)) && floorMap.has(tileKey(x, z + 1)) ? [1, 0] : [0, 1] }));
}

/** The frames on some of the tiles in `all`. */
export function paneFrames(tiles, all) {
  const at = new Set(all.map(({ x, z }) => tileKey(x, z)));
  const frames = [];
  for (const { x, z, along: [dx, dz] } of tiles) {
    const [cx, cz] = [x + 0.5, z + 0.5];
    const size = (long, tall, thick) => (dx ? [long, tall, thick] : [thick, tall, long]);
    frames.push(box(FRAME, size(1, 0.07, 0.12), [cx, TOP, cz]), box(FRAME, size(1, 0.05, 0.14), [cx, BOTTOM + 0.02, cz]));
    // A post at each end of a run, and between every two panes.
    const post = (side) => frames.push(box(FRAME, [0.08, TOP - BOTTOM, 0.08], [cx + dx * side, (TOP + BOTTOM) / 2, cz + dz * side]));
    if (!at.has(tileKey(x - dx, z - dz)) || (x + z) % 2 === 0) post(-0.48);
    if (!at.has(tileKey(x + dx, z + dz))) post(0.48);
  }
  return frames;
}

/** All the glass of a floor, or null if it has none. */
export function glassMesh(tiles) {
  if (tiles.length === 0) return null;
  const mesh = new THREE.Mesh(merged(tiles.map(({ x, z, along: [dx] }) => new THREE.PlaneGeometry(1, TOP - BOTTOM)
    .rotateY(dx ? 0 : Math.PI / 2).translate(x + 0.5, (TOP + BOTTOM) / 2, z + 0.5))), new THREE.MeshBasicMaterial({
    color: 0xa8dcea, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false,
  }));
  mesh.name = 'Glass';
  mesh.renderOrder = 2;
  return mesh;
}
