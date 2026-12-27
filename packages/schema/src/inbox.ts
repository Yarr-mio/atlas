import { z } from 'zod';
import {
  ChangeNoticeEvent,
  ChangeNoticeItem,
  ChangeNoticeResponse,
} from './change-notice.ts';
import { pageOf, PageQuery } from './pagination.ts';
import { StoredDocumentType } from './dev-doc.ts';
import { PlanningKind } from './project.ts';
import { VersionLabel } from './version-label.ts';
import { WorkspaceSlugParam } from './workspace.ts';

/**
 * 받은함 항목 종류(알림 노트 1절). 원천 테이블이 생기는 웨이브가 값을 더한다:
 * issue_assigned(원천 issue) · issue_handoff(원천 status_update)는 W13,
 * plan_change · schedule_impact(둘 다 원천 change_notice)는 W12
 */
export const InboxKind = z.enum([
  'version_approved',
  'version_approval_revoked',
  'mention',
  'issue_assigned',
  'issue_handoff',
  'qa_case_assigned',
  'plan_change',
  'schedule_impact',
  'qa_bug_assigned',
  'qa_bug_needs_repro',
  'qa_bug_reverify',
  'qa_bug_reopened',
  'qa_bug_needs_assign',
  'qa_bug_on_hold',
  'qa_bug_repro_supplied',
  'qa_case_completion',
  'qa_case_returned',
  'qa_bug_reassigned',
  'qa_bug_edited',
]);
export type InboxKind = z.infer<typeof InboxKind>;

/**
 * 해결 시점(알림 노트 2절): 눌러 대상으로 이동할 때 해결되는 종류는 true.
 * plan_change는 `확인함`으로만 해결되므로 false
 */
export const INBOX_RESOLVES_ON_OPEN: Readonly<Record<InboxKind, boolean>> = {
  version_approved: true,
  version_approval_revoked: true,
  mention: true,
  issue_assigned: true,
  issue_handoff: true,
  qa_case_assigned: true,
  plan_change: false,
  schedule_impact: true,
  qa_bug_assigned: true,
  qa_bug_needs_repro: true,
  qa_bug_reverify: true,
  qa_bug_reopened: true,
  qa_bug_needs_assign: true,
  qa_bug_on_hold: true,
  qa_bug_repro_supplied: true,
  qa_case_completion: true,
  qa_case_returned: true,
  qa_bug_reassigned: true,
  qa_bug_edited: true,
};

/** 팝오버 탭: 미해결 · 해결됨 */
export const InboxTab = z.enum(['open', 'resolved']);
export type InboxTab = z.infer<typeof InboxTab>;

export const InboxListQuery = PageQuery.extend({
  tab: InboxTab.default(InboxTab.enum.open),
});
export type InboxListQuery = z.infer<typeof InboxListQuery>;

export const InboxItemParam = WorkspaceSlugParam.extend({ itemId: z.uuid() });
export type InboxItemParam = z.infer<typeof InboxItemParam>;

const InboxActor = z.object({ id: z.uuid(), name: z.string() });

const InboxDocument = {
  projectKey: z.string(),
  documentId: z.uuid(),
  documentKind: PlanningKind,
};

export const InboxTargetType = {
  Version: 'version',
  Comment: 'comment',
  Issue: 'issue',
  QaCase: 'qa_case',
  PlanChange: 'plan_change',
  QaBug: 'qa_bug',
} as const;

/** 항목을 누르면 가는 곳(알림 노트 2절): 승인 → 그 문서의 버전 목록(C13), 멘션 → 그 대화의 댓글 창 */
export const InboxTarget = z.discriminatedUnion('type', [
  z.object({
    type: z.literal(InboxTargetType.Version),
    ...InboxDocument,
    label: VersionLabel,
    /** 승인 취소 이유(CD-33). 승인 취소 항목에만 있다 */
    revokeReason: z.string().optional(),
  }),
  z.object({
    type: z.literal(InboxTargetType.Comment),
    ...InboxDocument,
    documentKind: StoredDocumentType,
    /** 개발 문서 본문의 대화(W11-07)면 그 개발 문서 id(주소 docs/:devDocId). 기획 문서면 null */
    devDocId: z.uuid().nullable(),
    threadId: z.uuid(),
    /** 대화를 만들 때 저장한 대상 이름(FR 행 · 절 · 요소). 없으면 null */
    targetLabel: z.string().nullable(),
    /** 멘션한 댓글 글(멘션 표기는 `@이름`) */
    excerpt: z.string(),
    /** 문서가 휴지통에 있으면 true(열면 볼 수 없음 안내) */
    deleted: z.boolean(),
  }),
  z.object({
    type: z.literal(InboxTargetType.Issue),
    projectKey: z.string(),
    issueNumber: z.number().int().positive(),
    /** `ATLAS-21` */
    issueKey: z.string(),
    title: z.string(),
    /** 인계면 진행 기록 요약, 이슈 댓글 멘션이면 댓글 글(멘션 표기는 `@이름`), 담당 지정이면 null */
    summary: z.string().nullable(),
    /** 열면 스크롤할 타임라인 항목(`?entry=`). 이슈 댓글 멘션이면 그 대화 id(W13-02), 없으면 null */
    entryId: z.uuid().nullable(),
    /** 이슈가 휴지통에 있으면 true(열면 볼 수 없음 안내) */
    deleted: z.boolean(),
  }),
  z.object({
    type: z.literal(InboxTargetType.QaCase),
    projectKey: z.string(),
    qaCaseId: z.uuid(),
    seq: z.number().int().positive(),
    qaCaseKey: z.string(),
    name: z.string(),
  }),
  z.object({
    type: z.literal(InboxTargetType.QaBug),
    projectKey: z.string(),
    bugReportId: z.uuid(),
    seq: z.number().int().positive(),
    bugKey: z.string(),
    title: z.string(),
    /** 리포트의 현재 긴급 표시 */
    urgent: z.boolean(),
  }),
  /** plan_change(받은 사람) · schedule_impact(보낸 사람)가 함께 쓰는 대상 */
  z.object({
    type: z.literal(InboxTargetType.PlanChange),
    ...InboxDocument,
    event: ChangeNoticeEvent,
    /** 견준 앞 버전. 없으면 null */
    fromLabel: VersionLabel.nullable(),
    label: VersionLabel,
    versionId: z.uuid(),
    changeSummary: z.string().nullable(),
    changeReason: z.string().nullable(),
    /** 복원 사유. 태그면 null */
    restoreReason: z.string().nullable(),
    /** 그 버전이 지금 승인돼 있는지(CD-30) */
    approved: z.boolean(),
    /** 받은 사람과 이어진 바뀐 FR · 화면 */
    items: z.array(ChangeNoticeItem),
    response: ChangeNoticeResponse,
  }),
]);
export type InboxTarget = z.infer<typeof InboxTarget>;

/** 받은함 한 행: 누가 · 무엇 · 언제 */
export const InboxItem = z.object({
  id: z.uuid(),
  kind: InboxKind,
  actor: InboxActor.nullable(),
  target: InboxTarget,
  createdAt: z.iso.datetime(),
  resolvedAt: z.iso.datetime().nullable(),
});
export type InboxItem = z.infer<typeof InboxItem>;

export const InboxList = pageOf(InboxItem);
export type InboxList = z.infer<typeof InboxList>;

/** 종 배지 · `미해결 n` 탭이 같은 숫자를 쓴다 */
export const InboxCount = z.object({ open: z.number().int().nonnegative() });
export type InboxCount = z.infer<typeof InboxCount>;
