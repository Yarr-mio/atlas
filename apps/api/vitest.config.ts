import { defineConfig } from 'vitest/config';

/** 통합 테스트 beforeAll(앱 시작 · 데이터 준비)이 로컬 동시 실행에서 기본 10초를 넘기는 일이 있다 */
const HOOK_TIMEOUT_MS = 60_000;

/** 웹 테스트와 린트가 함께 도는 로컬에서 기본 5초를 조금 넘기는 통합 테스트용 여유 */
const TEST_TIMEOUT_MS = 15_000;

/** 로컬에서는 웹 · API 테스트가 함께 돌아 메모리가 바닥나지 않도록 각각 코어의 절반만 쓴다 */
const LOCAL_MAX_WORKERS = '50%';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    maxWorkers: process.env.CI ? undefined : LOCAL_MAX_WORKERS,
    hookTimeout: HOOK_TIMEOUT_MS,
    testTimeout: TEST_TIMEOUT_MS,
    globalSetup: ['./test/support/global-setup.ts'],
  },
});
