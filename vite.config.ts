import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import eslint from 'vite-plugin-eslint';
import tsconfigPaths from 'vite-tsconfig-paths';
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
    },
  },
  plugins: [eslint({ cache: false, useEslintrc: true }), react(), tsconfigPaths()],
  assetsInclude: ['**/*.md'],
});
