import type { IssueStatus } from '@polaris/schema';
import { rankBetween } from '@polaris/doc-model';
import { lockIssues, type TenantClient } from '@/infra/prisma/index.ts';
import {
  assigneeNotMember,
  labelInvalid,
  parentInvalid,
} from '@/modules/issue/issue-errors.ts';

type FieldsClient = Pick<TenantClient, 'issue' | 'label' | 'workspaceMember'>;

/** 담당은 같은 팀 멤버만(테넌트 범위 클라이언트라 다른 팀 사람은 안 보인다) */
export async function assertAssignees(
  tenant: FieldsClient,
  userIds: readonly string[],
): Promise<void> {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) {
    return;
  }
  const count = await tenant.workspaceMember.count({
    where: { userId: { in: unique } },
  });
  if (count !== unique.length) {
    throw assigneeNotMember();
  }
}

/** 라벨은 이 프로젝트 것만 */
export async function assertLabels(
  tenant: FieldsClient,
  projectId: string,
  labelIds: readonly string[],
): Promise<void> {
  const unique = [...new Set(labelIds)];
  if (unique.length === 0) {
    return;
  }
  const count = await tenant.label.count({
    where: { projectId, id: { in: unique } },
  });
  if (count !== unique.length) {
    throw labelInvalid();
  }
}

export interface ParentTarget {
  workspaceId: string;
  projectId: string;
  parentNumber: number;
  /** 고치는 이슈(만들 때는 없음) */
  issueId?: string;
}

type ParentTx = Pick<TenantClient, 'issue' | '$queryRaw'>;

/**
 * 상위 이슈 번호 → id(트랜잭션 안에서). 하위 이슈는 1단계까지라 상위에 상위가 있으면 거부하고,
 * 하위를 가진 이슈는 하위가 될 수 없다. 자기 자신 · 휴지통 · 다른 프로젝트도 거부.
 * 상위 후보와 고치는 이슈를 잠근 뒤 다시 읽어, 두 이슈의 상위를 동시에 고쳐도 2단계가 되지 않는다(#307 리뷰)
 */
export async function resolveParent(
  tx: ParentTx,
  { workspaceId, projectId, parentNumber, issueId }: ParentTarget,
): Promise<string> {
  const target = await tx.issue.findFirst({
    where: { projectId, number: parentNumber, deletedAt: null },
    select: { id: true },
  });
  if (!target || target.id === issueId) {
    throw parentInvalid();
  }
  await lockIssues(tx, workspaceId, [target.id, ...(issueId ? [issueId] : [])]);
  const parent = await tx.issue.findFirst({
    where: { id: target.id, deletedAt: null },
    select: { parentId: true },
  });
  if (!parent || parent.parentId !== null) {
    throw parentInvalid();
  }
  if (issueId !== undefined) {
    const children = await tx.issue.count({
      where: { parentId: issueId, deletedAt: null },
    });
    if (children > 0) {
      throw parentInvalid();
    }
  }
  return target.id;
}

/** 열 맨 아래 rank(그 열의 마지막 다음). 옮기는 이슈 자신은 뺀다 */
export async function lastRankIn(
  tenant: Pick<TenantClient, 'issue'>,
  projectId: string,
  status: IssueStatus,
  exceptId?: string,
): Promise<string> {
  const last = await tenant.issue.findFirst({
    where: {
      projectId,
      status,
      deletedAt: null,
      ...(exceptId === undefined ? {} : { id: { not: exceptId } }),
    },
    orderBy: { rank: 'desc' },
    select: { rank: true },
  });
  return rankBetween(last?.rank ?? null, null);
}
