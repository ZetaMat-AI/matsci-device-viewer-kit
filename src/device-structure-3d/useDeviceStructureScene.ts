import { useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  applyModernPhysicalLights,
  applyRendererOutputColorSpace,
  applyTextureSRGBColorSpace,
  disposeThreeHierarchy,
} from './threeCompat';
import type {
  DeviceStructureHoverTarget,
  DeviceStructureLayerPatternSpec,
  DeviceStructureLayerRegionSpec,
  DeviceStructureLayerSpec,
} from './types';

export type DeviceStructureSceneParams = {
  layers: readonly DeviceStructureLayerSpec[];
  expanded: boolean;
  selectedLayerId: string | null;
  resetSignal: number;
  frustumHalfHeight: number;
  /** @deprecated 外置 hover tooltip 已关闭，仅保留字段兼容旧调用方。 */
  showLayerLabels?: boolean;
  themeMode?: 'light' | 'dark';
  onSelectLayerId?: (id: string | null) => void;
  onHoverLayerId?: (id: string | null) => void;
  onHoverTarget?: (target: DeviceStructureHoverTarget | null) => void;
  onSceneReady?: () => void;
};

type LayerRuntime = {
  mesh: THREE.Mesh;
  spec: DeviceStructureLayerSpec;
  yNormal: number;
  yExpanded: number;
  sideHighlight: THREE.LineSegments;
  sideOverlay: THREE.Group;
};

type LayerRootMesh = THREE.Mesh & {
  userData: THREE.Mesh['userData'] & {
    specId?: string;
    regionId?: string;
    regionLabel?: string;
    edges?: THREE.LineSegments;
    regionLayout?: 'continuous' | 'separated';
    regionMeshes?: THREE.Mesh[];
    regionMaterials?: THREE.MeshStandardMaterial[];
    regionOutlines?: THREE.LineSegments[];
    hasSeparatedRegions?: boolean;
    suppressSelectedOutline?: boolean;
  };
};

type Runtime = {
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  renderer: THREE.WebGLRenderer;
  controls: OrbitControls;
  layersGroup: THREE.Group;
  referenceGroup: THREE.Group;
  layerRuntimes: LayerRuntime[];
  frustumHalfHeight: number;
  referenceFloorYNormal: number;
  referenceFloorYExpanded: number;
  render: () => void;
  renderState: { id: number | null };
  interaction: {
    hoveredMesh: THREE.Mesh | null;
    selectedMesh: THREE.Mesh | null;
  };
  onResize: () => void;
  onPointerMove: (event: PointerEvent) => void;
  onPointerDown: (event: PointerEvent) => void;
  onPointerUp: (event: PointerEvent) => void;
  onControlsChange: () => void;
  resizeObserver: ResizeObserver | null;
  introObserver: IntersectionObserver | null;
  introAnimating: boolean;
  skipNextLayoutEffect: boolean;
};

function disposeRuntime(rt: Runtime) {
  if (rt.renderState.id !== null) {
    cancelAnimationFrame(rt.renderState.id);
  }
  const canvas = rt.renderer.domElement;
  canvas.removeEventListener('pointermove', rt.onPointerMove);
  canvas.removeEventListener('pointerdown', rt.onPointerDown);
  canvas.removeEventListener('pointerup', rt.onPointerUp);
  rt.controls.removeEventListener('change', rt.onControlsChange);
  rt.resizeObserver?.disconnect();
  rt.introObserver?.disconnect();

  rt.controls.dispose();
  rt.renderer.dispose();
  killTweensOf(rt.camera.position);
  killTweensOf(rt.referenceGroup.position);

  disposeObjectResources(rt.referenceGroup);

  rt.layerRuntimes.forEach(({ mesh }) => {
    killTweensOf(mesh.position);
    killTweensOf(mesh.scale);
    disposeThreeHierarchy(mesh);
  });

  if (canvas.parentElement) {
    canvas.parentElement.removeChild(canvas);
  }
}

const LAYER_BOX_WIDTH = 3.65;
const LAYER_BOX_DEPTH = 3.65;
const LAYER_STACK_SCALE = 1.16;
const LAYER_CORNER_RADIUS = 0.12;
const MIN_LAYER_THICKNESS = 0.052;
const MAX_LAYER_THICKNESS = 0.16;
const DEFAULT_CAMERA_POSITION = { x: 7.4, y: 5.35, z: 7.7 };
const DEFAULT_CAMERA_TARGET = { x: 0, y: 0.28, z: 0 };
const MIN_POLAR_ANGLE = THREE.MathUtils.degToRad(8);
const MAX_POLAR_ANGLE = THREE.MathUtils.degToRad(172);
const SHOWCASE_ROTATION_Y = 0;
const CANVAS_TEXTURE_ANISOTROPY = 16;
const SURFACE_LABEL_WIDTH = 2.95;
const SURFACE_LABEL_DEPTH = 1.34;
const SURFACE_LABEL_TEXTURE_WIDTH = 2048;
const SURFACE_LABEL_TEXTURE_HEIGHT = 1024;
const ACTIVE_LAYER_COLOR = 0xffffff;
const INTRO_WIPE_START_SCALE_X = 0.018;
const LAYER_RENDER_ORDER_STEP = 8;
const LAYER_OUTLINE_RENDER_ORDER_OFFSET = 2;
const SURFACE_LABEL_RENDER_ORDER_OFFSET = 4;
const PARTICLE_RENDER_ORDER_OFFSET = 3;
const EMITTER_GLOW_RENDER_ORDER_OFFSET = 6;
const SELECTED_LAYER_DRAWER_OFFSET = { x: 3.05, z: 3.05 };
const SELECTED_LAYER_DRAWER_LIFT = 0;
const SELECTED_LAYER_DRAWER_DURATION = 0.38;
const UNSELECTED_LAYER_DRAWER_DURATION = 0.28;
const REFERENCE_GRID_SIZE = 10.8;
const REFERENCE_GRID_DIVISIONS = 24;
const REFERENCE_FLOOR_PADDING = 0.32;
const REGION_STACK_EXPANDED_GAP_SCALE = 0.88;
const DISTINCT_LAYER_FALLBACK_HUES = [210, 158, 32, 276, 4, 186, 108, 330, 246, 72, 12, 138];

function hashString(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededUnit(seed: number, salt: number) {
  let value = (seed + Math.imul(salt + 1, 0x9e3779b9)) >>> 0;
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  return ((value >>> 0) % 10000) / 10000;
}

function getDistinctLayerFallbackColor(
  spec: DeviceStructureLayerSpec,
  index: number,
  used: Set<number>,
) {
  const seed = hashString(`${spec.id}:${spec.name}`);
  const hueOffset = seed % DISTINCT_LAYER_FALLBACK_HUES.length;

  for (let attempt = 0; attempt < 360; attempt += 1) {
    const hue =
      attempt < DISTINCT_LAYER_FALLBACK_HUES.length
        ? (DISTINCT_LAYER_FALLBACK_HUES[
            (hueOffset + index + attempt) % DISTINCT_LAYER_FALLBACK_HUES.length
          ] ?? 210)
        : (seed + index * 137.508 + attempt * 29.17) % 360;
    const color = new THREE.Color().setHSL(hue / 360, 0.66, 0.52).getHex();
    if (!used.has(color)) return color;
  }

  return new THREE.Color().setHSL(((seed + index) % 360) / 360, 0.66, 0.52).getHex();
}

function resolveDistinctLayerSpecs(layers: readonly DeviceStructureLayerSpec[]) {
  const used = new Set<number>();

  return layers.map((spec, index) => {
    const requestedColor = Number.isFinite(spec.displayColor)
      ? spec.displayColor & 0xffffff
      : 0x64748b;
    const resolvedColor = used.has(requestedColor)
      ? getDistinctLayerFallbackColor(spec, index, used)
      : requestedColor;

    used.add(resolvedColor);
    return {
      ...spec,
      displayColor: resolvedColor,
      regions: spec.regions?.map((region) => ({
        ...region,
        // Region colors that only mirror the layer fallback should follow its resolved color.
        displayColor: region.displayColor === requestedColor ? resolvedColor : region.displayColor,
      })),
      pattern:
        spec.pattern?.displayColor === requestedColor
          ? { ...spec.pattern, displayColor: resolvedColor }
          : spec.pattern,
    };
  });
}

type NativeTweenTarget = { x: number; y: number; z: number };
type NativeTweenAxis = keyof NativeTweenTarget;
type NativeTweenEase = 'power2.inOut' | 'power3.out';
type NativeTween = {
  frameId: number | null;
  cancelled: boolean;
};

const activeTweens = new WeakMap<NativeTweenTarget, Set<NativeTween>>();

function easePower2InOut(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

function easePower3Out(t: number) {
  return 1 - (1 - t) ** 3;
}

function getNativeEase(ease: NativeTweenEase = 'power2.inOut') {
  if (ease === 'power3.out') return easePower3Out;
  return easePower2InOut;
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function killTweensOf(target: NativeTweenTarget) {
  const tweens = activeTweens.get(target);
  if (!tweens) return;

  tweens.forEach((tween) => {
    tween.cancelled = true;
    if (tween.frameId !== null) {
      cancelAnimationFrame(tween.frameId);
    }
  });
  activeTweens.delete(target);
}

function disposeMaterial(material: THREE.Material | THREE.Material[]) {
  if (Array.isArray(material)) {
    material.forEach((mat) => disposeMaterial(mat));
    return;
  }

  const maybeTexturedMaterial = material as THREE.Material & {
    map?: THREE.Texture | null;
  };
  maybeTexturedMaterial.map?.dispose();
  material.dispose();
}

function disposeObjectResources(object: THREE.Object3D) {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
      child.geometry.dispose();
      disposeMaterial(child.material);
    }

    if (child instanceof THREE.Sprite) {
      disposeMaterial(child.material);
    }
  });
}

function animateVector3(
  target: NativeTweenTarget,
  to: Partial<NativeTweenTarget>,
  options: {
    duration: number;
    delay?: number;
    ease?: NativeTweenEase;
    onStart?: () => void;
    onUpdate?: () => void;
    onComplete?: () => void;
  },
) {
  const axes = (['x', 'y', 'z'] as NativeTweenAxis[]).filter(
    (axis) => typeof to[axis] === 'number',
  );
  if (axes.length === 0) return;

  const tween: NativeTween = { frameId: null, cancelled: false };
  const tweens = activeTweens.get(target) ?? new Set<NativeTween>();
  tweens.add(tween);
  activeTweens.set(target, tweens);

  const reduceMotion = prefersReducedMotion();
  const durationMs = reduceMotion ? 0 : Math.max(0, options.duration * 1000);
  const delayMs = reduceMotion ? 0 : Math.max(0, (options.delay ?? 0) * 1000);
  const ease = getNativeEase(options.ease);
  const startAt = performance.now() + delayMs;
  const startValues: Partial<NativeTweenTarget> = {};
  let started = false;

  const cleanup = () => {
    tweens.delete(tween);
    if (tweens.size === 0) {
      activeTweens.delete(target);
    }
  };

  const tick = (now: number) => {
    if (tween.cancelled) {
      cleanup();
      return;
    }

    if (now < startAt) {
      tween.frameId = requestAnimationFrame(tick);
      return;
    }

    if (!started) {
      started = true;
      axes.forEach((axis) => {
        startValues[axis] = target[axis];
      });
      options.onStart?.();
    }

    const progress = durationMs === 0 ? 1 : Math.min((now - startAt) / durationMs, 1);
    const easedProgress = ease(progress);
    axes.forEach((axis) => {
      const from = startValues[axis] ?? target[axis];
      const next = to[axis];
      if (typeof next === 'number') {
        target[axis] = from + (next - from) * easedProgress;
      }
    });
    options.onUpdate?.();

    if (progress >= 1) {
      axes.forEach((axis) => {
        const next = to[axis];
        if (typeof next === 'number') {
          target[axis] = next;
        }
      });
      options.onComplete?.();
      cleanup();
      return;
    }

    tween.frameId = requestAnimationFrame(tick);
  };

  tween.frameId = requestAnimationFrame(tick);
}

