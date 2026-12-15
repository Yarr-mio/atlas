import { describe, expect, it } from 'vitest';
import { calendarDays } from '@/shared/time';

// 리뷰(2026-12-17): 모은 달력 날짜 계산의 테스트
describe('달력 날짜 수', () => {
  it('시각과 상관없이 날짜만 센다', () => {
    expect(
      calendarDays(new Date(2026, 0, 1, 23, 59), new Date(2026, 0, 2, 0, 1)),
    ).toBe(1);
    expect(
      calendarDays(new Date(2026, 0, 1, 0, 0), new Date(2026, 0, 1, 23, 59)),
    ).toBe(0);
  });

  it('지난 날은 음수다', () => {
    expect(calendarDays(new Date(2026, 0, 3), new Date(2026, 0, 1))).toBe(-2);
  });
});
