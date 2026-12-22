import type { Violation } from './types.ts';

const SKIPPED =
  '변경 기준 규칙(fix 브랜치 테스트 · 마이그레이션 수정 · 마이그레이션 이름 순서)';

/** origin/main을 읽지 못했을 때: CI에서는 검사가 조용히 빠지지 않게 실패하고, 로컬은 알리고 건너뛴다 */
export function checkMissingBase(isCi: boolean): Violation[] {
  if (!isCi) {
    console.warn(
      `check:repo: origin/main이 없어 ${SKIPPED}을 건너뛴다. git fetch origin main 뒤 다시 돌려라.`,
    );
    return [];
  }
  return [
    {
      rule: 'missing-base',
      message: `origin/main이 없어 ${SKIPPED}을 검사할 수 없다. checkout의 fetch-depth: 0을 확인하라.`,
      files: [],
    },
  ];
}
