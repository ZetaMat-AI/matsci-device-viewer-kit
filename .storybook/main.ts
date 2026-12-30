import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StorybookConfig } from '@storybook/react-vite';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

const config: StorybookConfig = {
  staticDirs: [path.resolve(currentDir, 'public')],
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  addons: [],
  framework: '@storybook/react-vite',
  async viteFinal(viteConfig) {
    return {
      ...viteConfig,
      define: {
        ...viteConfig.define,
        global: 'globalThis',
      },
    };
  },
};

export default config;
