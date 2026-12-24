import { PullRequestState } from '@polaris/schema';
import {
  lockGitHubPullRequest,
  type TenantClient,
} from '@/infra/prisma/index.ts';
import type { PullRequestSnapshot } from '@/modules/github/github-pull-request.ts';

type StoreTx = Pick<TenantClient, 'gitHubPullRequest' | '$queryRaw'>;

export interface PullRequestWrite {
  workspaceId: string;
  /** 등록한 이름 `owner/name` */
  repository: string;
  /** 정규화한 주소 */
  url: string;
  snapshot: PullRequestSnapshot;
}

export interface SavedPullRequest {
  /** 저장하기 전 상태. 처음 보는 PR이면 null */
  before: PullRequestState | null;
  /** 저장한 뒤의 상태(옛 이벤트였으면 그대로) */
  current: PullRequestState;
  /** 화면에 보이는 값(상태 · 제목)이 바뀌었다 */
  changed: boolean;
}

interface StoredPullRequest {
  title: string;
  state: PullRequestState;
  headRef: string | null;
  githubUpdatedAt: Date;
}

const ENDED_STATES: ReadonlySet<PullRequestState> = new Set([
  PullRequestState.enum.merged,
  PullRequestState.enum.closed,
]);

/**
 * 이 시점 값으로 덮어도 되는지. GitHub는 이벤트 순서를 보장하지 않아 updated_at으로 가린다.
 * 머지는 되돌릴 수 없으니 머지된 PR의 상태는 바꾸지 않고, updated_at은 초 단위라 같은 초에 닫힌 PR을 다시 열지 않는다
 */
export function supersedes(
  stored: Pick<StoredPullRequest, 'state' | 'githubUpdatedAt'>,
  next: Pick<PullRequestSnapshot, 'state' | 'updatedAt'>,
): boolean {
  const { merged } = PullRequestState.enum;
  if (stored.state === merged && next.state !== merged) {
    return false;
  }
  const elapsed = next.updatedAt.getTime() - stored.githubUpdatedAt.getTime();
  if (elapsed !== 0) {
    return elapsed > 0;
  }
  return !ENDED_STATES.has(stored.state) || ENDED_STATES.has(next.state);
}

function findStored(
  tx: StoreTx,
  { workspaceId, url }: PullRequestWrite,
): Promise<StoredPullRequest | null> {
  return tx.gitHubPullRequest.findUnique({
    where: { workspaceId_url: { workspaceId, url } },
    select: { title: true, state: true, headRef: true, githubUpdatedAt: true },
  });
}

/** PR 상태를 저장한다. 트랜잭션 안에서 부르며, 같은 PR의 쓰기는 행 잠금으로 차례를 세운다 */
export async function savePullRequest(
  tx: StoreTx,
  write: PullRequestWrite,
): Promise<SavedPullRequest> {
  const { workspaceId, repository, url, snapshot } = write;
  const { title, state, headRef, updatedAt: githubUpdatedAt } = snapshot;
  const { count } = await tx.gitHubPullRequest.createMany({
    data: [
      { workspaceId, url, repository, title, state, headRef, githubUpdatedAt },
    ],
    skipDuplicates: true,
  });
  if (count > 0) {
    return { before: null, current: state, changed: true };
  }
  await lockGitHubPullRequest(tx, workspaceId, url);
  const stored = await findStored(tx, write);
  if (!stored || !supersedes(stored, snapshot)) {
    const current = stored?.state ?? state;
    return { before: current, current, changed: false };
  }
  await tx.gitHubPullRequest.update({
    where: { workspaceId_url: { workspaceId, url } },
    data: { title, state, headRef, githubUpdatedAt },
  });
  return {
    before: stored.state,
    current: state,
    changed: stored.state !== state || stored.title !== title,
  };
}
