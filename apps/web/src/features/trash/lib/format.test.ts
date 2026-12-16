import { describe, expect, it } from 'vitest';
import { purgeLabel } from '@/features/trash/lib/format';

/** 달력 날짜는 보는 사람의 시간대로 세므로 현지 시각으로 적는다 */
const NOW = new Date('2026-12-14T15:00:00');

describe('trash format', () => {
  it('자동 삭제까지 남은 날', () => {
    expect(purgeLabel('2027-01-13T15:00:00', NOW)).toBe('30일 후');
    expect(purgeLabel('2026-12-14T20:00:00', NOW)).toBe('오늘');
  });
});
