import type { DeviceStructureLayerSpec } from '../../device-structure-3d/types';

/**
 * 仅用于 Storybook 的最小堆栈示例，不代表真实器件数据。
 */
export const sampleDeviceStructure: readonly DeviceStructureLayerSpec[] = [
  {
    id: 'story-glass',
    name: '玻璃基底 (Glass)',
    sceneLabel: '玻璃基底',
    segmentHeight: 0.5,
    displayColor: 0xdae8fc,
    physics: {
      typicalMaterial: 'SiO₂ 玻璃',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '0.5 mm（示意）',
    },
    functionality: 'Story 占位：刚性基底与封装支撑。',
  },
  {
    id: 'story-anode',
    name: '透明阳极 (Anode)',
    sceneLabel: 'ITO 阳极',
    segmentHeight: 0.2,
    displayColor: 0xfff2cc,
    physics: {
      typicalMaterial: 'ITO',
      energyLevelOrWorkfunction: '约 4.7 eV（示意）',
      typicalThicknessRange: '120 nm（示意）',
    },
    functionality: 'Story 占位：空穴注入与透过率平衡。',
  },
  {
    id: 'story-eml',
    name: '有机发光层 (EML)',
    sceneLabel: 'EML',
    segmentHeight: 0.25,
    displayColor: 0xffcccc,
    physics: {
      typicalMaterial: '主体 + 客体（示意）',
      energyLevelOrWorkfunction: '能级依配方而定',
      typicalThicknessRange: '30 nm（示意）',
    },
    functionality: 'Story 占位：载流子复合发光区。',
  },
];

export const sampleGradedNanowireDeviceStructure: readonly DeviceStructureLayerSpec[] = [
  {
    id: 'graded-demo-substrate',
    name: 'Substrate',
    sceneLabel: 'Substrate',
    segmentHeight: 0.62,
    displayColor: 0x8fb3e8,
    physics: {
      typicalMaterial: 'Substrate',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: 'schematic',
    },
    functionality: 'Bottom substrate supporting the in-plane nanowire heterostructure.',
  },
  {
    id: 'graded-demo-perovskite-nws',
    name: 'CsPbI3_NWs | CsPbI3->CsPbBr3_graded_region | CsPbBr3_NWs',
    sceneLabel: 'Tin perovskite',
    segmentHeight: 0.9,
    displayColor: 0xb97948,
    regions: [
      {
        id: 'graded-demo-cspbi3-nws',
        name: 'CsPbI3_NWs',
        kind: 'solid',
        displayColor: 0xb16d38,
        morphology: 'nanowire',
        widthRatio: 1,
      },
      {
        id: 'graded-demo-cspbi3-cspbbr3',
        name: 'CsPbI3->CsPbBr3_graded_region',
        kind: 'gradient',
        displayColor: 0xc98a42,
        gradient: {
          fromColor: 0xb16d38,
          toColor: 0x79a97a,
          fromLabel: 'CsPbI3',
          toLabel: 'CsPbBr3',
        },
        widthRatio: 0.82,
      },
      {
        id: 'graded-demo-cspbbr3-nws',
        name: 'CsPbBr3_NWs',
        kind: 'solid',
        displayColor: 0x79a97a,
        morphology: 'nanowire',
        widthRatio: 1,
      },
    ],
    physics: {
      typicalMaterial: 'CsPbI3 / CsPbBr3 nanowires',
      energyLevelOrWorkfunction: 'graded halide region',
      typicalThicknessRange: 'schematic',
    },
    functionality:
      'In-plane perovskite nanowire layer with a graded transition from CsPbI3 to CsPbBr3.',
  },
  {
    id: 'graded-demo-au-electrodes',
    name: 'Au_electrodes_on_both_sides',
    sceneLabel: 'Au electrodes',
    segmentHeight: 0.48,
    displayColor: 0xf6c343,
    regions: [
      {
        id: 'graded-demo-au-both-sides',
        name: 'Au electrodes on both sides',
        kind: 'solid',
        placement: 'both_sides',
        displayColor: 0xf4c430,
        widthRatio: 1,
      },
    ],
    physics: {
      typicalMaterial: 'Au',
      energyLevelOrWorkfunction: 'electrode',
      typicalThicknessRange: 'schematic',
    },
    functionality: 'Two separated Au contact blocks placed on both sides of the in-plane channel.',
  },
];