function getSceneCenterX(width: number) {
  return width > 768 ? 0.18 : 0;
}

function truncateCanvasText(text: string, maxLength: number) {
  const normalized = text.trim();
  return normalized.length > maxLength ? `${normalized.slice(0, maxLength - 1)}…` : normalized;
}

function truncateCanvasTextToWidth(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;

  let low = 0;
  let high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const candidate = `${text.slice(0, mid)}…`;
    if (ctx.measureText(candidate).width <= maxWidth) low = mid;
    else high = mid - 1;
  }
  return `${text.slice(0, low)}…`;
}

function drawFittedCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  options: {
    weight: number;
    maxSize: number;
    minSize: number;
    family: string;
  },
) {
  for (let size = options.maxSize; size >= options.minSize; size -= 2) {
    ctx.font = `${options.weight} ${size}px ${options.family}`;
    if (ctx.measureText(text).width <= maxWidth) {
      ctx.fillText(text, x, y);
      return;
    }
  }

  ctx.font = `${options.weight} ${options.minSize}px ${options.family}`;
  ctx.fillText(truncateCanvasTextToWidth(ctx, text, maxWidth), x, y);
}

function drawCanvasRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function configureCanvasTexture(texture: THREE.CanvasTexture) {
  applyTextureSRGBColorSpace(texture);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = CANVAS_TEXTURE_ANISOTROPY;
  texture.needsUpdate = true;
}

function getLayerVisualThickness(
  segmentHeight: number,
  minSegmentHeight: number,
  maxSegmentHeight: number,
) {
  if (maxSegmentHeight <= minSegmentHeight) {
    return (MIN_LAYER_THICKNESS + MAX_LAYER_THICKNESS) / 2;
  }
  const ratio = THREE.MathUtils.clamp(
    (segmentHeight - minSegmentHeight) / (maxSegmentHeight - minSegmentHeight),
    0,
    1,
  );
  return THREE.MathUtils.lerp(MIN_LAYER_THICKNESS, MAX_LAYER_THICKNESS, ratio);
}

function drawRoundedShapePath(path: THREE.Path, width: number, depth: number) {
  const x = width / 2;
  const z = depth / 2;
  const r = Math.min(LAYER_CORNER_RADIUS, x, z);

  path.moveTo(-x + r, -z);
  path.lineTo(x - r, -z);
  path.quadraticCurveTo(x, -z, x, -z + r);
  path.lineTo(x, z - r);
  path.quadraticCurveTo(x, z, x - r, z);
  path.lineTo(-x + r, z);
  path.quadraticCurveTo(-x, z, -x, z - r);
  path.lineTo(-x, -z + r);
  path.quadraticCurveTo(-x, -z, -x + r, -z);
  path.closePath();
}

function createRoundedLayerShape(width: number, depth: number) {
  const shape = new THREE.Shape();
  drawRoundedShapePath(shape, width, depth);

  return shape;
}

function createRoundedLayerGeometry(width: number, depth: number, thickness: number) {
  const geometry = new THREE.ExtrudeGeometry(createRoundedLayerShape(width, depth), {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 10,
    steps: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -thickness / 2, 0);
  geometry.computeVertexNormals();
  return geometry;
}

function applyRegionLayerUvMapping(
  geometry: THREE.BufferGeometry,
  width: number,
  depth: number,
  thickness: number,
) {
  const position = geometry.getAttribute('position');
  if (!position) return geometry;

  const uv = new THREE.BufferAttribute(new Float32Array(position.count * 2), 2);
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const u = THREE.MathUtils.clamp((x + width / 2) / width, 0, 1);
    const v =
      Math.abs(y) > thickness * 0.45
        ? THREE.MathUtils.clamp((z + depth / 2) / depth, 0, 1)
        : THREE.MathUtils.clamp((y + thickness / 2) / thickness, 0, 1);

    uv.setXY(index, u, v);
  }

  geometry.setAttribute('uv', uv);
  return geometry;
}

function createLayerBoxGeometry(width: number, depth: number, thickness: number) {
  const geometry = new THREE.BoxGeometry(width, thickness, depth, 1, 1, 1);
  geometry.computeVertexNormals();
  return geometry;
}

function colorToCssHex(color: THREE.Color) {
  return `#${color.getHexString()}`;
}

function shadeLayerColor(color: number, isDark: boolean) {
  return new THREE.Color(color).lerp(
    new THREE.Color(isDark ? 0x1e293b : 0xffffff),
    isDark ? 0.18 : 0.48,
  );
}

function getRegionSurfaceColor(color: number, isDark: boolean) {
  const base = new THREE.Color(color);
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);

  if (hsl.s < 0.08) {
    return base.lerp(new THREE.Color(isDark ? 0x1e293b : 0xffffff), isDark ? 0.12 : 0.32);
  }

  const saturation = THREE.MathUtils.clamp(hsl.s * 1.38 + 0.08, 0.28, 0.82);
  const lightness = isDark
    ? THREE.MathUtils.clamp(hsl.l * 0.9 + 0.06, 0.28, 0.66)
    : THREE.MathUtils.clamp(hsl.l * 0.84 + 0.04, 0.34, 0.64);
  const emphasized = new THREE.Color().setHSL(hsl.h, saturation, lightness);
  return emphasized.lerp(new THREE.Color(isDark ? 0x1e293b : 0xffffff), isDark ? 0.06 : 0.12);
}

function createGradientTexture(fromColor: THREE.Color, toColor: THREE.Color) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 8;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
  gradient.addColorStop(0, colorToCssHex(fromColor));
  gradient.addColorStop(1, colorToCssHex(toColor));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  applyTextureSRGBColorSpace(texture);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

function createLayerMaterial(
  color: THREE.Color,
  gradient?: DeviceStructureLayerRegionSpec['gradient'],
  isDark = false,
  options?: {
    transparent?: boolean;
    opacity?: number;
    depthWrite?: boolean;
    roughness?: number;
    metalness?: number;
  },
) {
  const materialOptions = {
    transparent: options?.transparent ?? false,
    opacity: options?.opacity ?? 1,
    depthWrite: options?.depthWrite ?? true,
  };

  if (!gradient) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: options?.roughness ?? 0.42,
      metalness: options?.metalness ?? 0.04,
      ...materialOptions,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
  }

  const map = createGradientTexture(
    shadeLayerColor(gradient.fromColor, isDark),
    shadeLayerColor(gradient.toColor, isDark),
  );
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    roughness: options?.roughness ?? 0.42,
    metalness: options?.metalness ?? 0.04,
    ...materialOptions,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
}

function getLayerMaterialOptions(spec: DeviceStructureLayerSpec) {
  const opacity = spec.visualStyle?.opacity;
  const transparent = spec.visualStyle?.transparent ?? (opacity !== undefined && opacity < 1);
  return {
    transparent,
    opacity: opacity ?? 1,
    depthWrite: spec.visualStyle?.depthWrite ?? !transparent,
    roughness: spec.visualStyle?.roughness,
    metalness: spec.visualStyle?.metalness,
  };
}

function normalizeLayerRegions(spec: DeviceStructureLayerSpec): DeviceStructureLayerRegionSpec[] {
  if (spec.regions && spec.regions.length > 0) {
    return spec.regions.map((region, index) => ({
      ...region,
      id: region.id || `${spec.id}-region-${index + 1}`,
      name: region.name || `${spec.name} region ${index + 1}`,
      displayColor: region.displayColor ?? spec.displayColor,
    }));
  }

  return [
    {
      id: `${spec.id}-region-1`,
      name: spec.name,
      kind: 'solid',
      placement: 'full',
      displayColor: spec.displayColor,
      widthRatio: 1,
    },
  ];
}

function createNanowireStripeGroup(
  width: number,
  depth: number,
  thickness: number,
  baseColor: THREE.Color,
  isDark: boolean,
  seedValue = 'nanowire',
) {
  const group = new THREE.Group();
  const stripeColor = baseColor
    .clone()
    .lerp(new THREE.Color(isDark ? 0xffffff : 0x0f172a), isDark ? 0.46 : 0.34);
  const secondaryColor = baseColor
    .clone()
    .lerp(new THREE.Color(isDark ? 0xbae6fd : 0xffffff), isDark ? 0.2 : 0.24);
  const stripeOpacity = isDark ? 0.48 : 0.4;
  const wireCount = Math.max(20, Math.min(42, Math.round(width * 15)));
  const seed = hashString(seedValue);
  const y = thickness / 2 + 0.015;
  const points: THREE.Vector3[] = [];
  const accentPoints: THREE.Vector3[] = [];

  for (let i = 0; i < wireCount; i += 1) {
    const t = (i + 0.5 + (seededUnit(seed, i * 3) - 0.5) * 0.34) / wireCount;
    const x = THREE.MathUtils.lerp(-width * 0.43, width * 0.43, t);
    const zStart = -depth * (0.36 + seededUnit(seed, i * 5) * 0.06);
    const zEnd = depth * (0.34 + seededUnit(seed, i * 7) * 0.07);
    const bend = (seededUnit(seed, i * 11) - 0.5) * width * 0.045;
    const x2 = x + bend;
    const target = i % 4 === 0 ? accentPoints : points;
    target.push(new THREE.Vector3(x, y, zStart), new THREE.Vector3(x2, y, zEnd));
  }

  const lineMaterial = new THREE.LineBasicMaterial({
    color: stripeColor,
    transparent: true,
    opacity: stripeOpacity,
    depthWrite: false,
  });
  const lineGeometry = new THREE.BufferGeometry().setFromPoints(points);
  const lines = new THREE.LineSegments(lineGeometry, lineMaterial);
  group.add(lines);

  if (accentPoints.length > 0) {
    const accentMaterial = new THREE.LineBasicMaterial({
      color: secondaryColor,
      transparent: true,
      opacity: isDark ? 0.32 : 0.3,
      depthWrite: false,
    });
    const accentGeometry = new THREE.BufferGeometry().setFromPoints(accentPoints);
    const accentLines = new THREE.LineSegments(accentGeometry, accentMaterial);
    group.add(accentLines);
  }

  return group;
}

