<img src="https://raw.githubusercontent.com/ZetaMat-AI/matsci-device-viewer-kit/main/docs/assets/logo.svg" width="52" height="52" align="left" alt="@zetamat-ai/matsci-device-viewer-kit logo" />

# @zetamat-ai/matsci-device-viewer-kit

[English](./README.md) · [简体中文](./README.zh-CN.md)

[![npm](https://img.shields.io/npm/v/%40zetamat-ai%2Fmatsci-device-viewer-kit?style=flat-square)](https://www.npmjs.com/package/@zetamat-ai/matsci-device-viewer-kit)
[![Storybook](https://img.shields.io/badge/Storybook-Live%20Demo-ff4785?style=flat-square)](https://zetamat-ai.github.io/matsci-device-viewer-kit/)
[![CI](https://img.shields.io/github/actions/workflow/status/ZetaMat-AI/matsci-device-viewer-kit/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/ZetaMat-AI/matsci-device-viewer-kit/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/License-MITNC--1.0-dc2626?style=flat-square)](./LICENSE)

Interactive **React + Three.js** 3D vertical device stack viewer for perovskite solar cells, OLEDs, multilayer LEDs, crossbar electrode arrays, and thin-film semiconductors.

- **Live Storybook Demo**: https://zetamat-ai.github.io/matsci-device-viewer-kit/ · **AI Agents**: [llms.txt](https://zetamat-ai.github.io/matsci-device-viewer-kit/llms.txt)

## Highlights

- **Orthographic 3D Stack Inspection**: Proportional visual thickness mapping, click-to-pull layer selection, explode/collapse tweening, high-DPI surface labels, and `light` / `dark` themes.
- **Rich Thin-Film Primitives**: Solid slabs, in-plane composition gradients (`gradient`), quantum-dot/phosphor dispersions (`particle`), `line-array` / `pixel-array` electrodes, transparent encapsulants, and emissive layers.
- **Wide Three.js Compatibility**: Supports `three >=0.152.0 <0.195.0` with unified sRGB color-space & physical light calibration, on-demand rendering, and full GPU disposal.

## Installation

```bash
pnpm add @zetamat-ai/matsci-device-viewer-kit three
```

Peer dependencies: `react >=18 <20`, `react-dom >=18 <20`, `three >=0.152.0 <0.195.0`.

## Quick Start

```tsx
import {
  DeviceStructureViewer,
  type DeviceStructureLayerSpec,
} from '@zetamat-ai/matsci-device-viewer-kit';
import '@zetamat-ai/matsci-device-viewer-kit/style.css';

const layers: DeviceStructureLayerSpec[] = [
  {
    id: 'glass',
    name: 'Glass Substrate',
    segmentHeight: 0.5,
    displayColor: 0xdae8fc,
    physics: {
      typicalMaterial: 'SiO2',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '0.5 mm',
    },
    functionality: 'Rigid optical substrate.',
  },
  {
    id: 'ito',
    name: 'ITO Anode',
    segmentHeight: 0.18,
    displayColor: 0x93c5fd,
    physics: {
      typicalMaterial: 'In2O3:Sn',
      energyLevelOrWorkfunction: '-4.7 eV',
      typicalThicknessRange: '150 nm',
    },
    functionality: 'Transparent front electrode.',
  },
];

export function DeviceCard() {
  return <DeviceStructureViewer layers={layers} minHeightPx={520} themeMode="light" />;
}
```

## Subpath Exports

| Subpath                                               | Contents                                                                                            |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `@zetamat-ai/matsci-device-viewer-kit` (or `/viewer`) | `DeviceStructureViewer`, `DeviceStructureCanvas`, `DeviceStructureLayerSpec`, `threeCompat` helpers |
| `@zetamat-ai/matsci-device-viewer-kit/style.css`      | Scoped `.mdvk-*` stylesheet (`light` & `dark` themes)                                               |

## ZetaMat-AI MatSci Ecosystem & License

- [`@zetamat-ai/matsci-crystal-viewer-kit`](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit) — 3D crystal structure & phonon animation viewer
- [`@zetamat-ai/matsci-plot-kit`](https://github.com/ZetaMat-AI/matsci-plot-kit) — Band/DOS, phonon, polar mechanical, optical & 2D/3D phase diagrams
- [`@zetamat-ai/matsci-hypergraph-kit`](https://github.com/ZetaMat-AI/matsci-hypergraph-kit) — WebGL2 materials knowledge hypergraph viewer
- [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit) — Interactive periodic table & materials search bar

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [CHANGELOG.md](./CHANGELOG.md). Licensed under [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE).
