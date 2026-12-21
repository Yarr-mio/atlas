import { InboxKind, parseMentionIds } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { deliverInbox } from '@/modules/inbox/inbox-delivery.ts';

export type MentionTx = Pick<
  TenantClient,
  'mention' | 'workspaceMember' | 'inboxItem'
>;

interface MentionWrite {
  workspaceId: string;
  messageId: string;
  authorId: string;
  body: string;
}

/**
 * 본문의 멘션을 mention 행으로 맞추고 새로 멘션된 팀원의 받은함에 넣는다(CM+4). 쓴 사람은 받지 않는다.
 * 고친 본문에서 빠진 멘션은 mention 행만 지운다. 받은함 행을 받은 사람 id를 돌려준다
 */
export async function syncMentions(
  tx: MentionTx,
  { workspaceId, messageId, authorId, body }: MentionWrite,
): Promise<string[]> {
  const mentioned = parseMentionIds(body);
  const members = await tx.workspaceMember.findMany({
    where: { userId: { in: mentioned } },
    select: { userId: true },
  });
  const userIds = members.map(({ userId }) => userId);
  await tx.mention.deleteMany({
    where: { messageId, userId: { notIn: userIds } },
  });
  await tx.mention.createMany({
    data: userIds.map((userId) => ({ workspaceId, messageId, userId })),
    skipDuplicates: true,
  });
  return deliverInbox(tx, {
    workspaceId,
    kind: InboxKind.enum.mention,
    sourceId: messageId,
    actorId: authorId,
    candidateIds: userIds,
  });
}
