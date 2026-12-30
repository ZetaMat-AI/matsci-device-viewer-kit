import { defineConfig, lazyPlugins } from 'vite-plus';
import react from '@vitejs/plugin-react';

const libraryEntries = {
  index: 'src/index.ts',
  viewer: 'src/viewer.ts',
};

const neverBundleDeps = [/^react($|\/)/, /^react-dom($|\/)/, /^three($|\/)/];

export default defineConfig({
  plugins: lazyPlugins(() => [react()]),
  define: {
    global: 'globalThis',
  },
  pack: [
    {
      entry: libraryEntries,
      outDir: 'dist',
      format: ['esm'],
      platform: 'browser',
      target: 'es2022',
      unbundle: true,
      dts: true,
      clean: false,
      sourcemap: false,
      treeshake: true,
      fixedExtension: false,
      deps: {
        neverBundle: neverBundleDeps,
      },
    },
    {
      entry: {
        style: 'src/styles/index.ts',
      },
      outDir: 'dist',
      format: ['esm'],
      platform: 'browser',
      dts: false,
      clean: false,
      sourcemap: false,
      fixedExtension: false,
      css: {
        splitting: false,
        fileName: 'style.css',
        minify: true,
      },
    },
  ],
  lint: {
    plugins: ['import', 'jsx-a11y', 'oxc', 'promise', 'react', 'typescript', 'unicorn'],
    ignorePatterns: ['dist/**', 'storybook-static/**', 'coverage/**'],
    rules: {
      'no-debugger': 'error',
      eqeqeq: 'error',
      'react/react-in-jsx-scope': 'off',
      'react/jsx-key': 'error',
      'react/rules-of-hooks': 'error',
      'react/exhaustive-deps': 'off',
      'unicorn/no-null': 'off',
    },
  },
  fmt: {
    singleQuote: true,
    semi: true,
    printWidth: 100,
    ignorePatterns: ['dist/**', 'storybook-static/**', 'coverage/**', 'llms.txt'],
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
  },
});
