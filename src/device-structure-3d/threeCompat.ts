import * as THREE from 'three';

const sharedResources = new WeakSet<object>();

export function markSharedThreeResource<T extends object>(resource: T): T {
  sharedResources.add(resource);
  return resource;
}

export function isSharedThreeResource(resource: object | null | undefined): boolean {
  return Boolean(resource && sharedResources.has(resource));
}

/**
 * Wide-version Three.js (>=0.152.0 <0.195.0) renderer output color space helper.
 * Supports modern `outputColorSpace = SRGBColorSpace` (r152+) and legacy `outputEncoding`.
 */
export function applyRendererOutputColorSpace(renderer: THREE.WebGLRenderer): void {
  const target = renderer as THREE.WebGLRenderer & {
    outputColorSpace?: string;
    outputEncoding?: number;
  };
  const threeRecord = THREE as unknown as Record<string, unknown>;
  const srgbSpace = threeRecord['SRGBColorSpace'];
  if (typeof srgbSpace === 'string' && 'outputColorSpace' in target) {
    target.outputColorSpace = srgbSpace;
    return;
  }
  const srgbEncoding = threeRecord['sRGBEncoding'];
  if (typeof srgbEncoding === 'number' && 'outputEncoding' in target) {
    target.outputEncoding = srgbEncoding;
  }
}

/**
 * Normalizes Three.js r152-r154 (`useLegacyLights = true` by default) to the modern
 * r155-r195+ physical light unit scale so ambient/directional light intensities render
 * with identical brightness across all supported Three.js versions.
 */
export function applyModernPhysicalLights(renderer: THREE.WebGLRenderer): void {
  const target = renderer as THREE.WebGLRenderer & {
    useLegacyLights?: boolean;
  };
  if ('useLegacyLights' in target && target.useLegacyLights === true) {
    target.useLegacyLights = false;
  }
}

/**
 * Wide-version Three.js (>=0.152.0 <0.195.0) sRGB texture color space helper.
 */
export function applyTextureSRGBColorSpace(texture: THREE.Texture): void {
  const target = texture as THREE.Texture & {
    colorSpace?: string;
    encoding?: number;
  };
  const threeRecord = THREE as unknown as Record<string, unknown>;
  const srgbSpace = threeRecord['SRGBColorSpace'];
  if (typeof srgbSpace === 'string' && 'colorSpace' in target) {
    target.colorSpace = srgbSpace;
    return;
  }
  const srgbEncoding = threeRecord['sRGBEncoding'];
  if (typeof srgbEncoding === 'number' && 'encoding' in target) {
    target.encoding = srgbEncoding;
  }
}

const MATERIAL_TEXTURE_SLOTS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'displacementMap',
  'emissiveMap',
  'envMap',
  'lightMap',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
  'specularMap',
] as const;

export function disposeThreeMaterial(material: THREE.Material): void {
  if (isSharedThreeResource(material)) return;
  const record = material as unknown as Record<string, unknown>;
  for (const slot of MATERIAL_TEXTURE_SLOTS) {
    const tex = record[slot];
    if (tex && typeof tex === 'object' && typeof (tex as THREE.Texture).dispose === 'function') {
      if (!isSharedThreeResource(tex)) {
        (tex as THREE.Texture).dispose();
      }
    }
  }
  material.dispose();
}

export function disposeThreeHierarchy(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const meshLike = obj as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (meshLike.geometry && !isSharedThreeResource(meshLike.geometry)) {
      meshLike.geometry.dispose();
    }
    if (meshLike.material) {
      if (Array.isArray(meshLike.material)) {
        for (const mat of meshLike.material) {
          disposeThreeMaterial(mat);
        }
      } else {
        disposeThreeMaterial(meshLike.material);
      }
    }
  });
}
