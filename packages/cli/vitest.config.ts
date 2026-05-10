import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    passWithNoTests: true,
    setupFiles: ['tests/setup/mock-ui-embedded.ts'],
  },
})
