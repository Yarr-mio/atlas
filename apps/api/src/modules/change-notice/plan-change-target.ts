import {
  type ChangeNoticeEvent,
  type InboxTarget,
  InboxTargetType,
  PlanningKind,
} from '@polaris/schema';
import {
  type NoticeAnchors,
  noticeItems,
} from '@/modules/change-notice/notice-anchors.ts';

/** 기획 변경 알림 하나를 받은함 · 메일에 보일 만큼 읽는 칸 */
export const CHANGE_NOTICE_SELECT = {
  event: true,
  anchorIds: true,
  restoreReason: true,
  acknowledgedAt: true,
  appliedAt: true,
  scheduleImpactNote: true,
  fromVersion: { select: { label: true } },
  version: {
    select: {
      id: true,
      label: true,
      changeSummary: true,
      changeReason: true,
      approvals: { where: { revokedAt: null }, select: { id: true } },
      document: {
        select: {
          id: true,
          type: true,
          project: { select: { key: true } },
        },
      },
    },
  },
} as const;

export interface ChangeNoticeRow {
  event: ChangeNoticeEvent;
  anchorIds: string[];
  restoreReason: string | null;
  acknowledgedAt: Date | null;
  appliedAt: Date | null;
  scheduleImpactNote: string | null;
  fromVersion: { label: string } | null;
  version: {
    id: string;
    label: string;
    changeSummary: string | null;
    changeReason: string | null;
    approvals: readonly unknown[];
    document: { id: string; type: string; project: { key: string } };
  };
}

export type PlanChangeTarget = Extract<
  InboxTarget,
  { type: typeof InboxTargetType.PlanChange }
>;

/** plan_change · schedule_impact가 함께 쓰는 대상 */
export function toPlanChangeTarget(
  row: ChangeNoticeRow,
  anchors: NoticeAnchors,
): PlanChangeTarget {
  const { version } = row;
  return {
    type: InboxTargetType.PlanChange,
    projectKey: version.document.project.key,
    documentId: version.document.id,
    documentKind: PlanningKind.parse(version.document.type),
    event: row.event,
    fromLabel: row.fromVersion?.label ?? null,
    label: version.label,
    versionId: version.id,
    changeSummary: version.changeSummary,
    changeReason: version.changeReason,
    restoreReason: row.restoreReason,
    approved: version.approvals.length > 0,
    items: noticeItems(row, anchors),
    response: {
      acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null,
      appliedAt: row.appliedAt?.toISOString() ?? null,
      scheduleImpactNote: row.scheduleImpactNote,
    },
  };
}
