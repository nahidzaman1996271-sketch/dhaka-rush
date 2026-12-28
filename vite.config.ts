import { defineConfig } from 'vitest/config';

// Test browsers write thousands of small files in .cache. Watching them would slow the game down.
export default defineConfig({
  // Only this project's own tests, not those of copies kept for comparison.
  test: { include: ['tests/**/*.test.ts'] }, server: { watch: { ignored: ['**/.cache/**'] } } });
