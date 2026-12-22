import type { IssueClaim } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { activeClaim, claimLabel } from '@/features/issues/progress/lib/claim';

const NOW = new Date('2026-12-22T12:00:00Z');
const CLAIM: IssueClaim = {
  user: { userId: '0193f6b0-0000-7000-8000-000000000001', name: '민석' },
  viaGrantId: null,
  expiresAt: '2026-12-22T13:00:00Z',
};

describe('작업 점유 줄', () => {
  it('만료 전 점유만 작업 중', () => {
    expect(activeClaim(CLAIM, NOW)).toBe(CLAIM);
    expect(
      activeClaim({ ...CLAIM, expiresAt: '2026-12-22T11:59:59Z' }, NOW),
    ).toBeNull();
    expect(activeClaim(null, NOW)).toBeNull();
  });

  it('에이전트 점유는 via 에이전트', () => {
    expect(claimLabel(CLAIM)).toBe('민석 작업 중');
    expect(
      claimLabel({
        ...CLAIM,
        viaGrantId: '0193f6b0-0000-7000-8000-000000000002',
      }),
    ).toBe('민석 작업 중 · via 에이전트');
  });
});
