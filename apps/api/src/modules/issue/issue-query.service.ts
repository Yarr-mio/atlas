import { Inject, Injectable } from '@nestjs/common';
import {
  ISSUE_ASSIGNEE_ME,
  ISSUE_BOARD_HIDE_AFTER_MS,
  ISSUE_STALE_AFTER_MS,
  type IssueBoard,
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

/** blocked · 상위 번호 · 상위 없음 필터 */
function treeWhere(
  query: IssueListQuery,
  projectId: string,
): Prisma.IssueWhereInput {
  return {
    ...(query.blocked === undefined ? {} : { blocked: query.blocked }),
    ...(query.parent === undefined
      ? {}
      : { parent: { number: query.parent, projectId } }),
    ...(query.topLevel ? { parentId: null } : {}),
  };
}

function listWhere(
  query: IssueListQuery,
  userId: string,
  projectId: string,
  now: Date,
): Prisma.IssueWhereInput {
  const staleSince = since(ISSUE_STALE_AFTER_MS, now);
  const asNumber = Number(query.q);
  return {
    projectId,
    deletedAt: null,
    ...(query.status ? { status: { in: query.status } } : {}),
    ...(query.assignee
      ? {
          assignees: {
            some: {
              userId:
                query.assignee === ISSUE_ASSIGNEE_ME ? userId : query.assignee,
            },
          },
        }
      : {}),
    ...(query.label
      ? { labels: { some: { labelId: { in: query.label } } } }
      : {}),
    ...treeWhere(query, projectId),
    ...(query.q
      ? {
          OR: [
            { title: { contains: query.q, mode: 'insensitive' as const } },
            ...(Number.isSafeInteger(asNumber) ? [{ number: asNumber }] : []),
          ],
        }
      : {}),
    ...(query.stale
      ? {
          status: IssueStatus.enum.in_progress,
          statusChangedAt: { lt: staleSince },
          statusUpdates: { none: { createdAt: { gte: staleSince } } },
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
      where: listWhere(query, userId, project.id, now),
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

  /** done · canceled는 상태가 바뀐 지 14일 지나면 뺀다(목록에서는 계속 보인다) */
  async board(userId: string, params: ProjectParam): Promise<IssueBoard> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    const now = new Date();
    const rows = await tenant.issue.findMany({
      where: {
        projectId: project.id,
        deletedAt: null,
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
