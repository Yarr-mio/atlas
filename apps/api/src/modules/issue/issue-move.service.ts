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

interface ColumnCard {
  id: string;
  number: number;
  rank: string;
}

/** 그 열의 카드(옮기는 카드 빼고)를 보드와 같은 순서(rank → 번호)로 */
function columnCards(
  tenant: Pick<TenantClient, 'issue'>,
  column: Column,
): Promise<ColumnCard[]> {
  return tenant.issue.findMany({
    where: {
      projectId: column.projectId,
      status: column.status,
      deletedAt: null,
      id: { not: column.issueId },
    },
    orderBy: [{ rank: 'asc' }, { number: 'asc' }],
    select: { id: true, number: true, rank: true },
  });
}

/**
 * 동시에 옮겨 rank가 겹친 카드가 있으면 그 열을 지금 보이는 순서대로 새 rank로 다시 매긴다.
 * 겹친 카드 사이에도 끼워 넣을 수 있게 된다(#307 리뷰 권함)
 */
async function withoutTies(
  tenant: TenantClient,
  cards: ColumnCard[],
): Promise<ColumnCard[]> {
  const tied = cards.some(
    (card, index) => index > 0 && card.rank <= (cards[index - 1]?.rank ?? ''),
  );
  if (!tied) {
    return cards;
  }
  let previous: string | null = null;
  const ranked = cards.map((card) => {
    previous = rankBetween(previous, null);
    return { ...card, rank: previous };
  });
  await tenant.$transaction(async (tx) => {
    for (const card of ranked) {
      await tx.issue.update({
        where: { id: card.id },
        data: { rank: card.rank },
      });
    }
  });
  return ranked;
}

/** 놓을 자리: after(위) 카드 바로 아래, 없으면 before(아래) 카드 바로 위, 둘 다 없으면(그 사이 옮겨졌어도) 열 맨 아래 */
function slotOf(cards: readonly ColumnCard[], input: MoveIssueInput): number {
  const after = cards.findIndex(({ number }) => number === input.afterNumber);
  if (after >= 0) {
    return after + 1;
  }
  const before = cards.findIndex(({ number }) => number === input.beforeNumber);
  return before >= 0 ? before : cards.length;
}

/** 놓을 자리의 위 · 아래 카드 사이 rank */
async function rankFor(
  tenant: TenantClient,
  column: Column,
  input: MoveIssueInput,
): Promise<string> {
  const cards = await withoutTies(tenant, await columnCards(tenant, column));
  const at = slotOf(cards, MoveIssueInput.parse(input));
  return rankBetween(cards[at - 1]?.rank ?? null, cards[at]?.rank ?? null);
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
