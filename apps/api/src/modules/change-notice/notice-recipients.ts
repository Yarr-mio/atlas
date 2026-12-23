/** 알릴 FR · 화면 하나: 개발 담당과 연결된 문서의 담당 */
export interface NoticeItem {
  anchorId: string;
  /** 개발 담당 + 연결된 개발 문서의 담당. 겹쳐도 된다 */
  ownerIds: readonly string[];
}

/** 받는 사람 → 그 사람과 이어진 FR · 화면(anchor id) */
export type NoticeRecipients = ReadonlyMap<string, readonly string[]>;

/** 받는 사람(CD-21): 한 사람은 한 번만, 태그 · 복원한 사람은 뺀다 */
export function noticeRecipients(
  items: readonly NoticeItem[],
  actorId: string,
): NoticeRecipients {
  const recipients = new Map<string, string[]>();
  for (const { anchorId, ownerIds } of items) {
    for (const ownerId of new Set(ownerIds)) {
      if (ownerId !== actorId) {
        recipients.set(ownerId, [...(recipients.get(ownerId) ?? []), anchorId]);
      }
    }
  }
  return recipients;
}
