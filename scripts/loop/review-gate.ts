// 리뷰를 통과하면 종료 코드 0, 아니면 막은 이유를 stdout에 남기고 1 (merge.sh가 종료 코드 3으로 바꾼다)
import { execFileSync } from 'node:child_process';
import {
  type CommitInfo,
  latestVerdict,
  reviewFailure,
} from './review-verdict.ts';

/** argv[0] node · argv[1] 스크립트 다음 */
const FIRST_ARG_INDEX = 2;
const BASE_BRANCH = 'main';
const ANCESTOR_STATUSES = new Set(['ahead', 'identical']);

interface CompareResult {
  status: string;
  commits: CommitInfo[];
}

const ghApi = (path: string, jq: string, paginate = false): string =>
  execFileSync(
    'gh',
    ['api', ...(paginate ? ['--paginate'] : []), path, '--jq', jq],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );

function fetchCommentBodies(repo: string, pr: string): string[] {
  const lines = ghApi(
    `repos/${repo}/issues/${pr}/comments?per_page=100`,
    '.[].body | @json',
    true,
  );
  return lines
    .split('\n')
    .filter((line) => line !== '')
    .map((line): string => String(JSON.parse(line)));
}

function compare(repo: string, base: string, head: string): CompareResult {
  const json = ghApi(
    `repos/${repo}/compare/${base}...${head}`,
    '{status, commits: [.commits[] | {sha, parents: [.parents[].sha]}]}',
  );
  return JSON.parse(json) as CompareResult;
}

/** 검토 커밋부터 head까지의 커밋. 검토 커밋을 못 찾거나 head의 조상이 아니면 undefined */
function commitsSince(
  repo: string,
  reviewed: string,
  head: string,
): CommitInfo[] | undefined {
  try {
    const result = compare(repo, reviewed, head);
    return ANCESTOR_STATUSES.has(result.status) ? result.commits : undefined;
  } catch {
    return undefined;
  }
}

/** `git rev-list main..<head>`의 sha */
const branchShas = (repo: string, head: string): Set<string> =>
  new Set(compare(repo, BASE_BRANCH, head).commits.map((commit) => commit.sha));

function main(): void {
  const [repo, pr, headSha] = process.argv.slice(FIRST_ARG_INDEX);
  if (repo === undefined || pr === undefined || headSha === undefined) {
    throw new Error('사용: node review-gate.ts <repo> <PR 번호> <head sha>');
  }
  const verdict = latestVerdict(fetchCommentBodies(repo, pr));
  const commitsSinceReview =
    verdict?.approved === true && verdict.reviewedSha !== undefined
      ? commitsSince(repo, verdict.reviewedSha, headSha)
      : undefined;
  const failure = reviewFailure({
    verdict,
    headSha,
    commitsSinceReview,
    branchShas:
      commitsSinceReview === undefined ? new Set() : branchShas(repo, headSha),
  });
  if (failure !== undefined) {
    console.log(failure);
    process.exitCode = 1;
  }
}

try {
  main();
} catch (error: unknown) {
  console.error(
    `리뷰 확인 실패: ${error instanceof Error ? error.message : '알 수 없는 오류'}`,
  );
  process.exitCode = 1;
}
