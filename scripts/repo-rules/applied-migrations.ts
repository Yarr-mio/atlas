import type { ChangedFile, Violation } from './types.ts';

const MIGRATIONS_DIR = 'apps/api/prisma/migrations/';
const ADDED = 'A';

export function checkAppliedMigrations(changed: ChangedFile[]): Violation[] {
  const files = changed
    .filter((f) => f.path.startsWith(MIGRATIONS_DIR) && f.status !== ADDED)
    .map((f) => f.path);
  if (files.length === 0) {
    return [];
  }
  return [
    {
      rule: 'applied-migrations',
      message:
        'main에 있는 마이그레이션 파일은 고치거나 지우지 않는다(R-8). 이미 적용된 DB와 어긋난다. 되돌리고 pnpm db:migrate로 새 마이그레이션을 만들어라.',
      files,
    },
  ];
}
