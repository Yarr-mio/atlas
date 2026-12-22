import type { TenantClient } from '@/infra/prisma/index.ts';
import { notifyAssigned } from '@/modules/issue/issue-inbox.ts';

export type RelationsTx = Pick<
  TenantClient,
  'issueAssignee' | 'issueLabel' | 'inboxItem' | 'workspaceMember'
>;

export interface Relations {
  workspaceId: string;
  issueId: string;
  assigneeIds?: readonly string[];
  labelIds?: readonly string[];
}

/** 담당 · 라벨을 준 목록으로 바꾼다(준 칸만). 새로 담당이 된 사람을 돌려준다 */
async function replaceRelations(
  tx: RelationsTx,
  { workspaceId, issueId, assigneeIds, labelIds }: Relations,
): Promise<string[]> {
  let added: string[] = [];
  if (assigneeIds !== undefined) {
    const before = await tx.issueAssignee.findMany({
      where: { issueId },
      select: { userId: true },
    });
    const kept = new Set(before.map(({ userId }) => userId));
    added = [...new Set(assigneeIds)].filter((id) => !kept.has(id));
    await tx.issueAssignee.deleteMany({ where: { issueId } });
    await tx.issueAssignee.createMany({
      data: [...new Set(assigneeIds)].map((userId) => ({
        workspaceId,
        issueId,
        userId,
      })),
    });
  }
  if (labelIds !== undefined) {
    await tx.issueLabel.deleteMany({ where: { issueId } });
    await tx.issueLabel.createMany({
      data: [...new Set(labelIds)].map((labelId) => ({
        workspaceId,
        issueId,
        labelId,
      })),
    });
  }
  return added;
}

/**
 * 담당 · 라벨을 바꾸고 새로 담당이 된 사람에게만 issue_assigned(지정한 사람 자신은 빠진다).
 * 받은함이 생긴 사람을 돌려준다
 */
export async function writeRelations(
  tx: RelationsTx,
  relations: Relations & { actorId: string },
): Promise<string[]> {
  const addedIds = await replaceRelations(tx, relations);
  return notifyAssigned(tx, {
    workspaceId: relations.workspaceId,
    issueId: relations.issueId,
    actorId: relations.actorId,
    addedIds,
  });
}
