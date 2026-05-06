import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  treeshake: true,
  external: [
    'butterfly-dag',
    '@antv/hierarchy',
    'lodash-es',
    'jquery',
    'react',
    'react-dom',
    'react/jsx-runtime',
  ],
  esbuildOptions(options) {
    options.loader = {
      ...options.loader,
      '.js': 'js',
    }
  },
})
