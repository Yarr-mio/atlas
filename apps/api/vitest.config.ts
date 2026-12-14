import { defineConfig } from 'vitest/config';

/** 통합 테스트 beforeAll(앱 시작 · 데이터 준비)이 로컬 동시 실행에서 기본 10초를 넘기는 일이 있다 */
const HOOK_TIMEOUT_MS = 60_000;

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    hookTimeout: HOOK_TIMEOUT_MS,
    globalSetup: ['./test/support/global-setup.ts'],
  },
});