function getNormalizedSemanticText(...values: Array<string | null | undefined>) {
  return values
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isEmitterLayer(spec: DeviceStructureLayerSpec) {
  if (spec.visualStyle?.emission !== undefined) {
    return spec.visualStyle.emission !== false;
  }

  // Extracted papers often have no visual metadata. Infer from layer material
  // and function, but do not treat LED encapsulation/substrates as light sources.
  const materialText = [spec.name, spec.sceneLabel, spec.physics.typicalMaterial]
    .filter(Boolean)
    .join(' ');
  const normalized = getNormalizedSemanticText(materialText);
  if (
    /\b(encapsul\w*|lens|substrate|electrode|contact|cover|glass)\b/.test(normalized) ||
    /封装|透镜|基板|衬底|电极|盖板/.test(materialText)
  ) {
    return false;
  }
  return (
    /\b(led|oled|qled|microled|emitter|emitting|emissive|electroluminescen\w*)\b/.test(
      normalized,
    ) ||
    /发光(?:层|单元|芯片|材料|器件)|发射层/.test(materialText) ||
    /(?:emits? light|electroluminescen\w*|发光)/i.test(spec.functionality)
  );
}

function isParticleRegion(region: DeviceStructureLayerRegionSpec) {
  const marker = `${region.kind ?? ''} ${region.role ?? ''} ${region.morphology ?? ''} ${region.name ?? ''}`;
  return (
    region.kind === 'particle' ||
    /particle|nanocrystal|quantum[_\s-]*dot|converter|NCs?\b/i.test(marker)
  );
}

function isSiliconeMatrixRegion(region: DeviceStructureLayerRegionSpec) {
  if (isParticleRegion(region)) return false;
  const marker = getNormalizedSemanticText(region.name, region.role, region.colorHint);
  return /(^| )(silicone|encapsulation|encapsulant|matrix)( |$)/i.test(marker);
}

function getParticleBlendMatrixRegion(regions: DeviceStructureLayerRegionSpec[]) {
  return (
    regions.find(isSiliconeMatrixRegion) ??
    regions.find((region) => !isParticleRegion(region)) ??
    null
  );
}

function createParticleCrystalGroup(
  spec: DeviceStructureLayerSpec,
  particleRegions: DeviceStructureLayerRegionSpec[],
  layerWidth: number,
  layerDepth: number,
  layerThickness: number,
  isDark: boolean,
) {
  const group = new THREE.Group();
  const seed = hashString(`${spec.id}:${particleRegions.map((region) => region.id).join('|')}`);
  const totalRatio = particleRegions.reduce(
    (sum, region) => sum + Math.max(region.widthRatio ?? 1, 0.2),
    0,
  );
  const availableWidth = layerWidth * 0.94;
  const availableDepth = layerDepth * 0.84;
  const particleCount = THREE.MathUtils.clamp(960 + particleRegions.length * 360, 1280, 2200);
  const sphereGeometry = new THREE.SphereGeometry(1, 12, 8);
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  let globalIndex = 0;

  particleRegions.forEach((region, regionIndex) => {
    const ratio = Math.max(region.widthRatio ?? 1, 0.2);
    const regionCount = Math.max(
      96,
      Math.round((particleCount * ratio) / Math.max(totalRatio, 0.2)),
    );
    const materialColor = getRegionSurfaceColor(region.displayColor ?? spec.displayColor, isDark);
    if (!isDark) {
      const hsl = { h: 0, s: 0, l: 0 };
      materialColor.getHSL(hsl);
      materialColor.setHSL(
        hsl.h,
        THREE.MathUtils.clamp(hsl.s * 1.16, 0.24, 0.82),
        THREE.MathUtils.clamp(hsl.l * 0.88, 0.28, 0.58),
      );
    }
    const material = new THREE.MeshStandardMaterial({
      color: materialColor,
      emissive: materialColor.clone().multiplyScalar(isDark ? 0.18 : 0.1),
      emissiveIntensity: isDark ? 0.18 : 0.12,
      roughness: 0.36,
      metalness: 0.02,
    });
    const particles = new THREE.InstancedMesh(sphereGeometry, material, regionCount);
    particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    particles.userData = {
      specId: spec.id,
      regionId: region.id,
      regionLabel: region.name,
    };
    const columns = Math.max(
      12,
      Math.ceil(Math.sqrt(regionCount * (availableWidth / Math.max(availableDepth, 0.1)))),
    );
    const rows = Math.max(8, Math.ceil(regionCount / columns));

    for (let index = 0; index < regionCount; index += 1) {
      const itemSeed = globalIndex + index + regionIndex * 1009;
      const radius = 0.034 + seededUnit(seed, itemSeed * 11) * 0.018;
      const column = index % columns;
      const row = Math.floor(index / columns);
      const jitterX = (seededUnit(seed, itemSeed * 13) - 0.5) * 0.72;
      const jitterZ = (seededUnit(seed, itemSeed * 17) - 0.5) * 0.72;
      const x = ((column + 0.5 + jitterX) / columns - 0.5) * availableWidth;
      const z = ((row + 0.5 + jitterZ) / rows - 0.5) * availableDepth;
      const y =
        -layerThickness * 0.16 +
        radius * 0.14 +
        seededUnit(seed, itemSeed * 19) * layerThickness * 0.28;
      const stretch = 0.92 + seededUnit(seed, itemSeed * 23) * 0.24;

      position.set(x, y, z);
      scale.set(radius * stretch, radius * (0.84 + seededUnit(seed, itemSeed * 29) * 0.38), radius);
      matrix.compose(position, quaternion, scale);
      particles.setMatrixAt(index, matrix);
    }

    particles.instanceMatrix.needsUpdate = true;
    group.add(particles);
    globalIndex += regionCount;
  });

  return group;
}

function createEmitterGlowGroup(
  layerWidth: number,
  layerDepth: number,
  layerThickness: number,
  isDark: boolean,
  layerColor: THREE.Color,
  intensity: number,
) {
  const group = new THREE.Group();
  group.renderOrder = EMITTER_GLOW_RENDER_ORDER_OFFSET;

  const glowColor = layerColor
    .clone()
    .lerp(new THREE.Color(isDark ? 0xe0f2fe : 0xffffff), isDark ? 0.16 : 0.18);

  const createFluorescentShell = (
    widthScale: number,
    depthScale: number,
    thicknessScale: number,
    opacity: number,
    renderOrder: number,
  ) => {
    const geometry = createRoundedLayerGeometry(
      layerWidth * widthScale,
      layerDepth * depthScale,
      layerThickness * thicknessScale,
    );
    const material = new THREE.MeshBasicMaterial({
      color: glowColor,
      transparent: true,
      opacity: THREE.MathUtils.clamp(opacity * intensity, 0, 1),
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const shell = new THREE.Mesh(geometry, material);
    shell.renderOrder = renderOrder;
    group.add(shell);
  };

  // Keep the light contained in the complete LED slab: a soft fluorescent
  // fill, a restrained outer halo, and a crisp luminous perimeter.
  const fluorescentSurfaceGeometry = createRoundedLayerGeometry(
    layerWidth * 1.004,
    layerDepth * 1.004,
    layerThickness * 0.96,
  );
  const fluorescentSurface = new THREE.Mesh(
    fluorescentSurfaceGeometry,
    new THREE.MeshBasicMaterial({
      color: glowColor,
      transparent: true,
      opacity: THREE.MathUtils.clamp((isDark ? 0.075 : 0.045) * intensity, 0, 1),
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      toneMapped: false,
    }),
  );
  fluorescentSurface.renderOrder = EMITTER_GLOW_RENDER_ORDER_OFFSET;
  group.add(fluorescentSurface);

  createFluorescentShell(
    1.018,
    1.018,
    1.12,
    isDark ? 0.075 : 0.036,
    EMITTER_GLOW_RENDER_ORDER_OFFSET + 1,
  );
  createFluorescentShell(
    1.044,
    1.044,
    1.28,
    isDark ? 0.026 : 0.013,
    EMITTER_GLOW_RENDER_ORDER_OFFSET + 2,
  );

  const outlineGeometry = new THREE.EdgesGeometry(
    createRoundedLayerGeometry(layerWidth * 1.02, layerDepth * 1.02, layerThickness * 1.1),
  );
  const outline = new THREE.LineSegments(
    outlineGeometry,
    new THREE.LineBasicMaterial({
      color: glowColor,
      transparent: true,
      opacity: THREE.MathUtils.clamp((isDark ? 0.52 : 0.35) * intensity, 0, 1),
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  outline.renderOrder = EMITTER_GLOW_RENDER_ORDER_OFFSET + 3;
  group.add(outline);

  return group;
}

function createEmitterPackageMesh(
  layerWidth: number,
  layerDepth: number,
  layerThickness: number,
  isDark: boolean,
  layerColor: THREE.Color,
  spec: DeviceStructureLayerSpec,
) {
  const geometry = createRoundedLayerGeometry(layerWidth, layerDepth, layerThickness);
  const packageColor = layerColor ?? new THREE.Color(isDark ? 0x475569 : 0xc8d4e4);
  const material = createLayerMaterial(
    packageColor,
    undefined,
    isDark,
    getLayerMaterialOptions(spec),
  );
  material.emissive.copy(packageColor);
  material.emissiveIntensity = isDark ? 0.25 : 0.1;
  material.roughness = isDark ? 0.38 : 0.46;
  material.metalness = isDark ? 0.06 : 0.02;
  const sideMaterial = material.clone();
  sideMaterial.color.lerp(new THREE.Color(isDark ? 0x334155 : 0x9fb0c6), isDark ? 0.2 : 0.32);
  return new THREE.Mesh(geometry, [material, sideMaterial]) as LayerRootMesh;
}

function createSiliconeEncapsulationMesh(
  layerWidth: number,
  layerDepth: number,
  layerThickness: number,
  isDark: boolean,
  matrixColor?: THREE.Color,
) {
  const geometry = createRoundedLayerGeometry(layerWidth, layerDepth, layerThickness * 1.28);
  const baseColor = matrixColor ?? new THREE.Color(isDark ? 0xc7f9e9 : 0xdffced);
  const material = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: baseColor.clone().lerp(new THREE.Color(isDark ? 0x064e3b : 0x0d9488), 0.5),
    emissiveIntensity: isDark ? 0.08 : 0.03,
    roughness: 0.18,
    metalness: 0.02,
    transparent: true,
    opacity: isDark ? 0.3 : 0.38,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const encapsulation = new THREE.Mesh(geometry, material);
  encapsulation.position.y = 0;
  return encapsulation;
}

function createParticleBlendLayerMeshGroup(
  spec: DeviceStructureLayerSpec,
  layerWidth: number,
  layerDepth: number,
  layerThickness: number,
  isDark: boolean,
) {
  const visualLayerWidth = layerWidth * 0.78;
  const visualLayerDepth = layerDepth * 0.78;
  const regions = normalizeLayerRegions(spec);
  const particleRegions = regions.filter(isParticleRegion);
  const matrixRegion = getParticleBlendMatrixRegion(regions);
  const baseSourceColor = matrixRegion?.displayColor ?? spec.displayColor;
  const baseColor = getRegionSurfaceColor(baseSourceColor, isDark).lerp(
    new THREE.Color(isDark ? 0xe0f2fe : 0xdff7eb),
    matrixRegion ? (isDark ? 0.08 : 0.08) : isDark ? 0.18 : 0.2,
  );
  const rootGeometry = createRoundedLayerGeometry(
    visualLayerWidth,
    visualLayerDepth,
    layerThickness,
  );
  const baseMaterial = createLayerMaterial(baseColor, undefined, isDark, {
    transparent: true,
    opacity: isDark ? 0.16 : 0.2,
    depthWrite: false,
  });
  const rootMesh = new THREE.Mesh(rootGeometry, baseMaterial) as LayerRootMesh;
  const particleGroup = createParticleCrystalGroup(
    spec,
    particleRegions,
    visualLayerWidth,
    visualLayerDepth,
    layerThickness,
    isDark,
  );
  particleGroup.renderOrder = PARTICLE_RENDER_ORDER_OFFSET;
  particleGroup.userData = {
    specId: spec.id,
    regionLabel: spec.name,
    rootMesh,
  };
  rootMesh.add(particleGroup);

  const encapsulation = createSiliconeEncapsulationMesh(
    visualLayerWidth,
    visualLayerDepth,
    layerThickness,
    isDark,
    baseColor,
  );
  encapsulation.renderOrder = PARTICLE_RENDER_ORDER_OFFSET + 1;
  encapsulation.userData = {
    specId: spec.id,
    regionId: matrixRegion?.id,
    regionLabel: matrixRegion?.name ?? spec.name,
    rootMesh,
  };
  rootMesh.add(encapsulation);

  const outline = createRegionTopOutline(
    visualLayerWidth,
    visualLayerDepth,
    layerThickness,
    isDark ? 0xf8fafc : 0x2563eb,
    0,
  );
  outline.visible = false;
  outline.userData = {
    specId: spec.id,
    regionLabel: spec.name,
    rootMesh,
  };
  rootMesh.add(outline);

  rootMesh.userData.regionLayout = 'continuous';
  rootMesh.userData.regionMeshes = [rootMesh];
  rootMesh.userData.regionMaterials = [baseMaterial];
  rootMesh.userData.regionOutlines = [outline];
  return rootMesh;
}

function createPatternMaterial(
  pattern: DeviceStructureLayerPatternSpec,
  fallbackColor: number,
  isDark: boolean,
) {
  const color = getRegionSurfaceColor(pattern.displayColor ?? fallbackColor, isDark);
  const opacity = pattern.opacity ?? (pattern.kind === 'pixel-array' ? 0.96 : 0.92);
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color.clone().multiplyScalar(pattern.kind === 'pixel-array' ? 0.06 : 0.02),
    emissiveIntensity: pattern.kind === 'pixel-array' ? 0.08 : 0.02,
    roughness: pattern.roughness ?? (pattern.kind === 'line-array' ? 0.26 : 0.36),
    metalness: pattern.metalness ?? (pattern.kind === 'line-array' ? 0.46 : 0.08),
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 0.88,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
}

function createPatternLayerMeshGroup(
  spec: DeviceStructureLayerSpec,
  layerWidth: number,
  layerDepth: number,
  layerThickness: number,
  isDark: boolean,
) {
  const pattern = spec.pattern;
  if (!pattern) {
    throw new Error('createPatternLayerMeshGroup requires layer.pattern');
  }

  const rootGeometry = createRoundedLayerGeometry(layerWidth, layerDepth, layerThickness);
  const rootMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
  });
  const rootMesh = new THREE.Mesh(rootGeometry, rootMaterial) as LayerRootMesh;
  const material = createPatternMaterial(pattern, spec.displayColor, isDark);
  const coverageRatio = THREE.MathUtils.clamp(pattern.coverageRatio ?? 0.86, 0.28, 0.98);
  const dutyRatio = THREE.MathUtils.clamp(pattern.dutyRatio ?? 0.34, 0.08, 0.86);
  const patternLabel = pattern.label ?? spec.name;
  const regionMeshes: THREE.Mesh[] = [];
  const regionMaterials: THREE.MeshStandardMaterial[] = [material];

  if (pattern.kind === 'line-array') {
    const count = THREE.MathUtils.clamp(Math.round(pattern.count ?? 14), 2, 40);
    const runsAlongX = pattern.orientation !== 'z';
    const repeatSpan = (runsAlongX ? layerDepth : layerWidth) * coverageRatio;
    const lineLength = (runsAlongX ? layerWidth : layerDepth) * coverageRatio;
    const pitch = repeatSpan / count;
    const lineWidth = Math.max(pitch * dutyRatio, 0.018);
    const geometry = createLayerBoxGeometry(
      runsAlongX ? lineLength : lineWidth,
      runsAlongX ? lineWidth : lineLength,
      layerThickness * 0.82,
    );
    const lines = new THREE.InstancedMesh(geometry, material, count);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);

    for (let index = 0; index < count; index += 1) {
      const offset = -repeatSpan / 2 + pitch * (index + 0.5);
      position.set(runsAlongX ? 0 : offset, 0, runsAlongX ? offset : 0);
      matrix.compose(position, quaternion, scale);
      lines.setMatrixAt(index, matrix);
    }

    lines.instanceMatrix.needsUpdate = true;
    lines.userData = {
      specId: spec.id,
      regionId: `${spec.id}-line-array`,
      regionLabel: patternLabel,
      rootMesh,
    };
    regionMeshes.push(lines);
    rootMesh.add(lines);
  } else {
    const rows = THREE.MathUtils.clamp(Math.round(pattern.rows ?? 9), 2, 28);
    const columns = THREE.MathUtils.clamp(
      Math.round(pattern.columns ?? pattern.count ?? 14),
      2,
      36,
    );
    const count = rows * columns;
    const spanX = layerWidth * coverageRatio;
    const spanZ = layerDepth * coverageRatio;
    const pitchX = spanX / columns;
    const pitchZ = spanZ / rows;
    const pixelWidth = Math.max(pitchX * dutyRatio, 0.026);
    const pixelDepth = Math.max(pitchZ * dutyRatio, 0.026);
    const geometry = createLayerBoxGeometry(pixelWidth, pixelDepth, layerThickness * 0.9);
    const pixels = new THREE.InstancedMesh(geometry, material, count);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);
    let instanceIndex = 0;

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const x = -spanX / 2 + pitchX * (column + 0.5);
        const z = -spanZ / 2 + pitchZ * (row + 0.5);
        position.set(x, 0, z);
        matrix.compose(position, quaternion, scale);
        pixels.setMatrixAt(instanceIndex, matrix);
        instanceIndex += 1;
      }
    }

    pixels.instanceMatrix.needsUpdate = true;
    pixels.userData = {
      specId: spec.id,
      regionId: `${spec.id}-pixel-array`,
      regionLabel: patternLabel,
      rootMesh,
    };
    regionMeshes.push(pixels);
    rootMesh.add(pixels);
  }

  const outline = createRegionTopOutline(
    layerWidth * coverageRatio,
    layerDepth * coverageRatio,
    layerThickness,
    isDark ? 0xf8fafc : 0x2563eb,
    0,
  );
  outline.visible = false;
  outline.userData = {
    specId: spec.id,
    regionLabel: patternLabel,
    rootMesh,
  };
  rootMesh.add(outline);

  rootMesh.userData.regionLayout = 'separated';
  rootMesh.userData.regionMeshes = regionMeshes;
  rootMesh.userData.regionMaterials = regionMaterials;
  rootMesh.userData.regionOutlines = [outline];
  rootMesh.userData.suppressSelectedOutline = true;
  return rootMesh;
}

