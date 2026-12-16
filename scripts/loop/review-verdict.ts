export const VERDICT_PREFIX = '리뷰 판정:';
export const VERDICT_APPROVED = `${VERDICT_PREFIX} 통과`;
const REVIEWED_COMMIT_PATTERN = /^검토 커밋:\s*`?([0-9a-f]{7,40})\b/im;
const SHORT_SHA_LENGTH = 7;
const MERGE_PARENT_COUNT = 2;

export interface Verdict {
  approved: boolean;
  firstLine: string;
  reviewedSha: string | undefined;
}

export interface CommitInfo {
  sha: string;
  parents: readonly string[];
}

export interface ReviewState {
  verdict: Verdict | undefined;
  headSha: string;
  /** `git rev-list <검토>..<head>`. 검토 커밋을 못 찾거나 head의 조상이 아니면 undefined */
  commitsSinceReview: readonly CommitInfo[] | undefined;
  /** `git rev-list main..<head>`의 sha. head에서 닿는 커밋 가운데 여기 없는 것은 main에 들어 있다 */
  branchShas: ReadonlySet<string>;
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

const isMainCatchUpMerge = (
  commit: CommitInfo,
  branchShas: ReadonlySet<string>,
): boolean =>
  isMergeCommit(commit) &&
  commit.parents.some((parent) => !branchShas.has(parent));

/** 머지해도 되면 undefined, 아니면 막은 이유 */
export function reviewFailure(state: ReviewState): string | undefined {
  const { verdict } = state;
  if (verdict === undefined) return '리뷰 판정 없음';
  if (!verdict.approved) return `리뷰 판정이 통과가 아님: ${verdict.firstLine}`;
  if (verdict.reviewedSha === undefined) return '검토 커밋 줄 없음';
  if (state.headSha.toLowerCase().startsWith(verdict.reviewedSha)) {
    return undefined;
  }
  if (state.commitsSinceReview === undefined) {
    return `검토 커밋 ${verdict.reviewedSha}을 찾을 수 없거나 head의 조상이 아님`;
  }
  const { branchShas } = state;
  const unreviewed = state.commitsSinceReview.filter(
    (commit) =>
      branchShas.has(commit.sha) && !isMainCatchUpMerge(commit, branchShas),
  );
  if (unreviewed.length > 0) {
    return `검토 커밋 뒤에 새 커밋 ${unreviewed.map((commit) => short(commit.sha)).join(' ')}`;
  }
  return undefined;
}
