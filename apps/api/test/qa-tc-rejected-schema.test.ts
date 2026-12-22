import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const execFileAsync = promisify(execFile);
const API_ROOT = fileURLToPath(new URL('..', import.meta.url));
const PRISMA_BIN = fileURLToPath(
  new URL('../node_modules/.bin/prisma', import.meta.url),
);
const EMPTY_MIGRATION = '-- This is an empty migration.';

let testDb: TestDatabase;

beforeAll(async () => {
  testDb = await startTestDatabase();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await testDb.stop();
});

async function schemaDiff(): Promise<string> {
  const { stdout } = await execFileAsync(
    PRISMA_BIN,
    [
      'migrate',
      'diff',
      '--from-config-datasource',
      '--to-schema',
      'prisma/schema.prisma',
      '--script',
    ],
    {
      cwd: API_ROOT,
      env: { ...process.env, DATABASE_URL: testDb.databaseUrl },
    },
  );
  return stdout.trim();
}

describe('QA TC 거절 변경 스키마와 마이그레이션 일치', () => {
  it(
    '마이그레이션이 적용된 DB와 schema.prisma 사이에 차이가 없다',
    async () => {
      const diff = await schemaDiff();
      expect(diff).toBe(EMPTY_MIGRATION);
    },
    CONTAINER_TIMEOUT_MS,
  );
});
