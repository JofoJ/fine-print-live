// The contestant on the screens: the model turning on New Contestant, and the
// portraits on Contestants on File. It has a small renderer of its own: the
// floor's is not made until the floor is.

import * as THREE from 'three';
import { fullLook } from '../game/looks.js';
import { ContestantRig } from '../render/contestantRig.js';
import { createMaterialLibrary } from '../render/materials.js';
import { createKitTextures } from '../render/textures.js';
import { el } from './dom.js';
import { NOT_YET } from './faces.js';

/** On New Contestant, in CSS pixels. */
const DEFAULT_SIZE = Object.freeze({ width: 220, height: 300 });
const TURN_SPEED = 0.6; // radians a second
/** Three-quarters on, to the side that keeps the raised torch clear of the face and the ears. */
const FIRST_FACING = -Math.PI / 4;
/** How much of the world the canvas is high. The sword of the roundest build turns just inside its sides. */
const VIEW_HEIGHT = 2.86;
const VIEW_MIDDLE = 1.02;
/** The camera looks a little down. */
const CAMERA_TILT = 0.2;
/** All that a contestant is made of, whatever its look, race, garb and weapon, takes the shader of one of these. */
const ONE_OF_EACH = Object.freeze(['iron', 'blade']);
/** How long to wait for the shaders at most, should a driver never say. After that they are waited for as they are drawn. */
const PATIENCE_MS = 5000;

function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xc6cbd8, 0x5a5660, 2.1));
  const key = new THREE.DirectionalLight(0xffe6c4, 3);
  key.position.set(-3, 4, 6);
  scene.add(key);
}

/** Fills the picture with this much of the world, its middle `y` up. */
function frame(camera, { y, width, height }) {
  Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 });
  camera.position.set(0, y + Math.sin(CAMERA_TILT) * 10, Math.cos(CAMERA_TILT) * 10);
  camera.lookAt(0, y, 0);
  camera.updateProjectionMatrix();
}

/** The square round the head and shoulders, and whatever grows or sits on the head. */
function headAndShoulders(rig) {
  rig.group.updateWorldMatrix(true, true);
  const box = new THREE.Box3();
  for (const part of Object.values(rig.parts)) {
    for (const mount of part.children) if (mount.limb === rig.head) box.expandByObject(mount);
  }
  const shoulders = rig.height * 0.6;
  const size = Math.max(box.max.y - shoulders, box.max.x * 2, -box.min.x * 2) * 1.06;
  return { y: (shoulders + box.max.y) / 2, width: size, height: size };
}

/**
 * Asks for the shaders of a contestant, side by side and in the background, and gives whether there is anything
 * to wait for. Not where the browser cannot say when one is ready, and not if this goes wrong: whatever is
 * missing is built as it is first drawn.
 */
function askForShaders(renderer, { materials, scene, camera }) {
  if (renderer.getContext().isContextLost() || !renderer.extensions.has('KHR_parallel_shader_compile')) return false;
  const box = new THREE.BoxGeometry();
  const kinds = new THREE.Group().add(...ONE_OF_EACH.map((name) => new THREE.Mesh(box, materials.get(name))));
  try {
    renderer.compile(kinds, camera, scene);
    return true;
  } catch (error) {
    console.warn('The shaders could not be asked for ahead.', error);
    return false;
  }
}

/**
 * `width` and `height` are the canvas's, in CSS pixels; the model fills the same share of any height.
 * Null when a WebGL context cannot be made. Otherwise:
 *   canvas                         shows the model once it is in the page and its shaders are built
 *   show({ look, race, wearing })  the model to turn; `race` is null for none picked. `wearing` is the
 *                                  { sheet, derived } that dresses it, if it has a weapon or a class to show
 *   portrait({ look, race, wearing }, size) a PNG data URL of the head and shoulders, `size` CSS pixels square,
 *                                  or '' while the graphics card is lost and once this is disposed of
 *   face(who)                      the portrait for `faceOf`, which is NOT_YET while the shaders are being built.
 *                                  `portrait` does not wait for them, and may stop the page
 *   dispose()                      gives everything back, the context too
 */
