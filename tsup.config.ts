import { defineConfig } from 'tsup';

const strategies = [
  'percent', 'power', 'fluid', 'auto', 'diagonal', 'fill', 'fit',
  'interpolated', 'logarithmic', 'perimeter', 'density',
];

const entry: Record<string, string> = {
  index: 'src/index.ts',
  resize: 'src/resize.ts',
  units: 'src/units.ts',
  custom: 'src/custom.ts',
  postcss: 'src/postcss.ts',
  react: 'src/react.ts',
  vue: 'src/vue.ts',
  svelte: 'src/svelte.ts',
  angular: 'src/angular.ts',
};
for (const s of strategies) entry[s] = `src/${s}.ts`;

export default defineConfig([
  {
    entry,
    format: ['esm', 'cjs'],
    dts: true,
    splitting: true,
    treeshake: true,
    sourcemap: false,
    target: 'es2020',
    external: ['react', 'vue', '@angular/core'],
  },
  {
    entry: { 'webdimens.global': 'src/global.ts', 'webdimens.lite.global': 'src/lite.ts' },
    format: ['iife'],
    minify: true,
    sourcemap: true,
    // Smart TVs load this file untranspiled: webOS 4 is Chromium 53, Tizen 4 is Chromium 56.
    target: 'es2015',
    // esbuild lowers `{ ...a, b }` to a helper that calls this Chromium 54 built-in; webOS 4 lacks it.
    banner: {
      js: 'Object.getOwnPropertyDescriptors||(Object.getOwnPropertyDescriptors=function(o){return Reflect.ownKeys(o).reduce(function(r,k){r[k]=Object.getOwnPropertyDescriptor(o,k);return r},{})});',
    },
    outExtension: () => ({ js: '.js' }),
  },
]);
