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
    /* old phones too (owner 11 Dec 2026: every browser): Chrome 90 (Android 5+), Firefox 90, Safari 14 (iOS 14) */
    target: ['chrome90', 'firefox90', 'safari14', 'edge90'],
    assetsDir: 'app/assets',
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rollupOptions: { input: { home: 'index.html', app: 'app/index.html', demo: 'app/demo.html' } },
  },
});
