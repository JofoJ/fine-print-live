// Cuts what is drawn on the floor off at the walls of the room it is in, so that a ring as
// wide as the room does not run on over the dark outside. It hits nobody out there either.
// The renderer needs `localClippingEnabled`.

import * as THREE from 'three';

const NOWHERE = 1e4;

/** Four planes for a material's `clippingPlanes`, which cut nothing until they are fitted. */
export function createEdges() {
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => new THREE.Plane(new THREE.Vector3(x, 0, z), NOWHERE));
}

/** Move the planes to the walls of a room, or away from everything with none. */
export function fitEdges([west, east, north, south], room) {
  west.constant = room ? -room.x : NOWHERE;
  east.constant = room ? room.x + room.width : NOWHERE;
  north.constant = room ? -room.z : NOWHERE;
  south.constant = room ? room.z + room.depth : NOWHERE;
}
