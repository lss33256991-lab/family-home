import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const artifact = process.env.VITE_ARTIFACT === 'true';

export default defineConfig({
  base: artifact ? './' : '/',
  build: { chunkSizeWarningLimit: 2000, ...(artifact ? { outDir: 'dist-artifact', rollupOptions: { output: { inlineDynamicImports: true } } } : {}) },
  plugins: [
    react(),
    !artifact && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'push-sw.js'],
      manifest: {
        name: '우리집 · 가족 공간',
        short_name: '우리집',
        description: '아빠, 엄마, 아들의 일정·루틴·공지·대화·앨범',
        lang: 'ko',
        theme_color: '#FF8A5B',
        background_color: '#FFF8F3',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { importScripts: ['push-sw.js'], navigateFallback: '/index.html', maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 },
    }),
  ],
});
