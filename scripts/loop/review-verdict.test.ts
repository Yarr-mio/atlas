import { describe, expect, it } from 'vitest';
import {
  type CommitInfo,
  latestVerdict,
  type ReviewState,
  reviewFailure,
} from './review-verdict.ts';

const REVIEWED = 'aaaaaaa1111111111111111111111111111111111';
const HEAD = 'bbbbbbb2222222222222222222222222222222222';
const MAIN_TIP = 'ccccccc3333333333333333333333333333333333';
const BRANCH_COMMIT = 'ddddddd4444444444444444444444444444444444';

const approved = (sha: string): string =>
  `리뷰 판정: 통과\n검토 커밋: ${sha.slice(0, 7)}\n\n- 권함: 없음`;
const needsFix = (sha: string): string =>
  `리뷰 판정: 고침 필요\n검토 커밋: ${sha.slice(0, 7)}\n\n- 막음: 테스트 없음`;

const MAIN_PARENT = 'eeeeeee5555555555555555555555555555555555';

/** merge로 들어온 main 커밋도 `git rev-list <검토>..<head>`에 나온다 */
const mainCommit: CommitInfo = { sha: MAIN_TIP, parents: [MAIN_PARENT] };
const catchUpMerge: CommitInfo = { sha: HEAD, parents: [REVIEWED, MAIN_TIP] };
const plainCommit: CommitInfo = { sha: HEAD, parents: [REVIEWED] };

function evaluate(
  comments: string[],
  overrides: Partial<ReviewState> = {},
): string | undefined {
  return reviewFailure({
    verdict: latestVerdict(comments),
    headSha: HEAD,
    commitsSinceReview: [],
    branchShas: new Set([REVIEWED, BRANCH_COMMIT, HEAD]),
    ...overrides,
  });
}

describe('latestVerdict', () => {
  it('리뷰 판정 댓글이 아닌 것은 건너뛴다', () => {
    expect(latestVerdict(['좋아 보인다', '리뷰 대기'])).toBeUndefined();
  });

  it('통과 판정과 검토 커밋을 읽는다', () => {
    expect(latestVerdict([approved(HEAD)])).toEqual({
      approved: true,
      firstLine: '리뷰 판정: 통과',
      reviewedSha: HEAD.slice(0, 7),
    });
  });

  it('첫 줄이 아닌 곳의 리뷰 판정은 판정으로 보지 않는다', () => {
    expect(latestVerdict([`메모\n${approved(HEAD)}`])).toBeUndefined();
  });
});

describe('reviewFailure', () => {
  it('통과 판정이고 검토 커밋 = head면 통과', () => {
    expect(evaluate([approved(HEAD)])).toBeUndefined();
  });

  it('판정 댓글이 없으면 막는다', () => {
    expect(evaluate(['리뷰 부탁'])).toBe('리뷰 판정 없음');
  });

  it('고침 필요면 막는다', () => {
    expect(evaluate([needsFix(HEAD)])).toBe(
      '리뷰 판정이 통과가 아님: 리뷰 판정: 고침 필요',
    );
  });

  it('마지막 판정이 앞 통과를 덮는다', () => {
    expect(evaluate([approved(HEAD), needsFix(HEAD)])).toBe(
      '리뷰 판정이 통과가 아님: 리뷰 판정: 고침 필요',
    );
    expect(evaluate([needsFix(REVIEWED), approved(HEAD)])).toBeUndefined();
  });

  it('검토 커밋 뒤에 main 따라잡기 merge만 있으면 통과', () => {
    expect(
      evaluate([approved(REVIEWED)], {
        commitsSinceReview: [mainCommit, catchUpMerge],
      }),
    ).toBeUndefined();
  });

  it('검토 커밋 뒤에 일반 커밋이 있으면 막는다', () => {
    expect(
      evaluate([approved(REVIEWED)], {
        commitsSinceReview: [
          { sha: BRANCH_COMMIT, parents: [REVIEWED] },
          mainCommit,
          { ...catchUpMerge, parents: [BRANCH_COMMIT, MAIN_TIP] },
        ],
      }),
    ).toBe('검토 커밋 뒤에 새 커밋 ddddddd');
  });

  it('부모 어느 쪽도 main에 없는 merge는 따라잡기로 보지 않는다', () => {
    expect(
      evaluate([approved(REVIEWED)], {
        commitsSinceReview: [
          { sha: BRANCH_COMMIT, parents: [MAIN_PARENT] },
          { sha: HEAD, parents: [REVIEWED, BRANCH_COMMIT] },
        ],
      }),
    ).toBe('검토 커밋 뒤에 새 커밋 ddddddd bbbbbbb');
    expect(
      evaluate([approved(REVIEWED)], { commitsSinceReview: [plainCommit] }),
    ).toBe('검토 커밋 뒤에 새 커밋 bbbbbbb');
  });

  it('검토 커밋 줄이 없으면 막는다', () => {
    expect(evaluate(['리뷰 판정: 통과\n\n- 문제 없음'])).toBe(
      '검토 커밋 줄 없음',
    );
  });

  it('검토 커밋을 찾을 수 없으면 막는다', () => {
    expect(
      evaluate([approved(REVIEWED)], { commitsSinceReview: undefined }),
    ).toBe('검토 커밋 aaaaaaa을 찾을 수 없거나 head의 조상이 아님');
  });
});
