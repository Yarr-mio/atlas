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

describe('merge.sh 막힘 라벨', () => {
  it('gh pr edit(Projects classic GraphQL 오류) 대신 REST로 loop:blocked를 붙인다', () => {
    expect(MERGE_SCRIPT).not.toMatch(/^\s*gh pr edit/m);
    expect(MERGE_SCRIPT).toContain(
      'gh api -X POST "repos/$REPO/issues/$PR/labels" -f "labels[]=loop:blocked"',
    );
  });
});

const REQUIRE_REVIEW = MERGE_SCRIPT.slice(
  MERGE_SCRIPT.indexOf('require_review() {'),
  MERGE_SCRIPT.indexOf('main() {'),
);

describe('merge.sh 리뷰 확인', () => {
  it('머지 직전에 확인한 sha로 review-gate.ts를 부른다', () => {
    const reviewAt = MERGE_SCRIPT.indexOf('    require_review "$sha"');
    expect(reviewAt).toBeGreaterThan(-1);
    expect(reviewAt).toBeLessThan(MERGE_SCRIPT.indexOf('gh pr merge "$PR"'));
    expect(MERGE_SCRIPT).toMatch(/REVIEW_GATE=.*\/review-gate\.ts"/);
    expect(REQUIRE_REVIEW).toContain('node "$REVIEW_GATE" "$REPO" "$PR" "$1"');
  });

  it('CI를 기다리기 전에도 리뷰를 한 번 확인한다', () => {
    const mainBody = MERGE_SCRIPT.slice(MERGE_SCRIPT.indexOf('main() {'));
    const precheckAt = mainBody.indexOf('require_review "$(head_sha)"');
    expect(precheckAt).toBeGreaterThan(-1);
    expect(precheckAt).toBeLessThan(mainBody.indexOf('wait_for_ci'));
  });

  it('리뷰 미통과는 종료 코드 3으로 끝내고 loop:blocked 라벨을 붙이지 않는다', () => {
    expect(MERGE_SCRIPT).toContain('EXIT_REVIEW_NOT_PASSED=3');
    expect(REQUIRE_REVIEW).toContain('exit "$EXIT_REVIEW_NOT_PASSED"');
    expect(REQUIRE_REVIEW).not.toContain('blocked');
  });
});

const WAIT_FOR_CI = MERGE_SCRIPT.slice(
  MERGE_SCRIPT.indexOf('wait_for_ci() {'),
  MERGE_SCRIPT.indexOf('release_lock() {'),
);

describe('merge.sh 필수 검사', () => {
  it('E2E(e2e 작업)도 필수 검사로 기다린다', () => {
    expect(MERGE_SCRIPT).toContain(
      'REQUIRED_CHECKS=(check pr-meta gitleaks e2e)',
    );
  });

  it('새 필수 검사가 없는 커밋(그 검사 전에 갈라진 PR)은 시간 초과까지 기다리지 않고 브랜치를 업데이트한다', () => {
    expect(MERGE_SCRIPT).toMatch(/missing\) missing=1 ;;/);
    expect(WAIT_FOR_CI).toMatch(
      /stale\)\n\s+if ! is_up_to_date "\$sha"; then[\s\S]*update_branch "\$sha"/,
    );
  });
});
