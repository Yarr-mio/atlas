import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

/** 개발 서버: /api를 NestJS(apps/api)로 넘긴다. 쿠키가 웹 주소에 붙도록 같은 출처로 둔다 */
const API_DEV_TARGET = 'http://localhost:3000';
const API_PREFIX = /^\/api/;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  server: {
    proxy: {
      '/api': {
        target: API_DEV_TARGET,
        rewrite: (path) => path.replace(API_PREFIX, ''),
      },
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        extends: true,
        test: {
          name: 'browser',
          include: ['src/**/*.browser.test.tsx'],
          setupFiles: ['src/ui/global.css', 'src/ui/testing/reset-pointer.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
