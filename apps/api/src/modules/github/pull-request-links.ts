import { DevDocExternalLinkKind, SseOp } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import {
  type Change,
  devDocChanged,
  issueChanged,
} from '@/infra/realtime/index.ts';

type LinkClient = Pick<TenantClient, 'devDocExternalLink' | 'issueLink'>;

const GITHUB_PR = DevDocExternalLinkKind.enum.github_pr;

/** PR 링크를 단 자리들 */
export interface PullRequestLinks {
  urls: string[];
  devDocIds: string[];
  issueIds: string[];
}

type UrlFilter = { in: string[] } | { startsWith: string };

async function findLinks(
  tenant: LinkClient,
  projectId: string,
  url: UrlFilter,
): Promise<PullRequestLinks> {
  const [docs, issues] = await Promise.all([
    tenant.devDocExternalLink.findMany({
      where: { kind: GITHUB_PR, url, devDoc: { projectId } },
      select: { url: true, devDocId: true },
    }),
    tenant.issueLink.findMany({
      where: { externalKind: GITHUB_PR, url, issue: { projectId } },
      select: { url: true, issueId: true },
    }),
  ]);
  return {
    urls: [...new Set([...docs, ...issues].flatMap((link) => link.url ?? []))],
    devDocIds: [...new Set(docs.map(({ devDocId }) => devDocId))],
    issueIds: [...new Set(issues.map(({ issueId }) => issueId))],
  };
}

/** 이 PR을 단 개발 문서 · 이슈 */
export function linksToPullRequest(
  tenant: LinkClient,
  projectId: string,
  url: string,
): Promise<PullRequestLinks> {
  return findLinks(tenant, projectId, { in: [url] });
}

/** 이 레포의 PR을 단 개발 문서 · 이슈 */
export function linksToRepository(
  tenant: LinkClient,
  projectId: string,
  fullName: string,
): Promise<PullRequestLinks> {
  return findLinks(tenant, projectId, {
    startsWith: pullRequestUrl(fullName, ''),
  });
}

/** 정규화한 PR 주소(parseGitHubLink가 만드는 모양) */
export function pullRequestUrl(fullName: string, number: number | ''): string {
  return `https://github.com/${fullName}/pull/${number}`;
}

/** 화면이 PR 상태를 다시 읽게 하는 SSE */
export function pullRequestLinkChanges(
  projectId: string,
  { devDocIds, issueIds }: Pick<PullRequestLinks, 'devDocIds' | 'issueIds'>,
): Change[] {
  return [
    ...devDocIds.map((id) => devDocChanged(projectId, id, SseOp.enum.updated)),
    ...issueIds.map((id) => issueChanged(projectId, id, SseOp.enum.updated)),
  ];
}
