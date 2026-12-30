import type { CSSProperties } from 'react';

/**
 * 单层「物性」展示字段：与具体器件测量值解耦，由业务侧或参考数据填充。
 */
export type DeviceStructureLayerPhysics = {
  /** 典型材料体系（文献/工艺卡片摘要） */
  typicalMaterial: string;
  /**
   * 能级 / 功函数等文字描述；未知或不适用用 `null`，由 UI 统一渲染占位符。
   */
  energyLevelOrWorkfunction: string | null;
  /** 典型厚度范围（展示用字符串，单位由业务约定） */
  typicalThicknessRange: string;
};

export type DeviceStructureLayerRegionKind = 'solid' | 'gradient' | 'particle';

export type DeviceStructureLayerRegionPlacement = 'full' | 'left' | 'right' | 'both_sides';

export type DeviceStructureLayerRegionGradient = {
  /** 起始材料颜色（0xRRGGBB） */
  fromColor: number;
  /** 结束材料颜色（0xRRGGBB） */
  toColor: number;
  /** 起始材料标签，供详情面板展示 */
  fromLabel?: string;
  /** 结束材料标签，供详情面板展示 */
  toLabel?: string;
};

export type DeviceStructureLayerRegionSpec = {
  /** 区域稳定键，同一垂直层内唯一 */
  id: string;
  /** 区域名称 */
  name: string;
  /** 同层区域类型；gradient 会渲染为水平渐变块 */
  kind?: DeviceStructureLayerRegionKind;
  /** 横向占比，省略时均分 */
  widthRatio?: number;
  /** 区域位置语义；both_sides 会渲染为左右两个电极块 */
  placement?: DeviceStructureLayerRegionPlacement;
  /** 普通区域颜色（0xRRGGBB） */
  displayColor?: number;
  /** 渐变区域配置 */
  gradient?: DeviceStructureLayerRegionGradient;
  /** 形貌描述，例如 nanowires */
  morphology?: string;
  /** 组分功能语义，例如 green converter / red converter */
  role?: string;
  /** 显式颜色语义，例如 blue / green / red */
  colorHint?: string;
};

export type DeviceStructureLayerPatternKind = 'line-array' | 'pixel-array';

export type DeviceStructureLayerPatternSpec = {
  /** 图案化层类型：平行电极阵列或像素/有源岛阵列 */
  kind: DeviceStructureLayerPatternKind;
  /** 条形阵列主方向；line-array 必填，pixel-array 作为排布方向提示 */
  orientation?: 'x' | 'z';
  /** 阵列列数或条带数量 */
  count?: number;
  /** pixel-array 的行数 */
  rows?: number;
  /** pixel-array 的列数 */
  columns?: number;
  /** 条带/像素占单元间距的比例 */
  dutyRatio?: number;
  /** 图案覆盖整体层宽/深的比例 */
  coverageRatio?: number;
  /** 图案局部显示颜色（0xRRGGBB）；不传时沿用 layer.displayColor */
  displayColor?: number;
  /** 透明度；不传时根据图案类型使用默认值 */
  opacity?: number;
  /** 金属质感强度 */
  metalness?: number;
  /** 粗糙度 */
  roughness?: number;
  /** 图案 hover 名称；不传时使用 layer.name */
  label?: string;
};

export type DeviceStructureLayerVisualStyle = {
  /** 层级整体透明度 */
  opacity?: number;
  /** 是否显式启用透明材质 */
  transparent?: boolean;
  /** 是否关闭深度写入，适合 PMMA / silicone 等透明覆盖层 */
  depthWrite?: boolean;
  /** 金属质感强度 */
  metalness?: number;
  /** 粗糙度 */
  roughness?: number;
  /** 显式发光配置；不传时从层名称、材料和功能描述推断，false 可禁用；颜色默认取 displayColor。 */
  emission?: false | { color?: number; intensity?: number };
};

/**
 * 器件结构单层：几何与展示字段分离，避免把「示意高度」当成真实厚度。
 */
