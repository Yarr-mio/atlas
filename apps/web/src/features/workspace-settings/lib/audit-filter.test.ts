import { AuditAction } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  activeAuditFilterCount,
  auditLogSearch,
  AuditPeriod,
  NO_AUDIT_FILTER,
} from '@/features/workspace-settings/lib/audit-filter';

const NOW = new Date('2026-12-11T12:00:00.000Z');
const USER = '0193a000-0000-7000-8000-000000000002';

describe('감사 로그 필터', () => {
  it('비운 조건은 쿼리에 넣지 않는다', () => {
    expect(auditLogSearch(NO_AUDIT_FILTER, NOW)).toEqual({});
    expect(activeAuditFilterCount(NO_AUDIT_FILTER)).toBe(0);
  });

  it('사람 · 동작 · 기간을 쿼리로 바꾼다', () => {
    const filter = {
      actor: USER,
      action: AuditAction.MemberRemove,
      period: AuditPeriod.Week,
    };
    expect(auditLogSearch(filter, NOW)).toEqual({
      actor: USER,
      action: 'member.remove',
      from: '2026-12-04T12:00:00.000Z',
    });
    expect(activeAuditFilterCount(filter)).toBe(3);
  });

  it('최근 24시간', () => {
    expect(
      auditLogSearch({ ...NO_AUDIT_FILTER, period: AuditPeriod.Day }, NOW),
    ).toEqual({ from: '2026-12-10T12:00:00.000Z' });
  });
});
