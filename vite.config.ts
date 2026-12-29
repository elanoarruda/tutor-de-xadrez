/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Tutor de Xadrez',
        short_name: 'Tutor Xadrez',
        description: 'Analisa suas partidas, explica os erros em português e ensina você a pensar no xadrez.',
        lang: 'pt-BR',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#1c1917',
        theme_color: '#059669',
        categories: ['education', 'games'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Pré-cache de tudo, inclusive o motor (wasm ~7 MB) e a base de aberturas, para funcionar offline.
        globPatterns: ['**/*.{js,css,html,svg,png,wasm,webmanifest,txt}'],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        // O leitor de texto (~7 MB) só é baixado quando a pessoa usa "Ler livro", e fica guardado para usar offline.
        globIgnores: ['ocr/**'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/ocr/'),
            handler: 'CacheFirst',
            options: { cacheName: 'ocr', expiration: { maxEntries: 10 } },
          },
        ],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  // As bases de aberturas (~960 kB) e de puzzles (~1,1 MB) são chunks separados, carregados sob demanda.
  build: { chunkSizeWarningLimit: 1200, emptyOutDir: true },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
