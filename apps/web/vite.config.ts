import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import { TEST_WAIT_TIMEOUT_MS } from './src/shared/testing/wait-timeout';

/** 개발 서버 · 미리보기 서버: /api(문서 웹소켓 포함)를 NestJS(apps/api)로 넘긴다. 쿠키가 웹 주소에 붙도록 같은 출처로 둔다 */
const API_DEV_TARGET = process.env.API_DEV_TARGET ?? 'http://localhost:3000';
const API_PREFIX = /^\/api/;
const API_PROXY = {
  '/api': {
    target: API_DEV_TARGET,
    ws: true,
    rewrite: (path: string) => path.replace(API_PREFIX, ''),
  },
  '/.well-known': { target: API_DEV_TARGET },
  '/mcp': { target: API_DEV_TARGET },
  '/oauth/register': { target: API_DEV_TARGET },
  '/oauth/authorize': { target: API_DEV_TARGET },
  '/oauth/token': { target: API_DEV_TARGET },
  '/oauth/revoke': { target: API_DEV_TARGET },
};

/**
 * 브라우저 테스트가 쓰는 의존성을 시작할 때 미리 번들한다. CI처럼 캐시가 없을 때 테스트 도중
 * 새 의존성을 찾아 다시 번들하면 진행 중이던 테스트 파일 import가 실패한다.
 * zod는 web의 직접 의존성이 아니라 @polaris/schema를 거쳐 찾는다.
 */
const BROWSER_TEST_DEPS = [
  'react',
  'react/jsx-dev-runtime',
  'react-dom/client',
  '@tanstack/react-router',
  '@tanstack/react-query',
  'lucide-react',
  'vitest-browser-react',
  '@polaris/schema > zod',
  '@hocuspocus/provider',
  'yjs',
  '@polaris/doc-model > fractional-indexing',
  '@xyflow/react',
  'y-prosemirror',
  'prosemirror-commands',
  'prosemirror-dropcursor',
  'prosemirror-inputrules',
  'prosemirror-keymap',
  'prosemirror-model',
  'prosemirror-schema-list',
  'prosemirror-state',
  'prosemirror-tables',
  'prosemirror-transform',
  'prosemirror-view',
  'docx',
  'html-to-image',
  'pdf-lib',
  '@codemirror/autocomplete',
  '@codemirror/commands',
  '@codemirror/lang-markdown',
  '@codemirror/language',
  '@codemirror/state',
  '@codemirror/view',
];

/** 로컬에서는 웹 · API 테스트가 함께 돌아 메모리가 바닥나지 않도록 각각 코어의 절반만 쓴다 */
const LOCAL_MAX_WORKERS = '50%';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  // 첫 묶음 크기 검사(scripts/check-bundle-size.ts)가 진입 청크 · 정적 import를 읽는다
  build: { manifest: true },
  server: { proxy: API_PROXY },
  preview: { proxy: API_PROXY },
  test: {
    maxWorkers: process.env.CI ? undefined : LOCAL_MAX_WORKERS,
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
        optimizeDeps: { include: BROWSER_TEST_DEPS },
        test: {
          name: 'browser',
          include: ['src/**/*.browser.test.tsx'],
          // 느린 CI 러너에서도 화면 반영을 기다리도록 기본 1초를 늘린다(vi.waitFor는 wait-default.ts)
          expect: { poll: { timeout: TEST_WAIT_TIMEOUT_MS } },
          setupFiles: [
            'src/shared/testing/wait-default.ts',
            'src/ui/global.css',
            'src/ui/testing/reset-pointer.ts',
            'src/shared/testing/fake-event-source.ts',
            'src/shared/testing/offline-api-socket.ts',
            'src/shared/testing/clear-storage.ts',
            'src/shared/testing/own-clipboard.ts',
          ],
          globalSetup: ['src/shared/collab/testing/collab-test-server.ts'],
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
