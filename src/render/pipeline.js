import * as THREE from 'three';
import { DEFAULT_VIEW_HEIGHT, IsoCamera } from './camera.js';
import { createPostPass } from './post.js';
import { ShaderShelf } from './shaderShelf.js';

export const TARGET_SCALE = 0.5;
export const MAX_TARGET_WIDTH = 1280;
export const MAX_TARGET_HEIGHT = 720;
export const MIN_TARGET_WIDTH = 160;
export const MIN_TARGET_HEIGHT = 90;
export const MAX_DEVICE_PIXEL_RATIO = 2;

/** How long to wait for shaders at most, should a driver never say. What is not ready by then is waited for as it is drawn. */
const PATIENCE_MS = 5000;
const POLL_MS = 10;

/** Which side of a shape casts its shadow, as the renderer has it. */
const SHADOW_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };

/**
 * The renderer draws shadows with a material of its own, which nobody can ask it to get ready. This adds to `standIns`
 * one shape for each kind of thing in the scene that casts one, in a material like it. They are never drawn, and stay:
 * a shader goes when the last material that has it does. `Shadow` is what the renderer has for a directional light, or
 * for a lantern.
 */
function addShadowStandIns(standIns, scene, Shadow = THREE.MeshDepthMaterial) {
  scene.traverse((object) => {
    if (!object.isMesh || !object.castShadow) return;
    for (const { map, side, shadowSide } of [object.material].flat()) {
      const from = shadowSide ?? SHADOW_SIDE[side];
      const name = [Boolean(object.isInstancedMesh), Boolean(object.instanceColor), Boolean(map), from].join();
      if (standIns.getObjectByName(name)) continue;
      const parts = [new THREE.BoxGeometry(), new Shadow({ map, side: from })];
      const standIn = object.isInstancedMesh ? new THREE.InstancedMesh(...parts, 1) : new THREE.Mesh(...parts);
      if (object.instanceColor) standIn.instanceColor = object.instanceColor;
      standIn.name = name;
      standIns.add(standIn);
    }
  });
}

/**
 * Owns the WebGL renderer and the fixed render graph:
 *
 *   scene -> half-resolution nearest-filtered HDR target (with depth texture)
 *         -> full-resolution post quad -> canvas
 *
 * HUD is a separate native-resolution 2D canvas stacked above the WebGL canvas.
 */