function createRegionTopOutline(
  width: number,
  depth: number,
  thickness: number,
  color: number,
  opacity: number,
) {
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const y = thickness / 2 + 0.01;
  const points = [
    new THREE.Vector3(-halfWidth, y, -halfDepth),
    new THREE.Vector3(halfWidth, y, -halfDepth),
    new THREE.Vector3(halfWidth, y, -halfDepth),
    new THREE.Vector3(halfWidth, y, halfDepth),
    new THREE.Vector3(halfWidth, y, halfDepth),
    new THREE.Vector3(-halfWidth, y, halfDepth),
    new THREE.Vector3(-halfWidth, y, halfDepth),
    new THREE.Vector3(-halfWidth, y, -halfDepth),
  ];
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  return new THREE.LineSegments(geometry, material);
}

function createContinuousRegionMeshGroup(
  spec: DeviceStructureLayerSpec,
  layerWidth: number,
  layerDepth: number,
  layerThickness: number,
  isDark: boolean,
) {
  const regions = normalizeLayerRegions(spec);
  const rootGeometry = createRoundedLayerGeometry(layerWidth, layerDepth, layerThickness);
  const transparentMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
  });
  const rootMesh = new THREE.Mesh(rootGeometry, transparentMaterial) as LayerRootMesh;
  const totalRatio = regions.reduce(
    (sum, region) => sum + Math.max(region.widthRatio ?? 1, 0.2),
    0,
  );
  let cursorX = -layerWidth / 2;
  const regionMeshes: THREE.Mesh[] = [];
  const regionMaterials: THREE.MeshStandardMaterial[] = [];
  const regionOutlines: THREE.LineSegments[] = [];

  regions.forEach((region, index) => {
    const ratio = Math.max(region.widthRatio ?? 1, 0.2);
    const width =
      index === regions.length - 1 ? layerWidth / 2 - cursorX : (layerWidth * ratio) / totalRatio;
    const centerX = cursorX + width / 2;
    const geometry = applyRegionLayerUvMapping(
      createLayerBoxGeometry(width, layerDepth, layerThickness),
      width,
      layerDepth,
      layerThickness,
    );
    const materialColor = getRegionSurfaceColor(region.displayColor ?? spec.displayColor, isDark);
    const material = createLayerMaterial(materialColor, region.gradient, isDark);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.x = centerX;
    mesh.userData = {
      specId: spec.id,
      regionId: region.id,
      regionLabel: region.name,
      rootMesh,
    };
    regionMeshes.push(mesh);
    regionMaterials.push(material);
    rootMesh.add(mesh);

    if (region.morphology === 'nanowire' || /\bNWs?\b/i.test(region.name)) {
      const stripes = createNanowireStripeGroup(
        width,
        layerDepth,
        layerThickness,
        materialColor,
        isDark,
        `${spec.id}:${region.id}`,
      );
      stripes.position.x = centerX;
      stripes.userData = {
        specId: spec.id,
        regionId: region.id,
        regionLabel: region.name,
        rootMesh,
      };
      rootMesh.add(stripes);
    }

    cursorX += width;
  });

  const outline = createRegionTopOutline(
    layerWidth,
    layerDepth,
    layerThickness,
    isDark ? 0xf8fafc : 0x2563eb,
    0,
  );
  outline.visible = false;
  outline.userData = {
    specId: spec.id,
    regionLabel: spec.name,
    rootMesh,
  };
  regionOutlines.push(outline);
  rootMesh.add(outline);

  rootMesh.userData.regionLayout = 'continuous';
  rootMesh.userData.regionMeshes = regionMeshes;
  rootMesh.userData.regionMaterials = regionMaterials;
  rootMesh.userData.regionOutlines = regionOutlines;
  return rootMesh;
}

function createRegionMeshGroup(
  spec: DeviceStructureLayerSpec,
  layerWidth: number,
  layerDepth: number,
  layerThickness: number,
  isDark: boolean,
) {
  const regions = normalizeLayerRegions(spec);
  const particleRegions = regions.filter(isParticleRegion);
  if (particleRegions.length > 0) {
    return createParticleBlendLayerMeshGroup(spec, layerWidth, layerDepth, layerThickness, isDark);
  }

  const usesSeparatedPlacement = regions.some((region) => region.placement === 'both_sides');
  if (!usesSeparatedPlacement) {
    return createContinuousRegionMeshGroup(spec, layerWidth, layerDepth, layerThickness, isDark);
  }

  const rootGeometry = createRoundedLayerGeometry(layerWidth, layerDepth, layerThickness);
  const transparentMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
  });
  const rootMesh = new THREE.Mesh(rootGeometry, transparentMaterial) as LayerRootMesh;
  rootMesh.userData.regionLayout = 'separated';
  rootMesh.userData.hasSeparatedRegions = true;
  const totalRatio = regions.reduce(
    (sum, region) => sum + Math.max(region.widthRatio ?? 1, 0.2),
    0,
  );
  const availableWidth = layerWidth;
  let cursorX = -layerWidth / 2;
  const regionMeshes: THREE.Mesh[] = [];
  const regionMaterials: THREE.MeshStandardMaterial[] = [];
  const regionOutlines: THREE.LineSegments[] = [];

  regions.forEach((region) => {
    const ratio = Math.max(region.widthRatio ?? 1, 0.2);
    const baseWidth = (availableWidth * ratio) / totalRatio;
    const parts =
      region.placement === 'both_sides'
        ? [
            { width: Math.max(baseWidth * 0.38, 0.24), offset: 0 },
            { width: Math.max(baseWidth * 0.38, 0.24), offset: baseWidth * 0.62 },
          ]
        : [{ width: baseWidth, offset: baseWidth / 2 }];
    const regionStartX = cursorX;
    const materialColor = shadeLayerColor(region.displayColor ?? spec.displayColor, isDark);

    parts.forEach((part, partIndex) => {
      const geometry = createLayerBoxGeometry(part.width, layerDepth, layerThickness);
      const material = createLayerMaterial(materialColor, region.gradient, isDark);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.x = regionStartX + part.offset;
      mesh.userData = {
        specId: spec.id,
        regionId: region.id,
        regionLabel: region.name,
        rootMesh,
      };
      regionMeshes.push(mesh);
      regionMaterials.push(material);
      rootMesh.add(mesh);

      const outline = createRegionTopOutline(
        part.width,
        layerDepth,
        layerThickness,
        isDark ? 0xf8fafc : 0x2563eb,
        0,
      );
      outline.position.x = mesh.position.x;
      outline.visible = false;
      outline.userData = {
        specId: spec.id,
        regionId: region.id,
        regionLabel: region.name,
        rootMesh,
      };
      regionOutlines.push(outline);
      rootMesh.add(outline);

      if (region.placement === 'both_sides' && partIndex === 0) {
        mesh.position.x = regionStartX + part.width / 2;
        const outline = regionOutlines[regionOutlines.length - 1];
        if (outline) outline.position.x = mesh.position.x;
      }
      if (region.placement === 'both_sides' && partIndex === 1) {
        mesh.position.x = regionStartX + baseWidth - part.width / 2;
        const outline = regionOutlines[regionOutlines.length - 1];
        if (outline) outline.position.x = mesh.position.x;
      }
    });

    if (region.morphology === 'nanowire' || /\bNWs?\b/i.test(region.name)) {
      const stripes = createNanowireStripeGroup(
        baseWidth,
        layerDepth,
        layerThickness,
        materialColor,
        isDark,
        `${spec.id}:${region.id}`,
      );
      stripes.position.x = regionStartX + baseWidth / 2;
      stripes.userData = {
        specId: spec.id,
        regionId: region.id,
        regionLabel: region.name,
        rootMesh,
      };
      rootMesh.add(stripes);
    }

    cursorX += baseWidth;
  });

  rootMesh.userData.regionMeshes = regionMeshes;
  rootMesh.userData.regionMaterials = regionMaterials;
  rootMesh.userData.regionOutlines = regionOutlines;
  return rootMesh;
}

