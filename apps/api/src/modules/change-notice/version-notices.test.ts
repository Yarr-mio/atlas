import { describe, expect, it } from 'vitest';
import {
  noticeSummaries,
  versionNotices,
  type VersionNoticeRow,
} from '@/modules/change-notice/version-notices.ts';

const AT = new Date('2026-12-23T00:00:00.000Z');
const FR = {
  itemKey: '00000000-0000-4000-8000-0000000000aa',
  code: 'FR-01',
  label: '저장',
  kind: 'requirement' as const,
  contracts: [],
};
const ANCHORS = new Map([['fr', FR]]);
const TEAM = new Set(['b', 'c']);

function row(
  recipientId: string,
  extra: Partial<VersionNoticeRow> = {},
): VersionNoticeRow {
  return {
    event: 'tag',
    recipientId,
    anchorIds: ['fr'],
    recipient: { id: recipientId, name: recipientId },
    acknowledgedAt: null,
    appliedAt: null,
    scheduleImpactNote: null,
    ...extra,
  };
}

describe('버전의 알림 세기 (CD-24)', () => {
  it('태그 · 복원마다 확인한 수와 받은 수를 센다. 보낸 적 없으면 비어 있다', () => {
    const rows = [
      row('b', { acknowledgedAt: AT }),
      row('c'),
      row('c', { event: 'restore' }),
    ];
    expect(noticeSummaries(rows, TEAM)).toEqual([
      { event: 'tag', acknowledged: 1, total: 2 },
      { event: 'restore', acknowledged: 0, total: 1 },
    ]);
    expect(noticeSummaries([], TEAM)).toEqual([]);
  });

  it('같은 버전으로 다시 복원하면 사람마다 마지막 알림만 센다', () => {
    const rows = [
      row('b', { event: 'restore' }),
      row('b', { event: 'restore', acknowledgedAt: AT }),
      row('c', { event: 'restore', acknowledgedAt: AT }),
    ];
    expect(noticeSummaries(rows, TEAM)).toEqual([
      { event: 'restore', acknowledged: 1, total: 2 },
    ]);
    expect(versionNotices(rows, TEAM, ANCHORS)).toHaveLength(2);
  });

  it('팀에서 빠진 사람은 답한 알림만 남는다', () => {
    const rows = [
      row('left', { acknowledgedAt: AT, scheduleImpactNote: '이틀 늦음' }),
      row('gone'),
    ];
    expect(versionNotices(rows, TEAM, ANCHORS)).toEqual([
      {
        person: { id: 'left', name: 'left' },
        event: 'tag',
        items: [FR],
        acknowledgedAt: AT.toISOString(),
        appliedAt: null,
        scheduleImpactNote: '이틀 늦음',
      },
    ]);
    expect(noticeSummaries([row('gone')], TEAM)).toEqual([]);
  });
});
