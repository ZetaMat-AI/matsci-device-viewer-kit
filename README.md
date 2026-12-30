# @zetamat-ai/matsci-device-viewer-kit

[English](./README.md) | [简体中文](./README.zh-CN.md)

Interactive React and Three.js 3D vertical device stack schematic viewer for perovskite solar cells, OLEDs, multilayer RGB LEDs, crossbar electrode arrays, graded nanowires, and thin-film semiconductor architectures.

## Highlights

- **Orthographic 3D Device Stack**: Proportional visual layer thickness mapping, interactive layer & in-plane region selection, explode/collapse tweening (`prefers-reduced-motion` aware), drawer-pull highlight, high-DPI `CanvasTexture` surface labels, and `light` / `dark` theme lighting.
- **Rich Architectural Primitives**: Supports solid films, horizontal composition gradients (`gradient`), quantum-dot / phosphor particle dispersions (`particle`), crossbar `line-array` and `pixel-array` patterned electrodes, transparent encapsulants, and emissive LED layers.
- **Wide Three.js Peer Compatibility**: Supports **`three` `>=0.152.0 <0.195.0`** (`r152` through `r194+`) with automatic sRGB color-space / physical light-intensity normalization (`threeCompat.ts`) and deterministic on-demand rendering + complete GPU resource disposal.

## Installation

```bash
pnpm add @zetamat-ai/matsci-device-viewer-kit react react-dom three

# Internal @gnosys mirror registry consumers:
# pnpm add @gnosys/matsci-device-viewer-kit react react-dom three
```

Import the scoped stylesheet once in your host application:

```ts
import '@zetamat-ai/matsci-device-viewer-kit/style.css';
```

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
      typicalMaterial: 'SiO2 Glass',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '0.5 mm',
    },
    functionality: 'Rigid optical substrate and mechanical support.',
  },
  {
    id: 'ito',
    name: 'ITO Transparent Anode',
    segmentHeight: 0.18,
    displayColor: 0x93c5fd,
    physics: {
      typicalMaterial: 'In2O3:Sn',
      energyLevelOrWorkfunction: '-4.7 eV',
      typicalThicknessRange: '120–150 nm',
    },
    functionality: 'Transparent conductive front electrode.',
  },
];

export function PerovskiteStackView() {
  return <DeviceStructureViewer layers={layers} minHeightPx={540} themeMode="light" />;
}
```

## Dual Registry Publishing (`@zetamat-ai` & `@gnosys`)

- **Public npm (`@zetamat-ai/matsci-device-viewer-kit`)**: `pnpm release:publish:npm`
- **Internal mirror (`@gnosys/matsci-device-viewer-kit`)**: copy `.env.publish.example` to `.env.publish.local` (`MIRROR_SCOPE=@gnosys`) and run `pnpm release:publish:mirror`.

## Toolchain & Verification

Built with **Vite+ (`vp`)** and **Storybook 11**:

```bash
pnpm install
pnpm storybook        # Interactive Storybook 11 3D device showcase (port 6010)
pnpm exec vp check    # Oxfmt + Oxlint
pnpm typecheck        # TypeScript strict check
pnpm build            # vp pack ESM + .d.ts + dist/style.css
pnpm publint          # Package export contract check
pnpm check            # Full verification pipeline
```

## License

[MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)
