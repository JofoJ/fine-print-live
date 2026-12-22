import * as THREE from 'three';

// Matte material definitions. Texture keys end in "Key" and are resolved
// against the procedural texture library. Shared instances are cached so the
// static room builder can merge geometry by material.

const BASE_MESH_DEFINITIONS = Object.freeze({
  stoneWall: {
    mapKey: 'stoneWall',
    bumpMapKey: 'stoneWallBump',
    bumpScale: 0.08,
    roughness: 0.96,
    metalness: 0,
  },
  flagstone: {
    mapKey: 'flagstone',
    bumpMapKey: 'flagstoneBump',
    bumpScale: 0.06,
    roughness: 0.93,
    metalness: 0,
  },
  wood: {
    mapKey: 'wood',
    bumpMapKey: 'woodBump',
    bumpScale: 0.035,
    roughness: 0.9,
    metalness: 0,
  },
  iron: {
    mapKey: 'iron',
    bumpMapKey: 'ironBump',
    bumpScale: 0.03,
    roughness: 0.64,
    metalness: 0.42,
    color: 0xb4bac4,
  },
  cloth: {
    mapKey: 'cloth',
    bumpMapKey: 'clothBump',
    bumpScale: 0.02,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
  },
  cloak: {
    mapKey: 'cloakCloth',
    bumpMapKey: 'cloakClothBump',
    bumpScale: 0.025,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
  },
  steel: {
    mapKey: 'iron',
    bumpMapKey: 'ironBump',
    bumpScale: 0.02,
    roughness: 0.5,
    metalness: 0.52,
    color: 0xd0d6e0,
  },
  blade: { color: 0xd6dde8, roughness: 0.34, metalness: 0.68 },
  skin: { color: 0xb98a68, roughness: 0.86, metalness: 0 },
  leatherDark: { color: 0x2e251e, roughness: 0.94, metalness: 0 },
  goo: { color: 0x6f9f48, roughness: 0.42, metalness: 0, emissive: 0x16280c, emissiveIntensity: 0.5 },
  potion: { color: 0xb43a3a, roughness: 0.4, metalness: 0, emissive: 0x3a0b0b, emissiveIntensity: 0.7 },
  puddle: {
    mapKey: 'puddle',
    roughness: 0.16,
    metalness: 0.32,
    color: 0x9db3d2,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  },
  bone: { color: 0xc8bda2, roughness: 0.92, metalness: 0 },
  gold: { color: 0xd8a23c, roughness: 0.42, metalness: 0.55 },
  leather: { color: 0x4c3728, roughness: 0.88, metalness: 0 },
  stoneDark: { color: 0x333740, roughness: 0.96, metalness: 0 },
  stoneLight: { color: 0x6d6a64, roughness: 0.94, metalness: 0 },
});

function tintedMesh(baseName, color) {
  return { ...BASE_MESH_DEFINITIONS[baseName], color };
}

export const MESH_DEFINITIONS = Object.freeze({
  ...BASE_MESH_DEFINITIONS,
  stoneWallFlooded: tintedMesh('stoneWall', 0xcfe0ee),
  stoneLightFlooded: tintedMesh('stoneLight', 0x9bb6ce),
  flagstoneFlooded: tintedMesh('flagstone', 0xbcd0e2),
  stoneWallCrypt: tintedMesh('stoneWall', 0xded9c2),
  stoneLightCrypt: tintedMesh('stoneLight', 0xa6a188),
  flagstoneCrypt: tintedMesh('flagstone', 0xcfc8b0),
  stoneWallForge: tintedMesh('stoneWall', 0xdcbca6),
  stoneLightForge: tintedMesh('stoneLight', 0xa47e68),
  flagstoneForge: tintedMesh('flagstone', 0xccae98),
});

const BASE_BASIC_DEFINITIONS = Object.freeze({
  rune: {
    mapKey: 'runeSigil',
    color: 0x9fc6ff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  },
  moon: { color: 0x9cc4f2, toneMapped: false, transparent: true, opacity: 0.72 },
  flameCore: { color: 0xfff0c2, toneMapped: false },
  shrineGlow: { color: 0x6fb0ff, toneMapped: false },
  emberForge: { color: 0xff7a2a, toneMapped: false },
  cobweb: {
    mapKey: 'cobweb',
    color: 0xa9b7c9,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  },
});

export const BASIC_DEFINITIONS = Object.freeze({
  ...BASE_BASIC_DEFINITIONS,
  moonPool: {
    mapKey: 'glint',
    color: 0x9cc4f2,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  },
  forgePool: {
    mapKey: 'glint',
    color: 0xff7a2a,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  },
  runeCrypt: {
    mapKey: 'runeSigil',
    color: 0x8ff0d2,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  },
});

export const SPRITE_DEFINITIONS = Object.freeze({
  flame: {
    mapKey: 'flame',
    color: 0xffd9a6,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 0.95,
  },
  glint: {
    mapKey: 'glint',
    color: 0xffd28a,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  },
  ember: {
    mapKey: 'ember',
    color: 0xffb060,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  },
});

function resolveParams(definition, textures) {
  const params = {};
  for (const [key, value] of Object.entries(definition)) {
    if (key === 'mapKey') {
      params.map = textures[value];
    } else if (key.endsWith('MapKey')) {
      params[`${key.slice(0, -6)}Map`] = textures[value];
    } else if (key.endsWith('Key')) {
      params[key.slice(0, -3)] = textures[value];
    } else {
      params[key] = value;
    }
  }
  return params;
}

/**
 * @param {{textures: Record<string, THREE.Texture>}} textureLibrary
 */
export function createMaterialLibrary(textureLibrary) {
  const textures = textureLibrary?.textures ?? textureLibrary ?? {};
  const cache = new Map();
  let disposed = false;

  function makeCached(kind, name, definitions, MaterialClass) {
    const cacheKey = `${kind}:${name}`;
    const existing = cache.get(cacheKey);
    if (existing) return existing;

    const definition = definitions[name];
    if (!definition) throw new Error(`Unknown ${kind} material: ${name}`);
    const material = new MaterialClass(resolveParams(definition, textures));
    material.name = cacheKey;
    material.userData.matte = kind === 'mesh';
    material.userData.cacheKey = cacheKey;
    cache.set(cacheKey, material);
    return material;
  }

  return {
    get(name) {
      return makeCached('mesh', name, MESH_DEFINITIONS, THREE.MeshStandardMaterial);
    },
    getBasic(name) {
      return makeCached('basic', name, BASIC_DEFINITIONS, THREE.MeshBasicMaterial);
    },
    getSprite(name) {
      return makeCached('sprite', name, SPRITE_DEFINITIONS, THREE.SpriteMaterial);
    },
    has(name) {
      return cache.has(`mesh:${name}`) || cache.has(`basic:${name}`) || cache.has(`sprite:${name}`);
    },
    get size() {
      return cache.size;
    },
    dispose() {
      for (const material of cache.values()) material.dispose();
      cache.clear();
      disposed = true;
    },
    get disposed() {
      return disposed;
    },
  };
}