function createLayerOutline(
  width: number,
  depth: number,
  thickness: number,
  color: number,
  opacity: number,
) {
  const y = thickness / 2 + 0.006;
  const contour = createRoundedLayerShape(width, depth).getPoints(12);
  const points = contour.flatMap((point, index) => {
    const next = contour[(index + 1) % contour.length];
    return [new THREE.Vector3(point.x, y, -point.y), new THREE.Vector3(next.x, y, -next.y)];
  });
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color,
    linewidth: 2,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const outline = new THREE.LineSegments(geometry, material);
  return outline;
}

function createSelectedSideHighlight(
  width: number,
  depth: number,
  thickness: number,
  color: number,
) {
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const halfThickness = thickness / 2;
  const inset = 0.016;
  const points = [
    new THREE.Vector3(-halfWidth - inset, halfThickness, -halfDepth - inset),
    new THREE.Vector3(-halfWidth - inset, -halfThickness, -halfDepth - inset),
    new THREE.Vector3(halfWidth + inset, halfThickness, -halfDepth - inset),
    new THREE.Vector3(halfWidth + inset, -halfThickness, -halfDepth - inset),
    new THREE.Vector3(halfWidth + inset, halfThickness, halfDepth + inset),
    new THREE.Vector3(halfWidth + inset, -halfThickness, halfDepth + inset),
    new THREE.Vector3(-halfWidth - inset, halfThickness, halfDepth + inset),
    new THREE.Vector3(-halfWidth - inset, -halfThickness, halfDepth + inset),
  ];
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color,
    linewidth: 2,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const segments = new THREE.LineSegments(geometry, material);
  segments.visible = false;
  return segments;
}

function createSelectedSideOverlay(width: number, depth: number, thickness: number, color: number) {
  const group = new THREE.Group();
  const sideMaterial = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.08,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const sideOffset = 0.018;
  const frontBackGeometry = new THREE.PlaneGeometry(width, thickness);
  const leftRightGeometry = new THREE.PlaneGeometry(depth, thickness);

  const front = new THREE.Mesh(frontBackGeometry, sideMaterial.clone());
  front.position.set(0, 0, depth / 2 + sideOffset);

  const back = new THREE.Mesh(frontBackGeometry, sideMaterial.clone());
  back.rotation.y = Math.PI;
  back.position.set(0, 0, -depth / 2 - sideOffset);

  const left = new THREE.Mesh(leftRightGeometry, sideMaterial.clone());
  left.rotation.y = Math.PI / 2;
  left.position.set(-width / 2 - sideOffset, 0, 0);

  const right = new THREE.Mesh(leftRightGeometry, sideMaterial.clone());
  right.rotation.y = -Math.PI / 2;
  right.position.set(width / 2 + sideOffset, 0, 0);

  group.add(front, back, left, right);
  group.visible = false;
  return group;
}

function createLayerSurfaceLabel(
  spec: DeviceStructureLayerSpec,
  displayOrder: number,
  layerThickness: number,
  themeMode: 'light' | 'dark',
) {
  const isDark = themeMode === 'dark';
  const canvas = document.createElement('canvas');
  canvas.width = SURFACE_LABEL_TEXTURE_WIDTH;
  canvas.height = SURFACE_LABEL_TEXTURE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const materialName = truncateCanvasText(spec.sceneLabel || spec.name || 'Layer', 20);
  const thickness = truncateCanvasText(spec.physics.typicalThicknessRange || '—', 20);
  const textColor = isDark ? '#f8fafc' : '#0f172a';
  const subTextColor = isDark ? '#cbd5e1' : '#334155';

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;

  const centerX = canvas.width / 2;
  const labelPanelWidth = 1620;
  const labelPanelHeight = 620;
  const labelPanelX = (canvas.width - labelPanelWidth) / 2;
  const labelPanelY = 114;

  ctx.save();
  drawCanvasRoundRect(ctx, labelPanelX, labelPanelY, labelPanelWidth, labelPanelHeight, 64);
  ctx.fillStyle = isDark ? 'rgba(2, 6, 23, 0.62)' : 'rgba(255, 255, 255, 0.74)';
  ctx.fill();
  ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(15, 23, 42, 0.14)';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = subTextColor;
  ctx.font = '850 128px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`#${displayOrder}`, centerX, 190);

  ctx.fillStyle = textColor;
  drawFittedCanvasText(ctx, materialName, centerX, 530, 1760, {
    weight: 900,
    maxSize: 292,
    minSize: 188,
    family: 'ui-sans-serif, system-ui, -apple-system, sans-serif',
  });

  ctx.fillStyle = subTextColor;
  drawFittedCanvasText(ctx, thickness, centerX, 760, 1500, {
    weight: 760,
    maxSize: 148,
    minSize: 96,
    family: 'ui-sans-serif, system-ui, -apple-system, sans-serif',
  });

  const texture = new THREE.CanvasTexture(canvas);
  configureCanvasTexture(texture);

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    alphaTest: 0.2,
    depthTest: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(SURFACE_LABEL_WIDTH, SURFACE_LABEL_DEPTH),
    material,
  );
  label.rotation.x = -Math.PI / 2;
  label.position.y = layerThickness / 2 + 0.074;
  label.visible = true;
  return label;
}

function setReferenceMaterialOpacity(material: THREE.Material | THREE.Material[], opacity: number) {
  if (Array.isArray(material)) {
    material.forEach((mat) => setReferenceMaterialOpacity(mat, opacity));
    return;
  }

  material.transparent = true;
  material.opacity = opacity;
  material.depthWrite = false;
}

function createSceneReferenceGroup(floorY: number, sceneCenterX: number, isDark: boolean) {
  const group = new THREE.Group();
  group.position.set(sceneCenterX, floorY, 0);

  const grid = new THREE.GridHelper(
    REFERENCE_GRID_SIZE,
    REFERENCE_GRID_DIVISIONS,
    isDark ? 0x64748b : 0xcbd5e1,
    isDark ? 0x475569 : 0xdbeafe,
  );
  grid.renderOrder = -10;
  setReferenceMaterialOpacity(grid.material, isDark ? 0.3 : 0.26);
  group.add(grid);

  return group;
}

function getReferenceFloorY(layerRuntimes: LayerRuntime[], expanded: boolean) {
  const minCenterY = Math.min(
    ...layerRuntimes.map((runtime) => (expanded ? runtime.yExpanded : runtime.yNormal)),
  );
  return minCenterY - MAX_LAYER_THICKNESS / 2 - REFERENCE_FLOOR_PADDING;
}

function buildLayerMeshes(
  layers: readonly DeviceStructureLayerSpec[],
  gapNormal: number,
  gapExpanded: number,
  themeMode: 'light' | 'dark',
  showLayerLabels: boolean,
) {
  const isDark = themeMode === 'dark';
  const resolvedLayers = resolveDistinctLayerSpecs(layers);
  const layerWidth = LAYER_BOX_WIDTH;
  const layerDepth = LAYER_BOX_DEPTH;
  const runtimes: LayerRuntime[] = [];
  const segmentHeights = resolvedLayers.map((spec) => spec.segmentHeight);
  const minSegmentHeight = Math.min(...segmentHeights);
  const maxSegmentHeight = Math.max(...segmentHeights);
  const layerThicknesses = resolvedLayers.map((spec) =>
    getLayerVisualThickness(spec.segmentHeight, minSegmentHeight, maxSegmentHeight),
  );
  const normalGaps = resolvedLayers.slice(0, -1).map(() => gapNormal);
  const hasRegionStack = resolvedLayers.some(
    (spec) => (spec.regions && spec.regions.length > 0) || spec.pattern,
  );
  const effectiveExpandedGap = hasRegionStack
    ? gapExpanded * REGION_STACK_EXPANDED_GAP_SCALE
    : gapExpanded;
  const expandedGaps = resolvedLayers
    .slice(0, -1)
    .map(
      (spec) => effectiveExpandedGap + Math.max(0, spec.segmentHeight - minSegmentHeight) * 0.04,
    );

  const buildYPositions = (gaps: number[]) => {
    const totalHeight =
      layerThicknesses.reduce((sum, thickness) => sum + thickness, 0) +
      gaps.reduce((sum, gap) => sum + gap, 0);
    let cursor = totalHeight / 2;
    return layerThicknesses.map((thickness, index) => {
      const y = cursor - thickness / 2;
      cursor -= thickness + (gaps[index] ?? 0);
      return y;
    });
  };

  const yNormals = buildYPositions(normalGaps);
  const yExpanded = buildYPositions(expandedGaps);

  resolvedLayers.forEach((spec, index) => {
    const layerThickness = layerThicknesses[index] ?? MIN_LAYER_THICKNESS;
    const emission = spec.visualStyle?.emission;
    const isEmitter = isEmitterLayer(spec);
    const emissionStyle = emission && typeof emission === 'object' ? emission : undefined;
    const emissionIntensity = THREE.MathUtils.clamp(emissionStyle?.intensity ?? 1, 0, 2);
    const layerColor = shadeLayerColor(spec.displayColor, isDark);
    const emissionColor = shadeLayerColor(emissionStyle?.color ?? spec.displayColor, isDark);
    const hasRegionLayout = Boolean(spec.regions && spec.regions.length > 0);
    const hasPatternLayout = Boolean(spec.pattern);
    const mesh = hasPatternLayout
      ? createPatternLayerMeshGroup(spec, layerWidth, layerDepth, layerThickness, isDark)
      : hasRegionLayout
        ? createRegionMeshGroup(spec, layerWidth, layerDepth, layerThickness, isDark)
        : isEmitter
          ? createEmitterPackageMesh(
              layerWidth,
              layerDepth,
              layerThickness,
              isDark,
              layerColor,
              spec,
            )
          : (() => {
              const geometry = createRoundedLayerGeometry(layerWidth, layerDepth, layerThickness);
              const topMaterial = createLayerMaterial(
                layerColor,
                undefined,
                isDark,
                getLayerMaterialOptions(spec),
              );
              const sideMaterial = topMaterial.clone();
              return new THREE.Mesh(geometry, [topMaterial, sideMaterial]) as LayerRootMesh;
            })();
    const layerRenderOrder = index * LAYER_RENDER_ORDER_STEP;
    mesh.renderOrder = layerRenderOrder;

    const emitterGlowGroup = isEmitter
      ? createEmitterGlowGroup(
          layerWidth,
          layerDepth,
          layerThickness,
          isDark,
          emissionColor,
          emissionIntensity,
        )
      : null;
    if (emitterGlowGroup) {
      emitterGlowGroup.traverse((object) => {
        if ('renderOrder' in object) {
          object.renderOrder += layerRenderOrder;
        }
      });
      emitterGlowGroup.userData = {
        specId: spec.id,
        regionLabel: spec.name,
        rootMesh: mesh,
      };
      mesh.add(emitterGlowGroup);
    }

    const hasRegionMeshes = Boolean(
      (mesh.userData.regionMeshes as THREE.Mesh[] | undefined)?.length,
    );
    const edgeBaseColor = isDark ? 0x94a3b8 : 0x64748b;
    const edgeBaseOpacity = isDark ? 0.28 : 0.34;
    const edges = hasRegionMeshes
      ? undefined
      : createLayerOutline(layerWidth, layerDepth, layerThickness, edgeBaseColor, edgeBaseOpacity);
    if (edges) {
      edges.renderOrder = layerRenderOrder + LAYER_OUTLINE_RENDER_ORDER_OFFSET;
      mesh.add(edges);
    }

    const sideHighlight = createSelectedSideHighlight(
      layerWidth,
      layerDepth,
      layerThickness,
      ACTIVE_LAYER_COLOR,
    );
    sideHighlight.renderOrder = layerRenderOrder + LAYER_OUTLINE_RENDER_ORDER_OFFSET + 1;
    if (!hasRegionMeshes) {
      mesh.add(sideHighlight);
    }

    const sideOverlay = createSelectedSideOverlay(
      layerWidth,
      layerDepth,
      layerThickness,
      ACTIVE_LAYER_COLOR,
    );
    sideOverlay.renderOrder = layerRenderOrder + LAYER_OUTLINE_RENDER_ORDER_OFFSET;
    if (!hasRegionMeshes) {
      mesh.add(sideOverlay);
    }

    const displayOrder = resolvedLayers.length - index;
    const surfaceLabel = showLayerLabels
      ? createLayerSurfaceLabel(spec, displayOrder, layerThickness, themeMode)
      : null;
    if (surfaceLabel) {
      surfaceLabel.renderOrder = layerRenderOrder + SURFACE_LABEL_RENDER_ORDER_OFFSET;
      mesh.add(surfaceLabel);
    }

    const meshYNormal = yNormals[index] ?? 0;
    const meshYExpanded = yExpanded[index] ?? meshYNormal;
    mesh.position.y = meshYNormal;

    mesh.userData = {
      ...mesh.userData,
      specId: spec.id,
      layerLabel: spec.name,
      edges,
      edgeBaseColor,
      edgeBaseOpacity,
      topMaterial: Array.isArray(mesh.material) ? mesh.material[0] : undefined,
      sideMaterial: Array.isArray(mesh.material) ? mesh.material[1] : undefined,
      topBaseColor: layerColor.clone(),
      sideBaseColor: layerColor.clone(),
      surfaceLabel,
      sideHighlight,
      sideOverlay,
      isEmitter,
      emitterBaseEmissive: isEmitter ? emissionColor : undefined,
      emitterBaseEmissiveIntensity: isEmitter ? (isDark ? 0.46 : 0.32) * emissionIntensity : 0,
      baseY: meshYNormal,
      renderOrder: layerRenderOrder,
    };

    runtimes.push({
      mesh,
      spec,
      yNormal: meshYNormal,
      yExpanded: meshYExpanded,
      sideHighlight,
      sideOverlay,
    });
  });

  return runtimes;
}

