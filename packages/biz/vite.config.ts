import { defineConfig } from 'vite-plus';

export default defineConfig({
  run: { tasks: { dev: { command: 'vp pack --watch --no-clean', cache: false } } },
  pack: {
    entry: [
      'src/catalog.ts',
      'src/format.ts',
      'src/finance.ts',
      'src/utility.ts',
      'src/analytics.ts',
      'src/taiwan.ts',
      'src/rules.ts',
      'src/ai.ts',
    ],
    format: ['esm'],
    dts: true,
    clean: true,
  },
  test: { include: ['src/**/*.test.ts'], passWithNoTests: false },
});
