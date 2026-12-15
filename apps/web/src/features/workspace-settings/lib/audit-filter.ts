import type { AuditAction, AuditLogQuery } from '@polaris/schema';
// 리뷰(2026-12-17): 따로 두던 DAY_MS를 shared/time 것으로 바꿨다
import { DAY_MS } from '@/shared/time';

/** F07 기간 선택지. 지금부터 거슬러 센다 */
export const AuditPeriod = {
  All: 'all',
  Day: 'day',
  Week: 'week',
  Month: 'month',
} as const;
export type AuditPeriod = (typeof AuditPeriod)[keyof typeof AuditPeriod];

export const AUDIT_PERIOD_LABEL: Record<AuditPeriod, string> = {
  [AuditPeriod.All]: '전체 기간',
  [AuditPeriod.Day]: '최근 24시간',
  [AuditPeriod.Week]: '최근 7일',
  [AuditPeriod.Month]: '최근 30일',
};

const PERIOD_DAYS: Record<AuditPeriod, number | null> = {
  [AuditPeriod.All]: null,
  [AuditPeriod.Day]: 1,
  [AuditPeriod.Week]: 7,
  [AuditPeriod.Month]: 30,
};

/** F07 필터: 사람(userId) · 동작 · 기간. null은 전체 */
export interface AuditFilter {
  actor: string | null;
  action: AuditAction | null;
  period: AuditPeriod;
}

export const NO_AUDIT_FILTER: AuditFilter = {
  actor: null,
  action: null,
  period: AuditPeriod.All,
};

export type AuditLogSearch = Partial<Record<keyof AuditLogQuery, string>>;

/** 필터 → 목록 API 쿼리. 비운 조건은 보내지 않는다 */
export function auditLogSearch(filter: AuditFilter, now: Date): AuditLogSearch {
  const days = PERIOD_DAYS[filter.period];
  return {
    ...(filter.actor !== null && { actor: filter.actor }),
    ...(filter.action !== null && { action: filter.action }),
    ...(days !== null && {
      from: new Date(now.getTime() - days * DAY_MS).toISOString(),
    }),
  };
}

/** 필터 버튼에 보일 건 조건 수 */
export function activeAuditFilterCount(filter: AuditFilter): number {
  return [
    filter.actor !== null,
    filter.action !== null,
    filter.period !== AuditPeriod.All,
  ].filter(Boolean).length;
}