export class RenderPipeline {
  constructor({ canvas, hudCanvas, viewHeight = DEFAULT_VIEW_HEIGHT }) {
    if (!canvas) throw new Error('RenderPipeline requires a canvas');
    this.canvas = canvas;
    this.hudCanvas = hudCanvas || null;
    this.hudContext = this.hudCanvas ? this.hudCanvas.getContext('2d') : null;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      depth: true,
      stencil: false,
      powerPreference: 'high-performance',
    });
    this.renderer.autoClear = true;
    this.renderer.localClippingEnabled = true; // for roomEdges.js
    this.renderer.info.autoReset = false;
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0c12);
    this.isoCamera = new IsoCamera({ viewHeight });
    this.camera = this.isoCamera.camera;

    this.post = createPostPass();
    this.shadowStandIns = new THREE.Group();
    this.lanternStandIns = new THREE.Group();

    const supportsHalfFloat = this.renderer.extensions.has('EXT_color_buffer_half_float')
      || this.renderer.extensions.has('EXT_color_buffer_float');
    this.targetType = supportsHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;

    const depthTexture = new THREE.DepthTexture(1, 1);
    depthTexture.format = THREE.DepthFormat;
    depthTexture.type = THREE.UnsignedIntType;
    depthTexture.minFilter = THREE.NearestFilter;
    depthTexture.magFilter = THREE.NearestFilter;

    this.sceneTarget = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: this.targetType,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false,
      depthTexture,
    });
    this.sceneTarget.texture.name = 'FinePrintSceneTarget';
    this.sceneTarget.texture.generateMipmaps = false;
    this.sceneTarget.texture.minFilter = THREE.NearestFilter;
    this.sceneTarget.texture.magFilter = THREE.NearestFilter;

    this.post.setSource(this.sceneTarget.texture, this.sceneTarget.depthTexture);
    this.post.setDepthRange(this.camera.near, this.camera.far);

    this.cssWidth = 1;
    this.cssHeight = 1;
    this.dpr = 1;
    this.overlayDpr = 1;
    this.targetWidth = 1;
    this.targetHeight = 1;
    this.targetScale = TARGET_SCALE;
    this.lastStats = { drawCalls: 0, triangles: 0, points: 0, lines: 0 };

    this.shelf = new ShaderShelf({ renderer: this.renderer, scene: this.scene, ask: (object) => this.warm(object), shadows: () => this.#shadows() });
    // The graphics card was lost, and came back with nothing.
    canvas.addEventListener('webglcontextrestored', () => this.shelf.floorUp());

    this.resize();
  }

  resize() {
    const width = Math.max(1, window.innerWidth || 1);
    const height = Math.max(1, window.innerHeight || 1);
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), MAX_DEVICE_PIXEL_RATIO);
    this.cssWidth = width;
    this.cssHeight = height;
    this.dpr = dpr;

    // Final canvas is native-resolution (capped DPR); the scene is rendered at
    // about half CSS resolution for the crafted chunky pixel look.
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);

    const targetWidth = Math.max(
      MIN_TARGET_WIDTH,
      Math.min(MAX_TARGET_WIDTH, Math.round(width * TARGET_SCALE)),
    );
    const targetHeight = Math.max(
      MIN_TARGET_HEIGHT,
      Math.min(MAX_TARGET_HEIGHT, Math.round(height * TARGET_SCALE)),
    );
    this.targetWidth = targetWidth;
    this.targetHeight = targetHeight;
    this.targetScale = targetWidth / width;
    this.sceneTarget.setSize(targetWidth, targetHeight);
    this.post.setSize(targetWidth, targetHeight);
    this.post.setAspect(width / height);
    this.post.setSource(this.sceneTarget.texture, this.sceneTarget.depthTexture);
    this.isoCamera.setViewport(width, height);

    if (this.hudCanvas) {
      this.overlayDpr = dpr;
      this.hudCanvas.width = Math.max(1, Math.round(width * dpr));
      this.hudCanvas.height = Math.max(1, Math.round(height * dpr));
      if (this.hudContext) {
        this.hudContext.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.hudContext.clearRect(0, 0, width, height);
      }
    }

    return this.getInfo();
  }

  /** How many metres of height the screen shows. */
  setViewHeight(viewHeight) {
    this.isoCamera.viewHeight = viewHeight;
    this.isoCamera.setViewport(this.cssWidth, this.cssHeight);
  }

  /** Ask for the shaders the scene needs as it stands, without waiting for them. */
  warm(object = this.scene) { // or one thing, as the scene would light it
    this.renderer.setRenderTarget(this.sceneTarget); // what is drawn to is part of a shader
    try {
      this.renderer.compile(object, this.camera, this.scene);
    } finally {
      this.renderer.setRenderTarget(null);
    }
  }

  /** Draw the scene once where nobody sees it: some of a shader is only made as it is first drawn with. */
  drawUnseen() {
    this.renderer.setRenderTarget(this.sceneTarget);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
  }

  /** The same for what is thrown in a fight, whose material is made as it is thrown. */
  warmForAFight() {
    this.thrown ??= new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ flatShading: true }));
    this.renderer.setRenderTarget(this.sceneTarget);
    this.renderer.compile(this.thrown, this.camera, this.scene);
    this.renderer.setRenderTarget(null);
  }

  /** A stand-in for all that casts a shadow, by the house lights and by the lantern of a dark room. */
  #shadows() {
    addShadowStandIns(this.shadowStandIns, this.scene);
    addShadowStandIns(this.lanternStandIns, this.scene, THREE.MeshDistanceMaterial);
    return { house: this.shadowStandIns, lantern: this.lanternStandIns };
  }

  /**
   * Ask for every shader the scene needs as it stands, all at once: they are built side by side and in the
   * background. One first asked for as it is drawn stops the page until it is built, and so does the next.
   * Gives a promise that is kept when they are ready, or null if there is nothing to wait for. Whatever goes
   * wrong here, the floor is drawn all the same: it asks for whatever it lacks.
   */
  prepare() {
    const { renderer, scene, camera, post } = this;
    const gl = renderer.getContext();
    // Without this the browser cannot say when one is ready, and asking early would only move the wait.
    if (gl.isContextLost() || !renderer.extensions.has('KHR_parallel_shader_compile')) return null;
    try {
      addShadowStandIns(this.shadowStandIns, scene);
      renderer.setRenderTarget(this.sceneTarget); // what is drawn to is part of a shader
      renderer.compile(scene, camera);
      renderer.compile(this.shadowStandIns, camera, scene);
      renderer.setRenderTarget(null);
      renderer.compile(post.scene, post.camera);
    } catch (error) {
      console.warn('The shaders could not be asked for ahead.', error);
      renderer.setRenderTarget(null);
      return null;
    }

    const isReady = () => {
      try {
        return gl.isContextLost() || renderer.info.programs.every((shader) => shader.isReady());
      } catch {
        return true; // it cannot say
      }
    };
    if (isReady()) return null;
    const until = performance.now() + PATIENCE_MS;
    return new Promise((resolve) => {
      const look = () => {
        if (isReady() || performance.now() > until) resolve();
        else setTimeout(look, POLL_MS);
      };
      setTimeout(look, POLL_MS);
    });
  }

  render(time = 0) {
    this.renderer.info.reset();

    this.renderer.setRenderTarget(this.sceneTarget);
    this.renderer.render(this.scene, this.camera);

    this.renderer.setRenderTarget(null);
    this.post.setTime(time);
    this.renderer.render(this.post.scene, this.post.camera);

    this.lastStats = {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      points: this.renderer.info.render.points,
      lines: this.renderer.info.render.lines,
    };
    this.shelf.frameDrawn();
  }

  setPostTuning(options = {}) {
    return this.post.setTuning(options);
  }

  setFocusScreenY(y) {
    this.post.setFocusY(y);
  }

  getInfo() {
    return {
      renderer: 'webgl2',
      cssWidth: this.cssWidth,
      cssHeight: this.cssHeight,
      dpr: this.dpr,
      pixelRatio: this.dpr,
      canvasWidth: this.canvas.width,
      canvasHeight: this.canvas.height,
      overlayWidth: this.hudCanvas ? this.hudCanvas.width : 0,
      overlayHeight: this.hudCanvas ? this.hudCanvas.height : 0,
      targetWidth: this.targetWidth,
      targetHeight: this.targetHeight,
      targetScale: Number(this.targetScale.toFixed(4)),
      targetType: this.targetType === THREE.HalfFloatType ? 'half-float' : 'unsigned-byte',
      targetMinFilter: this.sceneTarget.texture.minFilter === THREE.NearestFilter ? 'nearest' : 'other',
      targetMagFilter: this.sceneTarget.texture.magFilter === THREE.NearestFilter ? 'nearest' : 'other',
      hasDepthTexture: Boolean(this.sceneTarget.depthTexture),
      hasPostPass: Boolean(this.post?.mesh),
      shadowMapEnabled: this.renderer.shadowMap.enabled,
      post: this.post.getInfo(),
      camera: this.isoCamera.info(),
      stats: { ...this.lastStats },
      shadersAhead: this.shelf.left, // still to be built
    };
  }
}
