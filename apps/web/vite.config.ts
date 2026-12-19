import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@prompttoinvoice/config': path.resolve(__dirname, '../../packages/config/src/index.ts'),
      '@prompttoinvoice/shared-types': path.resolve(__dirname, '../../packages/shared-types/src/index.ts'),
      '@prompttoinvoice/validation': path.resolve(__dirname, '../../packages/validation/src/index.ts'),
      '@prompttoinvoice/invoice-engine': path.resolve(__dirname, '../../packages/invoice-engine/src/index.ts'),
      '@prompttoinvoice/ui': path.resolve(__dirname, '../../packages/ui/src/index.tsx'),
    },
  },
  server: {
    port: 5174,
    proxy: {
      '/api': {
        target: 'http://localhost:4001',
        changeOrigin: true,
      },
    },
  },
});
