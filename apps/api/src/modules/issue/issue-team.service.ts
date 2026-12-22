import { Inject, Injectable } from '@nestjs/common';
import {
  type IssuePerson,
  type ProjectParam,
  parseGitHubLink,
  TEAM_STATUS_STATUSES,
  type TeamStatus,
  type TeamStatusIssue,
} from '@polaris/schema';
import {
  IssueLinkExternalKind,
  type TenantClient,
} from '@/infra/prisma/index.ts';
import { IssueScope } from '@/modules/issue/issue-scope.ts';
import {
  ISSUE_SUMMARY_INCLUDE,
  type IssueSummaryRow,
  toIssueSummary,
} from '@/modules/issue/issue-view.ts';

const TEAM_STATUS_INCLUDE = {
  ...ISSUE_SUMMARY_INCLUDE,
  statusUpdates: {
    ...ISSUE_SUMMARY_INCLUDE.statusUpdates,
    select: {
      ...ISSUE_SUMMARY_INCLUDE.statusUpdates.select,
      viaGrantId: true,
    },
  },
  links: {
    where: { externalKind: IssueLinkExternalKind.github_pr },
    select: { url: true },
    orderBy: { createdAt: 'asc' as const },
  },
} as const;

interface TeamStatusRow extends IssueSummaryRow {
  statusUpdates: (IssueSummaryRow['statusUpdates'][number] & {
    viaGrantId: string | null;
  })[];
  links: { url: string | null }[];
}

function toTeamIssue(row: TeamStatusRow, now: Date): TeamStatusIssue {
  return {
    ...toIssueSummary(row, now),
    lastUpdateViaAgent: row.statusUpdates[0]?.viaGrantId != null,
    pullRequests: row.links.flatMap(({ url }) =>
      url === null
        ? []
        : [{ url, number: parseGitHubLink(url)?.number ?? null }],
    ),
  };
}

/** 사람 줄 안 순서: 진행 중 → 리뷰 중, 같은 상태는 최근에 바뀐 것부터 */
const STATUS_ORDER: readonly string[] = TEAM_STATUS_STATUSES;

function byStatusThenRecent(a: TeamStatusIssue, b: TeamStatusIssue): number {
  return (
    STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) ||
    b.updatedAt.localeCompare(a.updatedAt)
  );
}

/**
 * 팀 현황(E03 · I-7): 팀원마다 진행 중 · 리뷰 중 이슈와 마지막 기록 · 멈춤 · PR.
 * 이슈 수와 상관없이 팀원 · 이슈 두 번의 조회로 만든다. MCP `get_team_status`(W14)도 forProject를 부른다
 */
@Injectable()
export class IssueTeamService {
  private readonly scope: IssueScope;

  constructor(@Inject(IssueScope) scope: IssueScope) {
    this.scope = scope;
  }

  async status(userId: string, params: ProjectParam): Promise<TeamStatus> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    return this.forProject(tenant, project.id, new Date());
  }

  async forProject(
    tenant: Pick<TenantClient, 'issue' | 'workspaceMember'>,
    projectId: string,
    now: Date,
  ): Promise<TeamStatus> {
    const [members, rows] = await Promise.all([
      tenant.workspaceMember.findMany({
        select: { user: { select: { id: true, name: true } } },
        orderBy: { user: { name: 'asc' } },
      }),
      tenant.issue.findMany({
        where: {
          projectId,
          deletedAt: null,
          status: { in: [...TEAM_STATUS_STATUSES] },
        },
        include: TEAM_STATUS_INCLUDE,
      }),
    ]);
    const issues = rows
      .map((row) => toTeamIssue(row, now))
      .sort(byStatusThenRecent);
    const people: IssuePerson[] = members.map(({ user }) => ({
      userId: user.id,
      name: user.name,
    }));
    return {
      members: people.map((user) => ({
        user,
        issues: issues.filter((issue) =>
          issue.assignees.some((assignee) => assignee.userId === user.userId),
        ),
      })),
      unassigned: issues.filter((issue) => issue.assignees.length === 0),
    };
  }
}
