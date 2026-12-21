import { type InboxItem, InboxTargetType } from '@polaris/schema';

/**
 * 항목이 가리키는 곳(알림 노트 2절): 승인 → 그 문서의 버전 목록(C13, `?versions=true`),
 * 멘션 → 그 대화의 댓글 창(`?thread=<id>`, CM-6)
 */
export function inboxTarget(ws: string, item: InboxItem) {
  const { target } = item;
  return {
    to: '/w/$ws/p/$projectKey/planning/$kind',
    params: { ws, projectKey: target.projectKey, kind: target.documentKind },
    search:
      target.type === InboxTargetType.Version
        ? { versions: true as const }
        : { thread: target.threadId },
  } as const;
}
