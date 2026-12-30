import type { IssueDetail, IssueLink } from '@polaris/schema';
import type { Prisma, TenantClient } from '@/infra/prisma/index.ts';
import {
  type PullRequestSummaries,
  readPullRequests,
} from '@/modules/github/pull-request-view.ts';
import {
  BRANCH_LINK_SELECT,
  LINK_SELECT,
  toBranchLink,
  toIssueLink,
} from '@/modules/issue/issue-link-view.ts';
import { withLastUpdates } from '@/modules/issue/issue-read.ts';
import {
  ISSUE_DETAIL_INCLUDE,
  type IssueDetailRow,
  toIssueDetail,
} from '@/modules/issue/issue-view.ts';
import {
  type People,
  personOf,
  type ProjectLite,
  readPeople,
  toPlanningItem,
  type WorkContextPlanningItem,
} from '@/modules/issue/issue-work-context-queries.ts';

/**
 * 이슈 상세 + 연결을 한 번에 읽는 칸. 사람은 id만 읽고 이름은 readPeople로 한 번에 붙인다.
 * 연결의 순서는 IssueLinkService.list와 같다(레포만 다르고 이름이 같은 브랜치는 id 순으로 고정)
 */
const WORK_CONTEXT_ISSUE_INCLUDE = {
  parent: ISSUE_DETAIL_INCLUDE.parent,
  labels: ISSUE_DETAIL_INCLUDE.labels,
  children: ISSUE_DETAIL_INCLUDE.children,
  assignees: {
    select: { userId: true },
    orderBy: ISSUE_DETAIL_INCLUDE.assignees.orderBy,
  },
  claim: { select: { userId: true, viaGrantId: true, expiresAt: true } },
  branches: {
    select: BRANCH_LINK_SELECT,
    orderBy: [{ devBranch: { name: 'asc' } }, { devBranchId: 'asc' }],
  },
  links: {
    select: { ...LINK_SELECT, anchorId: true, createdAt: true },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  },
} satisfies Prisma.IssueInclude;

function readRows(
  tenant: TenantClient,
  projects: readonly ProjectLite[],
  issueIds: readonly string[],
) {
  return tenant.issue.findMany({
    where: {
      id: { in: [...issueIds] },
      projectId: { in: projects.map(({ id }) => id) },
      deletedAt: null,
    },
    include: WORK_CONTEXT_ISSUE_INCLUDE,
  });
}

type Row = Awaited<ReturnType<typeof readRows>>[number];
type RowWithUpdate = Row & Pick<IssueDetailRow, 'lastUpdate'>;

export interface WorkContextIssue {
  issue: IssueDetail;
  links: IssueLink[];
}

/** PR 상태는 프로젝트가 GitHub App으로 이은 레포의 것만 보여서 프로젝트마다 읽는다 */
async function readProjectPullRequests(
  tenant: TenantClient,
  projects: readonly ProjectLite[],
  rows: readonly Row[],
): Promise<ReadonlyMap<string, PullRequestSummaries>> {
  const entries = await Promise.all(
    projects.map(async ({ id }) => {
      const urls = rows
        .filter(({ projectId }) => projectId === id)
        .flatMap(({ links }) => links.flatMap(({ url }) => url ?? []));
      return [id, await readPullRequests(tenant, id, urls)] as const;
    }),
  );
  return new Map(entries);
}

function toDetailRow(
  row: RowWithUpdate,
  project: ProjectLite,
  people: People,
): IssueDetailRow {
  const member = (userId: string) => ({ user: personOf(people, userId) });
  return {
    ...row,
    project,
    creator: personOf(people, row.createdBy),
    assignees: row.assignees.map(({ userId }) => ({ member: member(userId) })),
    claim: row.claim && { ...row.claim, member: member(row.claim.userId) },
  };
}

function toLinks(
  { branches, links, number }: Row,
  project: ProjectLite,
  pullRequests: PullRequestSummaries,
): IssueLink[] {
  return [
    ...branches.map((row) =>
      toBranchLink(row, { projectKey: project.key, number }),
    ),
    ...links.flatMap((row) => toIssueLink(row, pullRequests) ?? []),
  ];
}

/** 이슈들에 이은 기획 항목(이은 순서) */
function toPlanningItems(rows: readonly Row[]): WorkContextPlanningItem[] {
  return rows
    .flatMap(({ links }) => links)
    .toSorted(
      (a, b) =>
        a.createdAt.getTime() - b.createdAt.getTime() || (a.id < b.id ? -1 : 1),
    )
    .flatMap(({ anchorId, anchor }) =>
      anchorId !== null && anchor
        ? [toPlanningItem({ ...anchor, id: anchorId })]
        : [],
    );
}

/**
 * 이슈들의 상세 · 연결 · 이은 기획 항목을 issueIds 순서로 읽는다. SQL 수는 이슈 수와 상관없다.
 * 권한을 다시 보지 않으므로 projects에는 부른 쪽이 팀 · 토큰 범위를 확인한 프로젝트만 넘긴다. 그 밖의 이슈와 지운 이슈는 빠진다
 */
export async function loadWorkContextIssues(
  tenant: TenantClient,
  projects: readonly ProjectLite[],
  issueIds: readonly string[],
): Promise<{
  issues: WorkContextIssue[];
  planningItems: WorkContextPlanningItem[];
}> {
  if (issueIds.length === 0) {
    return { issues: [], planningItems: [] };
  }
  const rows = await readRows(tenant, projects, issueIds);
  const [updated, people, pullRequests] = await Promise.all([
    withLastUpdates(tenant, rows),
    readPeople(
      tenant,
      rows.flatMap(({ createdBy, claim, assignees }) => [
        createdBy,
        ...(claim ? [claim.userId] : []),
        ...assignees.map(({ userId }) => userId),
      ]),
    ),
    readProjectPullRequests(tenant, projects, rows),
  ]);
  const rowById = new Map(updated.map((row) => [row.id, row]));
  const projectById = new Map(projects.map((item) => [item.id, item]));
  const now = new Date();
  const issues = issueIds.flatMap((id) => {
    const row = rowById.get(id);
    const project = row && projectById.get(row.projectId);
    if (!project) {
      return [];
    }
    const summaries = pullRequests.get(project.id) ?? new Map();
    return [
      {
        issue: toIssueDetail(toDetailRow(row, project, people), now),
        links: toLinks(row, project, summaries),
      },
    ];
  });
  return { issues, planningItems: toPlanningItems(rows) };
}
