import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/index.ts', 'src/types.ts'],
      // This package is fully covered; keep it that way (`pnpm coverage`).
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
})
