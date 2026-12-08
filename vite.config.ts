/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.0.0') },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // jeep-sqlite ships its own sql.js loader; keep it out of pre-bundling.
  optimizeDeps: { exclude: ['jeep-sqlite'] },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
