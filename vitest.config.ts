import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // tsconfig.json'daki "@/*" alias'ının aynısı.
    alias: { '@': path.resolve(__dirname, '.') },
  },
  test: {
    // Test edilen modüller saf geometri/veri; DOM'a ihtiyaç yok.
    // Canvas'a dokunan iki modülde gereken kadarı tests/canvasStub.ts ile taklit ediliyor.
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
