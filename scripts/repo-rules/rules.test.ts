import { describe, expect, it } from 'vitest';
import { AGENTS_MAX_LINES, checkAgentsLength } from './agents-length.ts';
import { checkAppliedMigrations } from './applied-migrations.ts';
import { checkEnvFiles } from './env-files.ts';
import { checkFixBranchTest } from './fix-branch-test.ts';
import { checkRequiredTests } from './required-tests.ts';

describe('checkAgentsLength', () => {
  it('상한 이하면 통과', () => {
    expect(checkAgentsLength('a\n'.repeat(AGENTS_MAX_LINES))).toEqual([]);
  });
  it('상한을 넘으면 실패', () => {
    const result = checkAgentsLength('a\n'.repeat(AGENTS_MAX_LINES + 1));
    expect(result[0]?.rule).toBe('agents-length');
  });
});

describe('checkEnvFiles', () => {
  it('.env.example만 허용', () => {
    expect(checkEnvFiles(['.env.example', 'apps/api/.env.example'])).toEqual(
      [],
    );
  });
  it('.env · .env.local은 실패', () => {
    const result = checkEnvFiles(['.env', 'apps/api/.env.local', 'src/env.ts']);
    expect(result[0]?.files).toEqual(['.env', 'apps/api/.env.local']);
  });
});

describe('checkRequiredTests', () => {
  it('테스트가 옆에 있으면 통과', () => {
    expect(
      checkRequiredTests([
        'packages/schema/src/doc-ops/move.ts',
        'packages/schema/src/doc-ops/move.test.ts',
        'packages/schema/src/doc-ops/index.ts',
      ]),
    ).toEqual([]);
  });
  it('빠진 테스트 파일 경로를 알려준다', () => {
    const result = checkRequiredTests([
      'apps/api/src/mcp/tools/get-doc.ts',
      'apps/api/src/other/thing.ts',
    ]);
    expect(result[0]?.files).toEqual([
      'apps/api/src/mcp/tools/get-doc.test.ts',
    ]);
  });
});

describe('checkFixBranchTest', () => {
  it('fix 브랜치가 아니면 통과', () => {
    expect(checkFixBranchTest('feat/W01-02-x', ['a.ts'])).toEqual([]);
  });
  it('fix 브랜치에 테스트 변경이 있으면 통과', () => {
    expect(
      checkFixBranchTest('fix/W01-02-x', ['a.ts', 'apps/api/test/a.e2e.ts']),
    ).toEqual([]);
  });
  it('fix 브랜치에 테스트 변경이 없으면 실패', () => {
    expect(checkFixBranchTest('fix/W01-02-x', ['a.ts'])).toHaveLength(1);
  });
});

describe('checkAppliedMigrations', () => {
  const dir = 'apps/api/prisma/migrations/20260101_init/migration.sql';
  it('새 마이그레이션은 통과', () => {
    expect(checkAppliedMigrations([{ status: 'A', path: dir }])).toEqual([]);
  });
  it('있던 마이그레이션 수정 · 삭제는 실패', () => {
    const result = checkAppliedMigrations([
      { status: 'M', path: dir },
      { status: 'D', path: dir },
    ]);
    expect(result[0]?.files).toHaveLength(2);
  });
});
