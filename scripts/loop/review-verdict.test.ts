import { describe, expect, it } from 'vitest';
import {
  type CommitInfo,
  type CommitRange,
  GITHUB_WEB_COMMITTER,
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
const LOCAL_USER = 'kang-min-seok';
/** compare API가 한 번에 돌려주는 커밋 수 상한 */
const COMPARE_LIMIT = 250;

const commit = (
  sha: string,
  parents: string[],
  committer: string | null = LOCAL_USER,
  verified = committer === GITHUB_WEB_COMMITTER,
): CommitInfo => ({ sha, parents, committer, verified });
const range = (
  commits: CommitInfo[],
  totalCommits = commits.length,
): CommitRange => ({ commits, totalCommits });

/** merge로 들어온 main 커밋도 `git rev-list <검토>..<head>`에 나온다 */
const mainCommit = commit(MAIN_TIP, [MAIN_PARENT], GITHUB_WEB_COMMITTER);
const updateBranchMerge = commit(
  HEAD,
  [REVIEWED, MAIN_TIP],
  GITHUB_WEB_COMMITTER,
);
const localMerge = commit(HEAD, [REVIEWED, MAIN_TIP]);
const plainCommit = commit(HEAD, [REVIEWED]);
const branch = range([
  commit(REVIEWED, [MAIN_PARENT]),
  commit(BRANCH_COMMIT, [REVIEWED]),
  commit(HEAD, [BRANCH_COMMIT]),
]);

function evaluate(
  comments: string[],
  overrides: Partial<ReviewState> = {},
): string | undefined {
  return reviewFailure({
    verdict: latestVerdict(comments),
    headSha: HEAD,
    sinceReview: range([]),
    branch,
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

  it('검토 커밋 뒤에 GitHub 브랜치 업데이트 merge만 있으면 통과', () => {
    expect(
      evaluate([approved(REVIEWED)], {
        sinceReview: range([mainCommit, updateBranchMerge]),
      }),
    ).toBeUndefined();
  });

  it('로컬에서 만든 merge(committer가 web-flow 아님)는 충돌이 없어도 막는다', () => {
    expect(
      evaluate([approved(REVIEWED)], {
        sinceReview: range([mainCommit, localMerge]),
      }),
    ).toBe('검토 커밋 뒤에 새 커밋 bbbbbbb(직접 만든 merge)');
    expect(
      evaluate([approved(REVIEWED)], {
        sinceReview: range([mainCommit, { ...localMerge, committer: null }]),
      }),
    ).toBe('검토 커밋 뒤에 새 커밋 bbbbbbb(직접 만든 merge)');
  });

  it('committer가 web-flow여도 GitHub 서명이 확인되지 않은 merge는 막는다', () => {
    expect(
      evaluate([approved(REVIEWED)], {
        sinceReview: range([
          mainCommit,
          { ...updateBranchMerge, verified: false },
        ]),
      }),
    ).toBe('검토 커밋 뒤에 새 커밋 bbbbbbb(직접 만든 merge)');
  });

  it('검토 커밋 뒤에 일반 커밋이 있으면 막는다', () => {
    expect(
      evaluate([approved(REVIEWED)], {
        sinceReview: range([
          commit(BRANCH_COMMIT, [REVIEWED]),
          mainCommit,
          { ...updateBranchMerge, parents: [BRANCH_COMMIT, MAIN_TIP] },
        ]),
      }),
    ).toBe('검토 커밋 뒤에 새 커밋 ddddddd');
    expect(
      evaluate([approved(REVIEWED)], { sinceReview: range([plainCommit]) }),
    ).toBe('검토 커밋 뒤에 새 커밋 bbbbbbb');
  });

  it('부모 어느 쪽도 main에 없는 merge는 web-flow여도 따라잡기로 보지 않는다', () => {
    expect(
      evaluate([approved(REVIEWED)], {
        sinceReview: range([
          commit(BRANCH_COMMIT, [MAIN_PARENT]),
          commit(HEAD, [REVIEWED, BRANCH_COMMIT], GITHUB_WEB_COMMITTER),
        ]),
      }),
    ).toBe('검토 커밋 뒤에 새 커밋 ddddddd bbbbbbb(직접 만든 merge)');
  });

  it('compare 목록이 한도에서 잘렸으면 막는다', () => {
    const truncated = '커밋 목록이 compare 한도를 넘어 잘려서 확인할 수 없음';
    expect(
      evaluate([approved(REVIEWED)], {
        sinceReview: range([mainCommit, updateBranchMerge], COMPARE_LIMIT + 1),
      }),
    ).toBe(truncated);
    expect(
      evaluate([approved(REVIEWED)], {
        sinceReview: range([mainCommit, updateBranchMerge]),
        branch: range(branch.commits.slice(1), COMPARE_LIMIT + 1),
      }),
    ).toBe(truncated);
  });

  it('검토 커밋 줄이 없으면 막는다', () => {
    expect(evaluate(['리뷰 판정: 통과\n\n- 문제 없음'])).toBe(
      '검토 커밋 줄 없음',
    );
  });

  it('검토 커밋을 찾을 수 없으면 막는다', () => {
    expect(evaluate([approved(REVIEWED)], { sinceReview: undefined })).toBe(
      '검토 커밋 aaaaaaa을 찾을 수 없거나 head의 조상이 아님',
    );
  });
});
