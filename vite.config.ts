import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import eslint from 'vite-plugin-eslint';
import tsconfigPaths from 'vite-tsconfig-paths';
import { VitePWA } from 'vite-plugin-pwa';
import * as path from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  base: '',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      // Proxy `/graphql` requests to the remote GraphQL endpoint to avoid CORS during development
      '/graphql': {
        target: 'https://graphql.pokeapi.co/v1beta2',
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/graphql/, ''),
      },
      // Proxy ESPN API requests to avoid CORS during development
      '/api/espn': {
        target: 'https://site.api.espn.com',
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/api\/espn/, ''),
      },
    },
  },
  plugins: [
    eslint({ cache: false, useEslintrc: true }),
    react(),
    tsconfigPaths(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'mask-icon.svg'],
      manifest: {
        name: 'NCAA Basketball Predictions',
        short_name: 'NCAA Picks',
        description: 'AI-powered NCAA basketball game predictions and betting analysis',
        theme_color: '#1890ff',
        background_color: '#1f1f1f',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        orientation: 'portrait',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/site\.api\.espn\.com\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'espn-api-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60, // 1 hour
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/api\.the-odds-api\.com\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'odds-api-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 30, // 30 minutes
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  assetsInclude: ['**/*.md'],
});
