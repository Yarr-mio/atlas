import { describe, expect, it } from 'vitest';
import { calendarDays, relativeTimeLabel } from '@/shared/time';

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

describe('상대 시각(휴지통 · 로그인 기기 공통)', () => {
  /** 달력 날짜는 보는 사람의 시간대로 세므로 현지 시각으로 적는다 */
  const NOW = new Date('2026-12-14T15:00:00');

  it.each([
    ['2026-12-14T14:59:30', '방금'],
    ['2026-12-14T14:59:00', '1분 전'],
    ['2026-12-14T14:48:00', '12분 전'],
    ['2026-12-14T14:00:00', '1시간 전'],
    ['2026-12-14T00:30:00', '14시간 전'],
    ['2026-12-13T23:00:00', '어제'],
    ['2026-12-13T00:00:00', '어제'],
    ['2026-12-11T10:00:00', '3일 전'],
  ])('%s → %s', (at, label) => {
    expect(relativeTimeLabel(at, NOW)).toBe(label);
  });

  it('1시간이 안 지났으면 날짜가 바뀌어도 분으로 센다', () => {
    expect(
      relativeTimeLabel('2026-12-13T23:40:00', new Date('2026-12-14T00:10:00')),
    ).toBe('30분 전');
  });
});
