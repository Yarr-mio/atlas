import { describe, expect, it } from 'vitest';
import {
  auditActionLabel,
  expiryLabel,
  suggestSlug,
} from '@/features/workspace-settings/lib/format';

/** 달력 날짜는 보는 사람의 시간대로 세므로 현지 시각으로 적는다 */
const NOW = new Date('2026-12-10T09:00:00');
const DAY_MS = 86_400_000;
const LINK_DAYS = 7;

describe('format', () => {
  it('만료까지 남은 날', () => {
    expect(expiryLabel('2026-12-16T12:00:00', NOW)).toBe('6일 후');
    expect(expiryLabel('2026-12-10T20:00:00', NOW)).toBe('오늘');
    expect(expiryLabel('2026-12-09T00:00:00', NOW)).toBe('만료됨');
  });

  it('7일짜리 초대는 만든 직후 "7일 후"로 보인다', () => {
    const created = new Date('2026-12-10T09:00:00.500');
    const expiresAt = new Date(
      NOW.getTime() + LINK_DAYS * DAY_MS,
    ).toISOString();
    expect(expiryLabel(expiresAt, created)).toBe('7일 후');
  });

  it('감사 로그 동작 이름', () => {
    expect(auditActionLabel('member.role_change')).toBe('팀 역할 변경');
    expect(auditActionLabel('version.approve')).toBe('버전 승인');
    expect(auditActionLabel('token.issue')).toBe('token.issue');
  });

  it('팀 이름에서 주소를 제안한다', () => {
    expect(suggestSlug('Polaris 팀')).toBe('polaris');
    expect(suggestSlug('Side Project!')).toBe('side-project');
    expect(suggestSlug('우리 팀')).toBe('');
  });
});
