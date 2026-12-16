import { execFileSync } from 'node:child_process';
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

  it('stale이면 main보다 뒤처졌을 때 시간 초과까지 기다리지 않고 브랜치를 업데이트한다', () => {
    expect(WAIT_FOR_CI).toMatch(
      /stale\)\n\s+if ! is_up_to_date "\$sha"; then[\s\S]*update_branch "\$sha"/,
    );
  });
});

const CHECKS_STATE = MERGE_SCRIPT.slice(
  MERGE_SCRIPT.indexOf('checks_state() {'),
  MERGE_SCRIPT.indexOf('update_branch() {'),
);
const SETTINGS = MERGE_SCRIPT.slice(
  MERGE_SCRIPT.indexOf('REQUIRED_CHECKS='),
  MERGE_SCRIPT.indexOf('POLL_SECONDS='),
);

/** 검사 이름 → 결과를 주고 merge.sh의 checks_state를 bash로 돌린다(빠진 이름은 missing) */
function stateOf(results: Record<string, string>): string {
  const stub = Object.entries(results)
    .map(
      ([name, result]) =>
        `[[ "$2" == ${name} ]] && { echo ${result}; return; }`,
    )
    .join('\n');
  const script = `set -euo pipefail
${SETTINGS}
log() { :; }
check_result() {
${stub}
echo missing
}
${CHECKS_STATE}
checks_state abc`;
  return execFileSync('bash', ['-c', script], { encoding: 'utf8' }).trim();
}

describe('merge.sh checks_state', () => {
  it('모두 success면 green, 하나라도 실패면 red, 진행 중이면 pending', () => {
    const all = { check: 'success', 'pr-meta': 'success', gitleaks: 'success' };
    expect(stateOf({ ...all, e2e: 'success' })).toBe('green');
    expect(stateOf({ ...all, e2e: 'failure' })).toBe('red');
    expect(stateOf({ ...all, e2e: 'in_progress' })).toBe('pending');
  });

  it('막 push해 검사가 하나도 없는 head는 stale이 아니라 pending이다', () => {
    expect(stateOf({})).toBe('pending');
    expect(stateOf({ 'pr-meta': 'success', gitleaks: 'success' })).toBe(
      'pending',
    );
  });

  it('check가 success인데 e2e만 없으면 e2e 전 갈라진 커밋(stale)이다', () => {
    expect(
      stateOf({ check: 'success', 'pr-meta': 'success', gitleaks: 'success' }),
    ).toBe('stale');
  });
});
