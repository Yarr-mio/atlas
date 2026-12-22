import type { QaCase } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  loadMineReports,
  mineQaCases,
  mineReports,
  QA_MINE_FILTER,
  QA_REPORT_KIND,
  showMineCases,
  showMineReports,
} from '@/features/qa/lib/mine';

const ME = '0193f6b0-0000-7000-8000-000000000001';
const OTHER = '0193f6b0-0000-7000-8000-000000000002';

function qaCase(name: string, assigneeId: string): QaCase {
  return {
    id: crypto.randomUUID(),
    seq: 1,
    key: 'QA-1',
    name,
    scale: 'full',
    status: 'preparing',
    dueOn: null,
    build: null,
    refs: [],
    targets: [],
    assignees: [{ userId: assigneeId, name: '담당' }],
    createdBy: { userId: assigneeId, name: '담당' },
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
  };
}

describe('mineQaCases · mineReports', () => {
  it('담당이 나인 건과 내가 쓴 리포트만 남긴다', () => {
    expect(
      mineQaCases([qaCase('내 건', ME), qaCase('남의 건', OTHER)], ME).map(
        (item) => item.name,
      ),
    ).toEqual(['내 건']);
    expect(
      mineReports(
        [
          {
            id: 'r1',
            key: 'BUG-1',
            title: '내 리포트',
            kind: QA_REPORT_KIND.bug,
            createdById: ME,
          },
          {
            id: 'r2',
            key: 'BUG-2',
            title: '남의 리포트',
            kind: QA_REPORT_KIND.improvement,
            createdById: OTHER,
          },
        ],
        ME,
      ).map((item) => item.title),
    ).toEqual(['내 리포트']);
    expect(loadMineReports()).toEqual([]);
  });

  it('전체는 두 묶음을 보이고 한쪽 필터는 그쪽만 보인다', () => {
    expect(showMineCases(QA_MINE_FILTER.all)).toBe(true);
    expect(showMineReports(QA_MINE_FILTER.all)).toBe(true);
    expect(showMineCases(QA_MINE_FILTER.cases)).toBe(true);
    expect(showMineReports(QA_MINE_FILTER.cases)).toBe(false);
    expect(showMineCases(QA_MINE_FILTER.reports)).toBe(false);
    expect(showMineReports(QA_MINE_FILTER.reports)).toBe(true);
  });
});
