import type { InboxKind } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import {
  INBOX_SENDS_MAIL,
  INBOX_SOURCE,
  type InboxSourceColumn,
  inboxSourceData,
} from '@/modules/inbox/inbox-source.ts';

/** 받은함 행을 쓰는 트랜잭션 클라이언트 */
export type InboxTx = Pick<TenantClient, 'inboxItem' | 'workspaceMember'>;

/** 같은 (받는 사람, kind, 원천)이 다시 오면: 무시하거나 미해결로 되돌리고 시각을 갱신한다(알림 노트 2절) */
export const InboxRepeat = {
  Ignore: 'ignore',
  Reopen: 'reopen',
} as const;
export type InboxRepeat = (typeof InboxRepeat)[keyof typeof InboxRepeat];

/** 받은함에 넣을 일 하나 */
export interface InboxNotice {
  workspaceId: string;
  kind: InboxKind;
  /** kind의 원천 행 id(INBOX_SOURCE) */
  sourceId: string;
  /** 기본 원천이 아닌 칸, 버그 리포트 기록의 멘션 */
  column?: InboxSourceColumn;
  /** 한 사람. 받는 사람에서 빠진다 */
  actorId: string | null;
  /** 받을 후보. 겹쳐도 한 사람 한 행 */
  candidateIds: readonly string[];
  repeat?: InboxRepeat;
}

/** 되돌린 행은 메일을 보내는 kind면 다시 보낸다 */
const UNSENT_MAIL = { emailSentAt: null, emailError: null, emailAttempts: 0 };

/** 후보에서 겹침과 한 사람 본인을 뺀다 */
export function inboxRecipients(
  candidateIds: readonly string[],
  actorId: string | null,
): string[] {
  return [...new Set(candidateIds)].filter((id) => id !== actorId);
}

/**
 * 받은함 행을 만든다(뒤 작업이 원천 쓰기와 같은 트랜잭션에서 부르는 공개 함수).
 * 팀원이 아닌 후보는 뺀다. 같은 일 두 번은 UNIQUE로 무시하고, Reopen이면 기존 행을 미해결로 되돌린다.
 * 행이 생기거나 되돌아간 받는 사람을 돌려준다(커밋 뒤 SSE inboxItemChanged)
 */
export async function deliverInbox(
  tx: InboxTx,
  notice: InboxNotice,
): Promise<string[]> {
  const candidates = inboxRecipients(notice.candidateIds, notice.actorId);
  if (candidates.length === 0) {
    return [];
  }
  const members = await tx.workspaceMember.findMany({
    where: { userId: { in: candidates } },
    select: { userId: true },
  });
  const recipientIds = members.map(({ userId }) => userId);
  const column = notice.column ?? INBOX_SOURCE[notice.kind];
  const source = inboxSourceData(notice.kind, notice.sourceId, column);
  const created = await tx.inboxItem.createManyAndReturn({
    data: recipientIds.map((recipientId) => ({
      workspaceId: notice.workspaceId,
      recipientId,
      kind: notice.kind,
      actorId: notice.actorId,
      emailRequired: INBOX_SENDS_MAIL[notice.kind],
      ...source,
    })),
    skipDuplicates: true,
    select: { recipientId: true },
  });
  const delivered = created.map(({ recipientId }) => recipientId);
  if (notice.repeat !== InboxRepeat.Reopen) {
    return delivered;
  }
  const repeated = recipientIds.filter((id) => !delivered.includes(id));
  const reopened = await tx.inboxItem.updateManyAndReturn({
    where: {
      recipientId: { in: repeated },
      kind: notice.kind,
      [column]: notice.sourceId,
    },
    data: {
      resolvedAt: null,
      createdAt: new Date(),
      actorId: notice.actorId,
      ...UNSENT_MAIL,
    },
    select: { recipientId: true },
  });
  return [...delivered, ...reopened.map(({ recipientId }) => recipientId)];
}

/**
 * 원천이 사라진 받은함 행을 지운다(알림 노트 2절: 댓글을 지우면 그 멘션 항목도 지운다).
 * 원천 쓰기와 같은 트랜잭션에서 부르고, 돌려준 받는 사람에게 커밋 뒤 inboxItemChanged(deleted)를 보낸다
 */
export async function withdrawInbox(
  tx: Pick<TenantClient, 'inboxItem'>,
  kind: InboxKind,
  sourceIds: readonly string[],
): Promise<string[]> {
  if (sourceIds.length === 0) {
    return [];
  }
  const where = { kind, [INBOX_SOURCE[kind]]: { in: [...sourceIds] } };
  const rows = await tx.inboxItem.findMany({
    where,
    select: { recipientId: true },
  });
  await tx.inboxItem.deleteMany({ where });
  return [...new Set(rows.map(({ recipientId }) => recipientId))];
}

/** 원천의 일이 끝나 볼 필요가 없어진 받은함 행을 해결로 바꾸고 받는 사람 반환 */
export async function resolveInbox(
  tx: Pick<TenantClient, 'inboxItem'>,
  kind: InboxKind,
  sourceId: string,
): Promise<string[]> {
  const rows = await tx.inboxItem.updateManyAndReturn({
    where: { kind, [INBOX_SOURCE[kind]]: sourceId, resolvedAt: null },
    data: { resolvedAt: new Date() },
    select: { recipientId: true },
  });
  return rows.map(({ recipientId }) => recipientId);
}