/** 图案化电极交叉阵列：只用于本地 Storybook 对照渲染。 */
export const sampleCrossbarDeviceStructure: readonly DeviceStructureLayerSpec[] = [
  {
    id: 'crossbar-top',
    name: '顶部 Au 条形电极',
    segmentHeight: 0.22,
    displayColor: 0xd9ae60,
    pattern: { kind: 'line-array', orientation: 'x', count: 6, dutyRatio: 0.48 },
    visualStyle: { metalness: 0.72, roughness: 0.28 },
    physics: {
      typicalMaterial: 'Au',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '横向条形电极。',
  },
  {
    id: 'crossbar-active',
    name: '有源薄膜',
    segmentHeight: 0.35,
    displayColor: 0x75a6c8,
    physics: {
      typicalMaterial: '有源薄膜',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '两组电极之间的连续有源层。',
  },
  {
    id: 'crossbar-bottom',
    name: '底部 Ag 条形电极',
    segmentHeight: 0.22,
    displayColor: 0xa6b5c8,
    pattern: { kind: 'line-array', orientation: 'z', count: 5, dutyRatio: 0.5 },
    visualStyle: { metalness: 0.75, roughness: 0.25 },
    physics: {
      typicalMaterial: 'Ag',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '与顶部正交的条形电极。',
  },
  {
    id: 'crossbar-substrate',
    name: '玻璃基底',
    segmentHeight: 0.5,
    displayColor: 0xaebfd1,
    physics: {
      typicalMaterial: '玻璃',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '结构支撑。',
  },
];

/** 透明覆盖层、颗粒区域与像素阵列的组合示意。 */
export const sampleParticlePixelDeviceStructure: readonly DeviceStructureLayerSpec[] = [
  {
    id: 'pixel-encapsulation',
    name: '透明封装层',
    segmentHeight: 0.3,
    displayColor: 0xb8d9e8,
    visualStyle: { opacity: 0.28, transparent: true, depthWrite: false },
    physics: {
      typicalMaterial: 'Silicone',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '半透明封装，透出下方颗粒与像素。',
  },
  {
    id: 'pixel-converter',
    name: '颗粒转换层',
    segmentHeight: 0.48,
    displayColor: 0x81b48a,
    regions: [
      {
        id: 'green-particles',
        name: '绿色转换颗粒',
        kind: 'particle',
        displayColor: 0x53bd82,
        widthRatio: 1,
      },
      {
        id: 'red-particles',
        name: '红色转换颗粒',
        kind: 'particle',
        displayColor: 0xe16b73,
        widthRatio: 1,
      },
    ],
    physics: {
      typicalMaterial: '绿色 / 红色颗粒',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '同一垂直层内并排分布的颗粒区域。',
  },
  {
    id: 'pixel-islands',
    name: '像素有源岛',
    segmentHeight: 0.26,
    displayColor: 0x657dc9,
    pattern: { kind: 'pixel-array', rows: 4, columns: 5, dutyRatio: 0.65 },
    physics: {
      typicalMaterial: '像素阵列',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '非连续的有源像素岛。',
  },
  {
    id: 'pixel-base',
    name: '衬底',
    segmentHeight: 0.55,
    displayColor: 0xa7b8c9,
    physics: {
      typicalMaterial: '衬底',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '结构支撑。',
  },
];

/** LED 封装与发光芯片的几何效果示意。 */
export const sampleLedDeviceStructure: readonly DeviceStructureLayerSpec[] = [
  {
    id: 'led-lens',
    name: '透明透镜',
    segmentHeight: 0.38,
    displayColor: 0xb8ddec,
    visualStyle: { opacity: 0.25, transparent: true, depthWrite: false },
    physics: {
      typicalMaterial: 'Silicone',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '透光封装层。',
  },
  {
    id: 'led-chip',
    name: 'GaN LED chip',
    sceneLabel: 'LED chip',
    segmentHeight: 0.52,
    displayColor: 0x4591d1,
    physics: {
      typicalMaterial: 'GaN LED',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: 'LED 发光芯片及其发光效果。',
  },
  {
    id: 'led-contact',
    name: '金属电极',
    segmentHeight: 0.2,
    displayColor: 0xd1ad68,
    visualStyle: { metalness: 0.78, roughness: 0.24 },
    physics: {
      typicalMaterial: 'Au',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '电接触层。',
  },
  {
    id: 'led-substrate',
    name: '蓝宝石衬底',
    segmentHeight: 0.48,
    displayColor: 0x9db2ca,
    physics: {
      typicalMaterial: 'Sapphire',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '芯片衬底。',
  },
];

/** 硅胶基体中的密集颗粒散点效果示意。 */
export const sampleDenseParticlesDeviceStructure: readonly DeviceStructureLayerSpec[] = [
  {
    id: 'dots-matrix',
    name: '量子点与硅胶复合层',
    segmentHeight: 0.8,
    displayColor: 0xb9d5d3,
    regions: [
      {
        id: 'dots-silicone',
        name: 'Silicone matrix',
        kind: 'solid',
        displayColor: 0xb9d5d3,
        role: 'encapsulation matrix',
      },
      {
        id: 'dots-green',
        name: 'Green quantum dots',
        kind: 'particle',
        displayColor: 0x53bf83,
        role: 'green converter',
      },
      {
        id: 'dots-red',
        name: 'Red quantum dots',
        kind: 'particle',
        displayColor: 0xe36d78,
        role: 'red converter',
      },
      {
        id: 'dots-blue',
        name: 'Blue quantum dots',
        kind: 'particle',
        displayColor: 0x5a86e2,
        role: 'blue converter',
      },
    ],
    physics: {
      typicalMaterial: 'Silicone / RGB quantum dots',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '硅胶基体内大量红、绿、蓝颗粒散点。',
  },
  {
    id: 'dots-led',
    name: 'GaN LED chip',
    segmentHeight: 0.36,
    displayColor: 0x538bd3,
    physics: {
      typicalMaterial: 'GaN LED',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '下方激发光源。',
  },
  {
    id: 'dots-base',
    name: '器件基底',
    segmentHeight: 0.5,
    displayColor: 0x9eb0c3,
    physics: {
      typicalMaterial: '基底',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '结构支撑。',
  },
];

/** 三组发光单元垂直堆叠的多层 LED 示意；非真实器件配方或厚度。 */
export const sampleMultilayerLedDeviceStructure: readonly DeviceStructureLayerSpec[] = [
  {
    id: 'stack-encapsulation',
    name: '透明封装',
    segmentHeight: 0.32,
    displayColor: 0xc1deea,
    visualStyle: { opacity: 0.26, transparent: true, depthWrite: false },
    physics: {
      typicalMaterial: '透明封装材料',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '保护叠层，同时让出射光透过。',
  },
  {
    id: 'stack-cathode',
    name: '半透明阴极',
    segmentHeight: 0.16,
    displayColor: 0xb4becb,
    visualStyle: { opacity: 0.66, transparent: true, metalness: 0.65 },
    physics: {
      typicalMaterial: '半透明金属',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '上电极及电子注入。',
  },
  {
    id: 'stack-blue-emitter',
    name: '蓝色发光单元',
    sceneLabel: '蓝光单元',
    segmentHeight: 0.34,
    displayColor: 0x5089e4,
    visualStyle: { emission: { intensity: 1 } },
    physics: {
      typicalMaterial: 'Blue emitter',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '蓝色发光单元，展示独立的发光层效果。',
  },
  {
    id: 'stack-upper-connector',
    name: '上层电荷连接层',
    segmentHeight: 0.14,
    displayColor: 0xb3acd4,
    physics: {
      typicalMaterial: '电荷连接材料',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '连接相邻发光单元。',
  },
  {
    id: 'stack-green-emitter',
    name: '绿色发光单元',
    sceneLabel: '绿光单元',
    segmentHeight: 0.34,
    displayColor: 0x5ebd91,
    visualStyle: { emission: { intensity: 1 } },
    physics: {
      typicalMaterial: 'Green emitter',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '绿色发光单元，展示独立的发光层效果。',
  },
  {
    id: 'stack-lower-connector',
    name: '下层电荷连接层',
    segmentHeight: 0.14,
    displayColor: 0xb3acd4,
    physics: {
      typicalMaterial: '电荷连接材料',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '连接相邻发光单元。',
  },
  {
    id: 'stack-red-emitter',
    name: '红色发光单元',
    sceneLabel: '红光单元',
    segmentHeight: 0.34,
    displayColor: 0xdb7485,
    visualStyle: { emission: { intensity: 1 } },
    physics: {
      typicalMaterial: 'Red emitter',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '红色发光单元，展示独立的发光层效果。',
  },
  {
    id: 'stack-hole-transport',
    name: '空穴输运层',
    segmentHeight: 0.18,
    displayColor: 0xe3bd81,
    physics: {
      typicalMaterial: '空穴输运材料',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '从阳极侧输运空穴。',
  },
  {
    id: 'stack-anode',
    name: 'ITO 透明阳极',
    segmentHeight: 0.16,
    displayColor: 0x9fbfc4,
    visualStyle: { opacity: 0.72, transparent: true },
    physics: {
      typicalMaterial: 'ITO',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '下电极及空穴注入。',
  },
  {
    id: 'stack-glass',
    name: '玻璃基板',
    segmentHeight: 0.48,
    displayColor: 0xa8bfd0,
    physics: {
      typicalMaterial: '玻璃',
      energyLevelOrWorkfunction: null,
      typicalThicknessRange: '示意',
    },
    functionality: '承载多层发光堆栈。',
  },
];
