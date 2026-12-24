import { defineConfig, devices } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { E2E } from '@/support/env.ts';

const INVITE_LINK_KEY_BYTES = 32;
const SERVER_START_TIMEOUT_MS = 120_000;
const CI = Boolean(process.env.CI);
const ROOT = join(import.meta.dirname, '..');

/** API에 넘기는 환경 변수. 값은 실행마다 새로 만드는 테스트용이다(S3 · 메일은 단축키 테스트에서 쓰지 않는다) */
const API_ENV = {
  NODE_ENV: 'development',
  PORT: String(E2E.apiPort),
  LOG_LEVEL: 'warn',
  DATABASE_URL: E2E.databaseUrl,
  APP_ORIGIN: E2E.webUrl,
  MAIL_TRANSPORT: 'mailpit',
  PUBLIC_SIGNUP: 'true',
  INVITE_LINK_KEY: randomBytes(INVITE_LINK_KEY_BYTES).toString('base64'),
  S3_BUCKET: 'polaris-e2e',
  S3_REGION: 'us-east-1',
  S3_ENDPOINT: 'http://localhost:7070',
};

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: CI,
  retries: 0,
  workers: CI ? 2 : undefined,
  reporter: CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: E2E.webUrl,
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
  },
  webServer: [
    {
      command: 'node --import @swc-node/register/esm-register src/main.ts',
      cwd: join(ROOT, 'apps/api'),
      port: E2E.apiPort,
      env: API_ENV,
      reuseExistingServer: !CI,
      timeout: SERVER_START_TIMEOUT_MS,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: `pnpm exec vite build && pnpm exec vite preview --port ${E2E.webPort} --strictPort`,
      cwd: join(ROOT, 'apps/web'),
      url: E2E.webUrl,
      env: { API_DEV_TARGET: E2E.apiUrl },
      reuseExistingServer: !CI,
      timeout: SERVER_START_TIMEOUT_MS,
      stdout: 'ignore',
      stderr: 'ignore',
    },
  ],
});
