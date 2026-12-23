import type { StoreTx } from '@/modules/document/document-store-steps.ts';
import {
  changedItems,
  type NoticeChange,
} from '@/modules/change-notice/changed-items.ts';
import {
  linkedItems,
  type NoticeDocument,
} from '@/modules/change-notice/linked-items.ts';
import { noticeRecipients } from '@/modules/change-notice/notice-recipients.ts';

export interface NoticeRecipient {
  id: string;
  name: string;
  /** 이 사람과 이어진 바뀐 FR · 화면 */
  anchorIds: string[];
}

export interface RecipientsInput {
  document: NoticeDocument;
  change: NoticeChange;
  /** 태그 · 복원하는 사람 */
  actorId: string;
}

/**
 * 개발 문서의 담당(CD-7): 브랜치 폴더 문서는 폴더 담당 전원, 공통 문서는 문서 담당. 휴지통 문서는 뺀다.
 * 엔드포인트 · 테이블을 이었으면 그 공통 문서가 devDocIds에 들어 있다(CD-8, linkedItems)
 */
async function devDocOwners(
  tx: StoreTx,
  projectId: string,
  devDocIds: readonly string[],
): Promise<Map<string, string[]>> {
  if (devDocIds.length === 0) {
    return new Map();
  }
  const docs = await tx.devDoc.findMany({
    where: { id: { in: [...devDocIds] }, projectId, deletedAt: null },
    select: {
      id: true,
      assignees: { select: { userId: true } },
      branch: { select: { assignees: { select: { userId: true } } } },
    },
  });
  return new Map(
    docs.map(({ id, branch, assignees }) => [
      id,
      (branch?.assignees ?? assignees).map(({ userId }) => userId),
    ]),
  );
}

/**
 * 알림 받을 사람(CD-21). 미리 보기(CD-25)와 실제 발송이 함께 쓰는 한 곳이다.
 * 팀에서 빠진 사람은 뺀다
 */
export async function resolveRecipients(
  tx: StoreTx,
  { document, change, actorId }: RecipientsInput,
): Promise<NoticeRecipient[]> {
  const items = await linkedItems(tx, document, changedItems(change));
  const owners = await devDocOwners(
    tx,
    document.projectId,
    items.flatMap(({ devDocIds }) => devDocIds),
  );
  const recipients = noticeRecipients(
    items.map(({ anchorId, assigneeId, devDocIds }) => ({
      anchorId,
      ownerIds: [
        ...(assigneeId === null ? [] : [assigneeId]),
        ...devDocIds.flatMap((id) => owners.get(id) ?? []),
      ],
    })),
    actorId,
  );
  if (recipients.size === 0) {
    return [];
  }
  const members = await tx.workspaceMember.findMany({
    where: { userId: { in: [...recipients.keys()] } },
    orderBy: [{ user: { name: 'asc' } }, { userId: 'asc' }],
    select: { user: { select: { id: true, name: true } } },
  });
  return members.map(({ user }) => ({
    ...user,
    anchorIds: [...(recipients.get(user.id) ?? [])],
  }));
}
