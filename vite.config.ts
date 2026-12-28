import { defineConfig } from 'vite';

// Test browsers write thousands of small files in .cache. Watching them would slow the game down.
export default defineConfig({ server: { watch: { ignored: ['**/.cache/**'] } } });
