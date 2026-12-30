import type { Meta, StoryObj } from '@storybook/react-vite';

import { DeviceStructureViewer } from '../viewer';
import {
  sampleCrossbarDeviceStructure,
  sampleDenseParticlesDeviceStructure,
  sampleDeviceStructure,
  sampleGradedNanowireDeviceStructure,
  sampleLedDeviceStructure,
  sampleMultilayerLedDeviceStructure,
  sampleParticlePixelDeviceStructure,
} from './fixtures/sampleDeviceStructure';

const meta = {
  title: '3D Device Stack/DeviceStructureViewer',
  component: DeviceStructureViewer,
  parameters: {
    layout: 'fullscreen',
  },
} satisfies Meta<typeof DeviceStructureViewer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PerovskiteSolarCellLight: Story = {
  args: {
    layers: [...sampleDeviceStructure],
    minHeightPx: 620,
    themeMode: 'light',
  },
};

export const PerovskiteSolarCellDark: Story = {
  args: {
    layers: [...sampleDeviceStructure],
    minHeightPx: 620,
    themeMode: 'dark',
  },
};

export const GradedNanowiresAndSideElectrodes: Story = {
  args: {
    layers: [...sampleGradedNanowireDeviceStructure],
    minHeightPx: 620,
    title: '渐变纳米线与两侧电极 · 示意',
  },
};

export const CrossbarElectrodeArray: Story = {
  args: {
    layers: [...sampleCrossbarDeviceStructure],
    minHeightPx: 620,
    title: '正交条形电极阵列 · 示意',
  },
};

export const TransparentParticlePixelArray: Story = {
  args: {
    layers: [...sampleParticlePixelDeviceStructure],
    minHeightPx: 620,
    title: '透明封装、颗粒区域与像素阵列 · 示意',
  },
};

export const LedEmitterPackage: Story = {
  args: {
    layers: [...sampleLedDeviceStructure],
    minHeightPx: 620,
    title: 'LED 发光芯片与封装 · 示意',
  },
};

export const DenseQuantumDotScatter: Story = {
  args: {
    layers: [...sampleDenseParticlesDeviceStructure],
    minHeightPx: 620,
    title: '大量量子点散点与硅胶基体 · 示意',
  },
};

export const MultilayerRgbLedStackDark: Story = {
  args: {
    layers: [...sampleMultilayerLedDeviceStructure],
    minHeightPx: 640,
    themeMode: 'dark',
    title: '多层 LED 发光堆栈 · 示意',
    subtitle: 'THREE STACKED EMISSIVE UNITS · RED / GREEN / BLUE',
  },
};

export const EmptyStackState: Story = {
  args: {
    layers: [],
    minHeightPx: 520,
  },
};
