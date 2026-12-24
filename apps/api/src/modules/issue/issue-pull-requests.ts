import {
  DevDocExternalLinkKind,
  issueKey,
  type PullRequestState,
  repositoryFullName,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { connectedRepositories } from '@/modules/github/connected-repositories.ts';
import {
  issueNumbersIn,
  namesIssue,
} from '@/modules/issue/issue-branch-link.ts';

const GITHUB_PR = DevDocExternalLinkKind.enum.github_pr;
const INSENSITIVE = 'insensitive' as const;

export interface IssueProject {
  id: string;
  key: string;
}

/** GitHub에서 일이 일어난 자리 */
export interface GitHubWork {
  repositoryId: string;
  /** 브랜치 이름. 포크에서 온 PR이면 null */
  branch: string | null;
  /** PR 주소. 브랜치 생성이면 null */
  pullRequestUrl: string | null;
}

/**
 * 이 브랜치 · PR에 이어진 살아 있는 이슈(I-6): 이슈에 단 PR 링크, 이은 브랜치 폴더(같은 레포 · 이름),
 * 브랜치 이름 속 이슈 키
 */
export async function issuesOf(
  tx: Pick<TenantClient, 'issue'>,
  project: IssueProject,
  { repositoryId, branch, pullRequestUrl }: GitHubWork,
): Promise<string[]> {
  const rows = await tx.issue.findMany({
    where: {
      projectId: project.id,
      deletedAt: null,
      OR: [
        ...(pullRequestUrl === null
          ? []
          : [
              {
                links: {
                  some: { externalKind: GITHUB_PR, url: pullRequestUrl },
                },
              },
            ]),
        ...(branch === null
          ? []
          : [
              {
                branches: {
                  some: { devBranch: { repositoryId, name: branch } },
                },
              },
              { number: { in: issueNumbersIn(project.key, branch) } },
            ]),
      ],
    },
    select: { id: true },
  });
  return rows.map(({ id }) => id);
}

type StateClient = Pick<
  TenantClient,
  'issueLink' | 'issueBranch' | 'projectRepository' | 'gitHubPullRequest'
>;

interface LinkedIssueRef {
  id: string;
  number: number;
}

/** 이슈에 직접 단 PR 주소와 이은 브랜치 폴더 */
interface IssueSources {
  urls: string[];
  folders: { repository: string; headRef: string }[];
}

async function sourcesOf(
  tx: StateClient,
  issueId: string,
): Promise<IssueSources> {
  const [links, branches] = await Promise.all([
    tx.issueLink.findMany({
      where: { issueId, externalKind: GITHUB_PR },
      select: { url: true },
    }),
    tx.issueBranch.findMany({
      where: { issueId },
      select: {
        devBranch: {
          select: {
            name: true,
            repository: { select: { owner: true, name: true } },
          },
        },
      },
    }),
  ]);
  return {
    urls: links.flatMap(({ url }) => url ?? []),
    folders: branches.flatMap(({ devBranch: { name, repository } }) =>
      repository
        ? [
            {
              repository: repositoryFullName(repository.owner, repository.name),
              headRef: name,
            },
          ]
        : [],
    ),
  };
}

/**
 * 이슈에 이어진 PR들의 지금 상태. issuesOf와 같은 세 길로 찾고, 상태를 모르는 PR 링크는 null.
 * 열린 PR을 아직 다 읽지 못한 레포가 있으면 브랜치 이름으로만 이어진 PR을 놓칠 수 있어 null을 하나 더한다
 */
export async function pullRequestStatesOf(
  tx: StateClient,
  project: IssueProject,
  issue: LinkedIssueRef,
): Promise<(PullRequestState | null)[]> {
  const connected = await connectedRepositories(tx, project.id);
  const { urls, folders } = await sourcesOf(tx, issue.id);
  const key = issueKey(project.key, issue.number);
  const stored = await tx.gitHubPullRequest.findMany({
    where: {
      repository: { in: [...connected.keys()] },
      OR: [
        { url: { in: urls } },
        ...folders,
        { headRef: { contains: key, mode: INSENSITIVE } },
      ],
    },
    select: { url: true, state: true, headRef: true, repository: true },
  });
  const isLinked = (row: (typeof stored)[number]) =>
    urls.includes(row.url) ||
    folders.some(
      ({ repository, headRef }) =>
        repository === row.repository && headRef === row.headRef,
    ) ||
    (row.headRef !== null &&
      namesIssue(project.key, issue.number, row.headRef));
  const linked = stored.filter(isLinked);
  const known = new Set(linked.map(({ url }) => url));
  const unread = [...connected.values()].some((repo) => !repo.openPullsRead);
  return [
    ...(unread ? [null] : []),
    ...linked.map(({ state }) => state),
    ...urls.filter((url) => !known.has(url)).map(() => null),
  ];
}
