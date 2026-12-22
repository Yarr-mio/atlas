import { describe, expect, it, vi } from 'vitest';
import { AGENTS_MAX_LINES, checkAgentsLength } from './agents-length.ts';
import { checkAppliedMigrations } from './applied-migrations.ts';
import { checkEnvFiles } from './env-files.ts';
import { checkFixBranchTest } from './fix-branch-test.ts';
import { checkGlobalDb, GLOBAL_DB_ALLOWLIST } from './global-db.ts';
import { checkMigrationOrder, toTimestamp } from './migration-order.ts';
import { checkMissingBase } from './missing-base.ts';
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

describe('checkMigrationOrder', () => {
  const main = ['20261222180000_doc_markdown', '20261223020000_comment_range'];
  const before = new Date('2026-12-22T00:00:00Z');

  it('main 마지막보다 뒤 시각이면 통과', () => {
    expect(
      checkMigrationOrder(main, [...main, '20261223020100_qa_link'], before),
    ).toEqual([]);
  });
  it('새 마이그레이션이 없으면 통과(브랜치가 main보다 뒤처져도)', () => {
    expect(checkMigrationOrder(main, main.slice(0, 1), before)).toEqual([]);
  });
  it('main 마지막보다 이른 시각이면 바꿀 이름을 알려 준다', () => {
    const [violation] = checkMigrationOrder(
      main,
      [...main, '20261222190000_qa_link'],
      before,
    );
    expect(violation?.rule).toBe('migration-order');
    expect(violation?.message).toContain('20261222190000_qa_link');
    expect(violation?.message).toContain('20261223020000_comment_range');
    expect(violation?.files).toEqual([
      'git mv apps/api/prisma/migrations/20261222190000_qa_link apps/api/prisma/migrations/20261223020100_qa_link',
    ]);
  });
  it('main 마지막과 같은 시각이면 실패', () => {
    const [violation] = checkMigrationOrder(
      main,
      [...main, '20261223020000_qa_link'],
      before,
    );
    expect(violation?.files).toEqual([
      'git mv apps/api/prisma/migrations/20261223020000_qa_link apps/api/prisma/migrations/20261223020100_qa_link',
    ]);
  });
  it('새 마이그레이션 여러 개는 원래 순서를 지킨 채 지금 시각부터 1분 간격으로 옮긴다', () => {
    const now = new Date('2026-12-24T09:30:15Z');
    const result = checkMigrationOrder(
      main,
      [...main, '20261222190000_a', '20261223030000_b'],
      now,
    );
    expect(toTimestamp(now)).toBe('20261224093015');
    expect(result[0]?.files).toEqual([
      'git mv apps/api/prisma/migrations/20261222190000_a apps/api/prisma/migrations/20261224093015_a',
      'git mv apps/api/prisma/migrations/20261223030000_b apps/api/prisma/migrations/20261224093115_b',
    ]);
  });
});

describe('checkGlobalDb', () => {
  const USES_GLOBAL = 'await this.db.global.user.findUnique({ where });';
  const ALLOWED = Object.keys(GLOBAL_DB_ALLOWLIST)[0] ?? '';

  it('허용 목록 밖 api 소스의 db.global을 잡는다', () => {
    const result = checkGlobalDb([
      {
        path: 'apps/api/src/modules/project/project.service.ts',
        text: USES_GLOBAL,
      },
      { path: 'apps/api/src/modules/project/dto.ts', text: 'db.tenant(id)' },
    ]);
    expect(result[0]?.rule).toBe('global-db');
    expect(result[0]?.files).toEqual([
      'apps/api/src/modules/project/project.service.ts',
    ]);
  });

  it('허용 목록 파일 · 테스트 · api 밖은 통과', () => {
    expect(
      checkGlobalDb([
        { path: ALLOWED, text: USES_GLOBAL },
        {
          path: 'apps/api/src/modules/project/project.test.ts',
          text: USES_GLOBAL,
        },
        { path: 'apps/api/test/support/trash-fixture.ts', text: USES_GLOBAL },
        { path: 'apps/web/src/shared/env.ts', text: 'window.global' },
        { path: 'apps/api/src/main.ts', text: 'globalThis.fetch' },
      ]),
    ).toEqual([]);
  });
});

describe('checkMissingBase', () => {
  it('CI에서 origin/main을 읽지 못하면 실패한다', () => {
    expect(checkMissingBase(true)[0]?.rule).toBe('missing-base');
  });
  it('로컬은 알리고 건너뛴다', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(checkMissingBase(false)).toEqual([]);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
