<img src="https://raw.githubusercontent.com/ZetaMat-AI/matsci-device-viewer-kit/main/docs/assets/logo.svg" width="52" height="52" align="left" alt="@zetamat-ai/matsci-device-viewer-kit logo" />

# @zetamat-ai/matsci-device-viewer-kit

[简体中文](./README.zh-CN.md) · [English](./README.md)

[![npm](https://img.shields.io/npm/v/%40zetamat-ai%2Fmatsci-device-viewer-kit?style=flat-square)](https://www.npmjs.com/package/@zetamat-ai/matsci-device-viewer-kit)
[![Storybook](https://img.shields.io/badge/Storybook-Live%20Demo-ff4785?style=flat-square)](https://zetamat-ai.github.io/matsci-device-viewer-kit/)
[![CI](https://img.shields.io/github/actions/workflow/status/ZetaMat-AI/matsci-device-viewer-kit/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/ZetaMat-AI/matsci-device-viewer-kit/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/License-MITNC--1.0-dc2626?style=flat-square)](./LICENSE)

面向钙钛矿光伏、OLED、多层 LED、正交电极阵列与半导体薄膜体系的 **React + Three.js** 3D 器件垂直叠层结构查看器。

- **在线 Storybook 演示**：https://zetamat-ai.github.io/matsci-device-viewer-kit/ · **AI 索引**：[llms.txt](https://zetamat-ai.github.io/matsci-device-viewer-kit/llms.txt)

## 核心特性

- **正交 3D 叠层交互剖面**：相对层厚映射、点击抽屉式抽出高亮、爆炸/还原补间动画、高清层表面文字贴图及亮/暗双主题。
- **丰富的薄膜与图案化图元**：支持均质层、横向组分渐变（`gradient`）、量子点/荧光颗粒散点（`particle`）、条形/像素电极阵列、透明封装层与自发光层。
- **Three.js 宽版本兼容**：支持 `three >=0.152.0 <0.195.0`，内置跨版本色彩空间与物理光照强度归一化、按需渲染与完整 GPU 资源释放。

## 安装

```bash
pnpm add @zetamat-ai/matsci-device-viewer-kit three
```

Peer 依赖：`react >=18 <20`、`react-dom >=18 <20`、`three >=0.152.0 <0.195.0`。

## 快速上手

```tsx
import {
  DeviceStructureViewer,
  type DeviceStructureLayerSpec,
} from '@zetamat-ai/matsci-device-viewer-kit';
import '@zetamat-ai/matsci-device-viewer-kit/style.css';

const layers: DeviceStructureLayerSpec[] = [
  {
    id: 'glass',
    name: '玻璃基底',
    segmentHeight: 0.5,
    displayColor: 0xdae8fc,
    physics: {
      typicalMaterial: 'SiO2 玻璃',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '0.5 mm',
    },
    functionality: '透明刚性衬底与封装支撑。',
  },
  {
    id: 'ito',
    name: 'ITO 透明阳极',
    segmentHeight: 0.18,
    displayColor: 0x93c5fd,
    physics: {
      typicalMaterial: 'In2O3:Sn',
      energyLevelOrWorkfunction: '-4.7 eV',
      typicalThicknessRange: '150 nm',
    },
    functionality: '前表面透明导电电极。',
  },
];

export function DeviceCard() {
  return <DeviceStructureViewer layers={layers} minHeightPx={520} themeMode="light" />;
}
```

## 子路径导出

| 子路径                                                 | 导出内容                                                                                         |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| `@zetamat-ai/matsci-device-viewer-kit`（或 `/viewer`） | `DeviceStructureViewer`、`DeviceStructureCanvas`、`DeviceStructureLayerSpec`、`threeCompat` 工具 |
| `@zetamat-ai/matsci-device-viewer-kit/style.css`       | `.mdvk-*` 作用域样式表（支持 `light` / `dark`）                                                  |

## ZetaMat-AI MatSci 开源矩阵与协议

- [`@zetamat-ai/matsci-crystal-viewer-kit`](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit) — 3D 晶体结构与声子动画查看器
- [`@zetamat-ai/matsci-plot-kit`](https://github.com/ZetaMat-AI/matsci-plot-kit) — 能带/态密度、声子谱、力学极坐标、光学谱与多元相图
- [`@zetamat-ai/matsci-hypergraph-kit`](https://github.com/ZetaMat-AI/matsci-hypergraph-kit) — WebGL2 材料知识图谱与超图组件库
- [`@zetamat-ai/matsci-search-periodic-kit`](https://github.com/ZetaMat-AI/matsci-search-periodic-kit) — 交互式元素周期表与材料搜索栏

详见 [贡献指南](./CONTRIBUTING.zh-CN.md) 与 [CHANGELOG.md](./CHANGELOG.md)。基于 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE) 开源。
