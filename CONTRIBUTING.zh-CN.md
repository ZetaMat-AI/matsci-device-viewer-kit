# 贡献指南（@zetamat-ai/matsci-device-viewer-kit）

[中文](./CONTRIBUTING.zh-CN.md) | [English](./CONTRIBUTING.md)

感谢你参与 `@zetamat-ai/matsci-device-viewer-kit` 的开发与共建！

## 本地开发

- Node.js `^20.19.0` 或 `^22.12.0`
- `pnpm`（`11.x`）

```bash
pnpm install
pnpm storybook        # 启动 Storybook 11 3D 器件演示（端口 6010）
pnpm check            # 一键执行 vp check + typecheck + test + build + publint
```

## 架构守则

1. **Three.js 宽版本兼容（`>=0.152.0 <0.195.0`）**：`OrbitControls` 固定从 `three/examples/jsm/controls/OrbitControls.js` 导入，色彩空间与物理光照单位统一通过 `threeCompat.ts` 归一化，卸载时完整释放几何、材质与贴图。
2. **作用域样式**：所有组件样式统一在 `src/styles/index.css` 中使用 `.mdvk-*` 前缀。
3. **按需渲染**：保持交互/补间/尺寸变化驱动的按需 `requestAnimationFrame`，不引入空转常驻渲染循环。

## 开源协议

提交贡献即表示同意按 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE) 授权发布。