export type DeviceStructureLayerSpec = {
  /** 稳定键，用于选择与 diff */
  id: string;
  /** 展示名称 */
  name: string;
  /**
   * 3D 场景侧栏标签短文案；不传则从 `name` 截取括号前或截断过长名称。
   */
  sceneLabel?: string;
  /**
   * 3D 场景中的层厚（任意单位，仅用于相对堆叠示意，非计量结果）。
   */
  segmentHeight: number;
  /** 漫反射颜色（0xRRGGBB） */
  displayColor: number;
  /** 同一垂直功能层内的横向区域；不传时按单块层渲染 */
  regions?: readonly DeviceStructureLayerRegionSpec[];
  /** 图案化层：用于 crossbar 电极阵列、像素阵列等非连续平铺结构 */
  pattern?: DeviceStructureLayerPatternSpec;
  /** 透明、金属及发光等视觉配置；缺失时可根据文献材料描述做有限兜底推断 */
  visualStyle?: DeviceStructureLayerVisualStyle;
  physics: DeviceStructureLayerPhysics;
  /** 该层在器件中的功能说明 */
  functionality: string;
};

export type DeviceStructureHoverTarget = {
  /** 当前命中的垂直层 id */
  layerId: string;
  /** 当前命中的同层横向区域 id；没有区域布局时为空 */
  regionId?: string;
  /** tooltip 优先展示名称。命中 region 时为 region.name，否则为 layer.name */
  label: string;
};

export type DeviceStructureCanvasProps = {
  /**
   * 垂直堆栈。类型上允许省略（等价于 `[]`）；生产环境请传入经后端/标定得到的非空数据。
   */
  layers?: readonly DeviceStructureLayerSpec[];
  /** 正交相机 frustum 半高，数值越大视野越广 */
  frustumHalfHeight?: number;
  /** @deprecated 外置 hover tooltip 已关闭，仅保留字段兼容旧调用方。 */
  showLayerLabels?: boolean;
  /** 爆炸视图开关；默认 `false` */
  expanded?: boolean;
  /** 当前选中层级；不传则由宿主自行决定是否同步 */
  selectedLayerId?: string | null;
  /** 每次变化时触发相机归位 */
  resetSignal?: number;
  /** 层级点击回调 */
  onSelectLayerId?: (id: string | null) => void;
  /** 层级 hover 回调；宿主可用它渲染 HTML tooltip，避免文字受 WebGL 材质影响。 */
  onHoverLayerId?: (id: string | null) => void;
  /** 更细粒度的 hover 回调；同层多区域时会回传具体 region。 */
  onHoverTarget?: (target: DeviceStructureHoverTarget | null) => void;
  /** 主题模式 */
  themeMode?: 'light' | 'dark';
  /** 场景初始化完成后触发，适合宿主隐藏骨架屏或埋点 */
  onSceneReady?: () => void;
  className?: string;
  style?: CSSProperties;
};

export type DeviceStructureViewerProps = {
  /**
   * 垂直堆栈。类型上允许省略（等价于 `[]`）；生产环境请传入经后端/标定得到的非空数据。
   */
  layers?: readonly DeviceStructureLayerSpec[];
  /** 信息面板宽度（像素） */
  detailsPanelWidthPx?: number;
  /**
   * @deprecated 请改用 `detailsPanelWidthPx`
   */
  sidebarWidthPx?: number;
  /** 组件最小高度（像素），默认 `480` */
  minHeightPx?: number;
  /** 是否显示默认信息面板，默认 `true` */
  showDetailsPanel?: boolean;
  /** 默认信息面板标题 */
  title?: string;
  /** 默认信息面板副标题 */
  subtitle?: string;
  /** 正交相机 frustum 半高，数值越大视野越广 */
  frustumHalfHeight?: number;
  /** @deprecated 外置 hover tooltip 已关闭，仅保留字段兼容旧调用方。 */
  showLayerLabels?: boolean;
  /** 主题模式 */
  themeMode?: 'light' | 'dark';
  /** 场景初始化完成后触发，适合宿主隐藏骨架屏或埋点 */
  onSceneReady?: () => void;
  className?: string;
  style?: CSSProperties;
};
