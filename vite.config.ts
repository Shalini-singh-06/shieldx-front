import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // Standalone app: environment files live in this repository root.
  const env = loadEnv(mode, '.', '');
  const devPort = Number(env.VITE_DEV_PORT ?? 5173);
  const apiTarget = env.VITE_API_BASE_URL ?? 'http://localhost:3000';

  return {
    envDir: '.',
    plugins: [react()],
    resolve: {
      alias: {
        '@': new URL('./src', import.meta.url).pathname,
      },
    },
    server: {
      host: '0.0.0.0',
      port: devPort,
      strictPort: true,
      proxy: {
        // Only proxy real API calls. A bare `/api` prefix would also capture
        // the dashboard route `/api-security` and break direct navigation.
        '/api/': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
    preview: {
      host: '0.0.0.0',
      port: devPort,
      strictPort: true,
    },
    build: {
      sourcemap: false,
      outDir: 'dist',
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      globals: true,
      css: false,
    },
  };
});
