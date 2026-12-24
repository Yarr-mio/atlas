import type { DevDocHistoryEntry } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  historyDays,
  savedAt,
  sectionLabel,
} from '@/features/dev-docs/history/lib/history-days';

function entry(at: string): DevDocHistoryEntry {
  return {
    id: crypto.randomUUID(),
    at,
    variant: 'human',
    actors: [],
    items: [],
    sections: [{ title: '의도', kind: 'updated' }],
    revertible: false,
    revertedAt: null,
  };
}

/** 서울 2026-12-22 15:00 */
const NOW = new Date('2026-12-22T06:00:00Z');

describe('이력 탭 날짜 묶음(D02)', () => {
  it('서울 날짜로 오늘 · 어제 · 그 앞 날짜를 묶고 받은 순서를 지킨다', () => {
    const days = historyDays(
      [
        entry('2026-12-22T05:20:00Z'),
        entry('2026-12-21T16:10:00Z'),
        entry('2026-12-21T07:02:00Z'),
        entry('2026-12-19T01:00:00Z'),
      ],
      NOW,
    );
    expect(days.map((day) => [day.label, day.entries.length])).toEqual([
      ['오늘', 2],
      ['어제', 1],
      ['12월 19일', 1],
    ]);
  });

  it('저장 시각은 서울 24시간제', () => {
    expect(savedAt('2026-12-22T05:20:00Z')).toBe('14:20');
  });

  it('첫 H2 앞부분은 이름을 붙인다', () => {
    expect(sectionLabel('')).toBe('첫 제목 앞');
    expect(sectionLabel('결정')).toBe('결정');
  });
});