export function createModelPreview({ width, height } = DEFAULT_SIZE) {
  const canvas = el('canvas', { 'aria-hidden': 'true', data: { ui: 'preview' } });
  // Asked for here because the renderer reports a refusal as an error.
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return null;

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height, false);

  const textures = createKitTextures();
  const materials = createMaterialLibrary(textures);
  const scene = new THREE.Scene();
  addLights(scene);
  const camera = new THREE.OrthographicCamera();
  const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let shown = null; // the rig on show
  let facing = FIRST_FACING;
  let turnSpeed = TURN_SPEED;
  let request = 0;
  let lastTime = null;
  let disposed = false;

  // A shader first asked for as it is drawn stops the page until it is built. So they are asked for here, and nobody
  // is drawn before they are there: the words and the buttons do not wait for the model.
  let ready = !askForShaders(renderer, { materials, scene, camera });
  const until = performance.now() + PATIENCE_MS;
  function isReady() {
    ready ||= disposed || context.isContextLost() || performance.now() > until
      || renderer.info.programs.every((shader) => shader.isReady());
    return ready;
  }

  function drawShown() {
    shown.update(0, 0, { facing });
    frame(camera, { y: VIEW_MIDDLE, width: VIEW_HEIGHT * (width / height), height: VIEW_HEIGHT });
    renderer.render(scene, camera);
  }

  /** Runs while the canvas is in the page. A model that stands still is drawn once. */
  function tick(time) {
    request = 0;
    if (!canvas.isConnected) return;
    if (!isReady()) {
      request = requestAnimationFrame(tick);
      return;
    }
    if (lessMotion.matches) {
      facing = FIRST_FACING;
    } else {
      facing += turnSpeed * Math.min(0.1, (time - (lastTime ?? time)) / 1000);
      request = requestAnimationFrame(tick);
    }
    lastTime = time;
    drawShown();
  }

  return {
    canvas,

    show({ look, race, wearing = null }) {
      canvas.dataset.look = JSON.stringify(fullLook(look));
      canvas.dataset.race = race ?? '';
      if (shown) {
        shown.setAppearance({ look, race });
      } else {
        shown = new ContestantRig(materials, { look, race });
        scene.add(shown.group);
      }
      if (wearing) shown.wear(wearing);
      if (request === 0) { // the screen has just opened, or the model stands still
        facing = FIRST_FACING;
        lastTime = null;
        request = requestAnimationFrame(tick);
      }
    },

    /** Turn this many times as fast. */
    spin(times) {
      turnSpeed = TURN_SPEED * times;
    },

    /** Drawn on the same canvas and read before the page can paint it; then the canvas is as it was. */
    portrait({ look, race, wearing = null }, size = 96) {
      if (disposed) return '';
      const sitter = new ContestantRig(materials, { look, race });
      if (wearing) sitter.wear(wearing);
      try {
        sitter.update(0, 0, { facing: 0 });
        sitter.torchArm.rotation.x = Math.PI; // lowered: held up, it hides an ear or an antenna
        scene.add(sitter.group);
        if (shown) shown.group.visible = false;
        renderer.setSize(size, size, false);
        frame(camera, headAndShoulders(sitter));
        renderer.render(scene, camera);
        const address = canvas.toDataURL('image/png');
        return context.isContextLost() ? '' : address; // Lost, it gives an empty picture.
      } finally {
        // Also when the picture failed, or the sitter would stand in every one after it.
        sitter.dispose();
        renderer.setSize(width, height, false);
        if (shown) shown.group.visible = true;
        if (shown && canvas.isConnected) drawShown();
      }
    },

    face(who) {
      return isReady() ? this.portrait(who) : NOT_YET;
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(request);
      shown?.dispose();
      materials.dispose();
      textures.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
