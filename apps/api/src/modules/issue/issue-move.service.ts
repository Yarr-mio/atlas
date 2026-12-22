import { Inject, Injectable } from '@nestjs/common';
import { rankBetween } from '@polaris/doc-model';
import {
  type IssueDetail,
  type IssueParam,
  type IssueStatus,
  MoveIssueInput,
  SseOp,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { issueChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { findIssueDetail, findIssueRow } from '@/modules/issue/issue-read.ts';
import { IssueScope } from '@/modules/issue/issue-scope.ts';

interface Column {
  projectId: string;
  status: IssueStatus;
  /** 옮기는 이슈(열 계산에서 뺀다) */
  issueId: string;
}

/** 그 열에 있는 이웃 카드의 rank. 이웃이 그 열에 없으면(그 사이 옮겨졌으면) null */
async function neighborRank(
  tenant: Pick<TenantClient, 'issue'>,
  column: Column,
  number: number | null,
): Promise<string | null> {
  if (number === null) {
    return null;
  }
  const row = await tenant.issue.findFirst({
    where: {
      projectId: column.projectId,
      status: column.status,
      number,
      deletedAt: null,
      id: { not: column.issueId },
    },
    select: { rank: true },
  });
  return row?.rank ?? null;
}

/** lower 바로 다음(없으면 열 끝) 또는 upper 바로 앞 rank */
async function adjacentRank(
  tenant: Pick<TenantClient, 'issue'>,
  column: Column,
  side: { after: string } | { before: string },
): Promise<string | null> {
  const isAfter = 'after' in side;
  const row = await tenant.issue.findFirst({
    where: {
      projectId: column.projectId,
      status: column.status,
      deletedAt: null,
      id: { not: column.issueId },
      rank: isAfter ? { gt: side.after } : { lt: side.before },
    },
    orderBy: { rank: isAfter ? 'asc' : 'desc' },
    select: { rank: true },
  });
  return row?.rank ?? null;
}

/** after(위) · before(아래) 사이 rank. 하나만 오면 다른 쪽은 열에서 이웃을 찾는다 */
async function rankFor(
  tenant: Pick<TenantClient, 'issue'>,
  column: Column,
  input: MoveIssueInput,
): Promise<string> {
  const parsed = MoveIssueInput.parse(input);
  let lower = await neighborRank(tenant, column, parsed.afterNumber);
  let upper = await neighborRank(tenant, column, parsed.beforeNumber);
  if (lower !== null && upper === null) {
    upper = await adjacentRank(tenant, column, { after: lower });
  } else if (upper !== null && lower === null) {
    lower = await adjacentRank(tenant, column, { before: upper });
  } else if (lower === null && upper === null) {
    const last = await tenant.issue.findFirst({
      where: {
        projectId: column.projectId,
        status: column.status,
        deletedAt: null,
        id: { not: column.issueId },
      },
      orderBy: { rank: 'desc' },
      select: { rank: true },
    });
    lower = last?.rank ?? null;
  }
  return rankBetween(lower, upper);
}

/** 보드에서 옮기기: 옮긴 카드 하나의 status · rank만 바꾼다(보드 순서는 끌어서 정한 순서만) */
@Injectable()
export class IssueMoveService {
  private readonly scope: IssueScope;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(IssueScope) scope: IssueScope,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.scope = scope;
    this.events = events;
  }

  async move(
    userId: string,
    params: IssueParam,
    input: MoveIssueInput,
  ): Promise<IssueDetail> {
    const { actor, project, tenant } = await this.scope.resolve(
      userId,
      params,
      'issue.edit',
    );
    const row = await findIssueRow(tenant, project.id, params.number);
    const column = {
      projectId: project.id,
      status: input.status,
      issueId: row.id,
    };
    const rank = await rankFor(tenant, column, input);
    await tenant.issue.update({
      where: { id: row.id },
      data: {
        status: input.status,
        rank,
        version: { increment: 1 },
        ...(input.status === row.status ? {} : { statusChangedAt: new Date() }),
      },
    });
    this.events.publish(
      actor.workspaceId,
      issueChanged(project.id, row.id, SseOp.enum.updated),
    );
    return findIssueDetail(tenant, project.id, params.number);
  }
}
