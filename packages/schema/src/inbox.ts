import { z } from 'zod';
import { pageOf, PageQuery } from './pagination.ts';
import { PlanningKind } from './project.ts';
import { VersionLabel } from './version-label.ts';
import { WorkspaceSlugParam } from './workspace.ts';

/**
 * 받은함 항목 종류(알림 노트 1절). 원천 테이블이 생기는 웨이브가 값을 더한다:
 * mention(W10-04) · plan_change · schedule_impact(W12) · issue_assigned · issue_handoff(W13)
 */
export const InboxKind = z.enum([
  'version_approved',
  'version_approval_revoked',
]);
export type InboxKind = z.infer<typeof InboxKind>;

/**
 * 해결 시점(알림 노트 2절): 눌러 대상으로 이동할 때 해결되는 종류는 true.
 * plan_change(W12)는 `확인함`으로만 해결되므로 false로 더한다
 */
export const INBOX_RESOLVES_ON_OPEN: Readonly<Record<InboxKind, boolean>> = {
  version_approved: true,
  version_approval_revoked: true,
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

/** 승인 · 승인 취소 항목이 가리키는 버전. 누르면 그 문서의 버전 목록(C13)으로 간다 */
export const InboxVersionTarget = z.object({
  projectKey: z.string(),
  documentId: z.uuid(),
  documentKind: PlanningKind,
  label: VersionLabel,
});
export type InboxVersionTarget = z.infer<typeof InboxVersionTarget>;

/** 받은함 한 행: 누가 · 무엇 · 언제 */
export const InboxItem = z.object({
  id: z.uuid(),
  kind: InboxKind,
  actor: InboxActor.nullable(),
  version: InboxVersionTarget,
  createdAt: z.iso.datetime(),
  resolvedAt: z.iso.datetime().nullable(),
});
export type InboxItem = z.infer<typeof InboxItem>;

export const InboxList = pageOf(InboxItem);
export type InboxList = z.infer<typeof InboxList>;

/** 종 배지 · `미해결 n` 탭이 같은 숫자를 쓴다 */
export const InboxCount = z.object({ open: z.number().int().nonnegative() });
export type InboxCount = z.infer<typeof InboxCount>;
