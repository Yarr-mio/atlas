import { type InboxItem, InboxTargetType, PlanningKind } from '@polaris/schema';

/**
 * 항목이 가리키는 곳(알림 노트 2절): 승인 → 그 문서의 버전 목록(C13, `?versions=true`),
 * 멘션 → 그 대화의 댓글 창(`?thread=<id>`, CM-6). 개발 문서 본문의 멘션은 그 개발 문서(docs/:devDocId, W11-07).
 * 이슈 담당 지정 · 인계 → 그 이슈(issues/ATLAS-21, W13. 휴지통 이슈는 볼 수 없음 안내). 이슈 댓글 멘션은
 * 그 댓글로 스크롤(`?entry=<대화 id>`, W13-02)
 */
export function inboxTarget(ws: string, item: InboxItem) {
  const { target } = item;
  const { projectKey } = target;
  if (target.type === InboxTargetType.Version) {
    return {
      to: '/w/$ws/p/$projectKey/planning/$kind',
      params: { ws, projectKey, kind: target.documentKind },
      search: { versions: true as const },
    } as const;
  }
  if (target.type === InboxTargetType.Issue) {
    return {
      to: '/w/$ws/p/$projectKey/issues/$issueKey',
      params: { ws, projectKey, issueKey: target.issueKey },
      search: target.entryId === null ? {} : { entry: target.entryId },
    } as const;
  }
  if (target.type === InboxTargetType.QaCase) {
    return {
      to: '/w/$ws/p/$projectKey/qa/$qaKey',
      params: { ws, projectKey, qaKey: target.qaCaseKey },
    } as const;
  }
  if (target.type === InboxTargetType.QaBug) {
    return {
      to: '/w/$ws/p/$projectKey/qa/bugs/$bugKey',
      params: { ws, projectKey, bugKey: target.bugKey },
    } as const;
  }
  const search = { thread: target.threadId };
  const kind = PlanningKind.safeParse(target.documentKind);
  if (kind.success) {
    return {
      to: '/w/$ws/p/$projectKey/planning/$kind',
      params: { ws, projectKey, kind: kind.data },
      search,
    } as const;
  }
  return {
    to: '/w/$ws/p/$projectKey/docs/$devDocId',
    params: { ws, projectKey, devDocId: target.devDocId ?? '' },
    search,
  } as const;
}
