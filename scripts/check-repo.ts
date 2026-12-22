import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { checkAgentsLength } from './repo-rules/agents-length.ts';
import { checkAppliedMigrations } from './repo-rules/applied-migrations.ts';
import { checkEnvFiles } from './repo-rules/env-files.ts';
import { checkFixBranchTest } from './repo-rules/fix-branch-test.ts';
import { checkGlobalDb, type SourceFile } from './repo-rules/global-db.ts';
import {
  changedFiles,
  currentBranch,
  mainDirNames,
  mergeBase,
  trackedFiles,
  untrackedFiles,
} from './repo-rules/git.ts';
import {
  checkMigrationOrder,
  MIGRATIONS_DIR,
} from './repo-rules/migration-order.ts';
import { checkRequiredTests } from './repo-rules/required-tests.ts';
import type { Violation } from './repo-rules/types.ts';

function migrationNames(): string[] {
  return readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

function diffRules(): Violation[] {
  const base = mergeBase();
  const mainMigrations = mainDirNames(MIGRATIONS_DIR);
  if (base === null || mainMigrations === null) {
    console.warn(
      'check:repo: origin/main이 없어 변경 기준 규칙(fix 브랜치 테스트 · 마이그레이션 수정 · 마이그레이션 이름 순서)을 건너뛴다. git fetch origin main 뒤 다시 돌려라.',
    );
    return [];
  }
  const changed = changedFiles(base);
  return [
    ...checkFixBranchTest(
      currentBranch(),
      changed.map((f) => f.path),
    ),
    ...checkAppliedMigrations(changed),
    ...checkMigrationOrder(mainMigrations, migrationNames(), new Date()),
  ];
}

function report(violations: Violation[]): void {
  for (const v of violations) {
    console.error(`✖ [${v.rule}] ${v.message}`);
    for (const file of v.files) {
      console.error(`    ${file}`);
    }
  }
}

function readSources(paths: string[]): SourceFile[] {
  return paths
    .filter((path) => path.endsWith('.ts') && existsSync(path))
    .map((path) => ({ path, text: readFileSync(path, 'utf8') }));
}

const tracked = trackedFiles();
const present = [...tracked, ...untrackedFiles()];
const violations = [
  ...checkAgentsLength(readFileSync('AGENTS.md', 'utf8')),
  ...checkEnvFiles(tracked),
  ...checkRequiredTests(present),
  ...checkGlobalDb(readSources(present)),
  ...diffRules(),
];

if (violations.length > 0) {
  report(violations);
  process.exitCode = 1;
} else {
  console.log('check:repo 통과');
}
