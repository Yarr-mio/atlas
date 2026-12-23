import { describe, expect, it } from 'vitest';
import {
  noticePanelTitle,
  noticeSummaryText,
  noticeSummaryTone,
  responseBadges,
} from '@/features/versions/lib/notice-display';

const AT = '2026-12-23T05:00:00Z';

describe('확인 n/m 문구', () => {
  it('복원 알림은 앞에 "복원 ·"을 붙인다', () => {
    expect(noticeSummaryText({ event: 'tag', acknowledged: 2, total: 3 })).toBe(
      '확인 2/3',
    );
    expect(
      noticeSummaryText({ event: 'restore', acknowledged: 0, total: 1 }),
    ).toBe('복원 · 확인 0/1');
    expect(noticePanelTitle('restore', 2)).toBe('복원 알림 2명');
  });

  it('모두 확인했을 때만 성공 색이다', () => {
    const summary = { event: 'tag', total: 3 } as const;
    expect(noticeSummaryTone({ ...summary, acknowledged: 2 })).toBe('neutral');
    expect(noticeSummaryTone({ ...summary, acknowledged: 3 })).toBe('success');
  });

  it('답한 것만 배지로 보이고, 확인 전이면 미확인 하나다', () => {
    const none = {
      acknowledgedAt: null,
      appliedAt: null,
      scheduleImpactNote: null,
    };
    const texts = (
      response: typeof none | Parameters<typeof responseBadges>[0],
    ) => responseBadges(response).map(({ text }) => text);
    expect(texts(none)).toEqual(['미확인']);
    expect(texts({ ...none, acknowledgedAt: AT })).toEqual(['확인함']);
    expect(
      texts({ acknowledgedAt: AT, appliedAt: AT, scheduleImpactNote: '1일' }),
    ).toEqual(['확인함', '반영함', '일정 영향 있음']);
  });
});
