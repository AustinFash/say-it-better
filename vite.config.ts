import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Relative paths and stable file names, so the build can be hosted from any folder.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    modulePreload: false,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/app.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});
