# `@zetamat-ai/matsci-device-viewer-kit` Agent Instructions

This repository builds `@zetamat-ai/matsci-device-viewer-kit` (and internal mirror `@gnosys/matsci-device-viewer-kit`), a React + Three.js 3D layered device stack visualization library using Vite+ (`vp`) and Storybook 11.

## Non-Negotiable Architecture Rules

1. **Wide Three.js Peer Compatibility (`>=0.152.0 <0.195.0`)**:
   - Always import `OrbitControls` from `three/examples/jsm/controls/OrbitControls.js` (never `three/addons/...`).
   - Use `applyRendererOutputColorSpace`, `applyModernPhysicalLights`, `applyTextureSRGBColorSpace`, and `disposeThreeHierarchy` from `src/device-structure-3d/threeCompat.ts`.
2. **Scoped CSS & Zero Heavy UI Dependencies**:
   - All classes in `src/styles/index.css` use `.mdvk-*` prefixes supporting both `light` and `dark` themes (`data-theme`).
3. **On-Demand Rendering & Deterministic Disposal**:
   - Render strictly on interaction, tween animation, or container resize, and dispose all geometries, materials, textures, controls, and WebGLRenderer resources on unmount.
4. **Dual-Scope Publishing**:
   - Public npm publishes `@zetamat-ai/matsci-device-viewer-kit`; internal mirror (`pnpm release:publish:mirror`) stages and rewrites scope to `@gnosys/matsci-device-viewer-kit` via `scripts/release.mjs`.

## Verification Commands

- Lint + Format (Vite+): `pnpm exec vp check`
- Typecheck: `pnpm typecheck`
- Build (`vp pack`): `pnpm build`
- Package Exports Validation: `pnpm publint`
- Storybook 11 Static Build: `pnpm build-storybook`
- All Checks: `pnpm check`
