import { defineConfig } from 'vitest/config';

// Protected by CODEOWNERS. Do not add exclude patterns or skip suites to get green.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    passWithNoTests: false,
  },
});
