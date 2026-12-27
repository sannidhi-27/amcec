import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: '../dist-admin',
    emptyOutDir: true,
    sourcemap: false,
  },
  test: {
    environment: 'node',
    globals: true,
  },
});
