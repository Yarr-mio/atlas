import {
  type InboxItem,
  InboxKind,
  InboxTab,
  InboxTargetType,
  PLANNING_KIND_LABEL,
  PlanningKind,
  versionName,
} from '@polaris/schema';
import { planChangeTitle } from '@/features/inbox/lib/plan-change';
import { relativeTimeLabel } from '@/shared/time';

/** 개발 문서 본문의 멘션(W11-07) 제목 앞말 */
const DEV_DOC_LABEL = '개발 문서';

/** 휴지통에 간 이슈의 항목 제목(알림 노트 2절). 열면 볼 수 없음 안내 */
const DELETED_ISSUE_LABEL = '삭제된 이슈';

/** 휴지통에 간 문서의 멘션 제목. 이슈와 같은 방식 */
const DELETED_DOCUMENT_LABEL = '삭제된 문서';

/** 한 사람이 없는 일(시스템)의 이름 */
const SYSTEM_ACTOR = '시스템';

export type InboxTone = 'success' | 'neutral' | 'info' | 'warning';

interface KindDisplay {
  label: string;
  tone: InboxTone;
  /** 제목 끝말: `PRD v1.1.0 승인` · `PRD 댓글` */
  action: string;
  link: string;
}

/** 종류별 칩 · 제목 · 이동 문구(C17) */
export const INBOX_KIND_DISPLAY: Readonly<Record<InboxKind, KindDisplay>> = {
  [InboxKind.enum.version_approved]: {
    label: '버전 승인',
    tone: 'success',
    action: '승인',
    link: '버전 보기',
  },
  [InboxKind.enum.version_approval_revoked]: {
    label: '승인 취소',
    tone: 'neutral',
    action: '승인 취소',
    link: '버전 보기',
  },
  [InboxKind.enum.mention]: {
    label: '멘션',
    tone: 'info',
    action: '댓글',
    link: '댓글 열기',
  },
  [InboxKind.enum.issue_assigned]: {
    label: '이슈 담당',
    tone: 'info',
    action: '담당 지정',
    link: '이슈 열기',
  },
  [InboxKind.enum.issue_handoff]: {
    label: '인계',
    tone: 'info',
    action: '인계',
    link: '이슈 열기',
  },
  [InboxKind.enum.qa_case_assigned]: {
    label: 'QA 담당',
    tone: 'info',
    action: '담당 지정',
    link: 'QA 건 열기',
  },
  [InboxKind.enum.plan_change]: {
    label: '기획 변경',
    tone: 'warning',
    action: '변경',
    link: '변경 보기',
  },
  [InboxKind.enum.schedule_impact]: {
    label: '일정 영향',
    tone: 'warning',
    action: '일정 영향',
    link: '응답 보기',
  },
  [InboxKind.enum.qa_bug_assigned]: {
    label: '버그 담당',
    tone: 'info',
    action: '담당 지정',
    link: '버그 리포트 열기',
  },
  [InboxKind.enum.qa_bug_needs_repro]: {
    label: '재현 필요',
    tone: 'info',
    action: '재현 필요',
    link: '버그 리포트 열기',
  },
  [InboxKind.enum.qa_bug_reverify]: {
    label: '재검증',
    tone: 'info',
    action: '재검증 요청',
    link: '버그 리포트 열기',
  },
  [InboxKind.enum.qa_bug_reopened]: {
    label: '재오픈',
    tone: 'info',
    action: '재오픈',
    link: '버그 리포트 열기',
  },
  [InboxKind.enum.qa_bug_needs_assign]: {
    label: '할당 필요',
    tone: 'info',
    action: '할당 필요',
    link: '버그 리포트 열기',
  },
  [InboxKind.enum.qa_bug_on_hold]: {
    label: '보류',
    tone: 'info',
    action: '보류',
    link: '버그 리포트 열기',
  },
  [InboxKind.enum.qa_bug_repro_supplied]: {
    label: '보완 완료',
    tone: 'info',
    action: '재현 정보 보완',
    link: '버그 리포트 열기',
  },
  [InboxKind.enum.qa_case_completion]: {
    label: '완료 확인',
    tone: 'info',
    action: '완료 확인 요청',
    link: 'QA 건 열기',
  },
  [InboxKind.enum.qa_case_returned]: {
    label: '되돌리기',
    tone: 'info',
    action: '완료 요청 되돌림',
    link: 'QA 건 열기',
  },
  [InboxKind.enum.qa_bug_reassigned]: {
    label: '담당 변경',
    tone: 'info',
    action: '담당 변경',
    link: '버그 리포트 열기',
  },
  [InboxKind.enum.qa_bug_edited]: {
    label: '본문 수정',
    tone: 'info',
    action: '본문 수정',
    link: '버그 리포트 열기',
  },
};

