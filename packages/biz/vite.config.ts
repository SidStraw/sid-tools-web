import { defineConfig } from 'vite-plus';

export default defineConfig({
  run: { tasks: { dev: { command: 'vp pack --watch --no-clean', cache: false } } },
  pack: {
    entry: [
      'src/catalog.ts',
      'src/format.ts',
      'src/finance.ts',
      'src/analytics.ts',
      'src/crm.ts',
      'src/product.ts',
      'src/marketing.ts',
      'src/service.ts',
      'src/hr.ts',
      'src/utility.ts',
    ],
    format: ['esm'],
    dts: true,
    clean: true,
  },
  test: { include: ['src/**/*.test.ts'], passWithNoTests: false },
});
