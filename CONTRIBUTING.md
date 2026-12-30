# Contributing to @zetamat-ai/matsci-device-viewer-kit

[English](./CONTRIBUTING.md) | [中文](./CONTRIBUTING.zh-CN.md)

Thank you for contributing to `@zetamat-ai/matsci-device-viewer-kit`!

## Development Setup

- Node.js `^20.19.0` or `^22.12.0`
- `pnpm` (`11.x`)

```bash
pnpm install
pnpm storybook        # Storybook 11 3D device showcase (port 6010)
pnpm check            # vp check + typecheck + test + build + publint
```

## Architecture Guardrails

1. **Wide Three.js Compatibility (`>=0.152.0 <0.195.0`)**: Always import `OrbitControls` from `three/examples/jsm/controls/OrbitControls.js` (not `three/addons/...`), route renderer/texture color spaces and light unit normalization through `src/device-structure-3d/threeCompat.ts`, and dispose every geometry, material, and texture on unmount.
2. **Scoped Styling**: Use `.mdvk-*` classes in `src/styles/index.css`; do not introduce global CSS resets or external UI kits.
3. **On-Demand Rendering**: Never introduce an idle `requestAnimationFrame` loop; render only on pointer interaction, tween steps, or `ResizeObserver` callbacks.

## License

Contributions are licensed under the [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE).
