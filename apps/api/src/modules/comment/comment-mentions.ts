import {
  InboxKind,
  mentionToken,
  parseMentionIds,
  rewriteMentions,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { deliverInbox } from '@/modules/inbox/inbox-delivery.ts';

export type MentionTx = Pick<
  TenantClient,
  'mention' | 'workspaceMember' | 'inboxItem'
>;

export interface ResolvedMentions {
  /** 멘션 이름을 팀원 이름으로 맞추고, 팀원이 아닌 멘션은 `@이름` 글로 바꾼 본문 */
  body: string;
  /** 멘션된 팀원 */
  userIds: string[];
}

/** 본문의 멘션을 팀원 기준으로 맞춘다. 표기의 이름은 믿지 않는다(다른 이름을 붙인 멘션을 막는다) */
export async function resolveMentions(
  tx: Pick<TenantClient, 'workspaceMember'>,
  body: string,
): Promise<ResolvedMentions> {
  const members = await tx.workspaceMember.findMany({
    where: { userId: { in: parseMentionIds(body) } },
    select: { userId: true, user: { select: { name: true } } },
  });
  const names = new Map(members.map(({ userId, user }) => [userId, user.name]));
  return {
    body: rewriteMentions(body, (name, userId) => {
      const member = names.get(userId);
      return member === undefined ? `@${name}` : mentionToken(member, userId);
    }),
    userIds: [...names.keys()],
  };
}

interface MentionWrite {
  workspaceId: string;
  messageId: string;
  authorId: string;
  userIds: readonly string[];
}

/**
 * 댓글의 mention 행을 userIds로 맞추고 새로 멘션된 팀원의 받은함에 넣는다(CM+4). 쓴 사람은 받지 않는다.
 * 고친 본문에서 빠진 멘션은 mention 행만 지운다. 받은함 행을 받은 사람 id를 돌려준다
 */
export async function syncMentions(
  tx: MentionTx,
  { workspaceId, messageId, authorId, userIds }: MentionWrite,
): Promise<string[]> {
  await tx.mention.deleteMany({
    where: { messageId, userId: { notIn: [...userIds] } },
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

export interface MessageWrite {
  workspaceId: string;
  threadId: string;
  authorId: string;
  body: string;
}

/** 대화에 댓글 하나를 쓰고 멘션을 맞춘다(받은함에 넣은 사람 id를 돌려준다) */
export async function writeCommentMessage(
  tx: MentionTx & Pick<TenantClient, 'commentMessage'>,
  { workspaceId, threadId, authorId, body }: MessageWrite,
): Promise<string[]> {
  const mentions = await resolveMentions(tx, body);
  const message = await tx.commentMessage.create({
    data: { workspaceId, threadId, authorId, bodyMd: mentions.body },
    select: { id: true },
  });
  return syncMentions(tx, {
    workspaceId,
    messageId: message.id,
    authorId,
    userIds: mentions.userIds,
  });
}