function updateLayerHighlight(layerRuntimes: LayerRuntime[], selectedId: string | null) {
  layerRuntimes.forEach(({ mesh, spec }) => {
    const edges = mesh.userData.edges as THREE.LineSegments | undefined;
    const edgeMat = edges?.material as THREE.LineBasicMaterial | undefined;
    const sideHighlight = mesh.userData.sideHighlight as THREE.LineSegments | undefined;
    const sideHighlightMat = sideHighlight?.material as THREE.LineBasicMaterial | undefined;
    const sideOverlay = mesh.userData.sideOverlay as THREE.Mesh | undefined;
    const topMaterial = mesh.userData.topMaterial as THREE.MeshStandardMaterial | undefined;
    const sideMaterial = mesh.userData.sideMaterial as THREE.MeshStandardMaterial | undefined;
    const regionMaterials =
      (mesh.userData.regionMaterials as THREE.MeshStandardMaterial[] | undefined) ?? [];
    const regionOutlines = (mesh.userData.regionOutlines as THREE.LineSegments[] | undefined) ?? [];
    const hasSeparatedRegions = Boolean(mesh.userData.hasSeparatedRegions);
    const hasRegionLayout = regionOutlines.length > 0;
    const suppressSelectedOutline = Boolean(mesh.userData.suppressSelectedOutline);
    const topBaseColor = mesh.userData.topBaseColor as THREE.Color | undefined;
    const sideBaseColor = mesh.userData.sideBaseColor as THREE.Color | undefined;
    const edgeBaseColor = (mesh.userData.edgeBaseColor as number | undefined) ?? 0x64748b;
    const edgeBaseOpacity = (mesh.userData.edgeBaseOpacity as number | undefined) ?? 0.32;
    const baseRenderOrder = mesh.userData.renderOrder as number | undefined;
    const selected = selectedId === spec.id;
    const isEmitter = Boolean(mesh.userData.isEmitter);
    const emitterBaseEmissive =
      (mesh.userData.emitterBaseEmissive as THREE.Color | undefined) ?? new THREE.Color(0x2563eb);
    const emitterBaseEmissiveIntensity =
      (mesh.userData.emitterBaseEmissiveIntensity as number | undefined) ?? 0;
    const resetStandardMaterial = (material: THREE.MeshStandardMaterial) => {
      if (isEmitter) {
        material.emissive.copy(emitterBaseEmissive);
        material.emissiveIntensity = emitterBaseEmissiveIntensity;
        return;
      }
      material.emissive.setHex(0x000000);
      material.emissiveIntensity = 0;
    };

    if (edgeMat) {
      edgeMat.transparent = true;
    }

    if (selectedId) {
      mesh.renderOrder = baseRenderOrder ?? 0;
      if (edgeMat) {
        edgeMat.color.setHex(selected && !hasRegionLayout ? ACTIVE_LAYER_COLOR : edgeBaseColor);
        edgeMat.opacity = selected && !hasRegionLayout ? 0.88 : edgeBaseOpacity;
      }
      if (sideHighlight && sideHighlightMat) {
        sideHighlight.visible = selected && !hasRegionLayout && !hasSeparatedRegions;
        sideHighlightMat.opacity = selected && !hasRegionLayout && !hasSeparatedRegions ? 0.92 : 0;
      }
      if (sideOverlay) {
        sideOverlay.visible = selected && !hasRegionLayout && !hasSeparatedRegions;
      }
      regionOutlines.forEach((outline) => {
        const material = outline.material as THREE.LineBasicMaterial;
        outline.visible = selected && !suppressSelectedOutline;
        material.opacity = selected && !suppressSelectedOutline ? 0.9 : 0;
      });
      if (topMaterial) {
        topMaterial.color.copy(topBaseColor ?? new THREE.Color(0xffffff));
        resetStandardMaterial(topMaterial);
      }
      regionMaterials.forEach((material) => {
        resetStandardMaterial(material);
      });
      if (sideMaterial) {
        sideMaterial.color.copy(sideBaseColor ?? new THREE.Color(0xffffff));
        resetStandardMaterial(sideMaterial);
      }
    } else {
      mesh.renderOrder = baseRenderOrder ?? 0;
      if (edgeMat) {
        edgeMat.color.setHex(edgeBaseColor);
        edgeMat.opacity = edgeBaseOpacity;
      }
      if (sideHighlight && sideHighlightMat) {
        sideHighlight.visible = false;
        sideHighlightMat.opacity = 0;
      }
      if (sideOverlay) {
        sideOverlay.visible = false;
      }
      regionOutlines.forEach((outline) => {
        const material = outline.material as THREE.LineBasicMaterial;
        outline.visible = false;
        material.opacity = 0;
      });
      if (topMaterial) {
        topMaterial.color.copy(topBaseColor ?? new THREE.Color(0xffffff));
        resetStandardMaterial(topMaterial);
      }
      regionMaterials.forEach((material) => {
        resetStandardMaterial(material);
      });
      if (sideMaterial) {
        sideMaterial.color.copy(sideBaseColor ?? new THREE.Color(0xffffff));
        resetStandardMaterial(sideMaterial);
      }
    }
  });
}

function getMeshMaterials(mesh: THREE.Mesh) {
  const materials: THREE.Material[] = [];
  mesh.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const material = object.material;
    if (Array.isArray(material)) materials.push(...material);
    else materials.push(material);
  });
  return materials;
}

function setMeshEmissive(mesh: THREE.Mesh, state: 'idle' | 'hovered' | 'selected') {
  const materials = getMeshMaterials(mesh).filter(
    (material): material is THREE.MeshStandardMaterial =>
      material instanceof THREE.MeshStandardMaterial,
  );
  const edges = mesh.userData.edges as THREE.LineSegments | undefined;
  const edgeMaterial = edges?.material as THREE.LineBasicMaterial | undefined;
  const edgeBaseColor = (mesh.userData.edgeBaseColor as number | undefined) ?? 0x64748b;
  const edgeBaseOpacity = (mesh.userData.edgeBaseOpacity as number | undefined) ?? 0.32;
  const baseRenderOrder = (mesh.userData.renderOrder as number | undefined) ?? 0;
  const isEmitter = Boolean(mesh.userData.isEmitter);
  const emitterBaseEmissive =
    (mesh.userData.emitterBaseEmissive as THREE.Color | undefined) ?? new THREE.Color(0x2563eb);
  const emitterBaseEmissiveIntensity =
    (mesh.userData.emitterBaseEmissiveIntensity as number | undefined) ?? 0;
  const resetEmissive = (material: THREE.MeshStandardMaterial) => {
    if (isEmitter) {
      material.emissive.copy(emitterBaseEmissive);
      material.emissiveIntensity = emitterBaseEmissiveIntensity;
      return;
    }
    material.emissive.setHex(0x000000);
    material.emissiveIntensity = 0;
  };

  if (state === 'selected') {
    materials.forEach((material) => {
      resetEmissive(material);
    });
    mesh.renderOrder = baseRenderOrder;
    return;
  }

  if (state === 'hovered') {
    materials.forEach((material) => {
      material.emissive.setHex(0x2563eb);
      material.emissiveIntensity = 0.08;
    });
    if (edgeMaterial) {
      edgeMaterial.color.setHex(0x2563eb);
      edgeMaterial.opacity = 0.72;
    }
    mesh.renderOrder = baseRenderOrder + LAYER_OUTLINE_RENDER_ORDER_OFFSET;
    return;
  }

  materials.forEach((material) => {
    resetEmissive(material);
  });
  if (edgeMaterial) {
    edgeMaterial.color.setHex(edgeBaseColor);
    edgeMaterial.opacity = edgeBaseOpacity;
  }
  mesh.renderOrder = baseRenderOrder;
}

function applySelectedMesh(rt: Runtime, nextSelected: THREE.Mesh | null) {
  const {
    render,
    interaction: { hoveredMesh, selectedMesh: previousSelected },
  } = rt;

  if (previousSelected && previousSelected !== nextSelected) {
    setMeshEmissive(previousSelected, hoveredMesh === previousSelected ? 'hovered' : 'idle');
  }

  if (nextSelected && previousSelected !== nextSelected) {
    setMeshEmissive(nextSelected, 'selected');
  }

  rt.interaction.selectedMesh = nextSelected;
  render();
}

function getRootMeshForHit(object: THREE.Mesh, rootMeshes: THREE.Mesh[]) {
  const rootMesh = object.userData.rootMesh as THREE.Mesh | undefined;
  return rootMesh && rootMeshes.includes(rootMesh) ? rootMesh : object;
}

function getHoverTargetFromMesh(object: THREE.Mesh): DeviceStructureHoverTarget | null {
  const rootMesh = (object.userData.rootMesh as THREE.Mesh | undefined) ?? object;
  const layerId = rootMesh.userData.specId as string | undefined;
  if (!layerId) return null;

  const regionId = object.userData.regionId as string | undefined;
  const regionLabel = object.userData.regionLabel as string | undefined;
  const layerLabel = rootMesh.userData.layerLabel as string | undefined;
  return {
    layerId,
    regionId,
    label: regionLabel || layerLabel || layerId,
  };
}

function getHoverTargetKey(target: DeviceStructureHoverTarget | null) {
  if (!target) return '';
  return `${target.layerId}:${target.regionId ?? ''}`;
}

