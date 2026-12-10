import { describe, expect, it } from 'vitest';
import {
  auditActionLabel,
  expiryLabel,
  suggestSlug,
} from '@/features/workspace-settings/format';

const NOW = new Date('2026-12-10T00:00:00Z');

describe('format', () => {
  it('만료까지 남은 날', () => {
    expect(expiryLabel('2026-12-16T12:00:00Z', NOW)).toBe('6일 후');
    expect(expiryLabel('2026-12-10T05:00:00Z', NOW)).toBe('오늘');
    expect(expiryLabel('2026-12-09T00:00:00Z', NOW)).toBe('만료됨');
  });

  it('감사 로그 동작 이름', () => {
    expect(auditActionLabel('member.role_change')).toBe('팀 역할 변경');
    expect(auditActionLabel('token.issue')).toBe('token.issue');
  });

  it('팀 이름에서 주소를 제안한다', () => {
    expect(suggestSlug('Polaris 팀')).toBe('polaris');
    expect(suggestSlug('Side Project!')).toBe('side-project');
    expect(suggestSlug('우리 팀')).toBe('');
  });
});
