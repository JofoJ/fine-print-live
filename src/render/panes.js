// The glass between a hall and a room: a pane on top of the low wall, in a frame. A room that is
// open to the night has a rail there instead, which one can see over as it is.

import * as THREE from 'three';
import { tileKey } from '../world/dungeon.js';
import { box, merged } from './paint.js';

const BOTTOM = 0.9;
const TOP = 1.95;
const FRAME = 0x2c333c;

/** `{ frames, panes, material }`, or null for a floor with no glass. `isWalled` tells whether a wall tile is a wall and not a rail. */
export function panePieces({ panes = [], floorMap }, isWalled) {
  const all = panes.map(({ x, z }) => ({ x: x - 0.5, z: z - 0.5 })).filter((tile) => isWalled(tile));
  if (all.length === 0) return null;
  const at = new Set(all.map(({ x, z }) => tileKey(x, z)));
  const frames = [];
  const glass = [];
  for (const { x, z } of all) {
    // It runs along the wall, which has floor on the two sides that it does not.
    const [dx, dz] = floorMap.has(tileKey(x, z - 1)) && floorMap.has(tileKey(x, z + 1)) ? [1, 0] : [0, 1];
    const [cx, cz] = [x + 0.5, z + 0.5];
    const size = (long, tall, thick) => (dx ? [long, tall, thick] : [thick, tall, long]);
    frames.push(box(FRAME, size(1, 0.07, 0.12), [cx, TOP, cz]), box(FRAME, size(1, 0.05, 0.14), [cx, BOTTOM + 0.02, cz]));
    // A post at each end of a run, and between every two panes.
    const post = (side) => frames.push(box(FRAME, [0.08, TOP - BOTTOM, 0.08], [cx + dx * side, (TOP + BOTTOM) / 2, cz + dz * side]));
    if (!at.has(tileKey(x - dx, z - dz)) || (x + z) % 2 === 0) post(-0.48);
    if (!at.has(tileKey(x + dx, z + dz))) post(0.48);
    glass.push(new THREE.PlaneGeometry(1, TOP - BOTTOM).rotateY(dx ? 0 : Math.PI / 2).translate(cx, (TOP + BOTTOM) / 2, cz));
  }
  const material = new THREE.MeshBasicMaterial({
    color: 0xa8dcea, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  return { frames: merged(frames), panes: merged(glass), material };
}
