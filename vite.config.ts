import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// Web production build is hosted as a GitHub Pages project site at
// https://youngmaster0304.github.io/sanairo/, so every asset URL must carry
// the `/sanairo/` prefix. Android shells load the bundled files from `/`.
export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? '/sanairo/' : '/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'lib': path.resolve(__dirname, './lib'),
    },
  },
  server: {
    port: 3000,
    host: true,
  },
}));