function playLayerStackIntro(
  layerRuntimes: LayerRuntime[],
  render: () => void,
  expanded: boolean,
  selectedId: string | null,
  onComplete?: () => void,
) {
  const bottomToTop = [...layerRuntimes].reverse();
  let completedPositionTweens = 0;
  const onPositionComplete = () => {
    completedPositionTweens += 1;
    if (completedPositionTweens === bottomToTop.length) {
      onComplete?.();
    }
  };

  bottomToTop.forEach((runtime) => {
    const { mesh } = runtime;
    const target = getLayerDrawerPosition(runtime, selectedId, expanded);
    killTweensOf(mesh.position);
    killTweensOf(mesh.scale);
    mesh.userData.baseY = target.y;
    mesh.visible = false;
    mesh.scale.set(INTRO_WIPE_START_SCALE_X, 1, 1);
    mesh.position.set(
      target.x - (LAYER_BOX_WIDTH * (1 - INTRO_WIPE_START_SCALE_X)) / 2,
      target.y,
      target.z,
    );
  });

  render();

  bottomToTop.forEach((runtime, index) => {
    const { mesh } = runtime;
    const target = getLayerDrawerPosition(runtime, selectedId, expanded);
    const delay = index * 0.16;
    animateVector3(
      mesh.scale,
      {
        x: 1,
      },
      {
        duration: 0.68,
        delay,
        ease: 'power3.out',
        onStart: () => {
          mesh.visible = true;
          render();
        },
        onUpdate: render,
        onComplete: render,
      },
    );
    animateVector3(
      mesh.position,
      {
        x: target.x,
        y: target.y,
        z: target.z,
      },
      {
        duration: 0.68,
        delay,
        ease: 'power3.out',
        onUpdate: render,
        onComplete: () => {
          render();
          onPositionComplete();
        },
      },
    );
  });
}

function prepareLayerStackIntro(layerRuntimes: LayerRuntime[], expanded: boolean) {
  layerRuntimes.forEach(({ mesh, yNormal, yExpanded }) => {
    const targetY = expanded ? yExpanded : yNormal;
    killTweensOf(mesh.position);
    killTweensOf(mesh.scale);
    mesh.userData.baseY = targetY;
    mesh.visible = false;
    mesh.scale.set(INTRO_WIPE_START_SCALE_X, 1, 1);
    mesh.position.set((-LAYER_BOX_WIDTH * (1 - INTRO_WIPE_START_SCALE_X)) / 2, targetY, 0);
  });
}

function getLayerDrawerPosition(
  runtime: LayerRuntime,
  selectedId: string | null,
  expanded: boolean,
) {
  const selected = selectedId === runtime.spec.id;
  return {
    x: selected ? SELECTED_LAYER_DRAWER_OFFSET.x : 0,
    y:
      (expanded ? runtime.yExpanded : runtime.yNormal) +
      (selected ? SELECTED_LAYER_DRAWER_LIFT : 0),
    z: selected ? SELECTED_LAYER_DRAWER_OFFSET.z : 0,
  };
}

function applyLayerDrawerPositions(
  layerRuntimes: LayerRuntime[],
  selectedId: string | null,
  expanded: boolean,
) {
  layerRuntimes.forEach((runtime) => {
    const { mesh } = runtime;
    const target = getLayerDrawerPosition(runtime, selectedId, expanded);
    killTweensOf(mesh.position);
    killTweensOf(mesh.scale);
    mesh.userData.baseY = target.y;
    mesh.visible = true;
    mesh.scale.set(1, 1, 1);
    mesh.position.set(target.x, target.y, target.z);
  });
}

function animateLayerDrawerPositions(
  layerRuntimes: LayerRuntime[],
  selectedId: string | null,
  expanded: boolean,
  render: () => void,
  options: { stagger?: boolean } = {},
) {
  layerRuntimes.forEach((runtime, index) => {
    const { mesh } = runtime;
    const selected = selectedId === runtime.spec.id;
    const target = getLayerDrawerPosition(runtime, selectedId, expanded);
    mesh.userData.baseY = target.y;
    killTweensOf(mesh.position);
    killTweensOf(mesh.scale);
    mesh.visible = true;
    mesh.scale.set(1, 1, 1);
    animateVector3(
      mesh.position,
      {
        x: target.x,
        y: target.y,
        z: target.z,
      },
      {
        duration: selected ? SELECTED_LAYER_DRAWER_DURATION : UNSELECTED_LAYER_DRAWER_DURATION,
        ease: 'power3.out',
        delay: options.stagger ? index * 0.02 : 0,
        onUpdate: render,
        onComplete: render,
      },
    );
  });
}

function getLayerRegionSignature(region: DeviceStructureLayerRegionSpec) {
  const gradient = region.gradient
    ? [
        region.gradient.fromColor,
        region.gradient.toColor,
        region.gradient.fromLabel ?? '',
        region.gradient.toLabel ?? '',
      ].join('~')
    : '';
  return [
    region.id,
    region.name,
    region.kind ?? '',
    region.widthRatio ?? '',
    region.placement ?? '',
    region.displayColor ?? '',
    region.morphology ?? '',
    region.role ?? '',
    region.colorHint ?? '',
    gradient,
  ].join(':');
}

function getLayerPatternSignature(pattern: DeviceStructureLayerPatternSpec | undefined) {
  if (!pattern) return '';
  return [
    pattern.kind,
    pattern.orientation ?? '',
    pattern.count ?? '',
    pattern.rows ?? '',
    pattern.columns ?? '',
    pattern.dutyRatio ?? '',
    pattern.coverageRatio ?? '',
    pattern.displayColor ?? '',
    pattern.opacity ?? '',
    pattern.metalness ?? '',
    pattern.roughness ?? '',
    pattern.label ?? '',
  ].join(':');
}

function getLayerSignature(layer: DeviceStructureLayerSpec) {
  const regions = layer.regions?.map(getLayerRegionSignature).join(',') ?? '';
  const visualStyle = [
    layer.visualStyle?.opacity ?? '',
    layer.visualStyle?.transparent ?? '',
    layer.visualStyle?.depthWrite ?? '',
    layer.visualStyle?.metalness ?? '',
    layer.visualStyle?.roughness ?? '',
    layer.visualStyle?.emission === false ? 'disabled' : (layer.visualStyle?.emission?.color ?? ''),
    layer.visualStyle?.emission === false ? '' : (layer.visualStyle?.emission?.intensity ?? ''),
    layer.visualStyle?.emission ? 'emitting' : '',
  ].join(':');
  return [
    layer.id,
    layer.segmentHeight,
    layer.displayColor,
    layer.name,
    layer.sceneLabel ?? '',
    layer.physics.typicalThicknessRange,
    layer.physics.typicalMaterial,
    layer.functionality,
    regions,
    getLayerPatternSignature(layer.pattern),
    visualStyle,
  ].join(':');
}

