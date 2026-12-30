// The Curtain: a sheet of pale gold light in every open doorway of a room on hold.

import * as THREE from 'three';

const HEIGHT = 2.05; // a little over the door that was there
const OPACITY = 0.35;

const VERTEX = /* glsl */ `
out vec2 vPlace;

void main() {
  // Metres across and up the sheet.
  vPlace = vec2(length(modelMatrix[0].xyz) * position.x, position.y * ${HEIGHT.toFixed(2)});
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;

uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;

in vec2 vPlace;
out vec4 fragColor;

void main() {
  float across = vPlace.x;
  float up = vPlace.y;
  // Folds that hang down and sway, and a glint that climbs across them.
  float sway = 0.35 * sin(up * 1.7 + uTime * 1.3);
  float fold = 0.5 + 0.5 * sin((across + sway * 0.25) * 15.0 + uTime * 0.5);
  float glint = pow(0.5 + 0.5 * sin(across * 1.6 + up * 2.6 - uTime * 2.2), 14.0);
  float hem = smoothstep(${(HEIGHT - 0.12).toFixed(2)}, ${HEIGHT.toFixed(2)}, up) + smoothstep(0.1, 0.0, up);
  float alpha = uOpacity * (0.65 + 0.7 * fold) + 0.1 * glint + 0.3 * hem;
  fragColor = vec4(uColor * (0.12 + 0.2 * fold + 0.5 * glint + 0.7 * hem), min(alpha, 0.8));
}
`;

export class CurtainView {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'Curtains';
    scene.add(this.group);
    this.geometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    this.material = new THREE.ShaderMaterial({
      name: 'Curtain',
      glslVersion: THREE.GLSL3,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uColor: { value: new THREE.Color(0xffdc90) },
        uOpacity: { value: OPACITY },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.sheets = new Map(); // door id -> its sheet
  }

  #hang({ id, x, z, width, orientation }) {
    const sheet = new THREE.Mesh(this.geometry, this.material);
    sheet.name = `Curtain:${id}`;
    sheet.position.set(x, 0, z);
    sheet.rotation.y = orientation === 'vertical' ? Math.PI / 2 : 0;
    sheet.scale.set(width, HEIGHT, 1);
    sheet.renderOrder = 3; // under the monsters' telegraphs and glows
    this.group.add(sheet);
    this.sheets.set(id, sheet);
  }

  /** Hang one in every doorway that has been opened of a room on hold, or live and still waiting for someone, and take down the rest. */
  sync(doors, rooms, time) {
    this.material.uniforms.uTime.value = time;
    const onHold = new Set(rooms.filter(({ state, barred }) => state === 'hold' || (state === 'live' && !barred)).map(({ id }) => id));
    for (const door of doors) {
      const wanted = onHold.has(door.roomId) && door.state !== 'closed' && door.state !== 'locked';
      if (wanted === this.sheets.has(door.id)) continue;
      if (wanted) this.#hang(door);
      else {
        this.group.remove(this.sheets.get(door.id));
        this.sheets.delete(door.id);
      }
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    this.sheets.clear();
  }
}
