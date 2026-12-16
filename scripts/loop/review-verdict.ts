export const VERDICT_PREFIX = '리뷰 판정:';
export const VERDICT_APPROVED = `${VERDICT_PREFIX} 통과`;
const REVIEWED_COMMIT_PATTERN = /^검토 커밋:\s*`?([0-9a-f]{7,40})\b/im;
const SHORT_SHA_LENGTH = 7;
const MERGE_PARENT_COUNT = 2;
/** GitHub 웹 · API(브랜치 업데이트 update-branch)가 만든 커밋의 committer */
export const GITHUB_WEB_COMMITTER = 'web-flow';

export interface Verdict {
  approved: boolean;
  firstLine: string;
  reviewedSha: string | undefined;
}

export interface CommitInfo {
  sha: string;
  parents: readonly string[];
  /** GitHub 계정 login. 계정과 이어지지 않은 커밋이면 null */
  committer: string | null;
  /** GitHub가 서명을 확인했다(웹 · API로 만든 커밋은 GitHub 서명이 붙는다) */
  verified: boolean;
}

/** compare API 결과. 목록은 한도(250개)에서 잘릴 수 있어 전체 개수를 함께 둔다 */
export interface CommitRange {
  commits: readonly CommitInfo[];
  totalCommits: number;
}

export interface ReviewState {
  verdict: Verdict | undefined;
  headSha: string;
  /** `git rev-list <검토>..<head>`. 검토 커밋을 못 찾거나 head의 조상이 아니면 undefined */
  sinceReview: CommitRange | undefined;
  /** `git rev-list main..<head>`. head에서 닿는 커밋 가운데 여기 없는 것은 main에 들어 있다 */
  branch: CommitRange;
}

const firstLineOf = (body: string): string =>
  (body.split(/\r?\n/, 1)[0] ?? '').trim();

const short = (sha: string): string => sha.slice(0, SHORT_SHA_LENGTH);

/** 댓글 본문(오래된 순) 가운데 첫 줄이 `리뷰 판정:`으로 시작하는 마지막 댓글의 판정 */
export function latestVerdict(
  comments: readonly string[],
): Verdict | undefined {
  const body = comments.findLast((comment) =>
    firstLineOf(comment).startsWith(VERDICT_PREFIX),
  );
  if (body === undefined) return undefined;
  const firstLine = firstLineOf(body);
  return {
    approved: firstLine === VERDICT_APPROVED,
    firstLine,
    reviewedSha: REVIEWED_COMMIT_PATTERN.exec(body)?.[1]?.toLowerCase(),
  };
}

const isMergeCommit = (commit: CommitInfo): boolean =>
  commit.parents.length === MERGE_PARENT_COUNT;

/** GitHub 브랜치 업데이트로 생긴 main 따라잡기 merge. 직접 만든 merge는 충돌 해결일 수 있어 다시 리뷰한다 */
const isUpdateBranchMerge = (
  commit: CommitInfo,
  branchShas: ReadonlySet<string>,
): boolean =>
  isMergeCommit(commit) &&
  commit.committer === GITHUB_WEB_COMMITTER &&
  commit.verified &&
  commit.parents.some((parent) => !branchShas.has(parent));

const isTruncated = (range: CommitRange): boolean =>
  range.commits.length < range.totalCommits;

const describeUnreviewed = (commit: CommitInfo): string =>
  isMergeCommit(commit)
    ? `${short(commit.sha)}(직접 만든 merge)`
    : short(commit.sha);

/** 머지해도 되면 undefined, 아니면 막은 이유 */
export function reviewFailure(state: ReviewState): string | undefined {
  const { verdict, sinceReview } = state;
  if (verdict === undefined) return '리뷰 판정 없음';
  if (!verdict.approved) return `리뷰 판정이 통과가 아님: ${verdict.firstLine}`;
  if (verdict.reviewedSha === undefined) return '검토 커밋 줄 없음';
  if (state.headSha.toLowerCase().startsWith(verdict.reviewedSha)) {
    return undefined;
  }
  if (sinceReview === undefined) {
    return `검토 커밋 ${verdict.reviewedSha}을 찾을 수 없거나 head의 조상이 아님`;
  }
  if (isTruncated(sinceReview) || isTruncated(state.branch)) {
    return '커밋 목록이 compare 한도를 넘어 잘려서 확인할 수 없음';
  }
  const branchShas = new Set(state.branch.commits.map((commit) => commit.sha));
  const unreviewed = sinceReview.commits.filter(
    (commit) =>
      branchShas.has(commit.sha) && !isUpdateBranchMerge(commit, branchShas),
  );
  if (unreviewed.length > 0) {
    return `검토 커밋 뒤에 새 커밋 ${unreviewed.map(describeUnreviewed).join(' ')}`;
  }
  return undefined;
}
