# Changelog

All notable changes to `@zetamat-ai/matsci-device-viewer-kit` are documented in this file.

## 0.1.1 - 2026-12-30

Package: `@zetamat-ai/matsci-device-viewer-kit`

- Verify GitHub Actions OIDC Trusted Publishing and enable automated GitHub Pages Storybook 11 deployment.

## 0.1.0 - 2026-12-30

Package: `@zetamat-ai/matsci-device-viewer-kit`

- Initial standalone open-source & dual-registry (`@zetamat-ai` / `@gnosys`) release extracted from `gnosys-materials-ui` on Vite+ (`vp`) and Storybook 11.
- Added wide Three.js peer compatibility (`>=0.152.0 <0.195.0`) via `threeCompat.ts` (sRGB color space, physical light unit normalization across r152–r194+, and multi-slot texture/geometry hierarchy disposal).
- Replaced CSS Modules with scoped `.mdvk-*` stylesheet (`light` and `dark` themes) for clean library consumption.
