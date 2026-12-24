import type { PullRequestSummary } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { connectedRepositories } from '@/modules/github/connected-repositories.ts';

type ViewClient = Pick<TenantClient, 'projectRepository' | 'gitHubPullRequest'>;

/** 정규화한 PR 주소 → 지금 상태 */
export type PullRequestSummaries = ReadonlyMap<string, PullRequestSummary>;

/**
 * 링크한 PR들의 상태(개발 문서 · 이슈 공통). 이 프로젝트에서 지금 GitHub App으로 이은 레포의 PR만 준다.
 * 연결을 끊으면 더는 갱신되지 않는 옛 상태를 보여 주지 않는다
 */
export async function readPullRequests(
  tenant: ViewClient,
  projectId: string,
  urls: readonly string[],
): Promise<PullRequestSummaries> {
  if (urls.length === 0) {
    return new Map();
  }
  const connected = await connectedRepositories(tenant, projectId);
  if (connected.size === 0) {
    return new Map();
  }
  const rows = await tenant.gitHubPullRequest.findMany({
    where: {
      url: { in: [...urls] },
      repository: { in: [...connected.keys()] },
    },
    select: { url: true, state: true, title: true },
  });
  return new Map(rows.map(({ url, ...summary }) => [url, summary]));
}
