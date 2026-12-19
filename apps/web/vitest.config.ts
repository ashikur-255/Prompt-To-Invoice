import path from 'path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@prompttoinvoice/config': path.resolve(__dirname, '../../packages/config/src/index.ts'),
      '@prompttoinvoice/shared-types': path.resolve(__dirname, '../../packages/shared-types/src/index.ts'),
      '@prompttoinvoice/validation': path.resolve(__dirname, '../../packages/validation/src/index.ts'),
      '@prompttoinvoice/invoice-engine': path.resolve(__dirname, '../../packages/invoice-engine/src/index.ts'),
      '@prompttoinvoice/ui': path.resolve(__dirname, '../../packages/ui/src/index.tsx'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
  },
});
