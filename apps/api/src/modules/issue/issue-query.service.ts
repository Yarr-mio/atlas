import { Inject, Injectable } from '@nestjs/common';
import {
  ISSUE_ASSIGNEE_ME,
  ISSUE_ASSIGNEE_NONE,
  ISSUE_BOARD_HIDE_AFTER_MS,
  ISSUE_STALE_AFTER_MS,
  type IssueBoard,
  type IssueBoardQuery,
  type IssueFilterQuery,
  type IssueList,
  type IssueListQuery,
  IssueSort,
  IssueStatus,
  type ProjectParam,
} from '@polaris/schema';
import type { Prisma } from '@/infra/prisma/index.ts';
import { IssueScope } from '@/modules/issue/issue-scope.ts';
import {
  ISSUE_SUMMARY_INCLUDE,
  toIssueSummary,
} from '@/modules/issue/issue-view.ts';

const CLOSED: IssueStatus[] = [
  IssueStatus.enum.done,
  IssueStatus.enum.canceled,
];
const DECIMAL = 10;

const ORDER: Readonly<
  Record<IssueSort, Prisma.IssueOrderByWithRelationInput[]>
> = {
  updated: [{ updatedAt: 'desc' }, { number: 'desc' }],
  created: [{ createdAt: 'desc' }, { number: 'desc' }],
  priority: [{ priority: 'asc' }, { number: 'desc' }],
  number: [{ number: 'desc' }],
};

/** 커서는 서버만 읽는 건너뛸 개수(R-3) */
function offsetOf(cursor: string | undefined): number {
  const offset = cursor === undefined ? 0 : Number.parseInt(cursor, DECIMAL);
  return Number.isSafeInteger(offset) && offset > 0 ? offset : 0;
}

function since(ms: number, now: Date): Date {
  return new Date(now.getTime() - ms);
}

interface FilterScope {
  userId: string;
  projectId: string;
  now: Date;
}

/** 브랜치 폴더 · 레포 필터: issue_branch로 이은 폴더(또는 그 폴더의 레포) 중 하나 */
function branchWhere(query: IssueFilterQuery): Prisma.IssueWhereInput[] {
  return [
    ...(query.branch
      ? [{ branches: { some: { devBranchId: { in: query.branch } } } }]
      : []),
    ...(query.repo
      ? [
          {
            branches: {
              some: { devBranch: { repositoryId: { in: query.repo } } },
            },
          },
        ]
      : []),
  ];
}

/** 담당 필터: 고른 사람(me = 나) 중 하나가 담당이거나, none이면 담당이 없는 이슈 */
function assigneeWhere(
  assignee: IssueFilterQuery['assignee'],
  userId: string,
): Prisma.IssueWhereInput[] {
  if (!assignee?.length) {
    return [];
  }
  const people = assignee
    .filter((value) => value !== ISSUE_ASSIGNEE_NONE)
    .map((value) => (value === ISSUE_ASSIGNEE_ME ? userId : value));
  return [
    {
      OR: [
        { assignees: { some: { userId: { in: people } } } },
        ...(assignee.includes(ISSUE_ASSIGNEE_NONE)
          ? [{ assignees: { none: {} } }]
          : []),
      ],
    },
  ];
}

/** 목록 · 보드가 같이 쓰는 필터(G06) */
function filterWhere(
  query: IssueFilterQuery,
  { userId, projectId, now }: FilterScope,
): Prisma.IssueWhereInput {
  const staleSince = since(ISSUE_STALE_AFTER_MS, now);
  return {
    projectId,
    deletedAt: null,
    AND: [...branchWhere(query), ...assigneeWhere(query.assignee, userId)],
    ...(query.status ? { status: { in: query.status } } : {}),
    ...(query.label
      ? { labels: { some: { labelId: { in: query.label } } } }
      : {}),
    ...(query.blocked === undefined ? {} : { blocked: query.blocked }),
    ...(query.stale
      ? {
          status: IssueStatus.enum.in_progress,
          statusChangedAt: { lt: staleSince },
          statusUpdates: { none: { createdAt: { gte: staleSince } } },
        }
      : {}),
  };
}

function listWhere(
  query: IssueListQuery,
  scope: FilterScope,
): Prisma.IssueWhereInput {
  const asNumber = Number(query.q);
  return {
    ...filterWhere(query, scope),
    ...(query.parent === undefined
      ? {}
      : { parent: { number: query.parent, projectId: scope.projectId } }),
    /** 상위가 없는 이슈만(#310, 상위 이슈 후보) */
    ...(query.topLevel ? { parentId: null } : {}),
    ...(query.q
      ? {
          OR: [
            { title: { contains: query.q, mode: 'insensitive' as const } },
            ...(Number.isSafeInteger(asNumber) ? [{ number: asNumber }] : []),
          ],
        }
      : {}),
  };
}

/** 목록(필터 · 정렬 · 커서)과 보드(상태 열, rank 순). 휴지통 이슈는 빠진다 */
@Injectable()
export class IssueQueryService {
  private readonly scope: IssueScope;

  constructor(@Inject(IssueScope) scope: IssueScope) {
    this.scope = scope;
  }

  async list(
    userId: string,
    params: ProjectParam,
    query: IssueListQuery,
  ): Promise<IssueList> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    const now = new Date();
    const offset = offsetOf(query.cursor);
    const rows = await tenant.issue.findMany({
      where: listWhere(query, { userId, projectId: project.id, now }),
      include: ISSUE_SUMMARY_INCLUDE,
      orderBy: ORDER[query.sort],
      skip: offset,
      take: query.limit + 1,
    });
    const page = rows.slice(0, query.limit);
    return {
      items: page.map((row) => toIssueSummary(row, now)),
      nextCursor:
        rows.length > query.limit ? String(offset + query.limit) : null,
    };
  }

  /**
   * 목록과 같은 필터를 건 보드. done · canceled는 상태가 바뀐 지 14일 지나면 뺀다(목록에서는 계속 보인다).
   * 같은 rank(동시에 옮김)면 번호 순으로 늘 같은 순서
   */
  async board(
    userId: string,
    params: ProjectParam,
    query: IssueBoardQuery = {},
  ): Promise<IssueBoard> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    const now = new Date();
    const rows = await tenant.issue.findMany({
      where: {
        ...filterWhere(query, { userId, projectId: project.id, now }),
        NOT: {
          status: { in: CLOSED },
          statusChangedAt: { lt: since(ISSUE_BOARD_HIDE_AFTER_MS, now) },
        },
      },
      include: ISSUE_SUMMARY_INCLUDE,
      orderBy: [{ rank: 'asc' }, { number: 'asc' }],
    });
    const summaries = rows.map((row) => toIssueSummary(row, now));
    return {
      columns: IssueStatus.options.map((status) => ({
        status,
        issues: summaries.filter((issue) => issue.status === status),
      })),
    };
  }
}
