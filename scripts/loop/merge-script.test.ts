import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const MERGE_SCRIPT = readFileSync(
  new URL('./merge.sh', import.meta.url),
  'utf8',
);

describe('merge.sh', () => {
  it('원격 브랜치 삭제는 레포 설정에 맡긴다(--delete-branch는 이미 지워진 브랜치에서 404로 실패)', () => {
    expect(MERGE_SCRIPT).toMatch(
      /gh pr merge [^\n]*--squash --match-head-commit/,
    );
    expect(MERGE_SCRIPT).not.toContain('--delete-branch');
  });
});
