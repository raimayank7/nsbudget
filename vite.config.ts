import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { offline } from './scripts/offline.ts';
import { hoverOnly } from './scripts/hover-only.ts';

/* Relative addresses, so the same build works on any web address. */
export default defineConfig({
  base: './',
  plugins: [react(), offline('app', 'nsbudget-app')],
  css: { postcss: { plugins: [hoverOnly as never] } },
  build: {
    target: 'es2022',
    assetsDir: 'app/assets',
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rollupOptions: { input: { home: 'index.html', app: 'app/index.html' } },
  },
});
