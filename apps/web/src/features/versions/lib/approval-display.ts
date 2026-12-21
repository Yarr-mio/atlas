import type { VersionApproval } from '@polaris/schema';
import { versionTime } from '@/features/versions/lib/version-time';

const SEPARATOR = ' · ';

/** 승인 배지 문구(CD-30) */
export function approvalBadgeText(approved: boolean): string {
  return approved ? '승인됨' : '승인 전';
}

/** 승인한 사람 · 시각: "승인 · 하늘 · 11/26 10:12" */
export function approvedText(approval: VersionApproval): string {
  return [
    '승인',
    approval.approvedBy.name,
    versionTime(approval.approvedAt),
  ].join(SEPARATOR);
}

/** 버전 행 아래 승인 기록(CD-32 · CD-33). 취소됐으면 누가 · 언제 · 왜, 승인된 적 없으면 null */
export function approvalRecordText(
  approval: VersionApproval | null,
): string | null {
  if (!approval) {
    return null;
  }
  if (approval.revokedBy && approval.revokedAt) {
    return [
      '승인 취소',
      approval.revokedBy.name,
      versionTime(approval.revokedAt),
      approval.revokeReason,
    ].join(SEPARATOR);
  }
  return approvedText(approval);
}
