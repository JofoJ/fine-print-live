import * as THREE from 'three';

// Classic three-quarter isometric direction: 45 degrees around Y, ~43 degrees
// above the horizon. Orthographic projection keeps it a true isometric view.
export const ISO_DIRECTION = Object.freeze({ x: 12, y: 16, z: 12 });
export const DEFAULT_VIEW_HEIGHT = 11.2;
/** Out of doors there is more to see, and further to walk to it. */
export const OUTDOORS_VIEW_HEIGHT = 12.8;

export class IsoCamera {
  constructor({ viewHeight = DEFAULT_VIEW_HEIGHT } = {}) {
    this.viewHeight = viewHeight;
    this.target = new THREE.Vector3(0, 0.8, 0);
    this.offset = new THREE.Vector3(ISO_DIRECTION.x, ISO_DIRECTION.y, ISO_DIRECTION.z);
    this.aspect = 1;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
    this.camera.name = 'IsoCamera';
    this.camera.position.copy(this.target).add(this.offset);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }

  setViewport(width, height) {
    this.aspect = Math.max(1, width) / Math.max(1, height);
    const halfHeight = this.viewHeight / 2;
    const halfWidth = halfHeight * this.aspect;
    this.camera.left = -halfWidth;
    this.camera.right = halfWidth;
    this.camera.top = halfHeight;
    this.camera.bottom = -halfHeight;
    this.camera.updateProjectionMatrix();
  }

  setTarget(x, y, z) {
    this.target.set(x, y, z);
    this.camera.position.copy(this.target).add(this.offset);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }

  info() {
    const horizontal = Math.hypot(this.offset.x, this.offset.z);
    return {
      type: this.camera.type,
      projection: 'orthographic',
      viewHeight: this.viewHeight,
      aspect: this.aspect,
      azimuthDeg: (Math.atan2(this.offset.x, this.offset.z) * 180) / Math.PI,
      elevationDeg: (Math.atan2(this.offset.y, horizontal) * 180) / Math.PI,
      target: this.target.toArray(),
    };
  }
}
