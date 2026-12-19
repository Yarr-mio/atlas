import type { VersionApproval } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  approvalBadgeText,
  approvalRecordText,
} from '@/features/versions/lib/approval-display';
import { versionTime } from '@/features/versions/lib/version-time';

const APPROVED_AT = '2026-12-20T05:12:00.000Z';
const REVOKED_AT = '2026-12-20T06:30:00.000Z';
const APPROVER = { id: '0193f000-0000-7000-8000-000000000001', name: '하늘' };

const approved: VersionApproval = {
  approvedBy: APPROVER,
  approvedAt: APPROVED_AT,
  revokedBy: null,
  revokedAt: null,
  revokeReason: null,
};

describe('승인 표시', () => {
  it('배지는 승인됨 · 승인 전', () => {
    expect(approvalBadgeText(true)).toBe('승인됨');
    expect(approvalBadgeText(false)).toBe('승인 전');
  });

  it('승인 기록은 누가 · 언제, 취소면 누가 · 언제 · 왜', () => {
    expect(approvalRecordText(null)).toBeNull();
    expect(approvalRecordText(approved)).toBe(
      `승인 · 하늘 · ${versionTime(APPROVED_AT)}`,
    );
    expect(
      approvalRecordText({
        ...approved,
        revokedBy: APPROVER,
        revokedAt: REVOKED_AT,
        revokeReason: '범위 변경',
      }),
    ).toBe(`승인 취소 · 하늘 · ${versionTime(REVOKED_AT)} · 범위 변경`);
  });
});