/** 버그 리포트의 멘션은 댓글이 아니라 기록 */
function bugActionOf(kind: InboxKind): string {
  return kind === InboxKind.enum.mention
    ? '기록'
    : INBOX_KIND_DISPLAY[kind].action;
}

/** 무엇: `PRD v1.1.0 승인` · `FR-01 · 공고 저장 · PRD 댓글`(멘션은 대상 이름이 있으면 앞에, W10 결정 3+) */
export function inboxTitle(item: InboxItem): string {
  const { target } = item;
  if (target.type === InboxTargetType.PlanChange) {
    return planChangeTitle(target);
  }
  const action = INBOX_KIND_DISPLAY[item.kind].action;
  if (target.type === InboxTargetType.Version) {
    const kind = PLANNING_KIND_LABEL[target.documentKind];
    return `${kind} ${versionName(target.label)} ${action}`;
  }
  if (target.type === InboxTargetType.Issue) {
    const name = target.deleted
      ? DELETED_ISSUE_LABEL
      : `${target.issueKey} ${target.title}`;
    return `${name} · ${action}`;
  }
  if (target.type === InboxTargetType.QaCase) {
    return `${target.qaCaseKey} ${target.name} · ${action}`;
  }
  if (target.type === InboxTargetType.QaBug) {
    return `${target.bugKey} ${target.title} · ${bugActionOf(item.kind)}`;
  }
  if (target.deleted) {
    return `${DELETED_DOCUMENT_LABEL} · ${action}`;
  }
  const planning = PlanningKind.safeParse(target.documentKind);
  const kind = planning.success
    ? PLANNING_KIND_LABEL[planning.data]
    : DEV_DOC_LABEL;
  const title = `${kind} ${action}`;
  return target.targetLabel ? `${target.targetLabel} · ${title}` : title;
}

/** 이동 문구, 버그 리포트 기록의 멘션은 리포트로 이동 */
export function inboxLink({ kind, target }: InboxItem): string {
  return target.type === InboxTargetType.QaBug
    ? '버그 리포트 열기'
    : INBOX_KIND_DISPLAY[kind].link;
}

/** 멘션한 댓글 글 · 인계 요약 · 일정 영향 메모(따옴표), 승인 취소 이유(W10 결정 7). 승인 · 담당 지정 항목은 없다 */
export function inboxExcerpt(item: InboxItem): string | null {
  const { target } = item;
  if (target.type === InboxTargetType.Version) {
    return target.revokeReason === undefined
      ? null
      : `이유: ${target.revokeReason}`;
  }
  if (target.type === InboxTargetType.Comment) {
    return `"${target.excerpt}"`;
  }
  if (target.type === InboxTargetType.PlanChange) {
    const note = target.response.scheduleImpactNote;
    return note === null ? null : `"${note}"`;
  }
  return target.type === InboxTargetType.Issue && target.summary !== null
    ? `"${target.summary}"`
    : null;
}

/** 누가 · 언제: `하늘 · 방금` */
export function inboxMeta(item: InboxItem, now: Date): string {
  return `${item.actor?.name ?? SYSTEM_ACTOR} · ${relativeTimeLabel(item.createdAt, now)}`;
}

/** 긴급 버그 리포트의 알림 여부 */
export function inboxUrgent({ target }: InboxItem): boolean {
  return target.type === InboxTargetType.QaBug && target.urgent;
}

/** 탭 문구: `미해결 n` · `해결됨` */
export function inboxTabLabel(tab: InboxTab, open: number): string {
  return tab === InboxTab.enum.open ? `미해결 ${open}` : '해결됨';
}