export function useDeviceStructureScene(
  containerRef: RefObject<HTMLDivElement | null>,
  params: DeviceStructureSceneParams,
) {
  const paramsRef = useRef(params);
  useEffect(() => {
    paramsRef.current = params;
  });

  const introPlayedKeyRef = useRef<string | null>(null);
  const runtimeRef = useRef<Runtime | null>(null);

  const layersKey = params.layers.map(getLayerSignature).join('|');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const { layers, frustumHalfHeight, onSelectLayerId } = paramsRef.current;
    const isDark = paramsRef.current.themeMode === 'dark';
    if (layers.length === 0) {
      return;
    }

    const measure = () => {
      const width = Math.max(container.clientWidth, 1);
      const height = Math.max(container.clientHeight, 1);
      return { width, height };
    };

    const { width: initialWidth, height: initialHeight } = measure();

    const scene = new THREE.Scene();

    const aspect = initialWidth / initialHeight;
    const camera = new THREE.OrthographicCamera(
      (frustumHalfHeight * aspect) / -2,
      (frustumHalfHeight * aspect) / 2,
      frustumHalfHeight / 2,
      frustumHalfHeight / -2,
      0.1,
      1000,
    );
    const initialSceneCenterX = getSceneCenterX(initialWidth);
    camera.position.set(
      DEFAULT_CAMERA_POSITION.x + initialSceneCenterX,
      DEFAULT_CAMERA_POSITION.y,
      DEFAULT_CAMERA_POSITION.z,
    );
    camera.lookAt(
      initialSceneCenterX + DEFAULT_CAMERA_TARGET.x,
      DEFAULT_CAMERA_TARGET.y,
      DEFAULT_CAMERA_TARGET.z,
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    applyRendererOutputColorSpace(renderer);
    applyModernPhysicalLights(renderer);
    renderer.setSize(initialWidth, initialHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    const glCanvas = renderer.domElement;
    glCanvas.style.position = 'absolute';
    glCanvas.style.inset = '0';
    glCanvas.style.zIndex = '1';
    container.appendChild(glCanvas);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.enableRotate = true;
    controls.rotateSpeed = 0.85;
    controls.minZoom = 0.9;
    controls.maxZoom = 1.45;
    controls.minPolarAngle = MIN_POLAR_ANGLE;
    controls.maxPolarAngle = MAX_POLAR_ANGLE;
    controls.minAzimuthAngle = Number.NEGATIVE_INFINITY;
    controls.maxAzimuthAngle = Number.POSITIVE_INFINITY;
    controls.target.set(
      initialSceneCenterX + DEFAULT_CAMERA_TARGET.x,
      DEFAULT_CAMERA_TARGET.y,
      DEFAULT_CAMERA_TARGET.z,
    );
    controls.update();

    scene.add(new THREE.AmbientLight(0xffffff, isDark ? 1.08 : 0.82));
    const dirLight = new THREE.DirectionalLight(isDark ? 0xfef3c7 : 0xf8fbff, isDark ? 1.05 : 0.68);
    dirLight.position.set(6, 12, 7);
    scene.add(dirLight);
    const fillLight = new THREE.DirectionalLight(
      isDark ? 0xe0f2fe : 0xdbeafe,
      isDark ? 0.42 : 0.22,
    );
    fillLight.position.set(-8, 4, 10);
    scene.add(fillLight);
    const hemi = new THREE.HemisphereLight(
      isDark ? 0xffffff : 0xf8fbff,
      isDark ? 0x0f172a : 0xcbd5e1,
      isDark ? 0.5 : 0.32,
    );
    hemi.position.set(0, 18, 0);
    scene.add(hemi);

    const layersGroup = new THREE.Group();
    layersGroup.rotation.y = SHOWCASE_ROTATION_Y;
    layersGroup.scale.setScalar(LAYER_STACK_SCALE);
    scene.add(layersGroup);

    const gapNormal = 0.16;
    const gapExpanded = 0.86;
    const layerRuntimes = buildLayerMeshes(
      layers,
      gapNormal,
      gapExpanded,
      isDark ? 'dark' : 'light',
      Boolean(paramsRef.current.showLayerLabels),
    );
    layerRuntimes.forEach(({ mesh }) => layersGroup.add(mesh));

    layersGroup.position.x = initialSceneCenterX;

    const referenceFloorYNormal = getReferenceFloorY(layerRuntimes, false);
    const referenceFloorYExpanded = getReferenceFloorY(layerRuntimes, true);
    const referenceGroup = createSceneReferenceGroup(
      paramsRef.current.expanded ? referenceFloorYExpanded : referenceFloorYNormal,
      initialSceneCenterX,
      isDark,
    );
    scene.add(referenceGroup);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const pointerDownState = {
      x: 0,
      y: 0,
      object: null as THREE.Mesh | null,
    };
    const interaction = {
      hoveredMesh: null as THREE.Mesh | null,
      selectedMesh: null as THREE.Mesh | null,
    };
    let lastHoverTargetKey = '';

    const renderState = { id: null as number | null };

    const render = () => {
      renderState.id = null;
      renderer.render(scene, camera);
    };

    const requestRender = () => {
      if (renderState.id !== null) return;
      renderState.id = requestAnimationFrame(render);
    };

    const rootMeshes = layerRuntimes.map((r) => r.mesh);
    const meshes = layerRuntimes.flatMap((r) => {
      const regionMeshes = (r.mesh.userData.regionMeshes as THREE.Mesh[] | undefined) ?? [];
      return regionMeshes.length > 0 ? regionMeshes : [r.mesh];
    });

    const ndcFromEvent = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(rect.width, 1);
      const height = Math.max(rect.height, 1);
      pointer.x = ((event.clientX - rect.left) / width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / height) * 2 + 1;
    };

    const pickRawHits = (event: PointerEvent) => {
      ndcFromEvent(event);
      raycaster.setFromCamera(pointer, camera);
      return raycaster.intersectObjects(meshes, false);
    };

    const pickHoverMesh = (event: PointerEvent) => {
      const hits = pickRawHits(event);
      const selectedLayerId = paramsRef.current.selectedLayerId;
      const hit =
        (selectedLayerId
          ? hits.find((item) => {
              const object = item.object as THREE.Mesh;
              const rootMesh = getRootMeshForHit(object, rootMeshes);
              return rootMesh.userData.specId === selectedLayerId;
            })
          : null) ??
        hits.find((item) => {
          const object = item.object as THREE.Mesh;
          const rootMesh = getRootMeshForHit(object, rootMeshes);
          const regionMeshes = rootMesh.userData.regionMeshes as THREE.Mesh[] | undefined;
          return Boolean(object.userData.regionId && regionMeshes && regionMeshes.length >= 3);
        }) ??
        hits[0];
      return hit ? (hit.object as THREE.Mesh) : null;
    };

    const pickLayerMesh = (event: PointerEvent) => {
      const object = (pickRawHits(event)[0]?.object as THREE.Mesh | undefined) ?? null;
      return object ? getRootMeshForHit(object, rootMeshes) : null;
    };

    const onPointerMove = (event: PointerEvent) => {
      const hitObject = pickHoverMesh(event);
      const object = hitObject ? getRootMeshForHit(hitObject, rootMeshes) : null;
      const canvas = renderer.domElement;
      const selected = interaction.selectedMesh;
      const hovered = interaction.hoveredMesh;

      if (object) {
        canvas.style.cursor = 'pointer';
        if (hovered && hovered !== object) {
          if (hovered !== selected) {
            setMeshEmissive(hovered, 'idle');
          }
        }
        if (hovered !== object) {
          paramsRef.current.onHoverLayerId?.(
            (object.userData.specId as string | undefined) ?? null,
          );
        }
        const hoverTarget = hitObject ? getHoverTargetFromMesh(hitObject) : null;
        const hoverTargetKey = getHoverTargetKey(hoverTarget);
        if (hoverTargetKey !== lastHoverTargetKey) {
          paramsRef.current.onHoverTarget?.(hoverTarget);
          lastHoverTargetKey = hoverTargetKey;
        }
        interaction.hoveredMesh = object;
        if (object !== selected) {
          setMeshEmissive(object, 'hovered');
        }
        requestRender();
      } else {
        canvas.style.cursor = 'default';
        if (hovered && hovered !== selected) {
          setMeshEmissive(hovered, 'idle');
        }
        if (hovered) {
          paramsRef.current.onHoverLayerId?.(null);
        }
        if (lastHoverTargetKey) {
          paramsRef.current.onHoverTarget?.(null);
          lastHoverTargetKey = '';
        }
        interaction.hoveredMesh = null;
        requestRender();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      pointerDownState.x = event.clientX;
      pointerDownState.y = event.clientY;
      pointerDownState.object = pickLayerMesh(event);
    };

    const onPointerUp = (event: PointerEvent) => {
      const object = pickLayerMesh(event);
      const moved = Math.hypot(
        event.clientX - pointerDownState.x,
        event.clientY - pointerDownState.y,
      );
      if (moved > 4 || object !== pointerDownState.object) {
        pointerDownState.object = null;
        return;
      }

      const clearSelection = () => {
        applySelectedMesh(rt, null);
        onSelectLayerId?.(null);
        updateLayerHighlight(layerRuntimes, null);
        animateLayerDrawerPositions(layerRuntimes, null, paramsRef.current.expanded, requestRender);
        requestRender();
      };

      if (object) {
        const id = object.userData.specId as string;
        const selectedId =
          paramsRef.current.selectedLayerId ??
          (interaction.selectedMesh?.userData.specId as string | undefined) ??
          null;

        if (selectedId === id) {
          clearSelection();
          pointerDownState.object = null;
          return;
        }

        applySelectedMesh(rt, object);
        onSelectLayerId?.(id);
        updateLayerHighlight(layerRuntimes, id);
        animateLayerDrawerPositions(layerRuntimes, id, paramsRef.current.expanded, requestRender);
        requestRender();
      }

      if (!object && (interaction.selectedMesh || paramsRef.current.selectedLayerId !== null)) {
        clearSelection();
      }

      pointerDownState.object = null;
    };

    const onResize = () => {
      const { width, height } = measure();
      const nextAspect = width / height;
      const fh = paramsRef.current.frustumHalfHeight;
      camera.left = (-fh * nextAspect) / 2;
      camera.right = (fh * nextAspect) / 2;
      camera.top = fh / 2;
      camera.bottom = -fh / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      const sceneCenterX = getSceneCenterX(width);
      layersGroup.position.x = sceneCenterX;
      referenceGroup.position.x = sceneCenterX;
      requestRender();
    };

    const canvas = renderer.domElement;
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    const onControlsChange = () => requestRender();
    controls.addEventListener('change', onControlsChange);

    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => onResize());
    resizeObserver?.observe(container);

    const hasPlayedIntro = introPlayedKeyRef.current === layersKey;
    const rt: Runtime = {
      scene,
      camera,
      renderer,
      controls,
      layersGroup,
      referenceGroup,
      layerRuntimes,
      frustumHalfHeight,
      referenceFloorYNormal,
      referenceFloorYExpanded,
      render: requestRender,
      renderState,
      interaction,
      onResize,
      onPointerMove,
      onPointerDown,
      onPointerUp,
      onControlsChange,
      resizeObserver,
      introObserver: null,
      introAnimating: false,
      skipNextLayoutEffect: true,
    };
    runtimeRef.current = rt;

    let introFallbackTimer: number | null = null;
    const startIntroOnce = () => {
      if (introPlayedKeyRef.current === layersKey) return;
      introPlayedKeyRef.current = layersKey;
      rt.introObserver?.disconnect();
      rt.introObserver = null;
      rt.introAnimating = true;
      playLayerStackIntro(
        layerRuntimes,
        requestRender,
        paramsRef.current.expanded,
        paramsRef.current.selectedLayerId,
        () => {
          rt.introAnimating = false;
          animateLayerDrawerPositions(
            layerRuntimes,
            paramsRef.current.selectedLayerId,
            paramsRef.current.expanded,
            requestRender,
          );
        },
      );
    };

    if (hasPlayedIntro) {
      applyLayerDrawerPositions(
        layerRuntimes,
        paramsRef.current.selectedLayerId,
        paramsRef.current.expanded,
      );
    } else {
      prepareLayerStackIntro(layerRuntimes, paramsRef.current.expanded);

      if (typeof IntersectionObserver === 'undefined') {
        startIntroOnce();
      } else {
        const introObserver = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (!entry?.isIntersecting || introPlayedKeyRef.current === layersKey) return;
            startIntroOnce();
          },
          { threshold: 0.24 },
        );
        rt.introObserver = introObserver;
        introObserver.observe(container);

        introFallbackTimer = window.setTimeout(() => {
          if (introPlayedKeyRef.current === layersKey) return;
          startIntroOnce();
        }, 180);
      }
    }

    requestRender();
    applySelectedMesh(
      rt,
      paramsRef.current.selectedLayerId === null || paramsRef.current.selectedLayerId === undefined
        ? null
        : (layerRuntimes.find(({ spec }) => spec.id === paramsRef.current.selectedLayerId)?.mesh ??
            null),
    );
    updateLayerHighlight(layerRuntimes, paramsRef.current.selectedLayerId);
    paramsRef.current.onSceneReady?.();

    return () => {
      if (introFallbackTimer !== null) {
        window.clearTimeout(introFallbackTimer);
      }
      disposeRuntime(rt);
      runtimeRef.current = null;
    };
  }, [containerRef, layersKey, params.themeMode, params.showLayerLabels]);

  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt) return;
    if (rt.skipNextLayoutEffect) {
      rt.skipNextLayoutEffect = false;
      return;
    }
    const expanded = paramsRef.current.expanded;
    const nextReferenceFloorY = expanded ? rt.referenceFloorYExpanded : rt.referenceFloorYNormal;
    killTweensOf(rt.referenceGroup.position);
    animateVector3(
      rt.referenceGroup.position,
      { y: nextReferenceFloorY },
      {
        duration: 0.28,
        ease: 'power2.inOut',
        onUpdate: rt.render,
        onComplete: rt.render,
      },
    );
    if (rt.introAnimating) {
      rt.render();
      return;
    }
    if (introPlayedKeyRef.current !== layersKey) {
      prepareLayerStackIntro(rt.layerRuntimes, expanded);
      rt.render();
      return;
    }

    animateLayerDrawerPositions(
      rt.layerRuntimes,
      paramsRef.current.selectedLayerId,
      expanded,
      rt.render,
      { stagger: true },
    );
  }, [params.expanded, params.themeMode, layersKey]);

  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt) return;
    const nextSelected =
      paramsRef.current.selectedLayerId === null || paramsRef.current.selectedLayerId === undefined
        ? null
        : (rt.layerRuntimes.find(({ spec }) => spec.id === paramsRef.current.selectedLayerId)
            ?.mesh ?? null);

    applySelectedMesh(rt, nextSelected);
    updateLayerHighlight(rt.layerRuntimes, paramsRef.current.selectedLayerId);
    if (introPlayedKeyRef.current !== layersKey || rt.introAnimating) {
      rt.render();
      return;
    }
    animateLayerDrawerPositions(
      rt.layerRuntimes,
      paramsRef.current.selectedLayerId,
      paramsRef.current.expanded,
      rt.render,
    );
    rt.render();
  }, [params.selectedLayerId, params.themeMode, layersKey]);

  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt) return;
    const container = containerRef.current;
    const width = container ? Math.max(container.clientWidth, 1) : 0;
    const sceneCenterX = getSceneCenterX(width);
    killTweensOf(rt.camera.position);
    animateVector3(
      rt.camera.position,
      {
        x: DEFAULT_CAMERA_POSITION.x + sceneCenterX,
        y: DEFAULT_CAMERA_POSITION.y,
        z: DEFAULT_CAMERA_POSITION.z,
      },
      {
        duration: 1,
        ease: 'power2.inOut',
        onUpdate: () => {
          rt.controls.target.set(sceneCenterX, 0, 0);
          rt.controls.target.y = DEFAULT_CAMERA_TARGET.y;
          rt.controls.target.z = DEFAULT_CAMERA_TARGET.z;
          rt.controls.update();
          rt.render();
        },
        onComplete: () => {
          rt.controls.target.set(sceneCenterX, DEFAULT_CAMERA_TARGET.y, DEFAULT_CAMERA_TARGET.z);
          rt.controls.update();
          rt.render();
        },
      },
    );
  }, [containerRef, params.resetSignal, layersKey]);

  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt) return;
    const fh = paramsRef.current.frustumHalfHeight;
    if (rt.frustumHalfHeight === fh) return;
    rt.frustumHalfHeight = fh;
    const container = containerRef.current;
    if (!container) return;
    const aspect = Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1);
    rt.camera.left = (-fh * aspect) / 2;
    rt.camera.right = (fh * aspect) / 2;
    rt.camera.top = fh / 2;
    rt.camera.bottom = -fh / 2;
    rt.camera.updateProjectionMatrix();
    rt.render();
  }, [params.frustumHalfHeight, layersKey]);
}
