import { describe, expect, it } from 'vitest';
import { versionTime } from '@/features/versions/lib/version-time';

describe('버전 행 시각', () => {
  it('월/일 시:분, 시 · 분은 두 자리', () => {
    expect(versionTime(new Date(2026, 10, 5, 9, 3).toISOString())).toBe(
      '11/5 09:03',
    );
    expect(versionTime(new Date(2026, 11, 20, 14, 2).toISOString())).toBe(
      '12/20 14:02',
    );
  });
});
