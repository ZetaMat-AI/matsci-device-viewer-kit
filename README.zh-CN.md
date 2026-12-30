# @zetamat-ai/matsci-device-viewer-kit

[简体中文](./README.zh-CN.md) | [English](./README.md)

面向钙钛矿太阳能电池、OLED、多层 RGB LED、交叉条形电极阵列、渐变纳米线与多层半导体薄膜体系的 React + Three.js 3D 器件垂直叠层结构查看器。

## 核心特性

- **交互式正交 3D 叠层剖面**：视觉层厚自适应映射、点击抽屉式选中抽出、爆炸/还原补间视图（自动适配 `prefers-reduced-motion`）、高清 `CanvasTexture` 层表面文字贴图，以及 `light` / `dark` 双主题光照与面板。
- **丰富的薄膜与图案化表达**：支持均质层、同层横向组分渐变区域（`gradient`）、量子点/荧光粉颗粒散点（`particle`）、交叉电极线阵（`line-array`）、像素岛阵列（`pixel-array`）、透明封装层与自发光层（`emission`）。
- **宽版本 Three.js 兼容与按需渲染**：原生兼容 **`three` `>=0.152.0 <0.195.0`**（内置 `threeCompat` 统一 `r152–r194+` 色彩空间、物理光照亮度标尺与全槽位纹理/几何卸载释放），静止态零常驻渲染循环。

## 安装

```bash
pnpm add @zetamat-ai/matsci-device-viewer-kit react react-dom three

# 内部 @gnosys 镜像源使用方：
# pnpm add @gnosys/matsci-device-viewer-kit react react-dom three
```

在宿主应用入口引入一次作用域样式表：

```ts
import '@zetamat-ai/matsci-device-viewer-kit/style.css';
```

## 快速上手

```tsx
import {
  DeviceStructureViewer,
  type DeviceStructureLayerSpec,
} from '@zetamat-ai/matsci-device-viewer-kit';
import '@zetamat-ai/matsci-device-viewer-kit/style.css';

export function DeviceStackCard({ layers }: { layers: readonly DeviceStructureLayerSpec[] }) {
  return <DeviceStructureViewer layers={layers} minHeightPx={540} themeMode="light" />;
}
```

## 双域发布（开源 `@zetamat-ai` + 内部 `@gnosys`）

- 发布至开源 npm（`@zetamat-ai/matsci-device-viewer-kit`）：`pnpm release:publish:npm`
- 发布至内部镜像源（`@gnosys/matsci-device-viewer-kit`）：复制 `.env.publish.example` 为 `.env.publish.local`（默认 `MIRROR_SCOPE=@gnosys`），运行 `pnpm release:publish:mirror`。

## 开发与校验（Vite+ `vp` & Storybook 11）

```bash
pnpm install
pnpm storybook        # 启动 Storybook 11 3D 器件多场景演示站（端口 6010）
pnpm exec vp check    # Oxfmt + Oxlint 检查
pnpm typecheck        # TypeScript 类型检查
pnpm build            # vp pack 构建 ESM、.d.ts 与 dist/style.css
pnpm publint          # 发包导出契约检查
pnpm check            # 一键全链路门禁校验
```

## 开源协议

[MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)
