import {
  type InboxItem,
  InboxKind,
  InboxTargetType,
  PlanningKind,
} from '@polaris/schema';
import type { PlanChangeTarget } from '@/features/inbox/lib/plan-change';
import type { VersionViewRequest } from '@/features/versions';

/** QA 건의 진행, 확인 탭을 여는 종류 */
const QA_PROGRESS_KINDS: readonly InboxKind[] = [
  InboxKind.enum.qa_case_completion,
  InboxKind.enum.qa_case_returned,
];

/** 버전 목록 창에서 함께 보일 것: 기획 변경 → 앞뒤 버전 비교(C15-2), 일정 영향 → 그 버전의 응답 목록(C13-2) */
function versionView(
  kind: InboxKind,
  { fromLabel, versionId, event }: PlanChangeTarget,
): VersionViewRequest {
  return kind === InboxKind.enum.schedule_impact
    ? { view: 'responses', versionId, event }
    : { view: 'compare', fromLabel, versionId };
}

/**
 * 항목이 가리키는 곳(알림 노트 2절): 승인 → 그 문서의 버전 목록(C13, `?versions=true`),
 * 기획 변경 · 일정 영향 → 같은 창 + 이동 상태 `versionView`, 멘션 → 그 대화의 댓글 창(`?thread=<id>`, CM-6). 개발 문서 본문의 멘션은 그 개발 문서(docs/:devDocId, W11-07).
 * 휴지통 문서는 볼 수 없음 안내.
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
  if (target.type === InboxTargetType.PlanChange) {
    return {
      to: '/w/$ws/p/$projectKey/planning/$kind',
      params: { ws, projectKey, kind: target.documentKind },
      search: { versions: true as const },
      state: { versionView: versionView(item.kind, target) },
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
      search: QA_PROGRESS_KINDS.includes(item.kind)
        ? { tab: 'progress' as const }
        : {},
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
